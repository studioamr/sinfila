// Pruebas del motor de ventas: node pruebas/motor.test.js
const assert = require('assert');
const cargar = f => { global.window = {}; delete require.cache[require.resolve(f)]; require(f); return window.KIOSKITO_CLIENTE; };
const M = require('../js/motor.js');
let ok = 0; const t = (n, f) => { try { f(); ok++; } catch (e) { console.log('MAL', n, '→', e.message); process.exitCode = 1; } };

// ---------- DEMO
const D = cargar('../clientes/demo/config.js');
t('combo sobre plato suelto', () => {
  const c = M.crearCarrito(D); c.agregar('principal');
  const s = c.sugerencias(); assert.equal(s[0].tipo, 'combo'); assert.equal(s[0].precio, 139 - 85);
  c.aceptar(s[0]); assert.equal(c.cuenta('principal'), 0); assert.equal(c.subtotal(), 139); assert.equal(c.ventaExtra(), 54);
  assert.ok(c.lineas[0].componentes.some(x => /Papas · Chica/.test(x)), 'la comanda dice qué trae');
  assert.ok(!c.sugerencias().find(x => x.id === 'refresco'), 'el combo ya trae bebida');
});
t('extra sugerido, regalo entra y sale', () => {
  const c = M.crearCarrito(D); c.agregar('doble', { cant: 2 });
  const ex = c.sugerencias().find(x => x.tipo === 'extra'); assert.equal(ex.precio, 30);
  c.aceptar(ex); assert.equal(c.subtotal(), 250); assert.equal(c.ventaExtra(), 30);
  assert.ok(c.lineas.some(l => l.regalo)); c.cambiar(c.lineas.find(l => l.id === 'doble').key, -1); assert.ok(!c.lineas.some(l => l.regalo));
});
t('el queso se conserva al pasar a combo', () => {
  const c = M.crearCarrito(D); c.agregar('principal', { extras: [D.extras.extra.opciones[0]] }); c.aceptar(c.sugerencias()[0]);
  assert.equal(c.subtotal(), 139 + 15); assert.equal(c.ventaExtra(), 54 + 15);
});
t('variante inválida no truena', () => { const c = M.crearCarrito(D); c.agregar('papas', { variante: 'xxx' }); assert.equal(c.subtotal(), 40); });
t('regalo inexistente no truena', () => { const c = M.crearCarrito({ ...D, umbral: { monto: 10, regalo: 'nada' } }); c.agregar('doble'); assert.equal(c.revisarUmbral().activo, false); });
t('umbral: vacío y cerca', () => {
  const c = M.crearCarrito(D); let u = c.revisarUmbral(); assert.ok(u.vacio && !u.cerca);
  c.agregar('doble'); c.agregar('agua'); u = c.revisarUmbral(); assert.equal(u.faltan, 55); assert.ok(u.cerca);
});

// ---------- GAZPACHOS: varios combos, sin bajar de calidad
const G = cargar('../clientes/gazpachos-boulevard/config.js');
t('gazpacho grande → NO ofrece el combo con mediano; ofrece Boulevard +$27', () => {
  const c = M.crearCarrito(G); c.agregar('gazpacho', { variante: 'grande' });
  const s = c.sugerencias()[0]; assert.equal(s.id, 'combo'); assert.equal(s.precio, 27);
});
t('gazpacho chico → el combo que más cubre', () => {
  const c = M.crearCarrito(G); c.agregar('gazpacho', { variante: 'chico' });
  const s = c.sugerencias()[0]; assert.equal(s.tipo, 'combo'); assert.ok(['combo', 'combo-antojo'].includes(s.id));
});
t('gazpacho + mango → Combo Antojo', () => {
  const c = M.crearCarrito(G); c.agregar('gazpacho', { variante: 'mediano' }); c.agregar('mango');
  const s = c.sugerencias()[0]; assert.equal(s.id, 'combo-antojo'); assert.equal(s.precio, 105 - 118);
  assert.ok(s.ahorro && /ahorra \$13/.test(s.titulo), 'si ya lo trae suelto, le ofrece el ahorro');
});
t('2 medianos + 2 aguas → ahorro y conserva el sabor', () => {
  const c = M.crearCarrito(G); c.agregar('gazpacho', { variante: 'mediano', cant: 2 }); c.agregar('agua', { variante: 'limon', cant: 2 });
  const s = c.sugerencias()[0]; assert.equal(s.id, 'combo-pareja'); assert.equal(s.precio, 185 - 206);
  c.aceptar(s); assert.equal(c.subtotal(), 185);
  const cl = c.lineas.find(l => l.id === 'combo-pareja'); assert.ok(cl.componentes.includes('2 Agua fresca · Limón'), cl.componentes.join(','));
});
t('combo elegido del menú con sabor', () => {
  const c = M.crearCarrito(G); c.agregar('combo-pareja', { elecciones: { agua: 'jamaica' } });
  assert.deepEqual(c.lineas[0].componentes, ['2 Gazpacho tradicional · Mediano', '2 Agua fresca · Jamaica']);
});
t('ofrecerAhorro:false lo apaga', () => {
  const c = M.crearCarrito({ ...G, ofrecerAhorro: false }); c.agregar('gazpacho', { variante: 'mediano' }); c.agregar('mango');
  assert.ok(!c.sugerencias().some(s => s.ahorro));
});

