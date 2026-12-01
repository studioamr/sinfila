const assert=require('assert');global.window={};require('../clientes/demo/config.js');
const cfg=window.KIOSKITO_CLIENTE;const {crearCarrito,metricas}=require('../js/motor.js');
let c=crearCarrito(cfg);
c.agregar('principal');
let s=c.sugerencias();console.log(s.map(x=>x.tipo+' '+x.precio));
assert.equal(s[0].tipo,'combo');assert.equal(s[0].precio,139-85);
c.aceptar(s[0]);assert.equal(c.cuenta('principal'),0);assert.equal(c.subtotal(),139);assert.equal(c.ventaExtra(),54);
s=c.sugerencias();console.log(s.map(x=>x.tipo+' '+(x.id||'')));
assert.ok(!s.find(x=>x.id==='refresco'),'el combo ya trae bebida');
// extra sugerido
c=crearCarrito(cfg);c.agregar('doble',{cant:2});s=c.sugerencias();const ex=s.find(x=>x.tipo==='extra');
assert.equal(ex.precio,30);c.aceptar(ex);assert.equal(c.subtotal(),250);assert.equal(c.ventaExtra(),30);
// umbral: 250 >= 200 → regalo
assert.ok(c.lineas.some(l=>l.regalo));c.cambiar(c.lineas.find(l=>l.id==='doble').key,-1);assert.ok(!c.lineas.some(l=>l.regalo));
const m=metricas([{ts:Date.now(),total:180,extra:30,segundos:50},{ts:Date.now(),total:120,extra:0,segundos:70}],cfg);
assert.equal(m.ticket,150);assert.equal(m.tasaUpsell,.5);c=crearCarrito(cfg);c.agregar('principal',{extras:[cfg.extras.extra.opciones[0]]});s=c.sugerencias();c.aceptar(s[0]);
assert.equal(c.subtotal(),139+15,'el queso se conserva en el combo');assert.equal(c.ventaExtra(),54+15);
console.log('OK');
