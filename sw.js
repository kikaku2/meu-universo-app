/* Meu Universo — service worker do PWA (iPhone/navegador).
   Cache só da casca do app (HTML/CSS/JS/ícones/manifest); o acervo
   vive no IndexedDB do aparelho e nunca passa por aqui.
   Atualização: troque a versão do cache a cada publicação — o
   activate apaga caches velhos e o app novo entra na próxima
   abertura, sem tocar na biblioteca (IndexedDB é outra coisa). */
const CACHE = 'meu-universo-v3';
const SHELL = [
  './',
  'index.html',
  'app.css',
  'app.js',
  'manifest.webmanifest',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  /* Só a própria origem entra no cache. Buscas nas fontes
     (Steam/Wikipédia/Open Library/TMDB/TVMaze/Kitsu...) vão direto
     à rede e nunca são guardadas. */
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then(response => {
        if (response && response.ok){
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return response;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then(cached => cached || caches.match('index.html')))
  );
});
