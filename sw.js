/* DailyTrack v3 service worker, app shell + offline support. */
const VERSION = 'dailytrack-v3.2.2';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './css/base.css',
  './css/views.css',
  './css/more-views.css',
  './css/dialogs.css',
  './assets/fonts/roboto-mono.woff2',
  './assets/fonts/roboto-mono-italic.woff2',
  './assets/fonts/lexend-deca.woff2',
  './assets/fonts/OFL-RobotoMono.txt',
  './assets/fonts/OFL-LexendDeca.txt',
  './icons/logo.svg?v=3.2.2',
  './icons/logo-mono.svg?v=3.2.2',
  './icons/16.png?v=3.2.2',
  './icons/18.png?v=3.2.2',
  './icons/32.png?v=3.2.2',
  './icons/180.png?v=3.2.2',
  './icons/192.png?v=3.2.2',
  './icons/512.png?v=3.2.2',
  './icons/maskable-512.png?v=3.2.2',
  './icons/badge-96.png?v=3.2.2',
  './js/main.js',
  './js/data/db.js',
  './js/data/store.js',
  './js/core/dates.js',
  './js/core/templates.js',
  './js/core/schedule.js',
  './js/core/stats.js',
  './js/core/util.js',
  './js/ui/icons.js',
  './js/ui/themes.js',
  './js/ui/theme.js',
  './js/ui/ui.js',
  './js/ui/widgets.js',
  './js/features/reminders.js',
  './js/features/downloads.js',
  './js/features/recap.js',
  './js/data/exporters.js',
  './js/views/today.js',
  './js/views/tracker.js',
  './js/views/habit.js',
  './js/views/insights.js',
  './js/views/journal.js',
  './js/views/settings.js',
  './js/dialogs/common.js',
  './js/dialogs/confirm.js',
  './js/dialogs/habitForm.js',
  './js/dialogs/daySheet.js',
  './js/dialogs/dailyNote.js',
  './js/dialogs/onboarding.js',
  './js/dialogs/command.js',
  './js/dialogs/themePicker.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('dailytrack-') && key !== VERSION)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // App shell navigations: network first, then cached shell (works offline).
  if (request.mode === 'navigate') {
    const network = fetch(request)
      .then(async (response) => {
        if (response && response.ok) {
          const cache = await caches.open(VERSION);
          await cache.put('./index.html', response.clone());
        }
        return response;
      })
      .catch(async () => (await caches.match('./index.html')) || Response.error());
    event.respondWith(network);
    return;
  }

  // Static assets: network first so deploys update immediately, cache fallback offline.
  const network = fetch(request)
    .then(async (response) => {
      if (response && response.ok) {
        const cache = await caches.open(VERSION);
        await cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);
  event.respondWith(
    network.then((fresh) => fresh || caches.match(request).then((cached) => cached || Response.error())),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL('./#/today', self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.registration.scope)) {
        await client.focus();
        if ('navigate' in client) {
          try {
            await client.navigate(target);
          } catch {
            // ignore cross-document navigation issues
          }
        }
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});
