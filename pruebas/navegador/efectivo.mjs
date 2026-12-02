// Efectivo en el kiosco, de punta a punta, con billetero y monedero simulados.
// Necesita Chrome con --remote-debugging-port=9334.   node pruebas/navegador/efectivo.mjs [carpeta-fotos]
import fs from 'fs'; import os from 'os'; import { spawn } from 'child_process'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = process.argv[2];
// servidor en una carpeta aparte para no tocar la caja real del repo
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kioskito-efnav-'));
for (const f of ['servidor.js', 'efectivo.js']) fs.copyFileSync(path.join(RAIZ, 'cobro', f), path.join(tmp, f));
// si ya hay otro servidor en el 4801, las pruebas mentirían: mejor parar
if (await fetch('http://127.0.0.1:4801/api/salud').then(() => true, () => false)) { console.error('El puerto 4801 ya está ocupado por otro servidor del kiosco. Ciérralo y vuelve a correr.'); process.exit(1); }
const arrancar = () => spawn(process.execPath, [path.join(tmp, 'servidor.js'), '--simular'], { env: { ...process.env, KIOSKITO_CARPETA: RAIZ, KIOSKITO_SIMULAR_SEGUNDOS: '0' }, stdio: 'ignore' });
let srv = arrancar();
process.on('exit', () => { try { srv.kill(); } catch {} });

