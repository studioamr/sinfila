#!/usr/bin/env node
'use strict';
// Kioskito · servidor del kiosco: cobro automático con la terminal Mercado Pago Point.
//
// Corre en el mini PC del kiosco y hace dos cosas:
//  1. Cobra. Guarda la clave de Mercado Pago (nunca llega al navegador), manda cada cobro a la
//     terminal Point Smart y le dice al kiosco si el banco lo aprobó.
//  2. Sirve el kiosco desde http://127.0.0.1:4801 con una copia local, para que abra aunque se
//     caiga el internet y para que el navegador hable con este servidor sin pedir permisos.
//
//   node servidor.js                 arranca con config.json
//   node servidor.js --simular       arranca con terminal y aceptador de efectivo de mentira (no cobra nada)
//   node servidor.js --simular-efectivo   solo el efectivo de mentira
//   node servidor.js terminales      lista las terminales de la cuenta de Mercado Pago
//   node servidor.js pdv <id>        deja una terminal en modo PDV (la controla el kiosco)
//
// Requiere Node 18 o más nuevo. Sin dependencias.

const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');

const DIR = __dirname;
const args = process.argv.slice(2);
function leerJSON(f, d = {}) {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') console.error(`No pude leer ${path.basename(f)}: ${e.message}`); return d; }
}
const cfg = {
  puerto: 4801,
  sitio: 'https://studioamr.github.io/sinfila/', // de dónde se baja el kiosco (y sus cambios)
  carpeta: null,                                  // o servirlo desde una carpeta local
  apiBase: 'https://api.mercadopago.com',
  expiracion: 'PT3M',          // tiempo que tiene el cliente para pagar en la terminal
  ticketEnTerminal: 'no_ticket', // el kiosco imprime su propio ticket
  simularSegundos: 6,          // modo simulado: a los cuántos segundos "aprueba" (0 = solo a mano)
  ...leerJSON(path.join(DIR, 'config.json')),
};
const env = process.env;
if (env.MP_ACCESS_TOKEN) cfg.accessToken = env.MP_ACCESS_TOKEN;
if (env.MP_TERMINAL_ID) cfg.terminalId = env.MP_TERMINAL_ID;
if (env.MP_API_BASE) cfg.apiBase = env.MP_API_BASE;
if (env.KIOSKITO_PUERTO) cfg.puerto = Number(env.KIOSKITO_PUERTO);
if (env.KIOSKITO_CARPETA) cfg.carpeta = env.KIOSKITO_CARPETA;
if (env.KIOSKITO_SIMULAR_SEGUNDOS) cfg.simularSegundos = Number(env.KIOSKITO_SIMULAR_SEGUNDOS);
const vacio = v => !v || /PEGA|AQUI|AQUÍ|xxxx/i.test(String(v));
const SIMULAR = args.includes('--simular') || cfg.simular === true;
const MODO = SIMULAR ? 'simulado'
  : vacio(cfg.accessToken) || vacio(cfg.terminalId) ? 'sin-configurar'
  : /SBX/.test(cfg.terminalId) || /^TEST-/.test(cfg.accessToken) ? 'prueba-mp' // cuenta o terminal de prueba: no mueve dinero
  : 'mercadopago';

// ---------- registro (para cuadrar con Mercado Pago al final del día)
const LOG = path.join(DIR, 'cobros.log');
function anotar(o) { try { fs.appendFileSync(LOG, JSON.stringify({ ts: new Date().toISOString(), ...o }) + '\n'); } catch {} }
const ESTADO = path.join(DIR, 'estado.json');
let estado = leerJSON(ESTADO, {});
function guardarEstado() { try { fs.writeFileSync(ESTADO, JSON.stringify(estado)); } catch {} }

