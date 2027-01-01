// Guarda os ficheiros da app para funcionar offline. Não toca nos dados do utilizador.
// VERSAO muda sempre que um ficheiro muda: os testes dizem o valor certo.
const VERSAO = '5bf9b64e63';
const FICHEIROS = ['./', './index.html', './css/app.css', './js/app.js', './js/dados.js', './js/regras.js', './js/nucleo.js', './js/planeador.js', './js/cena.js', './js/tarefas.js', './js/hoje.js', './js/trilho.js', './js/peso.js', './js/semana.js', './fonts/alegreya.woff2', './fonts/alegreya-sans-400.woff2', './fonts/alegreya-sans-500.woff2', './fonts/alegreya-sans-700.woff2', './manifest.webmanifest', './icons/icone-180.png', './icons/icone-192.png', './icons/icone-512.png'];
const CACHE = `trilho-${VERSAO}`;

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FICHEIROS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// O domínio do GitHub Pages é partilhado: só apaga caches desta app.
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('trilho-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then(async c =>
    (await c.match(e.request.mode === 'navigate' ? './index.html' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
