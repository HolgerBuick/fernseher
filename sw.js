// Netz zuerst, damit neue Stände sofort ankommen; ohne Netz aus dem Speicher. Gespeicherte Filme verwaltet speicher.js.
const SHELL = 'fernseher-48', DATEIEN = ['./', 'style.css?v=48', '/baukasten/aussehen.js', '/baukasten/stand.js', '/baukasten/menue.js', 'app.js?v=48', 'speicher.js?v=48', 'programm.json', 'reihen.json', 'hinweise.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(SHELL).then(c => c.addAll(DATEIEN))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('fernseher-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(a => { if (a.ok) { const k = a.clone(); caches.open(SHELL).then(c => c.put(e.request, k)); } return a; })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || caches.match('./')));
});
