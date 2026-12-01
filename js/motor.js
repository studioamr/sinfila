// Kioskito · motor del carrito y de las sugerencias de venta. Sin DOM: corre igual en el kiosco y en node (pruebas).
(function (raiz) {
  'use strict';

  const dinero = n => '$' + Math.round(n).toLocaleString('es-MX');
  const llaveSug = s => s.tipo === 'combo' ? 'combo:' + s.id : s.tipo + ':' + (s.id || '');

  // Un combo declara lo que trae como { producto: n } o { producto: { n, variante } }.
  // La variante fija el tamaño/carne que trae el combo (ej. gazpacho grande, tacos de bistec).
  function componentes(combo) {
    return Object.entries(combo.contiene || {}).map(([id, v]) => typeof v === 'number' ? { id, n: v, variante: null } : { id, n: v.n || 1, variante: v.variante || null });
  }

  function crearCarrito(cfg) {
    const prod = Object.fromEntries(cfg.productos.map(p => [p.id, p]));
    let lineas = [];
    let seq = 0;

    const opcion = (p, varId) => p && p.variantes && varId ? p.variantes.opciones.find(o => o.id === varId) : null;
    const precioBase = (p, varId) => { const o = opcion(p, varId); return o ? o.precio : p.precio; };
    const sumaExtras = l => l.extras.reduce((a, e) => a + e.precio, 0);

    // Texto de lo que trae un combo, para el resumen y para la comanda de cocina.
    function describirCombo(combo, elecciones = {}) {
      return componentes(combo).map(c => {
        const p = prod[c.id]; if (!p) return null;
        const o = opcion(p, c.variante || elecciones[c.id]);
        return `${c.n} ${p.nombre}${o ? ' · ' + o.nombre : ''}`;
      }).filter(Boolean);
    }

    function agregar(id, { cant = 1, variante = null, extras = [], origen = 'menu', delta = null, elecciones = null } = {}) {
      const p = prod[id];
      if (!p) throw new Error('producto desconocido: ' + id);
      if (variante && !opcion(p, variante)) variante = null;
      const unit = precioBase(p, variante) + extras.reduce((s, e) => s + e.precio, 0);
      const elec = p.contiene ? (elecciones || {}) : null;
      const firma = [id, variante, extras.map(e => e.id).sort().join('+'), origen, elec ? JSON.stringify(elec) : ''].join('|');
      const ya = lineas.find(l => l.firma === firma);
      if (ya) { ya.cant += cant; return ya; }
      const l = {
        key: ++seq, firma, id, nombre: p.nombre, unit, cant, origen,
        varId: variante, variante: variante ? opcion(p, variante).nombre : null,
        extras: extras.map(e => ({ id: e.id, nombre: e.nombre, precio: e.precio })),
        regalo: origen === 'umbral',
        delta, // en upgrades: cuánto subió el ticket por esta línea
        elecciones: elec,
        componentes: p.contiene ? describirCombo(p, elec) : null,
      };
      lineas.push(l);
      return l;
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

    // Lo que el kiosco agregó por su cuenta (sugerencias aceptadas + extras + upgrades): la cifra del panel.
    function ventaExtra() {
      let s = 0;
      for (const l of lineas) {
        if (l.regalo) continue;
        if (l.origen === 'upsell') s += (l.delta != null ? l.delta + sumaExtras(l) : l.unit) * l.cant;
        if (l.origen === 'menu') s += sumaExtras(l) * l.cant;
      }
      return s;
    }

    // Regalo por monto: entra y sale solo según el subtotal.
    function revisarUmbral() {
      const u = cfg.umbral;
      if (!u || !u.monto || !prod[u.regalo]) return { activo: false };
      const tiene = lineas.some(l => l.regalo);
      const st = subtotal();
      if (st >= u.monto && !tiene) agregar(u.regalo, { origen: 'umbral' });
      if (st < u.monto && tiene) lineas = lineas.filter(l => !l.regalo);
      const faltan = Math.max(0, u.monto - st);
      return { activo: true, monto: u.monto, faltan, texto: u.texto, logrado: st >= u.monto, vacio: st === 0, cerca: faltan > 0 && faltan <= u.monto * 0.4 };
    }

    // Una línea cuenta para un combo si es el mismo producto y NO es mejor que lo que trae el combo
    // (nunca cambiamos un filete por un bistec, ni un gazpacho grande por uno mediano).
    function coincide(l, c) {
      if (l.id !== c.id || l.regalo || l.origen === 'umbral') return false;
      if (!c.variante) return true;
      const p = prod[c.id];
      return precioBase(p, l.varId) <= precioBase(p, c.variante);
    }

    // Qué líneas sueltas reemplazaría el combo, cuánto valían y qué sabores eligió el cliente.
    function evaluarCombo(combo) {
      let valor = 0, base = 0;
      const plan = [], elecciones = {};
      componentes(combo).forEach((c, i) => {
        let falta = c.n;
        for (const l of lineas.filter(x => coincide(x, c))) {
          if (!falta) break;
          const usa = Math.min(falta, l.cant);
          valor += (l.unit - sumaExtras(l)) * usa;
          plan.push({ key: l.key, usa });
          if (!c.variante && l.varId && !elecciones[c.id]) elecciones[c.id] = l.varId; // conserva el sabor
          if (i === 0) base += usa;
          falta -= usa;
        }
      });
      return { valor, plan, base, elecciones };
    }

    // De todos los combos, el que más le conviene al cliente con lo que ya lleva.
    function mejorCombo() {
      let mejor = null;
      for (const combo of cfg.productos.filter(p => p.contiene && !cuenta(p.id))) {
        const e = evaluarCombo(combo);
        if (e.base < (combo.dispara || 1)) continue;
        const dif = combo.precio - e.valor;
        const tope = cfg.topeCombo || Math.max(90, Math.round(combo.precio * 0.6));
        // dif < 0: lo que lleva suelto cuesta MÁS que el combo → se le ofrece el ahorro (genera confianza)
        if (dif === 0 || dif > tope || (dif < 0 && cfg.ofrecerAhorro === false)) continue;
        const cobertura = e.valor / combo.precio;
        if (!mejor || cobertura > mejor.cobertura + 1e-9 || (Math.abs(cobertura - mejor.cobertura) < 1e-9 && dif < mejor.dif)) mejor = { combo, dif, cobertura, ...e };
      }
      return mejor;
    }

    // Sugerencias antes de pagar. Con estadísticas (lo que ya aceptaron otros clientes en este kiosco)
    // se ordenan por lo que más deja: precio × probabilidad de que lo acepten.
    function sugerencias({ stats = null, max = 3 } = {}) {
      const out = [];
      const st = subtotal();
      // una categoría está cubierta si viene suelta o dentro de un combo
      const tieneCat = c => lineas.some(l => !l.regalo && (prod[l.id].cat === c ||
        componentes(prod[l.id]).some(k => prod[k.id] && prod[k.id].cat === c)));

      const m = mejorCombo();
      if (m) out.push({
        tipo: 'combo', id: m.combo.id, precio: m.dif, ahorro: m.dif < 0,
        titulo: m.dif < 0 ? `Cámbialo a ${m.combo.nombre} y ahorra ${dinero(-m.dif)}` : `Por ${dinero(m.dif)} más, que sea ${m.combo.nombre}`,
        texto: m.combo.desc + (m.combo.vale ? ` Vale ${dinero(m.combo.vale)} suelto.` : ''),
        foto: m.combo.foto,
      });

      const SX = cfg.sugerirExtra;
      const op = SX && cfg.extras && cfg.extras[SX.grupo] && cfg.extras[SX.grupo].opciones.find(o => o.id === SX.opcion);
      if (op) {
        const nSin = lineas.filter(l => !l.regalo && (prod[l.id].extras || []).includes(SX.grupo) && !l.extras.some(e => e.id === op.id)).reduce((s, l) => s + l.cant, 0);
        if (nSin > 0) out.push({
          tipo: 'extra', id: op.id, precio: op.precio * nSin,
          titulo: (nSin === 1 ? SX.titulo1 : SX.tituloN).replace('{n}', nSin),
          texto: `${SX.texto} ${op.precio ? dinero(op.precio) + ' por pieza.' : 'Sin costo.'}`, foto: SX.foto || null,
        });
      }

      if (!tieneCat('bebida')) {
        const b = cfg.productos.find(p => p.cat === 'bebida' && p.upsell && !cuenta(p.id));
        if (b) out.push({ tipo: 'producto', id: b.id, variante: b.variantes ? b.variantes.opciones[0].id : null, precio: precioBase(b, b.variantes && b.variantes.opciones[0].id),
          titulo: `¿Y para tomar? ${b.nombre}`, texto: b.desc, foto: b.foto, variantes: b.variantes || null });
      }

      // acompañamiento: el primero marcado para sugerir cuya categoría no esté en el pedido
      // y que no cueste más que lo que ya lleva (no se ofrece algo de $135 a quien pidió $35)
      const lado = cfg.productos.find(p => p.upsell && p.cat !== 'bebida' && !p.contiene && !tieneCat(p.cat) && precioBase(p, p.variantes && p.variantes.opciones[0].id) <= Math.max(60, st));
      if (lado) out.push({ tipo: 'producto', id: lado.id, variante: lado.variantes ? lado.variantes.opciones[0].id : null, precio: precioBase(lado, lado.variantes && lado.variantes.opciones[0].id),
        titulo: `Para picar: ${lado.nombre}`, texto: lado.desc, foto: lado.foto, variantes: lado.variantes || null });

      if (stats) {
        const tasa = s => { const k = stats[llaveSug(s)] || {}; return ((k.aceptadas || 0) + 1) / ((k.vistas || 0) + 3); };
        out.forEach((s, i) => { s.tasa = tasa(s); s.orden = i; });
        const valor = s => s.ahorro ? Infinity : s.precio * s.tasa;
        out.sort((a, b) => valor(b) - valor(a) || a.orden - b.orden);
      }
      return out.slice(0, max);
    }

    function aceptar(s, variante) {
      if (s.tipo === 'producto') agregar(s.id, { variante: variante || s.variante, origen: 'upsell' });
      if (s.tipo === 'extra') {
        const SX = cfg.sugerirExtra;
        const op = cfg.extras[SX.grupo].opciones.find(o => o.id === SX.opcion);
        const objetivo = lineas.filter(l => !l.regalo && (prod[l.id].extras || []).includes(SX.grupo) && !l.extras.some(e => e.id === op.id));
        for (const l of objetivo) {
          lineas = lineas.filter(x => x !== l);
          agregar(l.id, { cant: l.cant, variante: l.varId, extras: [...l.extras, op], origen: l.origen, delta: l.delta });
        }
      }
      if (s.tipo === 'combo') {
        const combo = prod[s.id];
        const e = evaluarCombo(combo);
        const conservar = []; // los extras que ya había pedido (ej. queso) pasan al combo, no se pierden
        for (const { key, usa } of e.plan) {
          const l = lineas.find(x => x.key === key);
          for (let i = 0; i < usa; i++) conservar.push(...l.extras);
          cambiar(key, -usa);
        }
        agregar(combo.id, { origen: 'upsell', delta: s.precio, extras: conservar, elecciones: e.elecciones });
      }
      revisarUmbral();
    }

    function vaciar() { lineas = []; }

    return {
      get lineas() { return lineas; },
      agregar(id, o) { agregar(id, o); return revisarUmbral(); },
      cambiar(k, d) { cambiar(k, d); return revisarUmbral(); },
      subtotal, piezas, cuenta, ventaExtra, sugerencias, aceptar, vaciar, revisarUmbral, mejorCombo, describirCombo,
    };
  }

  // Métricas del panel del dueño a partir de los pedidos guardados en el kiosco.
  function metricas(pedidos, cfg, dias = 30) {
    const desde = Date.now() - dias * 864e5;
    const ps = pedidos.filter(p => p.ts >= desde && p.estado !== 'cancelado');
    const n = ps.length;
    const venta = ps.reduce((s, p) => s + p.total, 0);
    const extra = ps.reduce((s, p) => s + (p.extra || 0), 0);
    const ticket = n ? venta / n : 0;
    const conUpsell = ps.filter(p => (p.extra || 0) > 0).length;
    const seg = ps.filter(p => p.segundos > 0 && p.segundos < 1800).map(p => p.segundos);
    const diasActivos = new Set(ps.map(p => new Date(p.ts).toDateString())).size || 1;
    const porHora = Array(24).fill(0);
    ps.forEach(p => { porHora[new Date(p.ts).getHours()] += p.total; });
    const porCobrar = ps.filter(p => p.estado === 'por cobrar');
    return {
      pedidos: n, venta, extra, ticket,
      subida: cfg.ticketBase && n ? (ticket - cfg.ticketBase) / cfg.ticketBase : 0,
      tasaUpsell: n ? conUpsell / n : 0,
      tiempoMedio: seg.length ? seg.reduce((a, b) => a + b, 0) / seg.length : 0,
      diasActivos, porHora,
      porCobrar: porCobrar.length, montoPorCobrar: porCobrar.reduce((s, p) => s + p.total, 0),
      paraLlevar: n ? ps.filter(p => p.donde === 'llevar').length / n : 0,
      extraMes: extra / diasActivos * 30, // proyección a 30 días con el ritmo de los días que lleva encendido
    };
  }

  // Lo más vendido de cada categoría (para la etiqueta automática "Más pedido").
  function masPedidos(pedidos, cfg, { dias = 30, minimo = 5 } = {}) {
    const desde = Date.now() - dias * 864e5, cuenta = {};
    for (const p of pedidos) if (p.ts >= desde) for (const l of p.lineas || []) if (!l.regalo) cuenta[l.id] = (cuenta[l.id] || 0) + l.cant;
    const top = new Set();
    for (const c of cfg.categorias) {
      const ps = cfg.productos.filter(p => p.cat === c.id && (cuenta[p.id] || 0) >= minimo).sort((a, b) => cuenta[b.id] - cuenta[a.id]);
      if (ps.length > 1 || (ps.length === 1 && cfg.productos.filter(p => p.cat === c.id).length > 1)) top.add(ps[0].id);
    }
    return top;
  }

  // Para que la memoria del equipo nunca se llene: se quedan los últimos 120 días (máx. 15,000 pedidos).
  function podarPedidos(ps, { dias = 120, max = 15000 } = {}) {
    const desde = Date.now() - dias * 864e5;
    const r = ps.filter(p => p.ts >= desde);
    return r.length > max ? r.slice(r.length - max) : r;
  }

  const api = { crearCarrito, metricas, masPedidos, podarPedidos, componentes, llaveSug, dinero };
  if (typeof module !== 'undefined') module.exports = api; else raiz.KioskitoMotor = api;
})(typeof window !== 'undefined' ? window : globalThis);
