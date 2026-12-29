/* DailyTrack v3 service worker, app shell + offline support. */
const VERSION = 'dailytrack-v3.2.0';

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
  './icons/logo.svg',
  './icons/logo-mono.svg',
  './icons/16.png',
  './icons/18.png',
  './icons/32.png',
  './icons/180.png',
  './icons/192.png',
  './icons/512.png',
  './icons/maskable-512.png',
  './icons/badge-96.png',
  './js/main.js',
  './js/db.js',
  './js/store.js',
  './js/dates.js',
  './js/templates.js',
  './js/schedule.js',
  './js/stats.js',
  './js/util.js',
  './js/icons.js',
  './js/themes.js',
  './js/theme.js',
  './js/ui.js',
  './js/widgets.js',
  './js/reminders.js',
  './js/downloads.js',
  './js/recap.js',
  './js/exporters.js',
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
