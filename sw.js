// Netz zuerst, damit neue Stände sofort ankommen; ohne Netz aus dem Speicher. Gespeicherte Filme verwaltet speicher.js.
const SHELL = 'fernseher-29', DATEIEN = ['./', 'style.css?v=29', 'aussehen.js?v=29', 'menue.js?v=29', 'app.js?v=29', 'speicher.js?v=29', 'programm.json', 'reihen.json', 'hinweise.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(SHELL).then(c => c.addAll(DATEIEN))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('fernseher-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(a => { if (a.ok) { const k = a.clone(); caches.open(SHELL).then(c => c.put(e.request, k)); } return a; })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || caches.match('./')));
});
