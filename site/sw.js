// VicMath service worker: keeps the app shell and anything already opened available offline.
const VERSION = 'vicmath-v21';
const SHELL = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/gen.js', 'js/render.js', 'js/pad.js', 'js/store.js', 'js/kid.js', 'js/speak.js', 'js/fold.js', 'js/counters.js', 'js/boot.js', 'js/wall.js', 'js/kit.js', 'js/log.js',
  'vendor/katex/katex.min.js', 'vendor/katex/katex.min.css', 'assets/logo.svg', 'data/catalogue.json'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const fresh = /\/data\/|\.html$|\/$/.test(url.pathname);
  // Data and pages: network first so new lessons appear; everything else: cache first.
  e.respondWith(fresh
    ? fetch(e.request).then((r) => { const c = r.clone(); caches.open(VERSION).then((ca) => ca.put(e.request, c)); return r; }).catch(() => caches.match(e.request))
    : caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then((ca) => ca.put(e.request, c)); } return r; })));
});
