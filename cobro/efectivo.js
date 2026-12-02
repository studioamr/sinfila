'use strict';
// Kioskito · efectivo: billetero + monedero conectados a un Arduino por USB.
//
// El Arduino (cobro/arduino/kioskito-efectivo.ino) cuenta los pulsos de los aceptadores y manda
// una línea por cada pieza:  B100  (billete de $100)   M5  (moneda de $5)
// y obedece:  E (aceptar)  D (no aceptar)  ? (¿estás vivo? → OK)
//
// Aquí se lleva la sesión de cada pedido (cuánto metió, cuánto falta, el cambio) y la caja
// (cuánto dinero hay dentro del kiosco desde el último corte). Sin dependencias: el puerto serie se
// abre con PowerShell en Windows y con stty en Mac/Linux.

const { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), crypto = require('crypto');

function falla(http, codigo, mensaje) { return Object.assign(new Error(mensaje || codigo), { http, codigo }); }

// ---------- puerto serie
function abrirSerie(puerto, velocidad, alLinea, alEstado) {
  let proc = null, escribir = () => {}, vivo = false, cerrado = false;
  const conectar = () => {
    if (cerrado) return;
    let resto = '';
    const recibir = d => { resto += d; let i; while ((i = resto.indexOf('\n')) >= 0) { const l = resto.slice(0, i).trim(); resto = resto.slice(i + 1); if (l) alLinea(l); } };
    try {
      if (process.platform === 'win32') {
        if (!/^COM\d{1,3}$/i.test(puerto)) throw new Error('Puerto inválido: ' + puerto);
        const ps = `$p = New-Object System.IO.Ports.SerialPort '${puerto}', ${Number(velocidad)}
$p.NewLine = "\`n"; $p.ReadTimeout = 150; $p.DtrEnable = $true; $p.Open()
[Console]::Out.WriteLine('PUERTO_ABIERTO'); [Console]::Out.Flush()
$in = [Console]::In; $t = $in.ReadLineAsync()
while ($true) {
  try { $l = $p.ReadLine(); [Console]::Out.WriteLine($l.Trim()); [Console]::Out.Flush() } catch [System.TimeoutException] {}
  if ($t.IsCompleted) { if ($t.Result -eq $null) { break }; $p.WriteLine($t.Result); $t = $in.ReadLineAsync() }
}
$p.Close()`;
        proc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
        proc.stdout.setEncoding('utf8'); proc.stdout.on('data', recibir);
        proc.stderr.on('data', d => alEstado(false, String(d).trim().split('\n')[0]));
        proc.on('exit', () => { vivo = false; alEstado(false, 'El puerto se cerró'); setTimeout(conectar, 5000); });
        escribir = s => { try { proc.stdin.write(s + '\n'); } catch {} };
      } else {
        if (!/^\/dev\/[\w.-]+$/.test(puerto)) throw new Error('Puerto inválido: ' + puerto);
        execFileSync('stty', [process.platform === 'darwin' ? '-f' : '-F', puerto, String(velocidad), 'raw', '-echo', '-hupcl']);
        const lee = fs.createReadStream(puerto, { encoding: 'utf8' }), esc = fs.createWriteStream(puerto);
        lee.on('data', recibir); lee.on('error', e => { alEstado(false, e.message); setTimeout(conectar, 5000); });
        escribir = s => esc.write(s + '\n');
        proc = { kill() { lee.destroy(); esc.destroy(); } };
        alLinea('PUERTO_ABIERTO');
      }
    } catch (e) { alEstado(false, e.message); setTimeout(conectar, 5000); }
  };
  conectar();
  return { enviar: s => escribir(s), cerrar() { cerrado = true; if (proc) proc.kill(); }, get vivo() { return vivo; }, set vivo(v) { vivo = v; } };
}

