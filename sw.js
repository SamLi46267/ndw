/* Cache safety knowledge and application assets, never live warning snapshots. */
const CACHE = 'ndw-shell-horizon3';
const CORE_ASSETS = [
  './js/forecast-core.js', './js/forecast.js', './css/forecast.css', './css/forecast-map.css',
  './public-data/rescue-contacts.json',
  './css/hazard-globe.css', './css/hazard-monitor.css', './css/local-outlook.css', './css/source-health.css', './css/offline-guide.css', './css/archive-insights.css', './css/map-playback.css',
  './js/hazard-markers.js', './js/hazard-globe.js', './js/hazard-monitor.js', './js/source-health.js', './js/archive-insights.js', './js/map-playback.js',
  './', './index.html', './favicon.svg', './manifest.webmanifest', './css/styles.css', './css/interface.css', './css/site-layout.css', './css/theme.css', './css/redesign.css', './css/world-class.css', './assets/orbitron-display.woff2',
  './js/theme-init.js', './js/shim.js', './js/config.js', './js/analytics.js', './js/data.js', './js/guide-en.js', './js/guide-locales.js',
  './js/cities.js', './js/districts.js', './js/china-geo.js', './js/ui-locales.js',
  './js/i18n.js',
  './js/reliability.js', './js/explanations.js', './js/risk.js', './js/api.js', './js/globe-land.js', './js/hero-overlay.js', './js/holo-globe.js', './js/china-holo.js',
  './js/charts.js', './js/app-core.js', './js/alert-tools.js', './js/alert-revisions.js', './js/alert-audio.js', './js/alert-intelligence.js', './js/alert-inbox.js', './js/crisis-mode.js', './js/jma.js', './js/regional-feeds.js', './js/saved-places.js', './js/ui.js', './js/icons.js', './js/views/products.js', './js/search.js', './js/gdacs-status.js', './js/global-feeds.js', './js/global.js', './js/unit-help.js', './js/directory-search.js', './js/disaster-list.js', './js/rescue.js', './js/source-guide.js', './js/live-bulletins.js', './js/home-monitors.js', './js/monitor-observations.js', './js/real-time-data.js', './js/history-plots.js', './js/history-geography.js', './js/database-history.js', './js/ui-motion.js', './js/app.js', './js/offline.js'
];
const LAZY_ASSETS = [
  './js/pinyin-pro.js', './js/three.min.js', './js/games.js',
  './assets/orbitron-display.ttf', './assets/icon-192.png', './assets/icon-512.png', './assets/apple-touch-icon.png',
  './assets/game-aqua.webp', './assets/game-pyro.webp',
  './assets/world-satellite.webp', './assets/earth-clouds.webp', './assets/china-nasa.webp', './assets/world-satellite-hi.webp',
  './assets/world-satellite.jpg', './assets/earth-clouds.jpg', './assets/china-nasa.jpg', './assets/world-countries.geojson', './assets/tectonic-plates.geojson', './assets/database-regions.geojson', './assets/database-waters.geojson', './assets/world-cities.json', './assets/us-states-map.json', './assets/real-time-global.webp', './assets/real-time-china.webp', './assets/real-time-us.webp'
];
const ASSETS = CORE_ASSETS.concat(LAZY_ASSETS);
const allowedPaths = new Set(ASSETS.map(asset => new URL(asset, self.location.href).pathname));
const indexUrl = new URL('./index.html', self.location.href).href;
const rootUrl = new URL('./', self.location.href).href;
const htmlPaths = new Set([rootUrl, indexUrl].map(asset => new URL(asset).pathname));
const networkFirstPaths = new Set(['./public-data/rescue-contacts.json'].map(asset => new URL(asset, self.location.href).pathname));
const VERSIONED_REFERENCE = /(?:src|href)="([^"#]+\?[^"#]*)"/g;

