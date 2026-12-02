// Cobro automático en el kiosco, de punta a punta, con la terminal simulada.
// Necesita Chrome con --remote-debugging-port=9334.   node pruebas/navegador/cobro.mjs [carpeta-fotos]
import fs from 'fs'; import { spawn } from 'child_process'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = process.argv[2];
// si ya hay otro servidor en el 4801, las pruebas mentirían: mejor parar
if (await fetch('http://127.0.0.1:4801/api/salud').then(() => true, () => false)) { console.error('El puerto 4801 ya está ocupado por otro servidor del kiosco. Ciérralo y vuelve a correr.'); process.exit(1); }
const srv = spawn(process.execPath, [path.join(RAIZ, 'cobro/servidor.js'), '--simular'], { env: { ...process.env, KIOSKITO_CARPETA: RAIZ, KIOSKITO_SIMULAR_SEGUNDOS: '0' }, stdio: 'ignore' });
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
const orden = () => ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:cobroPendiente')||'{}').id");
const simular = async estado => fetch(`${API}/cobros/${await orden()}/simular`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ estado }) });
const hastaPagar = "q('#portada').click(); q('[data-donde=aqui]').click(); q('[data-cat=fruta]').click(); q('[data-p=mango]').click(); q('#pAgregar').click(); q('#verPedido').click(); q('#aPagar').click(); if(q('#ofertas').classList.contains('on')) q('#ofPagar').click(); 1";
const texto = () => ev("q('#termTexto').textContent + ' | ' + q('#termEstado').textContent");

await send('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 2, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:4801/kiosko.html?cliente=gazpachos-boulevard&noimprimir' }); await w(1200);
await ev("localStorage.clear(); localStorage.setItem('kioskito:cliente','gazpachos-boulevard'); location.reload()"); await w(1800);

// 1. aprobado
await ev(hastaPagar); await ev("q('[data-pago=tarjeta]').click()"); await w(400);
prueba('tarjeta → pantalla de la terminal en modo automático', await pantalla() === 'terminal' && await ev("q('#terminal').classList.contains('auto')"));
prueba('sin teclado de PIN a la vista', await ev("getComputedStyle(q('#personal')).display") === 'none');
prueba('aviso de modo prueba', await ev("!q('#termPrueba').hidden"));
await w(1800);
prueba('espera la tarjeta con cuenta regresiva', /Esperando tu tarjeta · [23]:\d\d/.test(await texto()), await texto());
prueba('mientras espera NO se ven los botones de reintentar', await ev("getComputedStyle(q('#termAcc')).display") === 'none');
prueba('mientras espera solo un enlace discreto de Personal', await ev("getComputedStyle(q('#verPersonal')).display") !== 'none');
await foto('c1-esperando');
await simular('processed'); await w(2600);
prueba('aprobado → turno', await pantalla() === 'turno');
const p1 = await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos')).pop()");
prueba('pedido pagado con orden de Mercado Pago, marcado como prueba', p1.estado === 'pagado' && /^ORDSIM/.test(p1.cobro.orden) && p1.cobro.prueba === true, JSON.stringify(p1.cobro));
prueba('ticket dice PRUEBA (no finge un cobro)', await ev("q('#ticket').textContent.includes('PRUEBA · NO SE COBRÓ')"));
prueba('turno dice prueba', /Prueba/.test(await ev("q('#turnoAviso').textContent")));
await foto('c2-turno');