// ---------- efectivo
function crearEfectivo({ cfg = {}, dir, anotar = () => {}, simular = false, driver = null }) {
  const conf = { billetes: [20, 50, 100, 200, 500], monedas: [1, 2, 5, 10], velocidad: 9600, inactividad: 10 * 60000, ...cfg };
  const modo = simular ? 'simulado' : driver ? 'prueba' : conf.puerto ? 'serial' : 'apagado';
  const ARCH = path.join(dir, 'caja.json');
  let caja = { enCaja: 0, sinPedido: 0, piezas: 0, desde: new Date().toISOString() };
  try { caja = { ...caja, ...JSON.parse(fs.readFileSync(ARCH, 'utf8')) }; } catch {}
  const guardarCaja = () => { try { fs.writeFileSync(ARCH + '.tmp', JSON.stringify(caja)); fs.renameSync(ARCH + '.tmp', ARCH); } catch {} };
  let sesion = null, ultimaRespuesta = 0, detalleError = '', aceptando = false;
  const sesiones = new Map(); // las últimas, para consultar cómo terminaron

  // lo que llega del Arduino
  function linea(l) {
    ultimaRespuesta = Date.now();
    if (l === 'PUERTO_ABIERTO' || /^HOLA/.test(l)) { detalleError = ''; enviar(sesion && sesion.estado === 'abierta' ? 'E' : 'D'); return; }
    const m = /^([BM])(\d{1,4})$/.exec(l);
    if (m) return recibir(Number(m[2]), m[1] === 'B' ? 'billete' : 'moneda');
    if (/^ERR/.test(l)) { detalleError = l; anotar({ evento: 'efectivo_error', detalle: l }); }
  }
  function recibir(valor, tipo) {
    const validos = tipo === 'billete' ? conf.billetes : conf.monedas;
    if (!validos.includes(valor)) anotar({ evento: 'efectivo_valor_raro', valor, tipo }); // se cuenta igual: el dinero ya está adentro
    caja.enCaja += valor; caja.piezas++;
    if (sesion && sesion.estado === 'abierta') {
      sesion.insertado += valor; sesion.piezas.push({ valor, tipo, ts: Date.now() }); sesion.ultimo = Date.now();
      if (sesion.insertado >= sesion.monto) {
        sesion.estado = 'completa'; sesion.cambio = sesion.insertado - sesion.monto; sesion.fin = Date.now();
        enviar('D'); aceptando = false;
        anotar({ evento: 'efectivo_pagado', referencia: sesion.ref, sesion: sesion.id, monto: sesion.monto, recibido: sesion.insertado, cambio: sesion.cambio });
      }
    } else {
      // llegó dinero sin pedido abierto (p. ej. un billete que entró justo después de completar)
      caja.sinPedido += valor;
      if (sesion) sesion.tarde = (sesion.tarde || 0) + valor;
      anotar({ evento: 'efectivo_sin_pedido', valor, tipo, sesion: sesion && sesion.id });
    }
    guardarCaja();
  }

  const serie = modo === 'serial' ? abrirSerie(conf.puerto, conf.velocidad, linea, (ok, det) => { if (!ok) detalleError = det || 'Sin conexión con el Arduino'; }) : null;
  const drv = driver || serie;
  function enviar(c) { if (c === 'E' || c === 'D') aceptando = c === 'E'; if (drv) drv.enviar(c); }
  if (drv) {
    if (driver) driver.alLinea = linea;
    setInterval(() => enviar('?'), 4000).unref();
    setTimeout(() => enviar('D'), 300).unref(); // al arrancar, nada entra hasta que haya un pedido
  }
  // seguridad: si una sesión se queda abierta sin que nadie meta nada, deja de aceptar
  setInterval(() => {
    if (sesion && sesion.estado === 'abierta' && Date.now() - sesion.ultimo > conf.inactividad) cancelar(sesion.id, 'inactividad');
  }, 15000).unref();

  const conectado = () => modo === 'simulado' || (Date.now() - ultimaRespuesta < 12000);
  function vista(s) {
    if (!s) return null;
    return { id: s.id, referencia: s.ref, estado: s.estado, monto: s.monto, insertado: s.insertado, faltan: Math.max(0, s.monto - s.insertado),
      cambio: s.cambio || 0, devolver: s.estado === 'cancelada' ? s.insertado : 0, tarde: s.tarde || 0, piezas: s.piezas.length, conectado: conectado(), modo };
  }
  function salud() {
    return { ok: modo !== 'apagado' && conectado(), modo, billetes: conf.billetes, monedas: conf.monedas, ...(detalleError && modo !== 'simulado' ? { detalle: detalleError } : {}) };
  }
  function abrir({ monto, referencia }) {
    const n = Number(monto);
    if (modo === 'apagado') throw falla(503, 'sin_efectivo', 'No hay aceptador de efectivo configurado');
    if (!conectado()) throw falla(503, 'efectivo_desconectado', 'El aceptador de efectivo no responde');
    if (!(n > 0 && n <= 20000) || !Number.isInteger(n * 100)) throw falla(400, 'monto_invalido', 'Monto inválido');
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(String(referencia || ''))) throw falla(400, 'referencia_invalida', 'Referencia inválida');
    if (sesion && sesion.estado === 'abierta') {
      if (sesion.ref === referencia) return vista(sesion);
      if (sesion.insertado > 0) throw falla(409, 'sesion_con_dinero', 'Hay otra compra con dinero adentro');
      cancelar(sesion.id, 'reemplazada');
    }
    sesion = { id: 'EF' + crypto.randomBytes(5).toString('hex').toUpperCase(), ref: referencia, monto: n, insertado: 0, piezas: [], estado: 'abierta', t0: Date.now(), ultimo: Date.now() };
    sesiones.set(sesion.id, sesion); if (sesiones.size > 50) sesiones.delete(sesiones.keys().next().value);
    enviar('E');
    anotar({ evento: 'efectivo_abre', referencia, sesion: sesion.id, monto: n });
    return vista(sesion);
  }
  function buscar(id) { const s = sesiones.get(id); if (!s) throw falla(404, 'no_existe', 'No existe esa compra en efectivo'); return s; }
  function consultar(id) { return vista(buscar(id)); }
  function cancelar(id, motivo = 'cliente') {
    const s = buscar(id);
    if (s.estado !== 'abierta') return vista(s); // ya completa: el pago cuenta
    s.estado = 'cancelada'; s.fin = Date.now();
    if (sesion === s) { enviar('D'); }
    anotar({ evento: 'efectivo_cancela', referencia: s.ref, sesion: s.id, devolver: s.insertado, motivo });
    return vista(s);
  }
  function simularPieza(valor) {
    if (modo !== 'simulado') throw falla(403, 'solo_pruebas', 'Solo en modo simulado');
    const v = Number(valor);
    if (!aceptando) return { rechazado: true, motivo: 'El aceptador está apagado (no hay compra abierta)' };
    if (conf.billetes.includes(v)) recibir(v, 'billete'); else if (conf.monedas.includes(v)) recibir(v, 'moneda');
    else return { rechazado: true, motivo: 'No acepta piezas de $' + v };
    return { ok: true, sesion: vista(sesion) };
  }
  function estadoCaja() { return { ...caja, aceptando, sesionAbierta: !!(sesion && sesion.estado === 'abierta') }; }
  function corte() {
    if (sesion && sesion.estado === 'abierta' && sesion.insertado > 0) throw falla(409, 'sesion_con_dinero', 'Espera a que termine la compra en curso');
    const retirado = caja.enCaja;
    anotar({ evento: 'efectivo_corte', retirado, sinPedido: caja.sinPedido, desde: caja.desde });
    caja = { enCaja: 0, sinPedido: 0, piezas: 0, desde: new Date().toISOString(), ultimoCorte: { ts: new Date().toISOString(), retirado } };
    guardarCaja();
    return { retirado, caja: estadoCaja() };
  }
  return { modo, salud, abrir, consultar, cancelar, simularPieza, estadoCaja, corte, linea };
}

module.exports = { crearEfectivo };
