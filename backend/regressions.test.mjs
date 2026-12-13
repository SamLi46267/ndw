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
