// Kioskito · configuración de Taquería El Infierno (DEMO para enseñarle al dueño).
// Carta y precios tomados de su página en Rappi (Morelia, 1-dic-2026). En Rappi suelen ir más altos que en el local: validar.
// El "Paquete Infierno" y el extra "hazlo diablo" son PROPUESTA nuestra para la demo, no están en su carta.
window.KIOSKITO_CLIENTE = {
  id: 'el-infierno',
  nombre: 'Taquería El Infierno',
  marca: { corto: '', linea: 'TAQUERÍA EL INFIERNO', lema: 'Bienvenido al infierno.' },
  tema: { fondo: '#efe7d8', tinta: '#1a1414', acento: '#c00d10', acento2: '#1a1414', resalta: '#e8b923', suave: '#75655f', linea: '#d8cebf', tarjeta: '#f7f1e6' },
  portada: null,               // portada neutral: solo letras
  img: 'clientes/el-infierno/img/',
  pinPersonal: '1234',
  ticketBase: 150,
  sueldoCajero: 8000,
  renta: 3490,
  umbral: { monto: 250, regalo: 'cebollitas', texto: 'Cebollitas de regalo' },

  categorias: [
    { id: 'paquete',    nombre: 'Paquetes' },
    { id: 'tacos',      nombre: 'Tacos' },
    { id: 'diablos',    nombre: 'Diablos' },
    { id: 'quesadilla', nombre: 'Quesadillas' },
    { id: 'ordenes',    nombre: 'Órdenes y cortes' },
    { id: 'mesa',       nombre: 'Para la mesa' },
    { id: 'bebida',     nombre: 'Bebidas' },
  ],

  extras: {
    extra: { titulo: 'Hazlo especial', nota: 'el taco diablo es el favorito', opciones: [
      { id: 'queso', nombre: 'Queso gratinado encima (hazlo diablo)', precio: 7 },
    ]},
  },
  sugerirExtra: { grupo: 'extra', opcion: 'queso', titulo1: 'Hazlo diablo: queso gratinado encima', tituloN: 'Hazlos diablo: queso gratinado a tus {n} tacos', texto: 'Queso gratinado sobre la carne.', foto: 'taco-diablo.jpg' },

  productos: [
    // ---- paquete (propuesta para la demo: se ofrece al pedir 2 tacos o más)
    { id: 'paquete', cat: 'paquete', nombre: 'Paquete Infierno', precio: 149, vale: 165, dispara: 2,
      desc: '2 tacos de bistec + agua del día.', foto: 'paquete.jpg',
      contiene: { taco: { n: 2, variante: 'bistec' }, agua: 1 } },

    // ---- tacos
    { id: 'taco', cat: 'tacos', nombre: 'Taco', precio: 53, extras: ['extra'],
      desc: 'Carne a la plancha en tortilla de maíz.', foto: 'taco.jpg',
      variantes: { titulo: 'Carne', opciones: [
        { id: 'bistec', nombre: 'Bistec', precio: 53 },
        { id: 'filete', nombre: 'Filete', precio: 66 },
        { id: 'arrachera', nombre: 'Arrachera', precio: 66 },
      ]}},

    // ---- diablos
    { id: 'taco-diablo', cat: 'diablos', nombre: 'Taco Diablo', precio: 60, etiqueta: 'El de la casa',
      desc: 'Taco con queso gratinado encima de la carne.', foto: 'taco-diablo.jpg',
      variantes: { titulo: 'Carne', opciones: [
        { id: 'bistec', nombre: 'Bistec', precio: 60 },
        { id: 'filete', nombre: 'Filete', precio: 66 },
        { id: 'arrachera', nombre: 'Arrachera', precio: 69 },
      ]}},
    { id: 'diabla', cat: 'diablos', nombre: 'Diabla', precio: 88,
      desc: 'La versión grande del diablo.', foto: 'diabla.jpg',
      variantes: { titulo: 'Carne', opciones: [
        { id: 'bistec', nombre: 'Bistec', precio: 88 },
        { id: 'arrachera', nombre: 'Arrachera', precio: 88 },
        { id: 'filete', nombre: 'Filete', precio: 98 },
      ]}},
    { id: 'diablito', cat: 'diablos', nombre: 'Diablito', precio: 59,
      desc: 'El diablo en tamaño antojo.', foto: 'diablito.jpg',
      variantes: { titulo: 'Carne', opciones: [
        { id: 'bistec', nombre: 'Bistec', precio: 59 },
        { id: 'filete', nombre: 'Filete', precio: 64 },
        { id: 'arrachera', nombre: 'Arrachera', precio: 89 },
      ]}},

    // ---- quesadillas
    { id: 'quesadilla', cat: 'quesadilla', nombre: 'Quesadilla', precio: 39,
      desc: 'Queso fundido en tortilla, sola o con carne.', foto: 'quesadilla.jpg',
      variantes: { titulo: 'Elige', opciones: [
        { id: 'sencilla', nombre: 'Sencilla', precio: 39 },
        { id: 'bistec', nombre: 'Bistec', precio: 49 },
        { id: 'arrachera', nombre: 'Arrachera', precio: 57 },
        { id: 'filete', nombre: 'Filete', precio: 60 },
      ]}},

    // ---- órdenes y cortes
    { id: 'orden', cat: 'ordenes', nombre: 'Orden', precio: 194, etiqueta: 'Para compartir',
      desc: 'Carne a la plancha con tortillas para armar tus tacos.', foto: 'orden.jpg',
      variantes: { titulo: 'Carne', opciones: [
        { id: 'bistec', nombre: 'Bistec', precio: 194 },
        { id: 'arrachera', nombre: 'Arrachera', precio: 295 },
        { id: 'filete', nombre: 'Filete', precio: 295 },
      ]}},
    { id: 'apatzingan', cat: 'ordenes', nombre: 'Corte Apatzingán', precio: 286,
      desc: 'Corte a la plancha al estilo de Apatzingán.', foto: 'apatzingan.jpg',
      variantes: { titulo: 'Corte', opciones: [
        { id: 'bistec', nombre: 'Bistec', precio: 286 },
        { id: 'filete', nombre: 'Filete', precio: 351 },
        { id: 'arrachera', nombre: 'Arrachera', precio: 351 },
      ]}},

    // ---- para la mesa
    { id: 'frijoles', cat: 'mesa', nombre: 'Frijoles charros', precio: 73, upsell: true,
      desc: 'Caldosos, solos o con carne.', foto: 'frijoles.jpg',
      variantes: { titulo: 'Elige', opciones: [
        { id: 'solos', nombre: 'Solos', precio: 73 },
        { id: 'bistec', nombre: 'Con bistec', precio: 104 },
        { id: 'arrachera', nombre: 'Con arrachera', precio: 119 },
        { id: 'filete', nombre: 'Con filete', precio: 119 },
      ]}},
    { id: 'queso-fundido', cat: 'mesa', nombre: 'Queso fundido', precio: 119,
      desc: 'Para la mesa, con tortillas.', foto: 'queso-fundido.jpg' },
    { id: 'doraditas', cat: 'mesa', nombre: 'Doraditas', precio: 24,
      desc: 'Doradas y crujientes.', foto: 'doraditas.jpg' },
    { id: 'cebollitas', cat: 'mesa', nombre: 'Cebollitas', precio: 23,
      desc: 'Cebollitas asadas con limón y sal.', foto: 'cebollitas.jpg' },

    // ---- bebidas
    { id: 'agua', cat: 'bebida', nombre: 'Agua del día', precio: 59, upsell: true, etiqueta: '473 ml',
      desc: 'Pregúntale al personal el sabor de hoy.', foto: 'agua.jpg' },
    { id: 'refresco', cat: 'bebida', nombre: 'Refresco de cola', precio: 59, etiqueta: '600 ml',
      desc: 'Bien frío.', foto: 'refresco.jpg' },
    { id: 'cafe', cat: 'bebida', nombre: 'Café', precio: 67, etiqueta: '296 ml',
      desc: 'Recién hecho.', foto: 'cafe.jpg' },
  ],
};
