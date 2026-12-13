import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function createApi(fetch) {
  const modules = {};
  const storage = new Map();
  const context = vm.createContext({
    window: { __modules: modules }, navigator: { onLine: true }, URL, AbortSignal, fetch,
    wx: {
      getStorageSync: key => storage.get(key),
      setStorageSync: (key, value) => storage.set(key, value),
      getStorageInfoSync: () => ({ keys: [...storage.keys()] }),
      removeStorageSync: key => storage.delete(key)
    },
    __require: name => modules[name]
  });
  for (const name of ['config', 'data', 'cities', 'i18n', 'reliability', 'api']) {
    vm.runInContext(fs.readFileSync(new URL('../js/' + name + '.js', import.meta.url), 'utf8'), context);
  }
  return modules;
}

test('China markers reflect valid areas, preserving uncertain scans separately from confirmed empty ones', () => {
  const { api } = createApi();
  const now = Date.parse('2026-12-12T14:00:00Z'), checkedAt = now - 60000;
  const expired = { level: 'red', startsAt: now - 3600000, endsAt: now };
  const valid = { level: 'blue', areaPeriods: [
    { start: now - 3600000, end: now - 1 }, { start: checkedAt, end: now + 60000 }
  ] };
  const unconfirmed = [expired, { ...expired, endsAt: now + 1000, cancelled: true },
    { level: 'yellow', startsAt: now + 1000, endsAt: now + 2000 }, { level: 'orange' }];
  const alerts = [...unconfirmed, valid];
  const map = api.cityMapStatus(alerts, checkedAt, now);
  assert.equal(map.level, 'blue');
  assert.equal(map.count, 1);
  assert.equal(map.unavailable, false);
  assert.equal(api.activeCityWarnings(alerts, checkedAt, now)[0], valid);
  const past = api.cityMapStatus(unconfirmed, checkedAt, now);
  assert.equal(past.unavailable, true);
  assert.equal(past.count, 4);
  assert.equal(past.checkedAt, checkedAt);
  assert.equal(api.cityMapStatus([], checkedAt, now).unavailable, false);
  assert.equal(api.cityMapStatus([], checkedAt, now + 21600000).unavailable, true);
});

test('one shared file serves the map and coverage excludes older republished scans', async () => {
  let snapshot;
  const urls = [];
  const { api, cities } = createApi(async url => {
    urls.push(url);
    return { ok: true, json: async () => snapshot };
  });
  const rows = cities.PROVINCES.flatMap(province => cities.getCitiesOfProvince(province.name));
  const checkedAt = Date.now() - 10000;
  snapshot = { version: 1, entries: Object.fromEntries(rows.map(city =>
    ['/alerts/v1/' + city.key + '.json', { checkedAt, data: [] }])) };
  const statuses = await api.fetchCitiesStatus(rows, { requirePublished: true });
  assert.equal(statuses.length, 77);
  assert.equal(statuses.every(s => s.status === 'none'), true);
  assert.equal(urls.length, 1);
  assert.equal(api.getSnapshotInfo().checked, 77);
  const route = '/alerts/v1/' + rows[0].key + '.json';
  snapshot = { version: 1, entries: { ...snapshot.entries,
    [route]: { checkedAt: checkedAt - 1, data: [] }, '/alerts/v1/unmonitored.json': { checkedAt, data: [] } } };
  api.refreshSnapshot();
  const [first] = await api.fetchCitiesStatus(rows, { requirePublished: true });
  assert.equal(first.status, 'unknown');
  assert.equal(api.getSnapshotInfo().checked, 76);
  assert.equal(urls.length, 2);
  assert.ok(urls.every(url => url.startsWith('public-data/warnings.json?')));
});