// ---------- Mercado Pago (API Orders para Point)
function falla(http, codigo, mensaje) { return Object.assign(new Error(mensaje || codigo), { http, codigo }); }
async function mp(metodo, ruta, cuerpo, extra = {}) {
  let r;
  try {
    r = await fetch(cfg.apiBase + ruta, {
      method: metodo, signal: AbortSignal.timeout(12000),
      headers: { authorization: 'Bearer ' + cfg.accessToken, 'content-type': 'application/json', ...extra },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch (e) { throw falla(503, 'sin_internet', 'No hay conexión con Mercado Pago'); }
  const texto = await r.text(); let datos = {};
  try { datos = texto ? JSON.parse(texto) : {}; } catch {}
  if (!r.ok) {
    const e = falla(r.status, codigoMP(datos) || 'mp_' + r.status, datos.message || datos.error || 'Mercado Pago respondió ' + r.status);
    e.datos = datos; throw e;
  }
  return { http: r.status, datos };
}
const codigoMP = d => (d && (d.errors && d.errors[0] && d.errors[0].code)) || d.code || d.error || '';

// Lo que el kiosco necesita saber, en palabras simples.
//   enviado · en_terminal · cancelando · aprobado · rechazado · expirado · cancelado · devuelto
function normalizar(o) {
  const p = (o.transactions && o.transactions.payments && o.transactions.payments[0]) || {};
  const det = p.status_detail || o.status_detail || '';
  const st = o.status;
  const estado = st === 'processed' ? 'aprobado'
    : st === 'created' ? 'enviado'
    : st === 'at_terminal' || st === 'action_required' ? (det === 'cancellation_requested' ? 'cancelando' : 'en_terminal')
    : st === 'failed' ? 'rechazado'
    : st === 'expired' ? 'expirado'
    : st === 'canceled' ? 'cancelado'
    : st === 'refunded' ? 'devuelto'
    : 'desconocido';
  return { id: o.id, estado, detalle: det, pago: p.id || null, monto: p.amount != null ? Number(p.amount) : null, referencia: o.external_reference || null, modo: MODO };
}

async function crearCobro({ monto, referencia, descripcion }) {
  const n = Number(monto);
  if (!(n > 0 && n <= 100000) || Math.abs(Math.round(n * 100) - n * 100) > 1e-6) throw falla(400, 'monto_invalido', 'Monto inválido');
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(String(referencia || ''))) throw falla(400, 'referencia_invalida', 'Referencia inválida');
  if (MODO === 'sin-configurar') throw falla(503, 'sin_configurar', 'Falta la clave de Mercado Pago o la terminal en config.json');
  if (SIMULAR) return sim.crear(n, referencia);
  const cuerpo = {
    type: 'point', external_reference: referencia, expiration_time: cfg.expiracion,
    description: String(descripcion || 'Pedido').slice(0, 150),
    transactions: { payments: [{ amount: n.toFixed(2) }] },
    config: { point: { terminal_id: cfg.terminalId, print_on_terminal: cfg.ticketEnTerminal } },
  };
  let r;
  try { r = await mp('POST', '/v1/orders', cuerpo, { 'x-idempotency-key': referencia }); }
  catch (e) {
    // 409: la terminal tiene otro cobro esperando (p. ej. el kiosco se reinició a media compra).
    // Si ese cobro lo mandamos nosotros, lo cancelamos y reintentamos una vez.
    if (e.http === 409 && !/idempotency/i.test(e.codigo) && estado.ultimaOrden) {
      anotar({ evento: 'terminal_ocupada', cancelo: estado.ultimaOrden });
      await cancelarCobro(estado.ultimaOrden).catch(() => {});
      await new Promise(ok => setTimeout(ok, 1500));
      r = await mp('POST', '/v1/orders', cuerpo, { 'x-idempotency-key': referencia + '-2' })
        .catch(e2 => { throw e2.http === 409 ? falla(409, 'terminal_ocupada', 'La terminal tiene otro cobro abierto') : e2; });
    } else if (e.http === 409 && !/idempotency/i.test(e.codigo)) throw falla(409, 'terminal_ocupada', 'La terminal tiene otro cobro abierto');
    else throw e;
  }
  const o = normalizar(r.datos);
  estado.ultimaOrden = o.id; guardarEstado();
  anotar({ evento: 'cobro', referencia, orden: o.id, monto: n, modo: MODO });
  return o;
}
async function consultar(id) {
  if (SIMULAR) return sim.consultar(id);
  const o = normalizar((await mp('GET', '/v1/orders/' + encodeURIComponent(id))).datos);
  if (['aprobado', 'rechazado', 'expirado', 'cancelado'].includes(o.estado) && estado.ultimaOrden === id) {
    anotar({ evento: o.estado, orden: id, pago: o.pago, detalle: o.detalle, monto: o.monto });
    delete estado.ultimaOrden; guardarEstado();
  }
  return o;
}
async function cancelarCobro(id) {
  if (SIMULAR) return sim.cancelar(id);
  try {
    // si el cliente ya está frente a la terminal, Mercado Pago lo cancela en segundo plano (202)
    const r = await mp('POST', `/v1/orders/${encodeURIComponent(id)}/cancel`, null,
      { 'x-idempotency-key': 'cancel-' + id, 'x-allow-cancelable-status': 'at_terminal' });
    const o = r.datos && r.datos.status ? normalizar(r.datos) : await consultar(id);
    if (r.http === 202 && o.estado === 'en_terminal') o.estado = 'cancelando';
    anotar({ evento: 'cancelar', orden: id, resultado: o.estado });
    return o;
  } catch (e) {
    if (e.http === 409) return consultar(id); // ya no se puede cancelar: ya pagó, ya expiró o ya se canceló
    throw e;
  }
}
async function simularEvento(id, status) {
  if (MODO === 'mercadopago') throw falla(403, 'solo_pruebas', 'Solo en modo de prueba');
  if (SIMULAR) return sim.evento(id, status);
  await mp('POST', `/v1/orders/${encodeURIComponent(id)}/events`, { status });
  return consultar(id);
}

// ---------- terminal de mentira (modo --simular): se comporta como la API de Mercado Pago
const sim = {
  ordenes: new Map(),
  crear(n, ref) {
    for (const o of this.ordenes.values()) if (['created', 'at_terminal'].includes(o.status)) {
      if (o.external_reference === ref) return normalizar(o);
      throw falla(409, 'terminal_ocupada', 'La terminal tiene otro cobro abierto');
    }
    const id = 'ORDSIM' + crypto.randomBytes(6).toString('hex').toUpperCase();
    const o = { id, external_reference: ref, status: 'created', t: Date.now(),
      transactions: { payments: [{ id: 'PAYSIM' + crypto.randomBytes(4).toString('hex').toUpperCase(), amount: n.toFixed(2), status: 'created', status_detail: 'created' }] } };
    this.ordenes.set(id, o); anotar({ evento: 'cobro', referencia: ref, orden: id, monto: n, modo: MODO });
    return normalizar(o);
  },
  avanzar(o) {
    const p = o.transactions.payments[0], t = Date.now() - o.t;
    if (o.status === 'created' && t > 1200) { o.status = 'at_terminal'; p.status = p.status_detail = 'at_terminal'; o.tTerminal = Date.now(); }
    if (o.cancelarEn && Date.now() > o.cancelarEn && o.status === 'at_terminal') this.poner(o, 'canceled', 'canceled_by_api');
    if (o.status === 'at_terminal' && !o.cancelarEn && cfg.simularSegundos > 0 && Date.now() - o.tTerminal > cfg.simularSegundos * 1000) this.poner(o, 'processed', 'accredited');
  },
  poner(o, status, det) {
    const p = o.transactions.payments[0];
    o.status = status; p.status = status === 'processed' ? 'processed' : status; p.status_detail = det; delete o.cancelarEn;
  },
  buscar(id) { const o = this.ordenes.get(id); if (!o) throw falla(404, 'no_existe', 'No existe ese cobro'); this.avanzar(o); return o; },
  consultar(id) { return normalizar(this.buscar(id)); },
  cancelar(id) {
    const o = this.buscar(id);
    if (o.status === 'created') this.poner(o, 'canceled', 'canceled_by_api');
    else if (o.status === 'at_terminal' && !o.cancelarEn) { o.cancelarEn = Date.now() + 1500; o.transactions.payments[0].status_detail = 'cancellation_requested'; }
    return normalizar(o);
  },
  evento(id, status) {
    const o = this.buscar(id);
    const det = { processed: 'accredited', failed: 'rejected_by_issuer', expired: 'expired', canceled: 'canceled_on_terminal', at_terminal: 'at_terminal' }[status];
    if (!det) throw falla(400, 'estado_invalido', 'Estado inválido');
    if (status === 'at_terminal') { o.status = 'at_terminal'; o.tTerminal = Date.now(); o.transactions.payments[0].status_detail = 'at_terminal'; }
    else this.poner(o, status, det);
    return normalizar(o);
  },
};

// ---------- efectivo (billetero + monedero por Arduino; ver efectivo.js)
const { crearEfectivo } = require('./efectivo');
const efectivo = crearEfectivo({ cfg: cfg.efectivo || {}, dir: DIR, anotar, simular: SIMULAR || args.includes('--simular-efectivo') || (cfg.efectivo && cfg.efectivo.simular === true) });

// ---------- copia local del kiosco (sirve aunque no haya internet)
const COPIA = path.join(DIR, 'copia');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf' };
function rutaSegura(base, rel) {
  const f = path.resolve(base, rel);
  return f === path.resolve(base) || f.startsWith(path.resolve(base) + path.sep) ? f : null;
}
async function bajar(rel) {
  const r = await fetch(cfg.sitio + rel, { signal: AbortSignal.timeout(4000), cache: 'no-store' });
  if (!r.ok) return { http: r.status };
  const buf = Buffer.from(await r.arrayBuffer()), f = rutaSegura(COPIA, rel);
  if (f) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', buf); fs.renameSync(f + '.tmp', f); }
  return { http: 200, buf };
}
async function servirArchivo(res, url) {
  let rel;
  try { rel = decodeURIComponent(url.pathname).replace(/^\/+/, ''); } catch { return responder(res, 400, { error: 'ruta_invalida' }); }
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  if (rel === 'index.html') { res.writeHead(302, { location: '/kiosko.html' + url.search }); return res.end(); }
  const tipo = TIPOS[path.extname(rel).toLowerCase()] || 'application/octet-stream';
  const enviar = buf => { res.writeHead(200, { 'content-type': tipo, 'cache-control': 'no-cache' }); res.end(buf); };
  if (cfg.carpeta) {
    const f = rutaSegura(cfg.carpeta, rel);
    if (!f) return responder(res, 400, { error: 'ruta_invalida' });
    return fs.readFile(f, (e, buf) => e ? responder(res, 404, { error: 'no_existe' }) : enviar(buf));
  }
  if (!rutaSegura(COPIA, rel)) return responder(res, 400, { error: 'ruta_invalida' });
  try { const r = await bajar(rel); if (r.buf) return enviar(r.buf); if (r.http === 404) return responder(res, 404, { error: 'no_existe' }); } catch {}
  fs.readFile(rutaSegura(COPIA, rel), (e, buf) => e ? responder(res, 503, { error: 'sin_copia', mensaje: 'Sin internet y sin copia local de ' + rel }) : enviar(buf));
}
// al arrancar baja todo lo que el kiosco necesita, para que la primera vez sin internet también abra
async function precargar() {
  if (cfg.carpeta) return;
  try {
    const r = await bajar('sw.js'); if (!r.buf) return;
    const lista = vm.runInNewContext(r.buf.toString('utf8') + '\n;BASE', { self: { addEventListener() {} } }, { timeout: 500 });
    let ok = 0;
    for (const rel of lista) { try { if ((await bajar(rel)).buf) ok++; } catch {} }
    console.log(`  Copia local al día: ${ok + 1} archivos`);
  } catch (e) { console.log('  Sin internet al arrancar: uso la copia local que ya había'); }
}

// ---------- HTTP
const ORIGENES = cfg.origenes || ['https://studioamr.github.io'];
const origenOk = o => !o || ORIGENES.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
function responder(res, http, datos, extra = {}) {
  res.writeHead(http, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra });
  res.end(JSON.stringify(datos));
}
function leerCuerpo(req) {
  return new Promise((ok, mal) => {
    let s = ''; req.on('data', c => { s += c; if (s.length > 1e5) { mal(falla(413, 'muy_grande')); req.destroy(); } });
    req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch { mal(falla(400, 'json_invalido')); } });
  });
}
const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const origen = req.headers.origin;
  const cors = origen && origenOk(origen) ? { 'access-control-allow-origin': origen, vary: 'Origin' } : {};
  if (req.method === 'OPTIONS') {
    return responder(res, origenOk(origen) ? 204 : 403, {}, { ...cors, 'access-control-allow-methods': 'GET, POST',
      'access-control-allow-headers': 'content-type', 'access-control-allow-private-network': 'true', 'access-control-max-age': '600' });
  }
  if (!url.pathname.startsWith('/api/')) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return responder(res, 405, { error: 'metodo' });
    return servirArchivo(res, url);
  }
  if (!origenOk(origen)) return responder(res, 403, { error: 'origen_no_permitido' });
  const partes = url.pathname.split('/').filter(Boolean).slice(1); // ['cobros', id, accion]
  try {
    let d;
    const E = partes[0] === 'efectivo';
    if (req.method === 'GET' && partes[0] === 'salud') d = { ok: MODO !== 'sin-configurar', modo: MODO, terminal: cfg.terminalId ? String(cfg.terminalId).replace(/^(.*?)(.{4})$/, '…$2') : null, efectivo: efectivo.salud(), version: 2 };
    else if (E && req.method === 'GET' && partes.length === 1) d = efectivo.salud();
    else if (E && req.method === 'POST' && partes[1] === 'sesiones' && partes.length === 2) d = efectivo.abrir(await leerCuerpo(req));
    else if (E && req.method === 'GET' && partes[1] === 'sesiones' && partes.length === 3) d = efectivo.consultar(partes[2]);
    else if (E && req.method === 'POST' && partes[1] === 'sesiones' && partes[3] === 'cancelar') d = efectivo.cancelar(partes[2]);
    else if (E && req.method === 'POST' && partes[1] === 'simular') d = efectivo.simularPieza((await leerCuerpo(req)).valor);
    else if (E && req.method === 'GET' && partes[1] === 'caja') d = efectivo.estadoCaja();
    else if (E && req.method === 'POST' && partes[1] === 'caja' && partes[2] === 'corte') d = efectivo.corte();
    else if (req.method === 'POST' && partes[0] === 'cobros' && partes.length === 1) d = await crearCobro(await leerCuerpo(req));
    else if (req.method === 'GET' && partes[0] === 'cobros' && partes.length === 2) d = await consultar(partes[1]);
    else if (req.method === 'POST' && partes[0] === 'cobros' && partes[2] === 'cancelar') d = await cancelarCobro(partes[1]);
    else if (req.method === 'POST' && partes[0] === 'cobros' && partes[2] === 'simular') d = await simularEvento(partes[1], (await leerCuerpo(req)).estado);
    else return responder(res, 404, { error: 'no_existe' }, cors);
    responder(res, 200, d, cors);
  } catch (e) {
    if (!e.http || e.http >= 500) console.error('  ', e.codigo || '', e.message);
    responder(res, e.http && e.http < 600 ? e.http : 500, { error: e.codigo || 'error', mensaje: e.message }, cors);
  }
});

