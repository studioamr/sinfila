// Kioskito · configuración de Gazpachos Boulevard (DEMO para enseñarle al dueño).
// Menú y precios de EJEMPLO (gazpacho chico/mediano/grande tomado de otra gazpachería de Morelia). Validar con el dueño.
window.KIOSKITO_CLIENTE = {
  id: 'gazpachos-boulevard',
  nombre: 'Gazpachos Boulevard',
  marca: { corto: '', linea: 'GAZPACHOS BOULEVARD', lema: 'El gazpacho de Morelia.' },
  tema: { fondo: '#ece8dc', tinta: '#17376f', acento: '#244a98', acento2: '#e4332a', resalta: '#efee32', suave: '#5d6f93', linea: '#c9ccd2', tarjeta: '#f6f3ea' },
  portada: null,               // portada neutral: solo letras (la foto recortada sigue en img/portada-recorte.png)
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
    { id: 'postre',   nombre: 'Postres' },
    { id: 'bebida',   nombre: 'Bebidas' },
  ],

  extras: {
    extra: { titulo: 'Ponle más', nota: 'casi todos lo piden con queso extra', opciones: [
      { id: 'queso', nombre: 'Queso extra', precio: 10 },
      { id: 'mango', nombre: 'Mango extra', precio: 15 },
      { id: 'chamoy', nombre: 'Chamoy', precio: 8 },
    ]},
  },
  sugerirExtra: { grupo: 'extra', opcion: 'queso', titulo1: 'Ponle queso extra a tu gazpacho', tituloN: 'Ponle queso extra a tus {n} gazpachos', texto: 'Queso fresco rallado encima.', foto: 'gazpacho-arriba.jpg' },

  productos: [
    // ---- combos (el primero es el que se ofrece al agregar un gazpacho)
    { id: 'combo', cat: 'combo', nombre: 'Combo Boulevard', precio: 115, vale: 128, dispara: 1,
      desc: 'Gazpacho grande + jugo de naranja natural.', foto: 'combo.jpg',
      contiene: { gazpacho: { n: 1, variante: 'grande' }, naranja: { n: 1, variante: 'chico' } } },
    { id: 'combo-antojo', cat: 'combo', nombre: 'Combo Antojo', precio: 105, vale: 118,
      desc: 'Gazpacho mediano + mango con chile.', foto: 'combo-antojo.jpg',
      contiene: { gazpacho: { n: 1, variante: 'mediano' }, mango: 1 } },
    { id: 'combo-pareja', cat: 'combo', nombre: 'Para dos', precio: 185, vale: 206,
      desc: '2 gazpachos medianos + 2 aguas frescas.', foto: 'combo-pareja.jpg',
      contiene: { gazpacho: { n: 2, variante: 'mediano' }, agua: 2 } },  // el sabor del agua lo elige el cliente

    // ---- gazpachos
    { id: 'gazpacho', cat: 'gazpacho', nombre: 'Gazpacho tradicional', precio: 55, etiqueta: 'El de siempre', extras: ['extra'],
      desc: 'Mango, jícama, piña y pepino con jugo de naranja, queso, chile y limón.', foto: 'gazpacho.jpg',
      variantes: { titulo: 'Tamaño', opciones: [
        { id: 'chico', nombre: 'Chico', precio: 55 },
        { id: 'mediano', nombre: 'Mediano', precio: 73 },
        { id: 'grande', nombre: 'Grande', precio: 88 },
      ]}},
    { id: 'especial', cat: 'gazpacho', nombre: 'Gazpacho especial', precio: 98, extras: ['extra'],
      desc: 'Grande, con doble queso y mango extra para los que van en serio.', foto: 'gazpacho-arriba.jpg' },
    { id: 'gazpacho-chamoy', cat: 'gazpacho', nombre: 'Gazpacho con chamoy', precio: 78, etiqueta: 'Nuevo', extras: ['extra'],
      desc: 'El tradicional bañado en chamoy, con banderilla de tamarindo.', foto: 'gazpacho-chamoy.jpg' },
    { id: 'gazpacho-mango', cat: 'gazpacho', nombre: 'Gazpacho de mango', precio: 70, extras: ['extra'],
      desc: 'Solo mango, en jugo de naranja con queso y chile.', foto: 'gazpacho-mango.jpg' },
    { id: 'jumbo', cat: 'gazpacho', nombre: 'Gazpacho jumbo', precio: 135, etiqueta: '1 litro', extras: ['extra'],
      desc: 'Un litro de gazpacho para compartir (o no).', foto: 'gazpacho-jumbo.jpg' },

    // ---- fruta picada
    { id: 'mixto', cat: 'fruta', nombre: 'Vaso mixto', precio: 45,
      desc: 'Jícama, pepino y mango con limón y chile.', foto: 'mixto.jpg' },
    { id: 'mango', cat: 'fruta', nombre: 'Mango con chile', precio: 45, upsell: true,
      desc: 'Mango picado con limón, sal y chile en polvo.', foto: 'mango.jpg' },
    { id: 'pina', cat: 'fruta', nombre: 'Vaso de piña', precio: 40,
      desc: 'Piña fresca en trozos con chile y limón.', foto: 'pina.jpg' },
    { id: 'jicama', cat: 'fruta', nombre: 'Vaso de jícama', precio: 35,
      desc: 'Jícama en bastones con limón y chile.', foto: 'jicama.jpg' },
    { id: 'pepino', cat: 'fruta', nombre: 'Vaso de pepino', precio: 35,
      desc: 'Pepino en bastones con limón, sal y chile.', foto: 'pepino.jpg' },

    // ---- postres
    { id: 'fresas', cat: 'postre', nombre: 'Fresas con crema', precio: 60, etiqueta: 'Favorito',
      desc: 'Fresas frescas con crema dulce.', foto: 'fresas.jpg' },
    { id: 'mangonada', cat: 'postre', nombre: 'Mangonada', precio: 68,
      desc: 'Nieve de mango con chamoy, chile y trozos de mango.', foto: 'mangonada.jpg' },
    { id: 'bionico', cat: 'postre', nombre: 'Biónico', precio: 62,
      desc: 'Fruta picada con crema, granola, coco y miel.', foto: 'bionico.jpg' },

    // ---- bebidas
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
    { id: 'licuado', cat: 'bebida', nombre: 'Licuado de fresa', precio: 48,
      desc: 'Fresa natural con leche.', foto: 'licuado.jpg' },
    { id: 'botella', cat: 'bebida', nombre: 'Agua natural', precio: 20,
      desc: 'Botella de 600 ml.', foto: 'botella.jpg' },
  ],
};
