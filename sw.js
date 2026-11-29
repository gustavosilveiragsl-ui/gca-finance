/* GCA Finance: guarda só as telas do app (os dados vêm sempre do banco). Troque VERSAO a cada publicação. */
const VERSAO = 'gcaf-v1.10-2026-11-29';
const ARQS = ['./', './index.html', './app.js', './estilo.css', './manifest.webmanifest', './icone-192.png', './icone-512.png', './icone-180.png', './icone-maskable-512.png', './marca-gca.png', './logo-completa.png', './logo-completa-clara.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQS.map(u => new Request(u, { cache:'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // sempre busca a versão do servidor (sem a memória do navegador); sem internet, usa a cópia guardada
  const req = e.request.mode === 'navigate' ? new Request(u.href, { cache:'no-cache', credentials:'same-origin' }) : new Request(e.request, { cache:'no-cache' });
  e.respondWith(fetch(req).then(r => { if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch:true }).then(r => r || caches.match('./index.html'))));
});
