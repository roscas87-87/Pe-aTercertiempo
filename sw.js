// ── PEÑA TERCER TIEMPO · Service Worker ─────────────────────────
// Red primero (datos siempre frescos) y copia en caché para abrir sin conexión.
const CACHE = 'pena3t-v43';
const ASSETS = ['/', '/index.html', '/styles.css', '/app.js', '/logo.jpg', '/logo-256.jpg', '/favicon.png', '/icon-192.png', '/manifest.webmanifest', '/juego.html', '/casino.html', '/privacidad.html', '/logo-128.jpg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const own = url.origin === self.location.origin;
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  const sdk = url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/');
  if (!own && !font && !sdk) return; // la base de datos de Firebase va siempre directa
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r =>
      r || (e.request.mode === 'navigate' ? caches.match('/index.html') : Response.error())))
  );
});