// ---------- línea de comandos para configurar la terminal
async function comando() {
  if (vacio(cfg.accessToken)) { console.log('Primero pega tu Access Token de Mercado Pago en config.json (ver COBRO-AUTOMATICO.md).'); process.exit(1); }
  if (args[0] === 'terminales') {
    const { datos } = await mp('GET', '/terminals/v1/list?limit=50');
    const ts = (datos.data && datos.data.terminals) || [];
    if (!ts.length) console.log('No hay terminales en esta cuenta. Vincula la Point Smart desde la app de Mercado Pago.');
    for (const t of ts) console.log(`${t.id}\n   modo: ${t.operating_mode}   tienda: ${t.store_id || '-'}   caja: ${t.pos_id || '-'}\n`);
    console.log('Copia el id de tu terminal a "terminalId" en config.json y si su modo no es PDV corre:  node servidor.js pdv <id>');
  } else if (args[0] === 'pdv') {
    if (!args[1]) { console.log('Uso: node servidor.js pdv <id de la terminal>'); process.exit(1); }
    const { datos } = await mp('PATCH', '/terminals/v1/setup', { terminals: [{ id: args[1], operating_mode: 'PDV' }] });
    console.log('Listo. Reinicia la terminal para que tome el modo PDV.', JSON.stringify(datos));
  }
}

