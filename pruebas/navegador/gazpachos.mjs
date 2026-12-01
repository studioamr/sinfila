import fs from 'fs';
const OUT = process.argv[2];
const t = await (await fetch('http://127.0.0.1:9334/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const pend = {}; const errores = [];
const send = (m, p = {}) => new Promise(r => { pend[++id] = r; ws.send(JSON.stringify({ id, method: m, params: p })); });
ws.onmessage = e => { const d = JSON.parse(e.data); if (pend[d.id]) pend[d.id](d.result || d.error);
  if (d.method === 'Runtime.exceptionThrown') errores.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errores.push(d.params.args.map(a => a.value || a.description).join(' '));
  if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errores.push(d.params.entry.text + ' ' + (d.params.entry.url || '')); };
await new Promise(r => ws.onopen = r);
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
const w = ms => new Promise(r => setTimeout(r, ms));
const ev = async x => { const r = await send('Runtime.evaluate', { expression: 'var q=s=>document.querySelector(s);var qq=s=>[...document.querySelectorAll(s)];' + x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
let ok = 0, mal = 0; const prueba = (n, c, extra = '') => { if (c) ok++; else mal++; console.log((c ? '  OK  ' : '  MAL ') + n + (extra ? '  → ' + extra : '')); };
const pantalla = () => ev("qq('.pant').find(p=>p.classList.contains('on')).id");
// desbordes: cualquier texto o caja que se salga del lienzo o de su contenedor
const desbordes = () => ev(`(()=>{const L=q('#app').getBoundingClientRect(); const p=qq('.pant').find(p=>p.classList.contains('on')); const r=[];
  p.querySelectorAll('*').forEach(e=>{ if(!e.offsetParent && getComputedStyle(e).position!=='fixed') return; const b=e.getBoundingClientRect(); if(!b.width) return;
    const sc=e.closest('.lista,.lineas,.ofs,.info,.rail'); if(sc) return; // dentro de zonas con scroll vertical
    if(b.right>L.right+1||b.left<L.left-1) r.push((e.className||e.tagName)+':'+(e.textContent||'').trim().slice(0,20));
    if(e.scrollWidth>e.clientWidth+2 && getComputedStyle(e).overflow!=='visible' && e.clientWidth>0) r.push('recorta '+(e.className||e.tagName)+':'+(e.textContent||'').trim().slice(0,20)); });
  // textos que no caben en su caja (tarjetas, riel)
  qq('.rail .dsp,.tile .nm,.elige .nm,.ln-p .n,.of .tt,.tam .dsp,.banner .nm,.banner .ds,.banner .pr').forEach(e=>{ if(e.scrollWidth>e.clientWidth+2) r.push('no cabe:'+e.textContent.trim()); });
  return [...new Set(r)].slice(0,8);})()`);
const foto = async n => { await w(350); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${OUT}/${n}.png`, Buffer.from(r.data, 'base64')); };

await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 0.5, mobile: false }); // pantalla real 21.5" vertical
await send('Page.navigate', { url: 'http://localhost:4392/kiosko.html?cliente=gazpachos-boulevard&noimprimir' }); await w(1500);
await ev("localStorage.clear(); localStorage.setItem('kioskito:cliente','gazpachos-boulevard'); location.reload()"); await w(1800);
console.log('— Gazpachos Boulevard, pantalla 1080×1920');
prueba('portada sin desbordes', !(await desbordes()).length, JSON.stringify(await desbordes()));
await ev("q('#portada').click()"); prueba('toque en portada → dónde comer', await pantalla() === 'donde');
prueba('dónde sin desbordes', !(await desbordes()).length, JSON.stringify(await desbordes()));
await ev("q('[data-donde=llevar]').click()"); prueba('elige para llevar → menú', await pantalla() === 'menu');
for (const c of await ev("KIOSKITO_CLIENTE.categorias.map(c=>c.id)")) { await ev(`q('[data-cat=${c}]').click()`); const d = await desbordes(); prueba('menú/' + c + ' sin desbordes', !d.length, JSON.stringify(d)); }
prueba('botón Ver pedido deshabilitado sin productos', await ev("q('#verPedido').disabled"));
// combo al agregar
await ev("q('[data-cat=gazpacho]').click(); q('[data-p=gazpacho]').click()"); prueba('ficha abre', await pantalla() === 'producto');
prueba('ficha sin desbordes', !(await desbordes()).length, JSON.stringify(await desbordes()));
prueba('precio inicial = chico $55', await ev("q('#pPrecio').textContent") === '$55');
await ev("q('[data-v=grande]').click(); q('[data-x=queso]').click(); q('#pMas').click()");
prueba('grande+queso ×2 = $196', await ev("q('#pPrecio').textContent") === '$196', await ev("q('#pPrecio').textContent"));
await ev("q('#pMenos').click(); q('#pMenos').click()"); prueba('cantidad no baja de 1', await ev("q('#pCant').textContent") === '1');
await ev("q('#pAgregar').click()"); prueba('pregunta combo tras agregar', await pantalla() === 'combo');
prueba('combo sin desbordes', !(await desbordes()).length, JSON.stringify(await desbordes()));
prueba('combo cuesta +$27 sobre el grande', (await ev("q('#cSiPr').textContent")) === '+$27', await ev("q('#cSiPr').textContent"));
await ev("q('#cSi').click()"); prueba('acepta combo → menú', await pantalla() === 'menu');
prueba('total combo + queso conservado = $125', await ev("q('#ctaTotal').textContent") === '$125', await ev("q('#ctaTotal').textContent"));
await ev("q('[data-cat=gazpacho]').click(); q('[data-p=gazpacho]').click(); q('#pAgregar').click()");
prueba('combo NO se vuelve a preguntar', await pantalla() === 'menu');
prueba('regalo activo (≥$160)', await ev("q('#meta').classList.contains('ok')"));
await ev("q('#verPedido').click()"); prueba('resumen abre', await pantalla() === 'revision');
prueba('resumen sin desbordes', !(await desbordes()).length, JSON.stringify(await desbordes()));
prueba('resumen trae el regalo', await ev("qq('.ln-p.regalo').length") === 1);
// quitar el gazpacho suelto → total baja de 160 → regalo se va
await ev("qq('#lineas [data-d=\"-1\"]')[1].click()");
prueba('al bajar de $160 el regalo se quita', await ev("qq('.ln-p.regalo').length") === 0, await ev("q('#revTotal').textContent"));
await foto('resumen');
await ev("q('#aPagar').click()"); const p1 = await pantalla(); prueba('continuar → ¿algo más? o pago', p1 === 'ofertas' || p1 === 'pago', p1);
if (p1 === 'ofertas') { prueba('¿algo más? sin desbordes', !(await desbordes()).length, JSON.stringify(await desbordes())); prueba('no vuelve a ofrecer el combo', !(await ev("qq('.of .tt').some(e=>/combo/i.test(e.textContent))"))); await foto('ofertas'); await ev("q('#ofPagar').click()"); }
prueba('pago abre', await pantalla() === 'pago'); prueba('pago sin desbordes', !(await desbordes()).length, JSON.stringify(await desbordes()));
await ev("q('[data-pago=tarjeta]').click()"); prueba('terminal abre', await pantalla() === 'terminal');
prueba('terminal sin desbordes', !(await desbordes()).length, JSON.stringify(await desbordes()));
await ev("for (const k of '9999') q('#tecl [data-k=\"'+k+'\"]').click()"); await w(400);
prueba('PIN incorrecto no cobra', await pantalla() === 'terminal');
await ev("for (const k of '1234') q('#tecl [data-k=\"'+k+'\"]').click()"); await w(400);
prueba('PIN correcto → turno', await pantalla() === 'turno');
prueba('turno sin desbordes', !(await desbordes()).length, JSON.stringify(await desbordes()));
const ped = await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos'))");
prueba('pedido guardado pagado, para llevar', ped.length === 1 && ped[0].estado === 'pagado' && ped[0].donde === 'llevar', JSON.stringify(ped[0] && { e: ped[0].estado, d: ped[0].donde, t: ped[0].total, x: ped[0].extra }));
prueba('ticket dice PARA LLEVAR y PAGADO', await ev("q('#ticket').textContent.includes('PARA LLEVAR') && q('#ticket').textContent.includes('PAGADO CON TARJETA')"));
await send('Emulation.setEmulatedMedia', { media: 'print' }); await send('Emulation.setDeviceMetricsOverride', { width: 302, height: 900, deviceScaleFactor: 2, mobile: false }); await foto('ticket');
await send('Emulation.setEmulatedMedia', { media: 'screen' }); await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 0.5, mobile: false });
// efectivo
await ev("q('#otro').click(); q('#portada').click(); q('[data-donde=aqui]').click(); q('[data-cat=fruta]').click(); q('[data-p=jicama]').click(); q('#pAgregar').click(); q('#verPedido').click(); q('#aPagar').click(); if(q('#ofertas').classList.contains('on')) q('#ofPagar').click(); q('[data-pago=caja]').click()");
prueba('efectivo → turno 02 por cobrar', await ev("q('#turnoNum').textContent") === '02' && (await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos'))[1].estado")) === 'por cobrar');
prueba('ticket dice PAGA EN BARRA', await ev("q('#ticket').textContent.includes('PAGA EN BARRA')"));
// cancelar
await ev("q('#otro').click(); q('#portada').click(); q('[data-donde=aqui]').click(); q('[data-cat=fruta]').click(); q('[data-p=mango]').click(); q('#pAgregar').click(); q('[data-cancelar]').click()");
prueba('cancelar con productos pide confirmación', await ev("q('#mCancelar').classList.contains('on')"));
await ev("q('#noCancelar').click()"); prueba('“No, seguir” conserva el pedido', await ev("q('#ctaTotal').textContent") === '$45');
await ev("q('[data-cancelar]').click(); q('#siCancelar').click()"); prueba('“Sí, cancelar” vuelve a la portada', await pantalla() === 'portada');
await ev("q('#portada').click(); q('[data-donde=aqui]').click()"); prueba('pedido vacío tras cancelar', await ev("q('#ctaTotal').textContent") === '$0');
// quitar todo en el resumen regresa al menú
await ev("q('[data-cat=fruta]').click(); q('[data-p=mango]').click(); q('#pAgregar').click(); q('#verPedido').click(); q('#lineas [data-d=\"-1\"]').click()");
prueba('quitar el último producto regresa al menú', await pantalla() === 'menu');
// ¿sigues ahí? adelantando el reloj 50 s
await ev("q('[data-p=mango]').click(); q('#pAgregar').click(); const o=Date.now; Date.now=()=>o()+50000; 1"); await w(2600);
prueba('a los 45 s sin tocar aparece ¿sigues ahí?', await ev("q('#alerta').classList.contains('on')"));
await ev("q('#sigo').click()"); prueba('“sigo pidiendo” lo cierra', !(await ev("q('#alerta').classList.contains('on')")));
// panel
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:4392/panel.html' }); await w(1200);
await ev("const i=q('#pin'); i.value='1234'; i.dispatchEvent(new Event('input'))"); await w(300);
prueba('panel: 2 pedidos', await ev("q('#kPed').textContent") === '2', await ev("q('#kPed').textContent"));
prueba('panel: nombre del restaurante', await ev("q('#nomCliente').textContent") === 'Gazpachos Boulevard');
// menú genérico sin fotos
console.log('— Menú genérico (sin fotos ni portada)');
await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 0.5, mobile: false });
await send('Page.navigate', { url: 'http://localhost:4392/kiosko.html?cliente=demo&noimprimir' }); await w(1500);
prueba('demo carga', await ev("KIOSKITO_CLIENTE.id") === 'demo');
prueba('demo portada sin desbordes', !(await desbordes()).length, JSON.stringify(await desbordes()));
await foto('demo-portada');
await ev("q('#portada').click(); q('[data-donde=aqui]').click(); q('[data-cat=fuerte]').click()");
prueba('demo menú sin desbordes', !(await desbordes()).length, JSON.stringify(await desbordes())); await foto('demo-menu');
await ev("localStorage.setItem('kioskito:cliente','gazpachos-boulevard')");
console.log(`\n${ok} bien, ${mal} mal. Errores de consola: ${errores.length ? errores.join(' | ') : 'ninguno'}`);
process.exit(0);
