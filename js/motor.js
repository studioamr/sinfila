// Kioskito · motor del carrito y de upsell. Sin DOM: corre igual en el kiosco y en node (pruebas).
(function (raiz) {
  'use strict';

  const dinero = n => '$' + Math.round(n).toLocaleString('es-MX');

  function crearCarrito(cfg) {
    const prod = Object.fromEntries(cfg.productos.map(p => [p.id, p]));
    let lineas = [];
    let seq = 0;

    function precioUnit(p, variante, extras) {
      let base = p.precio;
      if (variante && p.variantes) base = p.variantes.opciones.find(o => o.id === variante).precio;
      return base + (extras || []).reduce((s, e) => s + e.precio, 0);
    }

    function agregar(id, { cant = 1, variante = null, extras = [], origen = 'menu', delta = null } = {}) {
      const p = prod[id];
      if (!p) throw new Error('producto desconocido: ' + id);
      const unit = precioUnit(p, variante, extras);
      const firma = [id, variante, extras.map(e => e.id).sort().join('+'), origen].join('|');
      const ya = lineas.find(l => l.firma === firma);
      if (ya) ya.cant += cant;
      else lineas.push({
        key: ++seq, firma, id, nombre: p.nombre, unit, cant, origen,
        variante: variante && p.variantes ? p.variantes.opciones.find(o => o.id === variante).nombre : null,
        extras: extras.map(e => ({ id: e.id, nombre: e.nombre, precio: e.precio })),
        regalo: origen === 'umbral',
        delta, // para upgrades: cuánto subió el ticket por esta línea
      });
    }

    function cambiar(key, d) {
      const l = lineas.find(x => x.key === key);
      if (!l) return;
      l.cant += d;
      if (l.cant <= 0) lineas = lineas.filter(x => x !== l);
    }

    const cuenta = id => lineas.filter(l => l.id === id && !l.regalo).reduce((s, l) => s + l.cant, 0);
    const subtotal = () => lineas.reduce((s, l) => s + (l.regalo ? 0 : l.unit * l.cant), 0);
    const piezas = () => lineas.reduce((s, l) => s + l.cant, 0);

    // Lo que el kiosco agregó por su cuenta (upsell + extras + upgrades): la cifra que se le enseña al dueño.
    function ventaExtra() {
      let s = 0;
      for (const l of lineas) {
        if (l.regalo) continue;
        if (l.origen === 'upsell') s += (l.delta != null ? l.delta + l.extras.reduce((a, e) => a + e.precio, 0) : l.unit) * l.cant;
        if (l.origen === 'menu') s += l.extras.reduce((a, e) => a + e.precio, 0) * l.cant;
      }
      return s;
    }

    // Regalo por umbral: entra y sale solo según el subtotal.
    function revisarUmbral() {
      const u = cfg.umbral;
      if (!u) return { activo: false };
      const tiene = lineas.some(l => l.regalo);
      const st = subtotal();
      if (st >= u.monto && !tiene) agregar(u.regalo, { origen: 'umbral' });
      if (st < u.monto && tiene) lineas = lineas.filter(l => !l.regalo);
      return { activo: true, monto: u.monto, faltan: Math.max(0, u.monto - st), texto: u.texto, logrado: st >= u.monto };
    }

    // Quita del carrito las piezas sueltas que ya vienen en un combo y regresa cuánto valían.
    function valorReemplazable(combo) {
      let valor = 0;
      const plan = [];
      for (const [id, n] of Object.entries(combo.contiene)) {
        let falta = n;
        for (const l of lineas.filter(x => x.id === id && !x.regalo && x.origen !== 'umbral')) {
          if (!falta) break;
          const usa = Math.min(falta, l.cant);
          const sinExtras = l.unit - l.extras.reduce((a, e) => a + e.precio, 0);
          valor += sinExtras * usa;
          plan.push({ key: l.key, usa });
          falta -= usa;
        }
      }
      return { valor, plan };
    }

    // Sugerencias antes de pagar: máximo 3, de mayor a menor impacto.
    function sugerencias() {
      const out = [];
      // una categoría cuenta como cubierta si viene suelta o dentro de un combo (La Madrugada ya trae agua)
      const tieneCat = c => lineas.some(l => !l.regalo && (prod[l.id].cat === c ||
        Object.keys(prod[l.id].contiene || {}).some(id => prod[id] && prod[id].cat === c)));

      const combo = cfg.productos.find(p => p.contiene);
      if (combo && !cuenta(combo.id)) {
        const base = Object.keys(combo.contiene)[0];
        if (cuenta(base) >= (combo.dispara || 1)) {
          const { valor } = valorReemplazable(combo);
          const dif = combo.precio - valor;
          if (dif > 0 && dif <= 90) out.push({
            tipo: 'combo', id: combo.id, precio: dif,
            titulo: `Por ${dinero(dif)} más, que sea ${combo.nombre}`,
            texto: combo.desc + (combo.vale ? ` Vale ${dinero(combo.vale)} suelto.` : ''),
            foto: combo.foto,
          });
        }
      }

      // extra sugerido (ej. "agrégale queso"): cada restaurante lo define en cfg.sugerirExtra
      const SX = cfg.sugerirExtra;
      if (SX) {
        const op = cfg.extras[SX.grupo].opciones.find(o => o.id === SX.opcion);
        const nSin = lineas.filter(l => !l.regalo && (prod[l.id].extras || []).includes(SX.grupo) && !l.extras.some(e => e.id === op.id)).reduce((s, l) => s + l.cant, 0);
        if (nSin > 0) out.push({
          tipo: 'extra', precio: op.precio * nSin,
          titulo: (nSin === 1 ? SX.titulo1 : SX.tituloN).replace('{n}', nSin),
          texto: `${SX.texto} ${dinero(op.precio)} por pieza.`, foto: SX.foto || null,
        });
      }

      if (!tieneCat('bebida')) {
        const b = cfg.productos.find(p => p.cat === 'bebida' && p.upsell);
        if (b) out.push({ tipo: 'producto', id: b.id, variante: b.variantes ? b.variantes.opciones[0].id : null, precio: b.precio,
          titulo: `¿Y para tomar? ${b.nombre}`, texto: b.desc, foto: b.foto, variantes: b.variantes || null });
      }

      // acompañamiento: el primer producto marcado upsell que no sea bebida, si su categoría no está en el carrito
      const m0 = cfg.productos.find(p => p.upsell && p.cat !== 'bebida');
      if (m0 && !tieneCat(m0.cat)) {
        const m = m0;
        if (m) out.push({ tipo: 'producto', id: m.id, precio: m.precio, titulo: `Para picar: ${m.nombre}`, texto: m.desc, foto: m.foto });
      }

      return out.slice(0, 3);
    }

    function aceptar(s, variante) {
      if (s.tipo === 'producto') agregar(s.id, { variante: variante || s.variante, origen: 'upsell' });
      if (s.tipo === 'extra') {
        const SX = cfg.sugerirExtra;
        const op = cfg.extras[SX.grupo].opciones.find(o => o.id === SX.opcion);
        const objetivo = lineas.filter(l => !l.regalo && (prod[l.id].extras || []).includes(SX.grupo) && !l.extras.some(e => e.id === op.id));
        for (const l of objetivo) {
          lineas = lineas.filter(x => x !== l);
          agregar(l.id, { cant: l.cant, extras: [...l.extras, op], origen: l.origen }); // el extra cuenta como venta extra
        }
      }
      if (s.tipo === 'combo') {
        const combo = prod[s.id];
        const { plan } = valorReemplazable(combo);
        // los extras que el cliente ya había pedido (ej. queso) se pasan al combo, no se pierden
        const conservar = [];
        for (const { key, usa } of plan) {
          const l = lineas.find(x => x.key === key);
          for (let i = 0; i < usa; i++) conservar.push(...l.extras);
          cambiar(key, -usa);
        }
        agregar(combo.id, { origen: 'upsell', delta: s.precio, extras: conservar });
      }
      revisarUmbral();
    }

    function vaciar() { lineas = []; }

    return {
      get lineas() { return lineas; },
      agregar(id, o) { agregar(id, o); return revisarUmbral(); },
      cambiar(k, d) { cambiar(k, d); return revisarUmbral(); },
      subtotal, piezas, cuenta, ventaExtra, sugerencias, aceptar, vaciar, revisarUmbral,
    };
  }

  // Métricas para el panel del dueño a partir de los pedidos guardados.
  function metricas(pedidos, cfg, dias = 30) {
    const desde = Date.now() - dias * 864e5;
    const ps = pedidos.filter(p => p.ts >= desde && p.estado !== 'cancelado');
    const n = ps.length;
    const venta = ps.reduce((s, p) => s + p.total, 0);
    const extra = ps.reduce((s, p) => s + (p.extra || 0), 0);
    const ticket = n ? venta / n : 0;
    const conUpsell = ps.filter(p => (p.extra || 0) > 0).length;
    const seg = ps.filter(p => p.segundos).map(p => p.segundos);
    const diasActivos = new Set(ps.map(p => new Date(p.ts).toDateString())).size || 1;
    return {
      pedidos: n, venta, extra, ticket,
      subida: cfg.ticketBase && n ? (ticket - cfg.ticketBase) / cfg.ticketBase : 0,
      tasaUpsell: n ? conUpsell / n : 0,
      tiempoMedio: seg.length ? seg.reduce((a, b) => a + b, 0) / seg.length : 0,
      diasActivos,
      // proyección a 30 días de lo que el kiosco agrega + lo que ahorra en caja, contra lo que cuesta
      extraMes: extra / diasActivos * 30,
    };
  }

  const api = { crearCarrito, metricas, dinero };
  if (typeof module !== 'undefined') module.exports = api; else raiz.KioskitoMotor = api;
})(typeof window !== 'undefined' ? window : globalThis);
