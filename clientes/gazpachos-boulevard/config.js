// Kioskito · configuración de Gazpachos Boulevard (DEMO para enseñarle al dueño).
// Menú y precios de ejemplo: precios de referencia de otra gazpachería de Morelia. Validar con el dueño.
window.KIOSKITO_CLIENTE = {
  id: 'gazpachos-boulevard',
  nombre: 'Gazpachos Boulevard',
  marca: { corto: '', linea: 'GAZPACHOS BOULEVARD', lema: 'El gazpacho de Morelia.' },
  tema: { fondo: '#ece8dc', tinta: '#17376f', acento: '#244a98', acento2: '#e4332a', resalta: '#efee32', suave: '#5d6f93', linea: '#c9ccd2', tarjeta: '#f6f3ea' },
  portada: 'clientes/gazpachos-boulevard/img/portada.jpg',
  img: 'clientes/gazpachos-boulevard/img/',
  pinPersonal: '1234',
  ticketBase: 70,
  sueldoCajero: 8000,
  renta: 3490,
  umbral: { monto: 160, regalo: 'jicama', texto: 'Vaso de jícama de regalo' },

  categorias: [
    { id: 'combo',    nombre: 'Combos' },
    { id: 'gazpacho', nombre: 'Gazpachos' },
    { id: 'fruta',    nombre: 'Fruta picada' },
    { id: 'bebida',   nombre: 'Bebidas' },
  ],

  extras: {
    extra: { titulo: 'Ponle más', nota: 'Casi todos lo piden con queso extra', opciones: [
      { id: 'queso', nombre: 'Queso extra', precio: 10 },
      { id: 'mango', nombre: 'Mango extra', precio: 15 },
    ]},
  },
  sugerirExtra: { grupo: 'extra', opcion: 'queso', titulo1: 'Ponle queso extra a tu gazpacho', tituloN: 'Ponle queso extra a tus {n} gazpachos', texto: 'Queso fresco rallado encima.', foto: 'gazpacho-arriba.jpg' },

  productos: [
    { id: 'combo', cat: 'combo', nombre: 'Combo Boulevard', precio: 115, vale: 128, dispara: 1,
      desc: 'Gazpacho grande + jugo de naranja natural.', foto: 'combo.jpg',
      contiene: { gazpacho: 1, naranja: 1 } },

    { id: 'gazpacho', cat: 'gazpacho', nombre: 'Gazpacho tradicional', precio: 55, etiqueta: 'El de siempre', extras: ['extra'],
      desc: 'Mango, jícama, piña y pepino con jugo de naranja, queso, chile y limón.', foto: 'gazpacho.jpg',
      variantes: { titulo: 'Tamaño', opciones: [
        { id: 'chico', nombre: 'Chico', precio: 55 },
        { id: 'mediano', nombre: 'Mediano', precio: 73 },
        { id: 'grande', nombre: 'Grande', precio: 88 },
      ]}},

    { id: 'especial', cat: 'gazpacho', nombre: 'Gazpacho especial', precio: 98, extras: ['extra'],
      desc: 'Grande, con doble queso y mango extra para los que van en serio.', foto: 'gazpacho-arriba.jpg' },

    { id: 'mixto', cat: 'fruta', nombre: 'Vaso mixto', precio: 45,
      desc: 'Jícama, pepino y mango con limón y chile.', foto: 'mixto.jpg' },
    { id: 'mango', cat: 'fruta', nombre: 'Mango con chile', precio: 45, upsell: true,
      desc: 'Mango picado con limón, sal y chile en polvo.', foto: 'mango.jpg' },
    { id: 'jicama', cat: 'fruta', nombre: 'Vaso de jícama', precio: 35,
      desc: 'Jícama en bastones con limón y chile.', foto: 'jicama.jpg' },

    { id: 'naranja', cat: 'bebida', nombre: 'Jugo de naranja', precio: 40, etiqueta: 'Natural', upsell: true,
      desc: 'Exprimido al momento.', foto: 'naranja.jpg',
      variantes: { titulo: 'Tamaño', opciones: [
        { id: 'chico', nombre: 'Chico', precio: 40 },
        { id: 'grande', nombre: 'Grande', precio: 55 },
      ]}},
    { id: 'agua', cat: 'bebida', nombre: 'Agua fresca', precio: 30,
      desc: 'Del día, pregúntale al personal el sabor.', foto: 'agua.jpg',
      variantes: { titulo: 'Sabor', opciones: [
        { id: 'jamaica', nombre: 'Jamaica', precio: 30 },
        { id: 'limon', nombre: 'Limón', precio: 30 },
      ]}},
  ],
};
