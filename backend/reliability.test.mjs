import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { assertSnapshotReady } from './publish-snapshot.mjs';
import { bundleSite, checkSite, minifyCss } from './prepare-site.mjs';

function module(name) {
  const context = vm.createContext({ window: { __modules: {} }, wx: { getStorageSync: () => 'en' } });
  vm.runInContext(fs.readFileSync(new URL('../js/' + name + '.js', import.meta.url), 'utf8'), context);
  return context.window.__modules[name];
}

test('freshness separates known, outdated, missing and future checks', () => {
  const policy = module('reliability'), now = Date.now();
  assert.equal(policy.freshness(now - 60000, now), 'available');
  assert.equal(policy.freshness(now - 21600000, now), 'outdated');
  for (const value of [null, undefined, NaN, 0, now + 600000]) assert.equal(policy.freshness(value, now), 'unavailable');
  for (const lang of ['zh', 'en', 'es', 'fr', 'it', 'ja']) {
    assert.deepEqual(Object.keys(policy.copy[lang]).sort(), Object.keys(policy.copy.en).sort());
    if (lang === 'ja') assert(/[\u3040-\u30ff]/u.test(JSON.stringify(policy.copy[lang])));
    else if (lang !== 'zh') assert(!/[\u3400-\u9fff]/u.test(JSON.stringify(policy.copy[lang])));
  }
});

test('colliding labels thin out without removing marker data', () => {
  const result = module('reliability').visibleLabels([
    { x: 0, y: 0, width: 30, height: 10 },
    { x: 10, y: 0, width: 30, height: 10 },
    { x: 60, y: 0, width: 30, height: 10 }
  ]);
  assert.equal(JSON.stringify(result), '[true,false,true]');
});

test('city labels try a free anchor and never cover another city or a higher-priority label', () => {
  const marker = { x: 100, y: 80, width: 10, height: 10 };
  const blocked = { x: 87, y: 80, width: 24, height: 12 };
  const free = { x: 116, y: 80, width: 24, height: 12 };
  const reserved = [marker];
  const positions = module('reliability').labelPositions([[blocked, free], [free], [blocked]], reserved);
  assert.equal(positions[0], free);
  assert.equal(positions[1], undefined);
  assert.equal(positions[2], undefined);
  assert.deepEqual(reserved, [marker]);
});

test('empty, malformed and fully outdated data cannot be published as healthy', () => {
  const now = Date.now();
  const snapshot = { version: 1, generatedAt: now, entries: {} };
  assert.throws(() => assertSnapshotReady(snapshot, now), /empty/);
  snapshot.entries['/alerts/v1/1.json'] = { checkedAt: now - 21600000, data: [] };
  assert.throws(() => assertSnapshotReady(snapshot, now), /fresh/);
  snapshot.entries['/alerts/v1/1.json'].checkedAt = now + 600000;
  assert.throws(() => assertSnapshotReady(snapshot, now), /future/);
  snapshot.entries['/alerts/v1/1.json'] = { checkedAt: now, data: [{ AlertID: 'valid' }] };
  assert.equal(assertSnapshotReady(snapshot, now).fresh, 1);
  snapshot.entries['/alerts/v1/1.json'].data = [null];
  assert.throws(() => assertSnapshotReady(snapshot, now), /record/);
});

test('localized summaries do not expose heuristic risk percentages', () => {
  const i18n = module('i18n');
  for (const lang of ['en', 'es', 'fr', 'it', 'ja']) {
    const text = i18n.alertSummary({ title: '暴雨橙色预警', type: '暴雨', level: 'orange', risks: [{ key: 'urban_flooding', prob: 82 }] }, lang);
    assert(!text.includes('82') && !text.includes('%'));
  }
});

test('offline manifest covers every script and stylesheet in the site', () => {
  // Pre-collection tests must not prevent the collector from refreshing old data.
  const result = checkSite(fileURLToPath(new URL('../', import.meta.url)), { requireFresh: false });
  assert(result.assets > 20 && result.version.length === 16);
});

