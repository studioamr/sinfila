// Kioskito · si en este equipo se editó el menú de este restaurante (editor.html), ese manda sobre su config.js.
(function () {
  window.KIOSKITO_LLAVE_MENU = 'kioskito:config:' + (window.KIOSKITO_ID || 'demo');
  try {
    const guardado = localStorage.getItem(window.KIOSKITO_LLAVE_MENU);
    if (guardado) window.KIOSKITO_CLIENTE = JSON.parse(guardado);
  } catch (e) { /* si está dañado, se usa el de fábrica */ }
  // las fotos pueden ser archivo de la carpeta del cliente o una foto subida desde el editor (data:)
  window.kioskitoFoto = function (C, f) {
    if (!f) return '';
    return 'url(' + (f.startsWith('data:') ? f : (C.img || '') + f) + ')';
  };
})();
