// Kioskito · configuración de un restaurante.
// Este es el MENÚ DE EJEMPLO. Para un cliente nuevo: copia esta carpeta (clientes/<id>/),
// cambia nombre, colores, productos y fotos, y apunta kiosko.html a su config.js.
window.KIOSKITO_CLIENTE = {
  id: 'demo',
  nombre: 'Kioskito · Demo',
  marca: { corto: '', linea: 'KIOSKITO', lema: 'Pide aquí. Sin fila.' },
  tema: { fondo: '#f4f5f7', tinta: '#0f172a', acento: '#d7263d', suave: '#64748b', linea: '#e2e8f0', tarjeta: '#ffffff' },
  portada: null,              // foto de fondo de la portada (opcional)
  img: 'clientes/demo/img/',
  pinPersonal: '1234',        // el personal confirma el cobro en terminal
  ticketBase: 120,            // ticket promedio ANTES del kiosco (lo dice el dueño)
  sueldoCajero: 8000,         // lo que le cuesta la persona en caja al mes
  renta: 3500,         // plan contratado
  umbral: { monto: 200, regalo: 'galleta', texto: 'Galleta de regalo' },

  categorias: [
    { id: 'combo',  nombre: 'Combos' },
    { id: 'fuerte', nombre: 'Lo principal' },
    { id: 'lado',   nombre: 'Para acompañar' },
    { id: 'bebida', nombre: 'Bebidas' },
    { id: 'postre', nombre: 'Postres' },
  ],

  extras: {
    extra: { titulo: 'Hazlo especial', nota: 'La mayoría lo pide con queso extra', opciones: [
      { id: 'queso', nombre: 'Queso extra', precio: 15 },
      { id: 'tocino', nombre: 'Tocino', precio: 20 },
    ]},
  },
  // la sugerencia de extra que sale antes de pagar
  sugerirExtra: { grupo: 'extra', opcion: 'queso', titulo1: 'Ponle queso extra', tituloN: 'Ponle queso extra a tus {n}', texto: 'Fundido, al momento.' },

  productos: [
    { id: 'combo', cat: 'combo', nombre: 'Combo de la casa', precio: 139, vale: 165, dispara: 1,
      desc: 'Plato fuerte + papas + bebida.', foto: null, contiene: { principal: 1, papas: { n: 1, variante: 'chica' }, refresco: 1 } },

    { id: 'principal', cat: 'fuerte', nombre: 'Plato de la casa', precio: 85, etiqueta: 'El más pedido', extras: ['extra'],
      desc: 'Lo que hace famoso al lugar.', foto: null },
    { id: 'doble', cat: 'fuerte', nombre: 'Doble', precio: 110, extras: ['extra'],
      desc: 'Lo mismo, con el doble de todo.', foto: null },
    { id: 'ligero', cat: 'fuerte', nombre: 'Opción ligera', precio: 75,
      desc: 'Para quien quiere algo más chico.', foto: null },

    { id: 'papas', cat: 'lado', nombre: 'Papas', precio: 40, upsell: true,
      desc: 'Recién hechas.', foto: null,
      variantes: { titulo: 'Tamaño', opciones: [
        { id: 'chica', nombre: 'Chica', precio: 40 },
        { id: 'grande', nombre: 'Grande', precio: 52 },
      ]}},
    { id: 'ensalada', cat: 'lado', nombre: 'Ensalada', precio: 45, desc: 'Fresca, con aderezo de la casa.', foto: null },

    { id: 'refresco', cat: 'bebida', nombre: 'Refresco', precio: 30, upsell: true, etiqueta: 'Frío',
      desc: 'De lata o de vidrio.', foto: null,
      variantes: { titulo: 'Sabor', opciones: [
        { id: 'cola', nombre: 'Cola', precio: 30 },
        { id: 'naranja', nombre: 'Naranja', precio: 30 },
      ]}},
    { id: 'agua', cat: 'bebida', nombre: 'Agua fresca', precio: 35, desc: 'Del día.', foto: null },

    { id: 'galleta', cat: 'postre', nombre: 'Galleta', precio: 25, desc: 'Horneada aquí.', foto: null },
    { id: 'pay', cat: 'postre', nombre: 'Rebanada de pay', precio: 45, desc: 'Pregunta el sabor del día.', foto: null },
  ],
};
