// DU Life service worker: installable app + offline shell. Bump CACHE when you deploy changes.
const CACHE = 'dulife-v8-3';
const SHELL = ['./', './index.html', './manifest.webmanifest', './vendor/three.module.min.js', './js/main.js', './js/config.js', './js/world.js', './js/interiors.js', './js/avatar.js', './js/textures.js', './js/sim.js', './js/net.js', './js/pad.js', './js/matches.js', './js/ambience.js', './js/quiz.js', './vendor/analytics.mjs', './vendor/RoomEnvironment.js', './env.js', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.pathname.includes('/api/') || u.pathname.endsWith('/ws')) return;
  if (u.origin !== location.origin && !/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request).then(h => h || caches.match('./index.html'))));
});