function swHarness({ cached = new Map(), fetchImpl, openError = false, matchError = false, cacheNames = [] } = {}) {
  const events = {};
  const origin = 'https://geowarning.cn/';
  const normalizeKey = req => {
    const raw = typeof req === 'string' ? req : req.url;
    return new URL(raw, origin).href;
  };
  const cacheStore = new Map(
    [...cached.entries()].map(([k, v]) => [normalizeKey(k), v])
  );
  const workerSource = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const [, cacheName] = workerSource.match(/const CACHE = '([^']+)'/);
  const storeMap = new Map([[cacheName, cacheStore]]);
  for (const name of cacheNames) {
    if (!storeMap.has(name)) storeMap.set(name, new Map());
  }
  const waitPromises = [];
  const fetched = [];
  let skipWaitingCalls = 0;
  let claimCalls = 0;
  const makeCache = map => ({
    async match(req, options = {}) {
      if (matchError) throw Error('IndexedDB match failure');
      const target = normalizeKey(req);
      if (map.has(target)) return map.get(target);
      if (options.ignoreSearch) {
        const targetPath = target.split('?')[0];
        for (const [k, v] of map.entries()) {
          if (k.split('?')[0] === targetPath) return v;
        }
      }
      return undefined;
    },
    async put(req, res) { map.set(normalizeKey(req), res); },
    async addAll(reqs) {
      for (const req of reqs) {
        const res = await context.fetch(req);
        if (!res.ok) throw Error('Failed addAll');
        await this.put(req, res);
      }
    },
    async keys() { return [...map.keys()].map(url => ({ url })); }
  });
  const context = vm.createContext({
    self: {
      location: new URL('https://geowarning.cn/sw.js'),
      addEventListener: (event, handler) => { events[event] = handler; },
      async skipWaiting() { skipWaitingCalls += 1; },
      clients: { async claim() { claimCalls += 1; } }
    },
    caches: {
      async open(name) {
        if (openError) throw Error('Cache open failure');
        if (!storeMap.has(name)) storeMap.set(name, new Map());
        return makeCache(storeMap.get(name));
      },
      async keys() { return [...storeMap.keys()]; },
      async delete(name) { return storeMap.delete(name); }
    },
    fetch: async (req, init) => {
      const url = typeof req === 'string' ? normalizeKey(req) : req.url;
      fetched.push({ url, cache: init?.cache || req.cache });
      if (fetchImpl) return fetchImpl(url, req, init);
      return { ok: true, status: 200, clone() { return this; }, async text() { return ''; } };
    },
    Request, Response, URL, Set, Map, Promise
  });
  vm.runInContext(workerSource, context);
  return {
    events, cacheStore, storeMap, fetched,
    get skipWaitingCalls() { return skipWaitingCalls; },
    get claimCalls() { return claimCalls; },
    async dispatchFetch(url) {
      let intercepted = false;
      let responsePromise;
      const localWaits = [];
      events.fetch({
        request: { method: 'GET', url },
        respondWith: p => { intercepted = true; responsePromise = p; },
        waitUntil: p => { localWaits.push(p); waitPromises.push(p); }
      });
      if (!intercepted) return { intercepted: false };
      const response = await responsePromise;
      await Promise.all(localWaits);
      return { intercepted: true, response };
    }
  };
}

test('service worker only intercepts shell assets, never warning snapshots, and matches versioned assets by full URL', async () => {
  const sw = swHarness({
    cached: new Map([
      ['https://geowarning.cn/js/app.js?v=1', { ok: true, status: 200, version: 1, clone() { return this; } }],
      ['https://geowarning.cn/css/interface.css?v=1', { ok: true, status: 200, version: 1, clone() { return this; } }]
    ]),
    fetchImpl: async url => ({
      ok: true, status: 200, fromNetwork: true, url, clone() { return this; }
    })
  });

  assert.equal((await sw.dispatchFetch('https://geowarning.cn/public-data/warnings.json?updated=1')).intercepted, false);
  assert.equal((await sw.dispatchFetch('https://example.com/other')).intercepted, false);

  const exactJs = await sw.dispatchFetch('https://geowarning.cn/js/app.js?v=1');
  assert.equal(exactJs.intercepted, true);
  assert.equal(exactJs.response.version, 1);
  assert.equal(sw.fetched.at(-1).url, 'https://geowarning.cn/js/app.js?v=1');

  const newJs = await sw.dispatchFetch('https://geowarning.cn/js/app.js?v=2');
  assert.equal(newJs.response.fromNetwork, true);
  assert.equal(newJs.response.url, 'https://geowarning.cn/js/app.js?v=2');
  assert.equal(newJs.response.version, undefined);

  const newCss = await sw.dispatchFetch('https://geowarning.cn/css/interface.css?v=2');
  assert.equal(newCss.response.fromNetwork, true);
  assert.equal(newCss.response.url, 'https://geowarning.cn/css/interface.css?v=2');
  assert.equal(sw.cacheStore.get('https://geowarning.cn/css/interface.css?v=2')?.fromNetwork, true);
});

