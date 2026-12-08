import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { reserve, collect, cities, runWarningCollection, pushWarningLedger } from './collect.mjs';
import { prepareWarningPublication, readWarningData } from './publish-snapshot.mjs';

const empty = () => ({ calls: [], entries: {}, cursor: 0, lastAttempt: 0 });
const confirmedEmpty = async () => ({ ok: true, status: 200, json: async () => [] });
const complete = (state, now) => collect(state, 'synthetic-key', confirmedEmpty, () => now, async () => {});
test('initial coverage fills remaining cities once and respects existing quota', () => {
  const t = Date.now(), state = empty();
  state.cursor = 4;
  state.calls = Array(4).fill(t - 900000);
  reserve(state, t, 450, 4, true);
  assert.equal(state.pending.length, cities.length - 4);
  assert.equal(state.calls.length, cities.length);
  assert.equal(state.initialCoverageReserved, true);
  reserve(state, t + 900000, 450, 4, true);
  assert.equal(state.pending.length, 4);
  const limited = empty(); limited.calls = Array(449).fill(t);
  reserve(limited, t, 450, 4, true);
  assert.equal(limited.pending.length, 1);
  assert.equal(limited.calls.length, 450);
  assert.notEqual(limited.initialCoverageReserved, true);
});
test('rolling budget, manual reruns, interrupted reservations, rotation', () => {
  const t = Date.now(), state = empty();
  reserve(state, t);
  assert.equal(state.pending.length, 4);
  const persisted = JSON.parse(JSON.stringify(state));
  reserve(persisted, t + 1000);
  assert.equal(persisted.pending.length, 0);
  assert.equal(persisted.calls.length, 4);
  reserve(persisted, t + 900000);
  assert.equal(persisted.pending[0].adcode, cities[0].adcode);
  assert.deepEqual(persisted.pending.slice(1).map(city => city.key), cities.slice(4, 7).map(city => city.key));
  persisted.calls = Array(449).fill(t);
  reserve(persisted, t + 1800000);
  assert.equal(persisted.pending.length, 1);
  reserve(persisted, t + 2700000);
  assert.equal(persisted.pending.length, 0);
  reserve(persisted, t + 86400001);
  assert.equal(persisted.pending.length, cities.length);
});

test('delayed schedules catch up missed slots without exceeding one rotation or rolling quota', async () => {
  const t = Date.now(), state = empty();
  reserve(state, t);
  await complete(state, t);
  reserve(state, t + 3600000);
  assert.equal(state.pending.length, 16);
  assert.equal(state.pending[0].adcode, cities[4].adcode);
  assert.equal(new Set(state.pending.map(city => city.adcode)).size, 16);
  state.calls = Array(445).fill(t);
  reserve(state, t + 7 * 3600000);
  assert.equal(state.pending.length, 5);
  assert.equal(state.calls.length, 450);
  reserve(state, t + 8 * 3600000);
  assert.equal(state.pending.length, 0);
  reserve(state, t + 24 * 3600000 + 1);
  assert.equal(state.pending.length, cities.length);
  assert.equal(new Set(state.pending.map(city => city.adcode)).size, cities.length);
  const reserved = state.calls.length;
  reserve(state, t + 24 * 3600000 + 1000);
  assert.equal(state.pending.length, 0);
  assert.equal(state.calls.length, reserved);
});
test('collection preserves failed cities, counts failures and redacts credentials', async () => {
  const state = empty(), t = Date.now(); reserve(state, t);
  const route = '/alerts/v1/' + state.pending[1].key + '.json';
  state.entries[route] = { checkedAt: t - 1000, data: [] };
  let calls = 0;
  await collect(state, 'fake-secret', async () => {
    calls++;
    if (calls === 2) throw Error('offline');
    return { ok: true, status: 200, json: async () => [{ Description: 'fake-secret' }] };
  }, () => t, async () => {});
  assert.equal(calls, 4);
  assert.equal(state.calls.length, 4);
  assert.equal(state.entries[route].checkedAt, t - 1000);
  assert(!JSON.stringify(state).includes('fake-secret'));
  assert.equal(state.pending.length, 0);
});

