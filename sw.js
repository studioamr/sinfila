// Kioskito · funciona sin internet. Primero intenta la red (para recibir cambios) y si no hay, usa lo guardado.
const CACHE = 'kioskito-v12';
const BASE = ['kiosko.html', 'panel.html', 'editor.html', 'manifest.json', 'icono.svg',
  'js/motor.js', 'js/menu-local.js', 'js/cliente.js', 'clientes/demo/config.js',
  'clientes/el-infierno/config.js', ...['agua','apatzingan','cafe','cebollitas','diabla','diablito','doraditas','frijoles','horchata','orden','paquete','quesadilla','queso-fundido','refresco','taco','taco-diablo'].map(n => `clientes/el-infierno/img/${n}.jpg`),
  'clientes/gazpachos-boulevard/config.js', 'clientes/gazpachos-boulevard/img/portada-recorte.png',
  ...['agua','bionico','botella','combo','combo-antojo','combo-pareja','fresas','gazpacho','gazpacho-arriba','gazpacho-chamoy','gazpacho-jumbo','gazpacho-mango','jicama','licuado','mango','mangonada','mixto','naranja','pepino','pina'].map(n => `clientes/gazpachos-boulevard/img/${n}.jpg`),
  'fuentes/estilo.css', ...['archivo','geist-mono','instrument-serif','instrument-serif-italic','inter-tight'].flatMap(f => [`fuentes/${f}-latin.woff2`, `fuentes/${f}-latin-ext.woff2`]),
  'fuentes/jakarta.css', 'fuentes/jakarta-latin.woff2', 'fuentes/jakarta-latin-ext.woff2', 'fuentes/bebas-latin.woff2', 'fuentes/bebas-latin-ext.woff2',
  'fuentes/inter-latin.woff2', 'fuentes/inter-latin-ext.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // con internet lento no se queda esperando: a los 4 s usa lo guardado (si lo hay)
  const red = fetch(r).then(res => {
    if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(r, copia)); }
    return res;
  });
  const respaldo = new Promise(ok => setTimeout(ok, 4000)).then(() => caches.match(r, { ignoreSearch: true }));
  e.respondWith(
    Promise.race([red.catch(() => null), respaldo]).then(x => x || red.catch(() => caches.match(r, { ignoreSearch: true })))
      .then(x => x || caches.match(r, { ignoreSearch: true }))
  );
});