if (require.main !== module) { /* usado como módulo en pruebas */ }
else if (args[0] === 'terminales' || args[0] === 'pdv') comando().catch(e => { console.error('Error:', e.message, e.datos ? JSON.stringify(e.datos) : ''); process.exit(1); });
else {
  servidor.listen(cfg.puerto, '127.0.0.1', () => {
    const txt = { simulado: 'SIMULADO (terminal de mentira, no cobra nada)', 'prueba-mp': 'PRUEBA de Mercado Pago (no mueve dinero)', mercadopago: 'MERCADO PAGO · cobro real', 'sin-configurar': 'SIN CONFIGURAR (el personal confirma con PIN)' }[MODO];
    const ef = { simulado: 'SIMULADO (aceptador de mentira)', serial: 'billetero y monedero en ' + (cfg.efectivo && cfg.efectivo.puerto), apagado: 'sin aceptador (se paga en barra)' }[efectivo.modo];
    console.log(`\n  Kioskito · servidor del kiosco\n  Kiosco:   http://127.0.0.1:${cfg.puerto}/kiosko.html\n  Tarjeta:  ${txt}\n  Efectivo: ${ef}\n`);
    precargar();
  });
  servidor.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `El puerto ${cfg.puerto} ya está en uso (¿ya está corriendo otro servidor del kiosco?)` : e.message); process.exit(1); });
}
module.exports = { normalizar };
