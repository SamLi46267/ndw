/* Cache safety knowledge and application assets, never live warning snapshots. */
const CACHE = 'ndw-shell-history20261213a';
const CORE_ASSETS = [
  './public-data/rescue-contacts.json',
  './css/hazard-globe.css', './css/hazard-monitor.css', './css/local-outlook.css', './css/source-health.css', './css/offline-guide.css', './css/archive-insights.css', './css/map-playback.css',
  './js/hazard-globe.js', './js/hazard-monitor.js', './js/source-health.js', './js/archive-insights.js', './js/map-playback.js',
  './', './index.html', './favicon.svg', './manifest.webmanifest', './css/styles.css', './css/interface.css', './css/theme.css', './assets/orbitron-display.ttf',
  './js/theme-init.js', './js/shim.js', './js/config.js', './js/analytics.js', './js/data.js', './js/guide-en.js', './js/guide-locales.js',
  './js/cities.js', './js/districts.js', './js/china-geo.js', './js/ui-locales.js',
  './js/i18n.js',
  './js/reliability.js', './js/explanations.js', './js/risk.js', './js/api.js', './js/globe-land.js', './js/holo-globe.js', './js/china-holo.js',
  './js/charts.js', './js/app-core.js', './js/alert-tools.js', './js/alert-revisions.js', './js/saved-places.js', './js/ui.js', './js/icons.js', './js/views/products.js', './js/search.js', './js/gdacs-status.js', './js/global-feeds.js', './js/global.js', './js/unit-help.js', './js/directory-search.js', './js/disaster-list.js', './js/rescue.js', './js/source-guide.js', './js/live-bulletins.js', './js/monitor-observations.js', './js/real-time-data.js', './js/history-plots.js', './js/history-geography.js', './js/database-history.js', './js/app.js', './js/offline.js'
];
const LAZY_ASSETS = [
  './js/pinyin-pro.js', './js/three.min.js', './js/games.js',
  './assets/icon-192.png', './assets/icon-512.png', './assets/apple-touch-icon.png',
  './assets/world-satellite.jpg', './assets/china-nasa.jpg', './assets/world-countries.geojson', './assets/database-regions.geojson', './assets/database-waters.geojson', './assets/world-cities.json', './assets/us-states-map.json', './assets/real-time-global.webp', './assets/real-time-china.webp', './assets/real-time-us.webp'
];
const ASSETS = CORE_ASSETS.concat(LAZY_ASSETS);
const allowedPaths = new Set(ASSETS.map(asset => new URL(asset, self.location.href).pathname));
const htmlPaths = new Set(['./', './index.html'].map(asset => new URL(asset, self.location.href).pathname));
self.addEventListener('message', event => {
  const port = event.ports[0];
  if (!port || event.data?.type !== 'ndw-offline-status') return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      const keys = new Set((await cache.keys()).map(request => new URL(request.url).pathname));
      const missing = CORE_ASSETS.filter(asset => !keys.has(new URL(asset, self.location.href).pathname));
      if (missing.length && event.data.repair === true) {
        await cache.addAll(missing.map(asset => new Request(asset, { cache: 'reload' })));
      }
      port.postMessage({ ready: !missing.length || event.data.repair === true });
    } catch (_) { port.postMessage({ ready: false }); }
  })());
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL('./', self.registration.scope);
  const hash = event.notification.data?.href;
  if (typeof hash === 'string' && hash.startsWith('#/')) url.hash = hash;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const current = clients.find(client => client.url.split('#')[0] === url.href.split('#')[0]);
    if (current) {
      await current.focus();
      if (current.url !== url.href) await current.navigate(url.href);
    } else await self.clients.openWindow(url.href);
  })());
});
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE_ASSETS.map(asset => new Request(asset, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ndw-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Hash routes share index.html. Only explicitly listed shell assets may fall back.
  if (!allowedPaths.has(url.pathname)) return;
  if (htmlPaths.has(url.pathname)) {
    event.respondWith(fetch(event.request, { cache: 'no-cache' }).then(response => {
      if (!response.ok) throw Error('Asset unavailable');
      caches.open(CACHE).then(cache => cache.put(event.request, response.clone())).catch(() => {});
      return response;
    }).catch(() => caches.open(CACHE).then(cache => cache.match(event.request, { ignoreSearch: true })).then(response => response || Response.error())));
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request, { ignoreSearch: true });
    const network = fetch(event.request).then(response => {
      if (!response.ok) throw Error('Asset unavailable');
      cache.put(event.request, response.clone()).catch(() => {});
      return response;
    });
    if (cached) {
      event.waitUntil(network.catch(() => {}));
      return cached;
    }
    try {
      return await network;
    } catch (_) {
      return Response.error();
    }
  })());
});