// ---------- EL INFIERNO: no cambiar filete por bistec
const I = cargar('../clientes/el-infierno/config.js');
t('2 tacos de filete → NO ofrece el paquete de bistec', () => {
  const c = M.crearCarrito(I); c.agregar('taco', { variante: 'filete', cant: 2 }); assert.ok(!c.sugerencias().some(s => s.tipo === 'combo'));
});
t('2 tacos de bistec → paquete +$43', () => {
  const c = M.crearCarrito(I); c.agregar('taco', { variante: 'bistec', cant: 2 });
  const s = c.sugerencias()[0]; assert.equal(s.id, 'paquete'); assert.equal(s.precio, 43);
  c.aceptar(s); assert.equal(c.subtotal(), 149); assert.equal(c.ventaExtra(), 43);
});
t('el acompañamiento caro no se ofrece en pedidos chicos', () => {
  const c = M.crearCarrito(I); c.agregar('quesadilla', { variante: 'sencilla' });
  assert.ok(!c.sugerencias().some(s => s.id === 'frijoles'), 'frijoles $73 > max(60, $39)');
});
t('orden aprendido: lo que más aceptan va primero', () => {
  const c = M.crearCarrito(I); c.agregar('taco', { variante: 'filete' });
  const stats = { 'producto:agua': { vistas: 20, aceptadas: 15 }, 'extra:queso': { vistas: 20, aceptadas: 0 } };
  const s = c.sugerencias({ stats }); assert.equal(s[0].id, 'agua');
});

// ---------- PANEL Y MEMORIA
t('métricas', () => {
  const m = M.metricas([{ ts: Date.now(), total: 180, extra: 30, segundos: 50, estado: 'pagado' }, { ts: Date.now(), total: 120, extra: 0, segundos: 70, estado: 'por cobrar', donde: 'llevar' }], { ticketBase: 100 });
  assert.equal(m.ticket, 150); assert.equal(m.tasaUpsell, .5); assert.equal(m.porCobrar, 1); assert.equal(m.montoPorCobrar, 120); assert.equal(m.paraLlevar, .5); assert.equal(Math.round(m.subida * 100), 50);
});
t('poda de pedidos viejos', () => {
  const viejo = { ts: Date.now() - 200 * 864e5 }, nuevo = { ts: Date.now() };
  assert.equal(M.podarPedidos([viejo, nuevo]).length, 1);
  assert.equal(M.podarPedidos(Array(20).fill(nuevo), { max: 5 }).length, 5);
});
t('más pedido por categoría', () => {
  const ps = Array(6).fill({ ts: Date.now(), lineas: [{ id: 'pastor', cant: 1 }, { id: 'agua', cant: 1 }] });
  const top = M.masPedidos(ps.map(p => ({ ...p, lineas: [{ id: 'gazpacho-mango', cant: 1 }] })), G);
  assert.ok(top.has('gazpacho-mango'));
});
console.log(`${ok} pruebas bien${process.exitCode ? ' (HAY FALLAS)' : ''}`);
