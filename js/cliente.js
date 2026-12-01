// Kioskito · qué restaurante carga este equipo.
// Orden: ?cliente=<id> en la URL (se recuerda) > el último elegido en este equipo > el de fábrica.
// Si el menú de ese restaurante no existe, regresa solo al de fábrica en vez de quedarse en blanco.
(function () {
  var FABRICA = 'gazpachos-boulevard';
  var id = FABRICA;
  try {
    var q = new URLSearchParams(location.search).get('cliente');
    if (q && /^[a-z0-9-]+$/.test(q)) { id = q; localStorage.setItem('kioskito:cliente', q); }
    else id = localStorage.getItem('kioskito:cliente') || FABRICA;
  } catch (e) {}
  window.KIOSKITO_ID = id;
  window.__kioskitoSinMenu = function () {
    try { localStorage.removeItem('kioskito:cliente'); } catch (e) {}
    if (id !== FABRICA) location.replace(location.pathname + '?cliente=' + FABRICA);
  };
  document.write('<script src="clientes/' + id + '/config.js" onerror="__kioskitoSinMenu()"><\/script>');
})();
