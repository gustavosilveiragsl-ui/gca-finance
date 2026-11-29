/* GCA Finance: guarda só as telas do app (os dados vêm sempre do banco). Troque VERSAO a cada publicação. */
const VERSAO = 'gcaf-v1.3-2026-11-29';
const ARQS = ['./', './index.html', './app.js', './estilo.css', './manifest.webmanifest', './icone-192.png', './icone-512.png', './icone-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
