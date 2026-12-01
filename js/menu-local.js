// Kioskito · si en este equipo se editó el menú (editor.html), ese manda sobre el config.js de ejemplo.
(function () {
  try {
    const guardado = localStorage.getItem('kioskito:config');
    if (guardado) window.KIOSKITO_CLIENTE = JSON.parse(guardado);
  } catch (e) { /* si está dañado, se usa el de ejemplo */ }
  // las fotos pueden ser archivo de la carpeta del cliente o una foto subida desde el editor (data:)
  window.kioskitoFoto = function (C, f) {
    if (!f) return '';
    return 'url(' + (f.startsWith('data:') ? f : (C.img || '') + f) + ')';
  };
})();
