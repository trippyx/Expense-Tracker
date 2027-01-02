const CACHE_NAME = 'rupeeflow-v18';
const APP_SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './css/base.css', './css/dark.css', './js/constants.js', './js/state.js', './js/utils.js', './js/tx-actions.js', './js/dashboard.js', './js/recurring.js', './js/goals-ious.js', './js/insights-charts.js', './js/transactions.js', './js/rules-nav.js', './js/wealth-sync.js', './js/wealth.js', './js/mapper.js', './js/pdf-parser.js', './js/excel-decrypt.js', './js/files-email.js', './js/supabase-sync.js', './js/export.js', './js/events-wealth.js', './js/events-dash.js', './js/events-calc.js', './js/events-sync.js', './js/events-bulk.js', './js/tx-modal-helpers.js', './js/events-tx-modal.js', './js/events-upload.js', './js/events.js', './js/theme.js', './js/pwa-init.js'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first with revalidation so GitHub Pages updates load immediately when online
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