test('service worker serves rescue directory network-first with offline fallback', async () => {
  let online = true;
  const sw = swHarness({
    cached: new Map([
      ['https://geowarning.cn/public-data/rescue-contacts.json', { ok: true, status: 200, revision: 'cached', clone() { return this; } }]
    ]),
    fetchImpl: async url => {
      if (!online) throw Error('offline');
      return { ok: true, status: 200, revision: 'network', url, clone() { return this; } };
    }
  });

  const live = await sw.dispatchFetch('https://geowarning.cn/public-data/rescue-contacts.json');
  assert.equal(live.response.revision, 'network');
  assert.equal(sw.fetched[0].cache, 'no-cache');

  online = false;
  const offline = await sw.dispatchFetch('https://geowarning.cn/public-data/rescue-contacts.json');
  assert.equal(offline.response.revision, 'network');

  online = true;
  const failingSw = swHarness({
    cached: new Map([
      ['https://geowarning.cn/public-data/rescue-contacts.json', { ok: true, status: 200, revision: 'stale-ok', clone() { return this; } }]
    ]),
    fetchImpl: async () => ({ ok: false, status: 503, clone() { return this; } })
  });
  const fallbackOn503 = await failingSw.dispatchFetch('https://geowarning.cn/public-data/rescue-contacts.json');
  assert.equal(fallbackOn503.response.revision, 'stale-ok');
});

test('service worker cache read errors never prevent network requests', async () => {
  for (const mode of [{ openError: true }, { matchError: true }]) {
    const sw = swHarness({
      ...mode,
      fetchImpl: async url => ({ ok: true, status: 200, fromNetwork: true, url, clone() { return this; } })
    });
    const js = await sw.dispatchFetch('https://geowarning.cn/js/app.js?v=2');
    assert.equal(js.response.fromNetwork, true);
    const html = await sw.dispatchFetch('https://geowarning.cn/index.html');
    assert.equal(html.response.fromNetwork, true);
    const rescue = await sw.dispatchFetch('https://geowarning.cn/public-data/rescue-contacts.json');
    assert.equal(rescue.response.fromNetwork, true);
  }
});

test('service worker install precaches exact versioned URLs and activate cleans older shell caches', async () => {
  const htmlBody = '<script src="js/app.js?v=rel2"></script><link rel="stylesheet" href="css/interface.css?v=rel2">';
  const sw = swHarness({
    cacheNames: ['ndw-shell-rel1', 'other-cache'],
    fetchImpl: async url => {
      if (url.endsWith('/index.html')) {
        return { ok: true, status: 200, html: true, clone() { return this; }, async text() { return htmlBody; } };
      }
      return { ok: true, status: 200, url, clone() { return this; }, async text() { return ''; } };
    }
  });
  let installDone;
  sw.events.install({ waitUntil: p => { installDone = p; } });
  await installDone;
  assert.equal(sw.skipWaitingCalls, 1);
  assert.ok(sw.cacheStore.has('https://geowarning.cn/index.html'));
  assert.ok(sw.cacheStore.has('https://geowarning.cn/'));
  assert.ok(sw.cacheStore.has('https://geowarning.cn/js/app.js?v=rel2'));
  assert.ok(sw.cacheStore.has('https://geowarning.cn/css/interface.css?v=rel2'));
  assert.ok(!sw.cacheStore.has('https://geowarning.cn/js/app.js'));

  let activateDone;
  sw.events.activate({ waitUntil: p => { activateDone = p; } });
  await activateDone;
  assert.equal(sw.claimCalls, 1);
  assert.equal(sw.storeMap.has('ndw-shell-rel1'), false);
  assert.equal(sw.storeMap.has('other-cache'), true);
});

