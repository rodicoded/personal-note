// Service worker: fa funzionare l'app anche senza internet, tenendo una copia dei file sul telefono.
// Nome della copia: va cambiato a ogni nuova versione dell'app, così il telefono scarica i file nuovi.
const CACHE_NAME = 'personal-note-v2.34';
// File da tenere in copia
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icone/icona.svg',
  './icone/icona-192.png',
  './icone/icona-512.png',
  './icone/icona-maskable-512.png',
  './icone/apple-touch-icon.png'
];

// Installazione: salva i file in cache scaricandoli di nuovo dal sito (non dalla memoria del browser)
// e prende subito il posto della versione precedente, senza aspettare che l'app venga chiusa.
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// Attivazione: cancella le cache delle versioni precedenti e controlla subito le pagine aperte
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Richieste:
// - la pagina dell'app: prima prova a scaricarla dal sito (così le novità arrivano subito),
//   e salva la copia aggiornata; se si è offline usa la copia salvata;
// - gli altri file (icone, manifest): dalla cache, altrimenti dal sito.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const pagina = req.mode === 'navigate' || new URL(req.url).pathname.endsWith('/index.html');
  if (pagina) {
    e.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((risposta) => {
          if (risposta.ok) {
            const copia = risposta.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copia));
          }
          return risposta;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((response) => response || fetch(req))
  );
});
