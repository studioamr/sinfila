// Kioskito · funciona sin internet. Primero intenta la red (para recibir cambios) y si no hay, usa lo guardado.
const CACHE = 'kioskito-v2';
const BASE = ['kiosko.html', 'panel.html', 'editor.html', 'manifest.json', 'icono.svg',
  'js/motor.js', 'js/menu-local.js', 'clientes/demo/config.js',
  'fuentes/fuentes.css', 'fuentes/jakarta.css', 'fuentes/jakarta-latin.woff2', 'fuentes/jakarta-latin-ext.woff2', 'fuentes/bebas-latin.woff2', 'fuentes/bebas-latin-ext.woff2',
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
  e.respondWith(
    fetch(r).then(res => {
      if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(r, copia)); }
      return res;
    }).catch(() => caches.match(r, { ignoreSearch: true }))
  );
});
