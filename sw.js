/* Guarda la app completa en el teléfono para que funcione sin internet.
   Si cambias algún archivo, sube el número de VERSION. */
const VERSION = 'encuentro-2';
const ARCHIVOS = ['./', 'index.html', 'estilo.css', 'datos.js', 'biblia.js', 'biblia.json', 'libro.js', 'app.js', 'pdf.min.js', 'pdf.worker.min.js', 'lectura.woff2', 'lectura-i.woff2', 'interfaz.woff2', 'manifest.json', 'icono-180.png', 'icono-192.png', 'icono-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('encuentro-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
