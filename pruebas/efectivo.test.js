// Pruebas del módulo de efectivo con un Arduino de mentira.   node pruebas/efectivo.test.js
const fs = require('fs'), os = require('os'), path = require('path');
const { crearEfectivo } = require('../cobro/efectivo');
let ok = 0, mal = 0;
const prueba = (n, c, extra = '') => { c ? ok++ : mal++; console.log((c ? '  OK  ' : '  MAL ') + n + (extra && !c ? '  → ' + extra : '')); };
const lanza = (f, codigo) => { try { f(); return false; } catch (e) { return e.codigo === codigo; } };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kioskito-ef-'));
const log = []; const enviados = [];
const driver = { enviar: c => enviados.push(c) };
let ef = crearEfectivo({ dir, anotar: o => log.push(o), driver });

prueba('sin señal del Arduino no se puede abrir una compra', lanza(() => ef.abrir({ monto: 45, referencia: 'a1' }), 'efectivo_desconectado'));
prueba('salud: no ok mientras no responde', ef.salud().ok === false);
ef.linea('HOLA KIOSKITO 1');
prueba('al conectar le dice que NO acepte', enviados.at(-1) === 'D');
prueba('salud: ok con billetes y monedas', ef.salud().ok && ef.salud().billetes.includes(500) && ef.salud().monedas.includes(10));

let s = ef.abrir({ monto: 45, referencia: 'gaz-1' });
prueba('abrir: enciende el aceptador', enviados.at(-1) === 'E' && s.estado === 'abierta' && s.faltan === 45);
ef.linea('B20');
s = ef.consultar(s.id); prueba('billete de $20: faltan $25', s.insertado === 20 && s.faltan === 25);
ef.linea('M5'); ef.linea('M10');
s = ef.consultar(s.id); prueba('monedas: faltan $10', s.faltan === 10 && s.piezas === 3);
ef.linea('B50');
s = ef.consultar(s.id);
prueba('se pasa: completa con $85 y cambio de $40', s.estado === 'completa' && s.insertado === 85 && s.cambio === 40, JSON.stringify(s));
prueba('al completar apaga el aceptador', enviados.at(-1) === 'D');
prueba('cancelar algo ya pagado no lo cancela', ef.cancelar(s.id).estado === 'completa');
ef.linea('B20');
prueba('billete que entra después queda como "sin pedido"', ef.estadoCaja().sinPedido === 20 && ef.consultar(s.id).tarde === 20);
prueba('la caja cuenta todo lo que entró', ef.estadoCaja().enCaja === 105);

s = ef.abrir({ monto: 100, referencia: 'gaz-2' });
prueba('abrir dos veces la misma compra no duplica', ef.abrir({ monto: 100, referencia: 'gaz-2' }).id === s.id);
ef.linea('B50');
prueba('otra compra con dinero adentro no deja abrir una nueva', lanza(() => ef.abrir({ monto: 30, referencia: 'gaz-3' }), 'sesion_con_dinero'));
prueba('el corte espera a que termine la compra con dinero', lanza(() => ef.corte(), 'sesion_con_dinero'));
s = ef.cancelar(s.id);
prueba('cancelar con dinero: devolver $50 y apaga', s.estado === 'cancelada' && s.devolver === 50 && enviados.at(-1) === 'D');
prueba('queda anotada la devolución', log.some(l => l.evento === 'efectivo_cancela' && l.devolver === 50));

const s4 = ef.abrir({ monto: 30, referencia: 'gaz-4' });
const s5 = ef.abrir({ monto: 60, referencia: 'gaz-5' });
prueba('compra vacía se reemplaza por la nueva', ef.consultar(s4.id).estado === 'cancelada' && ef.consultar(s5.id).estado === 'abierta');
ef.cancelar(s5.id);

ef.linea('B37');
prueba('valor raro se cuenta y se anota', ef.estadoCaja().enCaja === 192 && log.some(l => l.evento === 'efectivo_valor_raro'));
prueba('montos inválidos se rechazan', lanza(() => ef.abrir({ monto: -1, referencia: 'x' }), 'monto_invalido') && lanza(() => ef.abrir({ monto: 10, referencia: 'a b' }), 'referencia_invalida'));
prueba('solo se simula en modo simulado', lanza(() => ef.simularPieza(20), 'solo_pruebas'));

// la caja sobrevive a un reinicio del servidor
ef = crearEfectivo({ dir, anotar: () => {}, driver: { enviar() {} } });
prueba('la caja se conserva al reiniciar', ef.estadoCaja().enCaja === 192 && ef.estadoCaja().sinPedido === 57);
const c = ef.corte();
prueba('corte: retira lo que había y deja la caja en cero', c.retirado === 192 && ef.estadoCaja().enCaja === 0 && ef.estadoCaja().ultimoCorte.retirado === 192);

// simulado
const sim = crearEfectivo({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'kioskito-ef-')), simular: true });
prueba('simulado: con el aceptador apagado rechaza la pieza', sim.simularPieza(20).rechazado === true);
const ss = sim.abrir({ monto: 25, referencia: 's1' });
prueba('simulado: no acepta billetes que no existen', sim.simularPieza(30).rechazado === true);
sim.simularPieza(20); sim.simularPieza(5);
prueba('simulado: pago exacto sin cambio', sim.consultar(ss.id).estado === 'completa' && sim.consultar(ss.id).cambio === 0);

const apagado = crearEfectivo({ dir });
prueba('sin puerto configurado: apagado (se paga en barra)', apagado.modo === 'apagado' && !apagado.salud().ok && lanza(() => apagado.abrir({ monto: 1, referencia: 'z' }), 'sin_efectivo'));

console.log(`\nEfectivo: ${ok} bien, ${mal} mal.`);
fs.rmSync(dir, { recursive: true, force: true });
process.exit(mal ? 1 : 0);