test('missed quarter-hour slots are recovered despite runner jitter', async () => {
  const state = empty(), t = Date.parse('2026-07-10T00:12:00Z');
  reserve(state, t);
  await complete(state, t);
  reserve(state, t + 9 * 60000);
  assert.equal(state.pending.length, 0);
  reserve(state, t + 23 * 60000);
  assert.equal(state.pending.length, 8);
  assert.equal(state.pending[0].key, cities[4].key);
});

test('404 and malformed responses preserve the last good check, and rate limits stop remaining calls', async () => {
  const t = Date.parse('2026-07-10T00:12:00Z'), state = empty();
  reserve(state, t);
  const routes = state.pending.map(city => '/alerts/v1/' + city.key + '.json');
  const previous = { checkedAt: t - 60000, data: [{ AlertID: 'synthetic-prior' }] };
  state.entries[routes[0]] = previous;
  let requests = 0;
  await collect(state, 'synthetic-secret', async () => [
    { status: 404, ok: false },
    { status: 200, ok: true, json: async () => ({ error: 'malformed' }) },
    { status: 429, ok: false, headers: new Headers({ 'retry-after': '3600' }) }
  ][requests++], () => t, async () => {});
  assert.equal(requests, 3);
  assert.equal(state.calls.length, 4);
  assert.equal(state.entries[routes[0]], previous);
  assert.equal(state.entries[routes[1]], undefined);
  assert.equal(state.pending.length, 0);
  assert.equal(state.providerBackoffUntil, t + 3600000);
  assert.equal(state.retry.length, 4);
  reserve(state, t + 1800000);
  assert.equal(state.pending.length, 0);
  reserve(state, t + 3600000);
  const retried = state.pending.map(city => city.key);
  assert.equal(retried[0], cities[1].key);
  assert(!retried.includes(cities[0].key), 'Recently checked city is ineligible even after a failed direct fixture');
  assert.equal(retried.length, 16);
});

test('recovery skips covered cities and obeys the remaining rolling quota', async () => {
  const now = Date.parse('2026-07-10T06:00:00Z');
  const state = { ...empty(), calls: Array(449).fill(now - 60000), initialCoverageReserved: true, lastAttempt: now - 900000 };
  for (const { key } of cities) state.entries['/alerts/v1/' + key + '.json'] = { checkedAt: now - 60000, data: [] };
  const previous = { version: 1, generatedAt: now - 60000, entries: { ...state.entries } };
  const phases = [];
  let requests = 0;
  const options = {
    recoveryOnly: true, now: () => now, pause: async () => {},
    persist: (ledger, snapshot, phase) => phases.push([phase, ledger.calls.length, snapshot.generatedAt]),
    fetcher: async () => { requests++; return { status: 200, ok: true, json: async () => [] }; }
  };
  assert.equal(await runWarningCollection(state, previous, 'synthetic-secret', options), previous);
  assert.deepEqual(phases, []);
  state.entries['/alerts/v1/' + cities[0].key + '.json'] = { checkedAt: now - 5 * 3600000, data: [] };
  // The data branch and public snapshot agree on the old successful check.
  previous.entries = { ...state.entries };
  const latest = await runWarningCollection(state, previous, 'synthetic-secret', options);
  assert.equal(requests, 1);
  assert.deepEqual(phases, [['reserve', 450, previous.generatedAt], ['collect', 450, now]]);
  assert.equal(state.calls.at(-1), now + 900000);
  assert.equal(latest.generatedAt, now);
});