// 2. rechazado → intentar otra vez → aprobado
await ev("q('#otro').click()"); await ev(hastaPagar); await ev("q('[data-pago=tarjeta]').click()"); await w(1700);
await simular('failed'); await w(2000);
prueba('rechazado: dice el motivo y que no hubo cargo', /tu banco no autorizó.*No se hizo ningún cargo/.test(await texto()), await texto());
prueba('rechazado: ofrece intentar otra vez y pagar en barra', await ev("getComputedStyle(q('#termAcc')).display") !== 'none');
prueba('rechazado: sin enlace de Personal', await ev("getComputedStyle(q('#verPersonal')).display") === 'none');
await foto('c3-rechazado');
const n0 = await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos')).length");
await ev("q('#termOtra').click()"); await w(1700);
prueba('intentar otra vez manda un cobro nuevo', /Esperando tu tarjeta/.test(await texto()));
await simular('processed'); await w(2600);
prueba('segundo intento aprobado → un solo pedido', await pantalla() === 'turno' && await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos')).length") === n0 + 1);

// 3. cancelar desde la pantalla ("Otra forma de pago") con el cliente en la terminal
await ev("q('#otro').click()"); await ev(hastaPagar); await ev("q('[data-pago=tarjeta]').click()"); await w(1700);
await ev("q('#termAtras').click()"); await w(300);
prueba('otra forma de pago: primero cancela el cobro', /cancelando/i.test(await texto()), await texto());
await w(3500);
prueba('…y ya cancelado regresa a elegir pago', await pantalla() === 'pago');
await ev("q('#pagoBarra').click()"); await w(300);
prueba('después puede pagar en barra', await pantalla() === 'turno');

// 4. el kiosco se recarga a media compra y el cliente sí pagó → entrega el pedido
await ev("q('#otro').click()"); await ev(hastaPagar); await ev("q('[data-pago=tarjeta]').click()"); await w(1700);
const n1 = await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos')).length");
const ordenRecarga = await orden();
await send('Page.reload'); await w(800);
await fetch(`${API}/cobros/${ordenRecarga}/simular`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ estado: 'processed' }) });
await w(3500);
const p4 = await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos')).pop()");
prueba('recarga a media compra: el pago aprobado se convierte en pedido', await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos')).length") === n1 + 1 && p4.cobro.recuperado && p4.lineas.length === 1, JSON.stringify(p4.cobro));
prueba('…y muestra el turno', await pantalla() === 'turno');

// 5. "¿sigues ahí?" no interrumpe mientras paga en la terminal
await ev("q('#otro').click()"); await ev(hastaPagar); await ev("q('[data-pago=tarjeta]').click()"); await w(1700);
await ev("__kiosko.envejecer(60000)"); await w(2500);
prueba('no salta "¿sigues ahí?" durante el cobro', !(await ev("q('#alerta').classList.contains('on')")));
await simular('expired'); await w(2000);
prueba('expirado: se acabó el tiempo', /se acabó el tiempo/.test(await texto()));
await ev("q('#termBarra').click()"); await w(300);
prueba('expirado → pagar en barra', await pantalla() === 'turno' && await ev("JSON.parse(localStorage.getItem('kioskito:gazpachos-boulevard:pedidos')).pop().estado") === 'por cobrar');

// 6. panel: los de prueba no cuentan como venta
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1500, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:4801/panel.html' }); await w(1200);
await ev("const i=q('#pin'); i.value='1234'; i.dispatchEvent(new Event('input'))"); await w(400);
prueba('panel: avisa los pedidos de prueba que no cuentan', /de prueba no cuenta/.test(await ev("q('#heroNota').textContent")), await ev("q('#heroNota').textContent"));
prueba('panel: los marca como Prueba', await ev("qq('#ult .pill').some(p=>p.textContent.startsWith('Prueba'))"));
await foto('c4-panel');

// 7. sin servidor: vuelve al PIN del personal
srv.kill(); await w(500);
await send('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 2, mobile: false });
await send('Page.navigate', { url: 'http://localhost:4392/kiosko.html?cliente=gazpachos-boulevard&noimprimir' }); await w(2500);
await ev(hastaPagar); await ev("q('[data-pago=tarjeta]').click()"); await w(400);
prueba('sin servidor de cobro: teclado de PIN como antes', await pantalla() === 'terminal' && await ev("getComputedStyle(q('#personal')).display") !== 'none');

console.log(`\nCobro en el kiosco: ${ok} bien, ${mal} mal. Errores de consola: ${errores.filter(e => !/4801|ERR_CONNECTION_REFUSED|Failed to fetch/.test(e)).join(' | ') || 'ninguno'}`);
process.exit(mal ? 1 : 0);
