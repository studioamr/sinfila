// Kioskito · qué restaurante carga este equipo.
// Orden: ?cliente=<id> en la URL (se recuerda) > el último elegido en este equipo > el de fábrica.
(function () {
  var FABRICA = 'gazpachos-boulevard';
  var id = FABRICA;
  try {
    var q = new URLSearchParams(location.search).get('cliente');
    if (q && /^[a-z0-9-]+$/.test(q)) { id = q; localStorage.setItem('kioskito:cliente', q); }
    else id = localStorage.getItem('kioskito:cliente') || FABRICA;
  } catch (e) {}
  window.KIOSKITO_ID = id;
  document.write('<script src="clientes/' + id + '/config.js"><\/script>');
})();
