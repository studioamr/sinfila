import fs from 'fs';
const OUT = process.argv[2];
const t = await (await fetch('http://127.0.0.1:9334/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const pend = {}; const errores = [];
const send = (m, p = {}) => new Promise(r => { pend[++id] = r; ws.send(JSON.stringify({ id, method: m, params: p })); });
ws.onmessage = e => { const d = JSON.parse(e.data); if (pend[d.id]) pend[d.id](d.result || d.error);
  if (d.method === 'Runtime.exceptionThrown') errores.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errores.push(d.params.entry.text + ' ' + (d.params.entry.url || '')); };
await new Promise(r => ws.onopen = r);
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
const w = ms => new Promise(r => setTimeout(r, ms));
const ev = async x => { const r = await send('Runtime.evaluate', { expression: 'var q=s=>document.querySelector(s);var qq=s=>[...document.querySelectorAll(s)];' + x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
let ok = 0, mal = 0; const prueba = (n, c, extra = '') => { if (c) ok++; else mal++; console.log((c ? '  OK  ' : '  MAL ') + n + (extra ? '  → ' + extra : '')); };
const pantalla = () => ev("qq('.pant').find(p=>p.classList.contains('on')).id");
const foto = async n => { await w(500); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${OUT}/${n}.png`, Buffer.from(r.data, 'base64')); };
const ir = async url => { await send('Page.navigate', { url: 'http://localhost:4392/' + url }); await w(1500); };
await send('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 2, mobile: false });

await ir('kiosko.html?cliente=gazpachos-boulevard&noimprimir');
await ev("localStorage.clear(); localStorage.setItem('kioskito:cliente','gazpachos-boulevard'); location.reload()"); await w(1800);
// aviso al agregar
await ev("q('#portada').click(); q('[data-donde=aqui]').click(); q('[data-cat=fruta]').click(); q('[data-p=jicama]').click(); q('#pAgregar').click()");
prueba('aviso "Agregado" al agregar', await ev("q('#toast').classList.contains('on') && /Agregado: Vaso de jícama/.test(q('#toast').textContent)"), await ev("q('#toast').textContent"));
await foto('01-aviso');
// mensaje del regalo cuando está cerca / vacío
prueba('mensaje del regalo con pedido chico', /Te faltan/.test(await ev("q('#meta').textContent")), await ev("q('#meta').textContent"));
// combo elegido del menú: qué trae y sabor
await ev("q('[data-cat=combo]').click(); q('[data-p=combo-pareja]').click()");
prueba('ficha del combo dice qué trae', await ev("q('.incluye').textContent.includes('2 Agua fresca · Jamaica')"), await ev("q('.incluye')?.textContent"));
await ev("q('[data-e=agua][data-ev=limon]').click()");
prueba('al elegir limón se actualiza lo que trae', await ev("q('.incluye').textContent.includes('2 Agua fresca · Limón')"));
await foto('02-combo-ficha');
await ev("q('#pAgregar').click(); q('#verPedido').click()");
prueba('resumen muestra lo que trae el combo', await ev("q('#lineas').textContent.includes('2 Agua fresca · Limón')"));
await foto('03-resumen-combo');
// pago en efectivo → la comanda de cocina dice qué trae
await ev("q('#aPagar').click(); if(q('#ofertas').classList.contains('on')) q('#ofPagar').click(); q('[data-pago=caja]').click()");
prueba('comanda de cocina con lo que trae el combo', await ev("q('#ticket').textContent.includes('2 AGUA FRESCA · LIMÓN') && q('#ticket').textContent.includes('2 GAZPACHO TRADICIONAL · MEDIANO')"));
// PIN: 3 intentos → bloqueo
await ev("q('#otro').click(); q('#portada').click(); q('[data-donde=aqui]').click(); q('[data-cat=fruta]').click(); q('[data-p=mango]').click(); q('#pAgregar').click(); q('#verPedido').click(); q('#aPagar').click(); if(q('#ofertas').classList.contains('on')) q('#ofPagar').click(); q('[data-pago=tarjeta]').click()");
for (let i = 0; i < 3; i++) { await ev("for (const k of '0000') q('#tecl [data-k=\"'+k+'\"]').click()"); await w(300); }
await w(1100);
prueba('3 PIN incorrectos bloquean el teclado', await ev("q('#personal').classList.contains('bloq') && /Bloqueado/.test(q('#avisoPin').textContent)"), await ev("q('#avisoPin').textContent"));
await foto('04-pin-bloqueado');
await ev("for (const k of '1234') q('#tecl [data-k=\"'+k+'\"]').click()"); await w(400);
prueba('durante el bloqueo ni el PIN correcto cobra', await pantalla() === 'terminal');
// PIN de 6 dígitos (editado) sí se puede teclear
await ev("const c=JSON.parse(JSON.stringify(KIOSKITO_CLIENTE)); c.pinPersonal='246810'; localStorage.setItem('kioskito:config:gazpachos-boulevard', JSON.stringify(c)); location.reload()"); await w(1800);
await ev("q('#portada').click(); q('[data-donde=aqui]').click(); q('[data-cat=fruta]').click(); q('[data-p=mango]').click(); q('#pAgregar').click(); q('#verPedido').click(); q('#aPagar').click(); if(q('#ofertas').classList.contains('on')) q('#ofPagar').click(); q('[data-pago=tarjeta]').click()");
prueba('PIN de 6 dígitos: 6 casillas', await ev("qq('#pinDots i').length") === 6);
await ev("for (const k of '246810') q('#tecl [data-k=\"'+k+'\"]').click()"); await w(400);
prueba('PIN de 6 dígitos cobra', await pantalla() === 'turno');
await ev("localStorage.removeItem('kioskito:config:gazpachos-boulevard')");
// doble toque en efectivo no duplica
const antes = await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos')).length");
await ev("q('#otro').click(); q('#portada').click(); q('[data-donde=aqui]').click(); q('[data-cat=fruta]').click(); q('[data-p=pepino]').click(); q('#pAgregar').click(); q('#verPedido').click(); q('#aPagar').click(); if(q('#ofertas').classList.contains('on')) q('#ofPagar').click(); const b=q('[data-pago=caja]'); b.click(); b.click(); 1");
prueba('doble toque en pagar crea un solo pedido', await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos')).length") === antes + 1);
const st = await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:sugerencias')||'{}')");
prueba('registra cuántas veces se mostró y aceptó cada sugerencia', Object.values(st).some(v => v.vistas > 0), JSON.stringify(st));
// etiqueta automática "Más pedido"
await ev("const ps=JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos')); for(let i=0;i<6;i++) ps.push({ts:Date.now(),total:70,lineas:[{id:'gazpacho-mango',cant:1}]}); ps.push({ts:Date.now()-300*864e5,total:1,lineas:[]}); localStorage.setItem('kioskito:gazpachos-boulevard:pedidos',JSON.stringify(ps)); location.reload()"); await w(1800);
await ev("q('#portada').click(); q('[data-donde=aqui]').click(); q('[data-cat=gazpacho]').click()");
prueba('"Más pedido" aparece solo en lo que más se vende', await ev("q('[data-p=gazpacho-mango] .etq')?.textContent") === 'Más pedido');
await foto('05-mas-pedido');
// los pedidos viejos se podan al guardar
await ev("q('[data-cat=fruta]').click(); q('[data-p=pepino]').click(); q('#pAgregar').click(); q('#verPedido').click(); q('#aPagar').click(); if(q('#ofertas').classList.contains('on')) q('#ofPagar').click(); q('[data-pago=caja]').click()");
prueba('pedidos de hace 300 días se borran solos', !(await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos')).some(p=>p.ts<Date.now()-200*864e5)")));
// panel nuevo
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1500, deviceScaleFactor: 1, mobile: false });
await ir('panel.html'); await ev("const i=q('#pin'); i.value='1234'; i.dispatchEvent(new Event('input'))"); await w(400);
prueba('panel: aviso de PIN de fábrica', await ev("!q('#alertaPin').hidden"));
prueba('panel: por cobrar en barra', /\$/.test(await ev("q('#kCobrar').textContent")) && (await ev("q('#kCobrar').textContent")) !== '$0', await ev("q('#kCobrar').textContent"));
prueba('panel: tabla de sugerencias', await ev("qq('#sugs tr').length") > 1);
prueba('panel: ventas por hora', await ev("qq('#horas div').length") > 10);
await foto('06-panel');
// menú inexistente → regresa al de fábrica
await send('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 2, mobile: false });
await ir('kiosko.html?cliente=no-existe&noimprimir'); await w(1500);
prueba('menú que no existe regresa solo al de fábrica', await ev("window.KIOSKITO_CLIENTE && KIOSKITO_CLIENTE.id") === 'gazpachos-boulevard', await ev("location.search"));
// El Infierno: filete no se baja a bistec
await ir('kiosko.html?cliente=el-infierno&noimprimir'); await ev("localStorage.clear(); localStorage.setItem('kioskito:cliente','el-infierno'); location.reload()"); await w(1800);
await ev("q('#portada').click(); q('[data-donde=aqui]').click(); q('[data-cat=tacos]').click(); q('[data-p=taco]').click(); q('[data-v=filete]').click(); q('#pMas').click(); q('#pAgregar').click()");
prueba('Infierno: 2 tacos de filete NO preguntan por el paquete de bistec', await pantalla() === 'menu');
await ev("q('[data-p=taco]').click(); q('[data-v=bistec]').click(); q('#pMas').click(); q('#pAgregar').click()");
prueba('Infierno: 2 tacos de bistec SÍ preguntan', await pantalla() === 'combo');
prueba('Infierno: "así como va" muestra los 2 tacos ($106)', await ev("q('#cSoloPr').textContent") === '$106', await ev("q('#cSoloPr').textContent"));
await foto('07-infierno-combo');
await ev("localStorage.setItem('kioskito:cliente','gazpachos-boulevard')");
console.log(`\nAuditoría: ${ok} bien, ${mal} mal. Errores de consola: ${errores.filter(e=>!/no-existe/.test(e)).length ? errores.join(' | ') : 'ninguno'}`);
process.exit(0);