const w = ms => new Promise(r => setTimeout(r, ms));
await w(700);
const t = await (await fetch('http://127.0.0.1:9334/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const pend = {}; const errores = [];
const send = (m, p = {}) => new Promise(r => { pend[++id] = r; ws.send(JSON.stringify({ id, method: m, params: p })); });
ws.onmessage = e => { const d = JSON.parse(e.data); if (pend[d.id]) pend[d.id](d.result || d.error);
  if (d.method === 'Runtime.exceptionThrown') errores.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errores.push(d.params.entry.text + ' ' + (d.params.entry.url || '')); };
await new Promise(r => ws.onopen = r);
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
const ev = async x => { const r = await send('Runtime.evaluate', { expression: 'var q=s=>document.querySelector(s);var qq=s=>[...document.querySelectorAll(s)];' + x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
let ok = 0, mal = 0; const prueba = (n, c, extra = '') => { c ? ok++ : mal++; console.log((c ? '  OK  ' : '  MAL ') + n + (extra && !c ? '  → ' + extra : '')); };
const pantalla = () => ev("qq('.pant').find(p=>p.classList.contains('on')).id");
const foto = async n => { if (!OUT) return; await w(400); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${OUT}/${n}.png`, Buffer.from(r.data, 'base64')); };
const API = 'http://127.0.0.1:4801/api';
const meter = async valor => (await fetch(`${API}/efectivo/simular`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ valor }) })).json();
const K = 'kioskito:gazpachos-boulevard:';
const pedidos = () => ev(`JSON.parse(localStorage.getItem('${K}pedidos')||'[]')`);
const hastaPagar = "q('#portada').click(); q('[data-donde=aqui]').click(); q('[data-cat=fruta]').click(); q('[data-p=mango]').click(); q('#pAgregar').click(); q('#verPedido').click(); q('#aPagar').click(); if(q('#ofertas').classList.contains('on')) q('#ofPagar').click(); 1";
const aEfectivo = async () => { await ev(hastaPagar); await w(200); await ev("q('[data-pago=caja]').click()"); await w(900); };

await send('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 2, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:4801/kiosko.html?cliente=gazpachos-boulevard&noimprimir' }); await w(1200);
await ev("localStorage.clear(); localStorage.setItem('kioskito:cliente','gazpachos-boulevard'); location.reload()"); await w(1800);

// 1. pagar de más → cambio en barra
await ev(hastaPagar); await w(300);
prueba('con aceptador: "Efectivo · Aquí mismo"', await ev("q('#cajaDonde').textContent") === 'Aquí mismo');
prueba('y sigue la opción de pagar en barra', await ev("!q('#pagoBarra').hidden && getComputedStyle(q('#pagoBarra')).display !== 'none'"));
await foto('e1-pago');
prueba('sin compra abierta el aceptador rechaza', (await meter(20)).rechazado === true);
await ev("q('[data-pago=caja]').click()"); await w(900);
prueba('pantalla de efectivo con total $45', await pantalla() === 'efectivo' && await ev("q('#efTotal').textContent") === '$45');
prueba('dice qué billetes y monedas acepta', /Billetes de \$20 a \$500 · monedas de \$1 a \$10/.test(await ev("q('#efAcepta').textContent")), await ev("q('#efAcepta').textContent"));
await meter(20); await w(900);
prueba('mete $20: llevas $20, faltan $25', await ev("q('#efMetido').textContent") === '$20' && await ev("q('#efFaltan').textContent") === '$25');
prueba('barra de avance al 44%', Math.round(parseFloat(await ev("q('#efBarra').style.width"))) === 44);
await foto('e2-faltan');
await meter(50); await w(1700);
prueba('mete $50: pagado → turno', await pantalla() === 'turno');
prueba('turno avisa el cambio de $25', /Recoge tu cambio de \$25 en barra/.test(await ev("q('#turnoAviso').textContent")), await ev("q('#turnoAviso').textContent"));
const p1 = (await pedidos()).pop();
prueba('pedido en efectivo: recibido $70, cambio $25', p1.estado === 'pagado' && p1.pago === 'efectivo' && p1.efectivo.recibido === 70 && p1.efectivo.cambio === 25, JSON.stringify(p1.efectivo));
prueba('ticket dice CAMBIO $25 y la comanda ENTREGAR CAMBIO', await ev("q('#ticket').textContent.includes('CAMBIO $25') && q('#ticket').textContent.includes('ENTREGAR CAMBIO $25')"));
await foto('e3-cambio');

// 2. pago exacto
await ev("q('#otro').click()"); await aEfectivo();
await meter(20); await meter(20); await meter(5); await w(1700);
const p2 = (await pedidos()).pop();
prueba('pago exacto: sin cambio', await pantalla() === 'turno' && p2.efectivo.cambio === 0 && !/cambio/i.test(await ev("q('#turnoAviso').textContent")));

// 3. cancelar sin dinero → regresa a elegir pago
await ev("q('#otro').click()"); await aEfectivo();
await ev("q('#efAtras').click()"); await w(700);
prueba('cancelar sin dinero: regresa a elegir pago', await pantalla() === 'pago');
prueba('…y el aceptador queda apagado', (await meter(20)).rechazado === true);

// 4. cancelar con dinero → devolución en barra
await ev("q('[data-pago=caja]').click()"); await w(900);
await meter(20); await w(900);
await ev("q('#efAtras').click()"); await w(300);
prueba('cancelar con dinero: pregunta antes', await ev("q('#mEfectivo').classList.contains('on')") && /Ya metiste \$20/.test(await ev("q('#mEfTitulo').textContent")));
await foto('e4-cancelar');
await ev("q('#efSeguir').click()"); await w(200);
prueba('"seguir pagando" vuelve a la compra', await pantalla() === 'efectivo' && !(await ev("q('#mEfectivo').classList.contains('on')")));
await ev("q('#efAtras').click()"); await w(200); await ev("q('#efDevolver').click()"); await w(900);
prueba('devolución: ticket con $20 para recoger en barra', await ev("q('#ticket').textContent.includes('DEVOLUCIÓN DE EFECTIVO') && q('#ticket').textContent.includes('$20')"));
prueba('devolución anotada', await ev(`JSON.parse(localStorage.getItem('${K}devoluciones')).pop().monto`) === 20);
prueba('pantalla: te devolvemos $20 en barra, sin "faltan"', /Te devolvemos/.test(await ev("q('#efEtiqueta').textContent")) && await ev("q('#efTotal').textContent") === '$20' && await ev("getComputedStyle(q('.ef-cifras')).display") === 'none');
await foto('e5-devolucion');
await w(9500);
prueba('después regresa sola a la portada', await pantalla() === 'portada');

// 5. se va con dinero adentro → a los 3 min se devuelve solo
await aEfectivo(); await meter(10); await w(900);
await ev("__kiosko.envejecer(200000)"); await w(4500);
prueba('abandono con dinero: se devuelve solo', await ev(`JSON.parse(localStorage.getItem('${K}devoluciones')).length`) === 2 && await ev("q('#efTotal').textContent") === '$10', await ev(`localStorage.getItem('${K}devoluciones') + ' | ' + q('#efTexto').textContent + ' | ' + qq('.pant').find(p=>p.classList.contains('on')).id + ' | ' + q('#efMetido').textContent`));
await w(9500);

// 6. el kiosco se recarga a media compra con dinero → devolución impresa
await aEfectivo(); await meter(20); await w(900);
await send('Page.reload'); await w(4000);
prueba('recarga con dinero adentro: anota la devolución', await ev(`JSON.parse(localStorage.getItem('${K}devoluciones')).length`) === 3, await ev(`localStorage.getItem('${K}devoluciones') + ' | ' + localStorage.getItem('${K}efectivoPendiente')`));
prueba('…y apaga el aceptador', (await meter(20)).rechazado === true);

// 7. paga en barra desde la pantalla de pago
await ev(hastaPagar); await w(300); await ev("q('#pagoBarra').click()"); await w(300);
prueba('"prefiero pagar en barra" → por cobrar', await pantalla() === 'turno' && (await pedidos()).pop().estado === 'por cobrar');

// 8. panel: efectivo en el kiosco y corte
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:4801/panel.html' }); await w(1200);
await ev("const i=q('#pin'); i.value='1234'; i.dispatchEvent(new Event('input'))"); await w(800);
const caja = await ev("q('#cajaEf').textContent");
prueba('panel: muestra lo que hay dentro del kiosco ($165)', !(await ev("q('#cajaCard').hidden")) && caja.includes('$165'), caja);
prueba('panel: resta el cambio ($25) y las devoluciones ($50)', caja.includes('−$25') && caja.includes('−$50'), caja);
prueba('panel: venta en efectivo $90', /Venta en efectivo\s*\$90/.test(caja), caja);
prueba('panel: pedido marcado Efectivo con cambio', await ev("qq('#ult .pill').some(p => /cambio \\$25/.test(p.textContent))"));
await foto('e6-panel');
await ev("q('#corte').click()"); await w(300);
prueba('corte: pide confirmar con el monto', /Confirmar: saqué \$165/.test(await ev("q('#corte').textContent")));
await ev("q('#corte').click()"); await w(800);
prueba('corte hecho: caja en cero', (await (await fetch(API + '/efectivo/caja')).json()).enCaja === 0);

// 9. sin servidor: efectivo vuelve a ser pagar en barra
srv.kill(); await w(500);
await send('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 2, mobile: false });
await send('Page.navigate', { url: 'http://localhost:4392/kiosko.html?cliente=gazpachos-boulevard&noimprimir' }); await w(2500);
await ev(hastaPagar); await w(300);
prueba('sin aceptador: "Efectivo · En barra" como antes', await ev("q('#cajaDonde').textContent") === 'En barra' && await ev("q('#pagoBarra').hidden"));

console.log(`\nEfectivo en el kiosco: ${ok} bien, ${mal} mal. Errores de consola: ${errores.filter(e => !/4801|ERR_CONNECTION_REFUSED|Failed to fetch/.test(e)).join(' | ') || 'ninguno'}`);
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(mal ? 1 : 0);
