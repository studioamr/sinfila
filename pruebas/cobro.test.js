// Pruebas del servidor de cobro contra un Mercado Pago de mentira que imita la API Orders de Point.
//   node pruebas/cobro.test.js
const http = require('http'), { spawn } = require('child_process'), path = require('path'), fs = require('fs'), os = require('os');

let ok = 0, mal = 0;
const prueba = (n, c, extra = '') => { c ? ok++ : mal++; console.log((c ? '  OK  ' : '  MAL ') + n + (extra && !c ? '  → ' + extra : '')); };
const espera = ms => new Promise(r => setTimeout(r, ms));

// ---------- Mercado Pago falso
const vistos = []; const ordenes = new Map(); let ocupadaPor = null, n = 0;
const mp = http.createServer((req, res) => {
  let s = ''; req.on('data', c => s += c); req.on('end', () => {
    const body = s ? JSON.parse(s) : null; vistos.push({ m: req.method, u: req.url, h: req.headers, body });
    const enviar = (c, d) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end(JSON.stringify(d)); };
    if (req.headers.authorization !== 'Bearer APP_USR-prueba') return enviar(401, { message: 'unauthorized' });
    let m;
    if (req.method === 'POST' && req.url === '/v1/orders') {
      if (ocupadaPor && ordenes.get(ocupadaPor).status === 'at_terminal') return enviar(409, { errors: [{ code: 'already_queued_order_on_terminal', message: 'The terminal already has an order waiting' }] });
      const id = 'ORD' + (++n).toString().padStart(6, '0');
      const o = { id, type: 'point', status: 'created', external_reference: body.external_reference, transactions: { payments: [{ id: 'PAY' + n, amount: body.transactions.payments[0].amount, status: 'created', status_detail: 'created' }] } };
      ordenes.set(id, o); ocupadaPor = id; return enviar(201, o);
    }
    if (req.method === 'GET' && (m = req.url.match(/^\/v1\/orders\/(\w+)$/))) return ordenes.has(m[1]) ? enviar(200, ordenes.get(m[1])) : enviar(404, { message: 'not found' });
    if (req.method === 'POST' && (m = req.url.match(/^\/v1\/orders\/(\w+)\/cancel$/))) {
      const o = ordenes.get(m[1]);
      if (o.status === 'created') { o.status = 'canceled'; o.transactions.payments[0].status_detail = 'canceled_by_api'; return enviar(200, o); }
      if (o.status === 'at_terminal') {
        if (req.headers['x-allow-cancelable-status'] !== 'at_terminal') return enviar(409, { errors: [{ code: 'cannot_cancel_order' }] });
        o.transactions.payments[0].status_detail = 'cancellation_requested';
        setTimeout(() => { o.status = 'canceled'; o.transactions.payments[0].status_detail = 'canceled_by_api'; }, 300);
        return enviar(202, o);
      }
      return enviar(409, { errors: [{ code: 'cannot_cancel_order' }] });
    }
    if (req.method === 'GET' && req.url.startsWith('/terminals/v1/list')) return enviar(200, { data: { terminals: [{ id: 'NEWLAND_N950__N950NCB801293324', operating_mode: 'PDV' }] } });
    enviar(404, {});
  });
});
const pon = (id, status, det) => { const o = ordenes.get(id); o.status = status; o.transactions.payments[0].status = status; o.transactions.payments[0].status_detail = det; };

