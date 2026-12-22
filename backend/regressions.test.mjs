import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import status from '../js/gdacs-status.js';
import { combineReports, writeAnalysisCatalogs } from './analysis-catalogs.mjs';

function loadCoreHarness() {
  const appended = [];
  const context = {
    window: null,
    document: {
      title: '',
      createElement(tag) {
        return {
          tagName: tag.toUpperCase(),
          removed: false,
          remove() { this.removed = true; }
        };
      },
      head: {
        appendChild(node) { appended.push(node); }
      }
    },
    __require: () => ({ getLang: () => 'en', pack: () => ({ t: {} }) }),
    setTimeout,
    clearTimeout,
    Map,
    Promise,
    Error,
    Number,
    String,
    Date,
    Intl
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(new URL('../js/app-core.js', import.meta.url), 'utf8'), context);
  return { loadScript: context.window.NDCore.loadScript, appended, context };
}

test('loadScript deduplicates in-flight loads, validates initialization, enforces timeouts, and clears failures', async () => {
  const h = loadCoreHarness();

  // Deduplication while pending, then resolves.
  const p1 = h.loadScript('js/slow.js');
  const p2 = h.loadScript('js/slow.js');
  assert.equal(p1, p2);
  assert.equal(h.appended.length, 1);
  h.appended[0].onload();
  await Promise.all([p1, p2]);

  // Network error cleans script and removes cache entry so a retry attempts again.
  const errPromise = h.loadScript('js/flaky.js');
  assert.equal(h.appended.length, 2);
  h.appended[1].onerror();
  await assert.rejects(errPromise, /Failed to load/);
  assert.equal(h.appended[1].removed, true);

  // Script loads without initializing expected global -> rejects and removes script.
  const missingGlobal = h.loadScript('js/no-three.js', { check: () => Boolean(h.context.THREE) });
  assert.equal(h.appended.length, 3);
  h.appended[2].onload();
  await assert.rejects(missingGlobal, /Script did not initialize/);
  assert.equal(h.appended[2].removed, true);

  // Slow timeout rejects and removes hung script.
  const timedOut = h.loadScript('js/hung.js', { timeout: 15 });
  assert.equal(h.appended.length, 4);
  await assert.rejects(timedOut, /Timed out loading/);
  assert.equal(h.appended[3].removed, true);
});

function loadGlobalMountHarness({ loadBehavior, mountBehavior } = {}) {
  let loadCalls = 0;
  let paintCalls = 0;
  const host = { isConnected: true };
  const context = {
    window: null,
    GdacsStatus: status,
    Date,
    console,
    Promise,
    Error,
    performance: { now: () => 0 }
  };
  context.window = context;
  context.window.NDCore = {
    magnitudeColor: () => '#fff',
    loadScript(src, options) {
      loadCalls += 1;
      return Promise.resolve().then(() => loadBehavior(context, src, options)).then(() => {
        if (options?.check && !options.check()) throw new Error('Script did not initialize: ' + src);
      });
    }
  };
  context.window.NDHazardGlobe = {
    mount() {
      return mountBehavior();
    }
  };
  vm.createContext(context);
  const raw = fs.readFileSync(new URL('../js/global.js', import.meta.url), 'utf8');
  const instrumented = raw.replace(
    '  var W =',
    `  paint = function () { paintCallsHook(); };
  window.testGlobe = {
    mountEarth: (h, q, g) => mountEarth(h, q, g),
    state: () => ({ projection, unavailable3D, threeUnavailable })
  };
  var W =`
  );
  context.paintCallsHook = () => { paintCalls += 1; };
  vm.runInContext(instrumented, context);
  return {
    mountEarth: () => context.window.testGlobe.mountEarth(host, [], []),
    state: () => ({ ...context.window.testGlobe.state() }),
    get loadCalls() { return loadCalls; },
    get paintCalls() { return paintCalls; }
  };
}

test('mountEarth stops retrying and falls back to 2D if Three.js loads without window.THREE or throws on mount', async () => {
  // Case 1: script resolves 200 OK without defining window.THREE.
  const noThree = loadGlobalMountHarness({
    loadBehavior: () => {},
    mountBehavior: () => { throw new Error('should not be reached'); }
  });
  assert.equal(noThree.mountEarth(), true);
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(noThree.loadCalls, 1);
  assert.deepEqual(noThree.state(), { projection: '2d', unavailable3D: true, threeUnavailable: true });
  assert.equal(noThree.paintCalls, 1);
  // Attempting again never triggers a second script load or loop.
  assert.equal(noThree.mountEarth(), false);
  assert.equal(noThree.loadCalls, 1);

  // Case 2: window.THREE is defined with an incomplete stub so NDHazardGlobe.mount throws.
  const brokenMount = loadGlobalMountHarness({
    loadBehavior: ctx => { ctx.window.THREE = {}; },
    mountBehavior: () => { throw new Error('WebGL init crash'); }
  });
  assert.equal(brokenMount.mountEarth(), true);
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(brokenMount.loadCalls, 1);
  assert.deepEqual(brokenMount.state(), { projection: '2d', unavailable3D: true, threeUnavailable: true });
  assert.equal(brokenMount.paintCalls, 1);
});