// index.html pins each script and stylesheet with ?v=. The precache stores those exact
// URLs, so a page can only ever be answered with the asset revision it asked for.
function shellUrls(html) {
  const urls = new Map(CORE_ASSETS.map(asset => {
    const url = new URL(asset, self.location.href);
    return [url.pathname, url.href];
  }));
  for (const match of String(html || '').matchAll(VERSIONED_REFERENCE)) {
    const url = new URL(match[1].replace(/&amp;/g, '&'), self.location.href);
    if (url.origin === self.location.origin && urls.has(url.pathname) && !htmlPaths.has(url.pathname)) urls.set(url.pathname, url.href);
  }
  return [...urls.values()];
}

async function readText(response) {
  try { return response && response.ok ? await response.text() : ''; } catch (_) { return ''; }
}

async function openCache() {
  try { return await caches.open(CACHE); } catch (_) { return null; }
}

async function cachedResponse(cache, request, options) {
  if (!cache) return undefined;
  try { return await cache.match(request, options); } catch (_) { return undefined; }
}

function store(cache, request, response) {
  if (!cache) return;
  try { Promise.resolve(cache.put(request, response.clone())).catch(() => {}); } catch (_) {}
}

self.addEventListener('message', event => {
  const port = event.ports[0];
  if (!port || event.data?.type !== 'ndw-offline-status') return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      let html = await readText(await cachedResponse(cache, indexUrl));
      if (!html && event.data.repair === true) {
        const page = await fetch(new Request(indexUrl, { cache: 'reload' }));
        if (!page.ok) throw Error('Shell unavailable');
        html = await readText(page.clone());
        await cache.put(indexUrl, page.clone());
        await cache.put(rootUrl, page);
      }
      const keys = new Set((await cache.keys()).map(request => request.url));
      const missing = shellUrls(html).filter(url => !keys.has(url));
      if (missing.length && event.data.repair === true) {
        await cache.addAll(missing.map(url => new Request(url, { cache: 'reload' })));
      }
      port.postMessage({ ready: Boolean(html) && (!missing.length || event.data.repair === true) });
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
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const page = await fetch(new Request(indexUrl, { cache: 'reload' }));
    if (!page.ok) throw Error('Shell unavailable');
    const html = await readText(page.clone());
    await cache.put(indexUrl, page.clone());
    await cache.put(rootUrl, page);
    await cache.addAll(shellUrls(html).filter(url => !htmlPaths.has(new URL(url).pathname)).map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ndw-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Hash routes share index.html. Only explicitly listed shell assets may fall back.
  if (!allowedPaths.has(url.pathname)) return;
  if (htmlPaths.has(url.pathname) || networkFirstPaths.has(url.pathname)) {
    // The page and the rescue directory must be current whenever the network answers.
    const isPage = htmlPaths.has(url.pathname);
    event.respondWith((async () => {
      try {
        const response = await fetch(event.request, { cache: 'no-cache' });
        if (!response.ok) throw Error('Asset unavailable');
        const cache = await openCache();
        store(cache, event.request, response);
        if (isPage) store(cache, indexUrl, response);
        return response;
      } catch (_) {
        const cache = await openCache();
        return await cachedResponse(cache, event.request, { ignoreSearch: true })
          || (isPage && await cachedResponse(cache, indexUrl))
          || Response.error();
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await openCache();
    // Exact URL only: index.html pins ?v= revisions, so an older copy of the same path
    // must never answer a request for a newer one.
    const cached = await cachedResponse(cache, event.request);
    if (cached) {
      event.waitUntil(fetch(event.request).then(response => {
        if (!response.ok) throw Error('Asset unavailable');
        store(cache, event.request, response);
      }).catch(() => {}));
      return cached;
    }
    try {
      const response = await fetch(event.request);
      if (!response.ok) throw Error('Asset unavailable');
      store(cache, event.request, response);
      return response;
    } catch (_) {
      return Response.error();
    }
  })());
});