(async () => {
  await new Promise(r => mp.listen(4899, '127.0.0.1', r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kioskito-cobro-'));
  for (const f of ['servidor.js', 'efectivo.js']) fs.copyFileSync(path.join(__dirname, '../cobro', f), path.join(dir, f));
  const arrancar = (envExtra, argv = []) => {
    const p = spawn(process.execPath, [path.join(dir, 'servidor.js'), ...argv], { env: { ...process.env, KIOSKITO_CARPETA: path.join(__dirname, '..'), ...envExtra }, stdio: ['ignore', 'pipe', 'pipe'] });
    p.salida = ''; p.stdout.on('data', d => p.salida += d); p.stderr.on('data', d => p.salida += d); return p;
  };
  const S = 'http://127.0.0.1:4898/api';
  const pide = async (ruta, opc = {}) => { const r = await fetch(S + ruta, { ...opc, headers: { 'content-type': 'application/json', ...(opc.headers || {}) } }); return { http: r.status, d: await r.json() }; };

  // ---------- modo Mercado Pago (real, contra el falso)
  let srv = arrancar({ KIOSKITO_PUERTO: 4898, MP_API_BASE: 'http://127.0.0.1:4899', MP_ACCESS_TOKEN: 'APP_USR-prueba', MP_TERMINAL_ID: 'NEWLAND_N950__N950NCB801293324' });
  await espera(700);
  let r = await pide('/salud');
  prueba('salud: modo mercadopago', r.d.ok && r.d.modo === 'mercadopago', JSON.stringify(r.d));
  prueba('salud: no expone el token ni el id completo', !JSON.stringify(r.d).includes('APP_USR') && !JSON.stringify(r.d).includes('N950NCB801293324'));

  r = await pide('/cobros', { method: 'POST', body: JSON.stringify({ monto: 115, referencia: 'gazpachos-abc1', descripcion: 'Gazpachos Boulevard' }) });
  const o1 = r.d.id; const env = vistos.find(v => v.u === '/v1/orders');
  prueba('crea la orden: estado enviado', r.http === 200 && r.d.estado === 'enviado', JSON.stringify(r.d));
  prueba('manda type point, monto como texto con 2 decimales', env.body.type === 'point' && env.body.transactions.payments[0].amount === '115.00');
  prueba('manda la terminal, referencia, expiración y sin ticket en la terminal', env.body.config.point.terminal_id === 'NEWLAND_N950__N950NCB801293324' && env.body.external_reference === 'gazpachos-abc1' && env.body.expiration_time === 'PT3M' && env.body.config.point.print_on_terminal === 'no_ticket');
  prueba('manda X-Idempotency-Key', env.h['x-idempotency-key'] === 'gazpachos-abc1');

  pon(o1, 'at_terminal', 'at_terminal');
  r = await pide('/cobros/' + o1); prueba('at_terminal → en_terminal', r.d.estado === 'en_terminal');
  pon(o1, 'processed', 'accredited');
  r = await pide('/cobros/' + o1); prueba('processed → aprobado con id de pago y monto', r.d.estado === 'aprobado' && r.d.pago === 'PAY1' && r.d.monto === 115, JSON.stringify(r.d));

  r = await pide('/cobros', { method: 'POST', body: JSON.stringify({ monto: 70, referencia: 'gazpachos-abc2' }) });
  const o2 = r.d.id; pon(o2, 'failed', 'rejected_by_issuer');
  r = await pide('/cobros/' + o2); prueba('failed → rechazado con motivo', r.d.estado === 'rechazado' && r.d.detalle === 'rejected_by_issuer');

  r = await pide('/cobros', { method: 'POST', body: JSON.stringify({ monto: 70, referencia: 'gazpachos-abc3' }) });
  const o3 = r.d.id; pon(o3, 'at_terminal', 'at_terminal');
  r = await pide('/cobros/' + o3 + '/cancelar', { method: 'POST' });
  const can = vistos.filter(v => v.u.endsWith('/cancel')).pop();
  prueba('cancelar en la terminal: manda x-allow-cancelable-status y queda "cancelando"', can.h['x-allow-cancelable-status'] === 'at_terminal' && r.d.estado === 'cancelando', JSON.stringify(r.d));
  await espera(400);
  r = await pide('/cobros/' + o3); prueba('…y luego queda cancelado', r.d.estado === 'cancelado');

  // terminal ocupada por una orden nuestra que quedó abierta (kiosco reiniciado)
  r = await pide('/cobros', { method: 'POST', body: JSON.stringify({ monto: 50, referencia: 'gazpachos-abc4' }) });
  const o4 = r.d.id; pon(o4, 'at_terminal', 'at_terminal');
  r = await pide('/cobros', { method: 'POST', body: JSON.stringify({ monto: 60, referencia: 'gazpachos-abc5' }) });
  prueba('terminal ocupada por una orden nuestra: la cancela y reintenta', r.http === 200 && r.d.estado === 'enviado' && ordenes.get(o4).transactions.payments[0].status_detail !== 'at_terminal', JSON.stringify(r.d));

  // pagado no se puede cancelar: regresa el estado real
  const o5 = r.d.id; await espera(400); pon(o5, 'processed', 'accredited');
  r = await pide('/cobros/' + o5 + '/cancelar', { method: 'POST' });
  prueba('cancelar algo ya pagado regresa "aprobado" (no se pierde el pago)', r.d.estado === 'aprobado', JSON.stringify(r.d));

  r = await pide('/cobros', { method: 'POST', body: JSON.stringify({ monto: -5, referencia: 'x' }) }); prueba('rechaza monto negativo', r.http === 400);
  r = await pide('/cobros', { method: 'POST', body: JSON.stringify({ monto: 10.555, referencia: 'x' }) }); prueba('rechaza más de 2 decimales', r.http === 400);
  r = await pide('/cobros', { method: 'POST', body: JSON.stringify({ monto: 10, referencia: 'a b/c' }) }); prueba('rechaza referencia rara', r.http === 400);
  r = await pide('/cobros', { method: 'POST', headers: { origin: 'https://sitio-malo.com' }, body: JSON.stringify({ monto: 10, referencia: 'x1' }) });
  prueba('rechaza cobros pedidos desde otro sitio web', r.http === 403);
  r = await pide('/cobros/' + o5 + '/simular', { method: 'POST', body: JSON.stringify({ estado: 'processed' }) });
  prueba('con cuenta real no se puede simular', r.http === 403);
  const log = fs.readFileSync(path.join(dir, 'cobros.log'), 'utf8');
  prueba('deja registro de cada cobro para cuadrar', log.includes('gazpachos-abc1') && log.includes('"evento":"aprobado"'));
  const k = await fetch('http://127.0.0.1:4898/kiosko.html'); prueba('sirve el kiosco desde el mismo servidor', k.status === 200 && (await k.text()).includes('COBRO_API'));
  prueba('no sirve archivos fuera de la carpeta', (await fetch('http://127.0.0.1:4898/%2e%2e/%2e%2e/etc/passwd')).status !== 200);
  srv.kill();

  // ---------- sin configurar: no finge cobros
  srv = arrancar({ KIOSKITO_PUERTO: 4898, MP_ACCESS_TOKEN: '', MP_TERMINAL_ID: '' }); await espera(600);
  r = await pide('/salud'); prueba('sin token: salud ok=false (el kiosco usa el PIN)', r.d.ok === false && r.d.modo === 'sin-configurar');
  r = await pide('/cobros', { method: 'POST', body: JSON.stringify({ monto: 10, referencia: 'x2' }) }); prueba('sin token: no crea cobros', r.http === 503);
  srv.kill();

  // ---------- simulado
  srv = arrancar({ KIOSKITO_PUERTO: 4898, KIOSKITO_SIMULAR_SEGUNDOS: '1' }, ['--simular']); await espera(600);
  r = await pide('/salud'); prueba('simulado: modo simulado', r.d.modo === 'simulado');
  r = await pide('/cobros', { method: 'POST', body: JSON.stringify({ monto: 99, referencia: 'sim-1' }) });
  const s1 = r.d.id; await espera(1500); r = await pide('/cobros/' + s1); prueba('simulado: pasa a en_terminal', r.d.estado === 'en_terminal', JSON.stringify(r.d));
  await espera(1200); r = await pide('/cobros/' + s1); prueba('simulado: aprueba solo', r.d.estado === 'aprobado');
  srv.kill();

  console.log(`\nCobro: ${ok} bien, ${mal} mal.`);
  mp.close(); fs.rmSync(dir, { recursive: true, force: true }); process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