test('GDACS analysis catalogs preserve latest datemodified distinct from earliest fromdate', () => {
  const events = combineReports([
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [10, 20] },
      properties: {
        eventtype: 'WF', eventid: '100', episodeid: 1, alertlevel: 'Orange', name: 'Fire A',
        fromdate: '2026-01-01T00:00:00Z', datemodified: '2026-01-02T03:00:00Z', country: 'Spain'
      }
    },
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [10, 20] },
      properties: {
        eventtype: 'WF', eventid: '100', episodeid: 2, alertlevel: 'Red', name: 'Fire A',
        fromdate: '2026-01-03T00:00:00Z', datemodified: '2026-01-08T12:30:00Z', country: 'Spain'
      }
    },
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [20, 30] },
      properties: {
        eventtype: 'FL', eventid: '200', episodeid: 1, alertlevel: 'Green', name: 'Flood B',
        fromdate: '2026-01-04T00:00:00Z', country: 'Italy'
      }
    }
  ], Date.parse('2026-01-01T00:00:00Z'), () => {});

  const fire = events.find(e => e.properties.eventid === '100');
  const flood = events.find(e => e.properties.eventid === '200');
  assert.equal(fire.properties.fromdate, '2026-01-01T00:00:00.000Z');
  assert.equal(fire.properties.datemodified, '2026-01-08T12:30:00.000Z');
  assert.equal(flood.properties.fromdate, '2026-01-04T00:00:00.000Z');
  assert.equal(flood.properties.datemodified, null);

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ndw-gdacs-catalog-'));
  try {
    const pub = path.join(root, 'public-data');
    const hist = path.join(pub, 'global-history');
    fs.mkdirSync(hist, { recursive: true });
    fs.writeFileSync(path.join(hist, 'index.json'), JSON.stringify({ quake: [], gdacs: ['2026-01'] }));
    fs.writeFileSync(path.join(hist, 'gdacs-2026-01.json'), JSON.stringify({
      features: [{
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [10, 20] },
        properties: {
          eventtype: 'WF', eventid: '100', episodeid: 1, alertlevel: 'Red', name: 'Fire A',
          fromdate: '2026-01-01T00:00:00Z', datemodified: '2026-01-08T12:30:00Z', country: 'Spain'
        }
      }]
    }));
    fs.writeFileSync(path.join(pub, 'gdacs-disaster-history.json'), JSON.stringify({
      features: [{
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [20, 30] },
        properties: {
          eventtype: 'FL', eventid: '200', episodeid: 1, alertlevel: 'Green', name: 'Flood B',
          fromdate: '2026-01-04T00:00:00Z', country: 'Italy'
        }
      }]
    }));
    writeAnalysisCatalogs(pub, 'gdacs', { reports: false });
    const catalog = JSON.parse(fs.readFileSync(path.join(pub, 'history-catalog/gdacs.json'), 'utf8'));
    const fireRow = catalog.rows.find(r => r[1] === '100');
    const floodRow = catalog.rows.find(r => r[1] === '200');
    assert.equal(fireRow[4], '2026-01-01T00:00:00.000Z');
    assert.equal(fireRow[9], '2026-01-08T12:30:00.000Z');
    assert.equal(floodRow[4], '2026-01-04T00:00:00.000Z');
    assert.equal(floodRow[9], null);
    assert.ok(Array.isArray(catalog.places));
    const firePlaces = catalog.places[fireRow[10]];
    const floodPlaces = catalog.places[floodRow[10]];
    assert.ok(firePlaces.some(label => Array.isArray(label) && label[0] === '西班牙' && label[1] === 'Spain'));
    assert.ok(floodPlaces.some(label => Array.isArray(label) && label[0] === '意大利' && label[1] === 'Italy'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('all six locales define required mini-game upgrade keys', () => {
  const ctx = {
    window: { __modules: {} },
    localStorage: { getItem: () => null },
    navigator: { language: 'en' }
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL('../js/i18n.js', import.meta.url), 'utf8'), ctx);
  const i18n = ctx.window.__modules.i18n;
  const required = [
    'gameAquaHow', 'gamePyroHow', 'gamePause', 'gameResume', 'gamePaused',
    'gameRestart', 'gameSoundOn', 'gameSoundOff', 'gameWind', 'gameWindCalm',
    'gamePar', 'gameEmberBonus', 'gameCalloutBuzzer', 'gameCalloutDeadeye', 'gameCalloutAwesome'
  ];
  for (const lang of ['zh', 'en', 'es', 'fr', 'it', 'ja']) {
    const pack = i18n.pack(lang).t;
    for (const key of required) {
      assert.equal(typeof pack[key], 'string', `${lang}.${key} should be a string`);
      assert.ok(pack[key].trim().length > 0, `${lang}.${key} should be non-empty`);
    }
  }
});

test('PyroGuard Held-Karp solver matches brute force and AquaSentry wind drifts downwind', () => {
  const ctx = {
    window: null,
    localStorage: { getItem: () => null },
    Math, Infinity, Number, Boolean, String, Array, Object, Set, Map, Float64Array, Int16Array, Error
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL('../js/games.js', import.meta.url), 'utf8'), ctx);
  const games = ctx.window.NDGames;

  const grid = [
    [0, 0, 1, 0, 0, 0, 0],
    [0, 2, 1, 0, 3, 2, 0],
    [0, 0, 0, 0, 0, 0, 0],
    [1, 3, 0, 1, 2, 0, 0],
    [0, 0, 0, 0, 0, 0, 0],
    [0, 1, 2, 0, 3, 1, 0],
    [0, 0, 0, 0, 0, 0, 0]
  ];
  const start = { r: 6, c: 0 };
  const piles = [
    { r: 0, c: 0 }, { r: 0, c: 6 }, { r: 2, c: 3 },
    { r: 4, c: 2 }, { r: 4, c: 6 }, { r: 6, c: 6 }, { r: 1, c: 3 }
  ];

  function bfsDist(st) {
    const n = grid.length;
    const d = Array.from({ length: n }, () => Array(n).fill(Infinity));
    d[st.r][st.c] = 0;
    const q = [st];
    for (let h = 0; h < q.length; h++) {
      const cur = q[h];
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = cur.r + dr, nc = cur.c + dc;
        if (nr >= 0 && nc >= 0 && nr < n && nc < n && grid[nr][nc] === 0 && d[nr][nc] > d[cur.r][cur.c] + 1) {
          d[nr][nc] = d[cur.r][cur.c] + 1;
          q.push({ r: nr, c: nc });
        }
      }
    }
    return d;
  }

  const pts = [start, ...piles];
  const dist = pts.map(p => {
    const d = bfsDist(p);
    return pts.map(q => d[q.r][q.c]);
  });
  let bruteLen = Infinity;
  function search(cur, mask, acc) {
    if (acc >= bruteLen) return;
    if (mask === (1 << piles.length) - 1) { bruteLen = acc; return; }
    for (let i = 0; i < piles.length; i++) {
      if (!(mask & (1 << i))) search(i + 1, mask | (1 << i), acc + dist[cur][i + 1]);
    }
  }
  search(0, 0, 0);

  const sol = games.solveShortestTour(grid, start, piles);
  assert.equal(sol.len, bruteLen);
  assert.equal(sol.pathCells.length, bruteLen + 1);
  assert.deepEqual(sol.pathCells[0], start);
  for (let i = 1; i < sol.pathCells.length; i++) {
    const prev = sol.pathCells[i - 1], curr = sol.pathCells[i];
    assert.equal(grid[curr.r][curr.c], 0);
    assert.equal(Math.abs(curr.r - prev.r) + Math.abs(curr.c - prev.c), 1);
  }
  for (const pile of piles) {
    assert.ok(sol.pathCells.some(c => c.r === pile.r && c.c === pile.c));
  }

  const pitch = 30 * Math.PI / 180;
  const calm = games.simulateAquaLanding(0, pitch, 0);
  const windEast = games.simulateAquaLanding(0, pitch, 4.0);
  const windWest = games.simulateAquaLanding(0, pitch, -4.0);
  assert.ok(Math.abs(calm.x) < 1e-6);
  assert.ok(-0.7 - calm.z > 30 && -0.7 - calm.z < 35);
  assert.ok(windEast.x > 2.0, `Expected +X downwind drift, got ${windEast.x}`);
  assert.ok(windWest.x < -2.0, `Expected -X downwind drift, got ${windWest.x}`);

  assert.equal(games.shouldAquaTimeout(0, true, 0, 1), false);
  assert.equal(games.shouldAquaTimeout(0, false, 0, 1), true);
  assert.equal(games.shouldAquaTimeout(0, false, 1, 1), false);
  assert.equal(games.shouldAquaTimeout(0.2, false, 0, 1), false);

  assert.equal(games.evaluateAquaCallout({ postBuzzer: true, minDist: 0.2, savedThisShot: 2, windX: 3, streak: 3 }), 'buzzer');
  assert.equal(games.evaluateAquaCallout({ postBuzzer: false, minDist: 0.5, savedThisShot: 2, windX: 3, streak: 3 }), 'deadeye');
  assert.equal(games.evaluateAquaCallout({ postBuzzer: false, minDist: 1.5, savedThisShot: 2, windX: 0, streak: 1 }), 'awesome');
  assert.equal(games.evaluateAquaCallout({ postBuzzer: false, minDist: 1.5, savedThisShot: 1, windX: 3.4, streak: 1 }), 'awesome');
  assert.equal(games.evaluateAquaCallout({ postBuzzer: false, minDist: 1.5, savedThisShot: 1, windX: 0, streak: 2 }), 'awesome');
  assert.equal(games.evaluateAquaCallout({ postBuzzer: false, minDist: 1.5, savedThisShot: 1, windX: 0, streak: 1 }), '');
});