test('overlapping ledger writes cannot spend the same reservation, and a completed refresh is publishable', async t => {
  const directory = mkdtempSync(path.join(tmpdir(), 'ndw-collection-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const remote = path.join(directory, 'remote.git');
  const local = path.join(directory, 'local');
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  git(directory, 'init', '--bare', remote);
  git(directory, 'init', local);
  git(local, 'config', 'user.name', 'Synthetic fixture');
  git(local, 'config', 'user.email', 'synthetic@example.test');
  git(local, 'remote', 'add', 'origin', remote);

  const now = Date.parse('2026-07-10T06:00:00Z');
  const route = '/alerts/v1/' + cities[0].key + '.json';
  const oldEntry = { checkedAt: now - 7 * 3600000, data: [{ AlertID: 'synthetic-prior' }] };
  const previous = { version: 1, generatedAt: oldEntry.checkedAt, entries: { [route]: oldEntry } };
  const initial = { ...empty(), calls: Array(449).fill(now - 60000), entries: { ...previous.entries }, initialCoverageReserved: true };
  const base = pushWarningLedger(local, '', initial, previous, 'seed');
  let parent = base;
  const clock = { now: () => now, pause: async () => {} };
  let requests = 0;
  const completed = await runWarningCollection(structuredClone(initial), previous, 'synthetic-secret', {
    ...clock,
    persist: (ledger, snapshot, phase) => { parent = pushWarningLedger(local, parent, ledger, snapshot, phase); },
    fetcher: async () => {
      requests++;
      const published = readWarningData(remote, 'ndw-data', 'public-data/warnings.json');
      assert.deepEqual(published, previous, 'A reservation does not advance the published snapshot');
      const ledger = readWarningData(remote, 'ndw-data', 'backend/data/state.json');
      assert.equal(ledger.calls.length, 450);
      assert.equal(ledger.pending.length, 1);
      assert.equal(await runWarningCollection(ledger, previous, 'synthetic-secret', {
        ...clock, persist: () => { throw Error('Must leave the other run’s reservation in place'); },
        fetcher: async () => { requests++; throw Error('Must not reach the provider'); }
      }), previous);
      await assert.rejects(runWarningCollection(structuredClone(initial), previous, 'synthetic-secret', {
        ...clock,
        persist: (state, snapshot, phase) => pushWarningLedger(local, base, state, snapshot, phase),
        fetcher: async () => { requests++; throw Error('Must not reach the provider'); }
      }));
      return { status: 200, ok: true, json: async () => [] };
    }
  });
  assert.equal(requests, 1);
  assert.equal(git(remote, 'rev-parse', 'ndw-data'), parent);
  const ledger = readWarningData(remote, parent, 'backend/data/state.json');
  const snapshot = readWarningData(remote, parent, 'public-data/warnings.json');
  assert.equal(ledger.pending.length, 0);
  assert.deepEqual(ledger.alertObservations.cities[cities[0].adcode], [{ at: now, count: 0 }]);
  assert.deepEqual(snapshot, completed);
  const publication = prepareWarningPublication(previous, snapshot, ledger, { records: [] }, now);
  assert.deepEqual(publication.snapshot.entries[route], { checkedAt: now, data: [] });
  assert(publication.history.records.some(record => record.alert.AlertID === 'synthetic-prior'));
  assert.equal(prepareWarningPublication(publication.snapshot, snapshot, ledger, publication.history, now), null);
});
test('a requested city is reserved first without duplicates', () => {
  const t = Date.now(), state = empty();
  const target = cities[7].name;
  reserve(state, t, 450, 4, false, target);
  assert.equal(state.pending[0].name, target);
  assert.equal(state.pending.length, 4);
  assert.equal(new Set(state.pending.map(c => c.key)).size, state.pending.length);
  const unknown = empty();
  reserve(unknown, t, 450, 4, false, '不存在的城市');
  assert.equal(unknown.pending.length, 4);
});


test('regular scheduling checks only due cities and covers a full 77-city rotation', async () => {
  const start = Date.parse('2026-07-10T00:04:00Z');
  const state = { ...empty(), initialCoverageReserved: true };
  const rotationMinutes = 300;
  for (let minute = 0; minute < rotationMinutes; minute += 15) {
    const now = start + minute * 60000;
    reserve(state, now, 450, 4, true);
    assert(state.pending.length <= 4);
    for (const { key } of state.pending) {
      const prior = state.entries['/alerts/v1/' + key + '.json'];
      assert(!prior || now - prior.checkedAt >= 285 * 60000);
    }
    await complete(state, now);
  }
  assert.equal(Object.keys(state.entries).length, cities.length);
  assert(state.calls.length <= 80);
  const fresh = { ...state, calls: [], lastAttempt: 0, entries: Object.fromEntries(cities.map(({key}) =>
    ['/alerts/v1/' + key + '.json', { checkedAt: start, data: [] }])) };
  reserve(fresh, start + 60000, 450, 4, true, cities[0].name);
  assert.equal(fresh.pending.length, 0);
  assert.equal(fresh.calls.length, 0);
});