test('warning validity respects the provider offset, original check time, cancellation and legacy caches', () => {
  const policy = module('reliability');
  const now = Date.parse('2026-02-10T08:00:00Z');
  const alert = { checkedAt: now, duration: '2026-02-10 15:00 至 2026-02-10 17:00' };
  assert.equal(policy.warningTime('2026-02-10T16:00:00+08:00'), now);
  assert.equal(policy.warningTime('2026-02-10 16:00'), now);
  assert.equal(policy.warningValidity(alert, now), 'active');
  assert.equal(policy.warningValidity({ ...alert, checkedAt: now - 86400000 }, now), 'unknown');
  assert.equal(policy.warningValidity({ ...alert, startsAt: now + 10000 }, now), 'upcoming');
  assert.equal(policy.warningValidity({ ...alert, endsAt: now }, now), 'expired');
  assert.equal(policy.warningValidity({ ...alert, title: '解除大风红色预警' }, now), 'cancelled');
  assert.equal(policy.warningValidity({ checkedAt: now }, now), 'unknown');
});

test('minifyCss preserves calc spacing, strings, urls, and descendant pseudo-class selectors', () => {
  const input = '/* note */ .card :is(a, b) { width: calc(100% - 1rem); content: "a /* not */ b"; background: url("../assets/a b.webp"); color: red; }';
  const out = minifyCss(input);
  assert.ok(!out.includes('/* note */'));
  assert.ok(out.includes('.card :is(a,b)'));
  assert.ok(out.includes('calc(100% - 1rem)'));
  assert.ok(out.includes('"a /* not */ b"'));
  assert.ok(out.includes('url("../assets/a b.webp")'));
  assert.ok(out.includes('color:red}'));
});

test('bundleSite builds valid hashed CSS/JS bundles and updates index.html and sw.js', () => {
  const repoRoot = fileURLToPath(new URL('../', import.meta.url));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ndw-bundle-test-'));
  try {
    for (const file of ['index.html', 'sw.js', 'favicon.svg']) {
      fs.copyFileSync(path.join(repoRoot, file), path.join(tmpDir, file));
    }
    for (const dir of ['js', 'css']) {
      fs.cpSync(path.join(repoRoot, dir), path.join(tmpDir, dir), { recursive: true });
    }
    fs.mkdirSync(path.join(tmpDir, 'public-data'), { recursive: true });
    fs.copyFileSync(path.join(repoRoot, 'public-data/warnings.json'), path.join(tmpDir, 'public-data/warnings.json'));

    const bundled = bundleSite(tmpDir);
    assert.ok(bundled.cssCount >= 10 && bundled.jsCount >= 50);
    const html = fs.readFileSync(path.join(tmpDir, 'index.html'), 'utf8');
    const cssLinks = [...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map(m => m[1]);
    const scriptSrcs = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(cssLinks, [bundled.cssBundle]);
    assert.deepEqual(scriptSrcs, [bundled.themeBundle, bundled.jsBundle]);
    assert.ok(html.includes('<script src="' + bundled.jsBundle + '" defer></script>'));
    assert.ok(!html.includes('<script src="' + bundled.themeBundle + '" defer>'));

    const jsBundleSource = fs.readFileSync(path.join(tmpDir, bundled.jsBundle), 'utf8');
    new vm.Script(jsBundleSource, { filename: bundled.jsBundle });

    const sw = fs.readFileSync(path.join(tmpDir, 'sw.js'), 'utf8');
    assert.ok(sw.includes("'./" + bundled.cssBundle + "'"));
    assert.ok(sw.includes("'./" + bundled.themeBundle + "'"));
    assert.ok(sw.includes("'./" + bundled.jsBundle + "'"));
    assert.ok(sw.includes("const LAZY_ASSETS = ["));
    assert.ok(sw.includes("networkFirstPaths"));

    const checked = checkSite(tmpDir, { requireFresh: false });
    assert.equal(checked.version.length, 16);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
