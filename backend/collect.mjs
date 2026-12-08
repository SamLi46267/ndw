import fs from 'node:fs';
import { archiveWarnings } from './alert-history.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { hasPublishableChecks, readWarningData, validateSnapshot } from './publish-snapshot.mjs';
import { mergeAlertObservations } from './alert-observations.mjs';
import { cities } from './china-cities.mjs';

export { cities };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const slot = 15 * 60000;
const cityInterval = Math.floor(cities.length / 4) * slot;
const cityRoute = key => '/alerts/v1/' + key + '.json';
// Match the primary schedule's minute offset so runner jitter does not lose slots.
const slotIndex = time => Math.floor((time - 4 * 60000) / slot);

function isDue(state, city, now) {
  const checkedAt = state.entries[cityRoute(city.key)]?.checkedAt;
  return !Number.isFinite(checkedAt) || checkedAt <= 0 || checkedAt > now || now - checkedAt >= cityInterval;
}

export function reserve(state, now, limit = 450, batch = 4, bootstrap = false, priority = '') {
  if (!Array.isArray(state.calls) || !state.entries || !Number.isInteger(state.cursor)) throw Error('Invalid quota ledger');
  state.calls = state.calls.filter(t => now - t < 86400000);
  // An interrupted run's reservations remain charged. Its cities become
  // retry candidates for a *new* reservation, never free provider attempts.
  const known = new Map(cities.map(city => [city.key, city]));
  const retry = new Set([...(state.retry || []), ...(state.pending || []).map(city => city.key)].filter(key => {
    const city = known.get(key);
    return city && isDue(state, city, now);
  }));
  state.pending = [];
  state.retry = [...retry];
  // Manual reruns cannot accelerate collection. Delayed schedules may consume
  // missed 15-minute slots, capped at one rotation and the rolling quota.
  if (now - (state.lastAttempt || 0) < slot || now < (state.providerBackoffUntil || 0)) return state;
  const initial = bootstrap && !state.initialCoverageReserved;
  const slots = state.lastAttempt ? Math.max(1, slotIndex(now) - slotIndex(state.lastAttempt)) : 1;
  const requested = initial ? cities.length - state.cursor : Math.min(cities.length, batch * slots);
  const count = Math.max(0, Math.min(requested, limit - state.calls.length));
  const chosen = new Set();
  const select = city => {
    if (!city || chosen.size >= count || chosen.has(city.key) || !isDue(state, city, now)) return;
    state.pending.push(city);
    state.calls.push(now);
    chosen.add(city.key);
    retry.delete(city.key);
  };
  // Priority and retry use the same budget and only select due cities.
  const wanted = priority
    ? cities.find(c => c.name === priority || c.name.includes(priority) || priority.includes(c.name))
    : null;
  select(wanted);
  // Keep rotation moving even when the oldest retry keeps failing.
  if (count > 1) select(known.get(retry.values().next().value));
  for (let scanned = 0; scanned < cities.length && chosen.size < count; scanned++) {
    select(cities[state.cursor % cities.length]);
    state.cursor = (state.cursor + 1) % cities.length;
  }
  state.retry = [...retry];
  if (chosen.size) state.lastAttempt = now;
  if (initial && count === requested) state.initialCoverageReserved = true;
  return state;
}

function retryAfter(response, now) {
  const value = response.headers?.get?.('retry-after')?.trim() || '';
  const requested = /^\d+$/.test(value) ? now + Number(value) * 1000 : Date.parse(value);
  return Math.max(now + 30 * 60000, Number.isSafeInteger(requested) ? requested : 0);
}

export async function collect(state, key, fetcher = fetch, now = Date.now, pause = () => new Promise(resolve => setTimeout(resolve, 300)), deadline = Infinity) {
  state.alertHistory = archiveWarnings(state.alertHistory, state.entries);
  const retry = new Set(state.retry || []);
  for (const city of state.pending || []) retry.add(city.key);
  for (const city of state.pending || []) {
    if (now() >= deadline) break;
    const route = cityRoute(city.key);
    try {
      const res = await fetcher('https://openapi.weathercn.com' + route + '?apikey=' + encodeURIComponent(key) + '&details=true&language=zh-cn', { signal: AbortSignal.timeout(10000), redirect: 'error' });
      if ([401, 403, 429].includes(res.status)) {
        if (res.status === 429) state.providerBackoffUntil = retryAfter(res, now());
        console.error('WeatherCN denied or limited the request. Remaining reservations were left charged.');
        break;
      }
      if (!res.ok || res.status !== 200) throw Error('WeatherCN request failed');
      const data = await res.json();
      if (!Array.isArray(data)) throw Error('Invalid WeatherCN payload');
      // Do not publish credential strings echoed by an upstream service.
      const safe = JSON.parse(JSON.stringify(data).split(key).join('[redacted]'));
      const checkedAt = now();
      validateSnapshot({ version: 1, generatedAt: checkedAt, entries: { [route]: { data: safe, checkedAt } } });
      state.entries[route] = { data: safe, checkedAt };
      state.alertHistory = archiveWarnings(state.alertHistory, { [route]: state.entries[route] });
      retry.delete(city.key);
    } catch { console.error('City update failed; last good result retained.'); }
    await pause();
  }
  state.pending = [];
  state.retry = [...retry];
  return state;
}

export function needsRecovery(entries, now) {
  return cities.some(({ key }) => {
    const checkedAt = entries[cityRoute(key)]?.checkedAt;
    return !Number.isFinite(checkedAt) || checkedAt > now || now - checkedAt >= 5 * 3600000;
  });
}

export async function runWarningCollection(state, previous, key, {
  persist, priority = '', recoveryOnly = false, now = Date.now, fetcher, pause
}) {
  const startedAt = now();
  if (recoveryOnly && !needsRecovery(state.entries, startedAt)) return previous;
  reserve(state, startedAt, 450, 4, true, priority);
  if (!state.pending.length) return previous;
  if (!key) throw Error('Set the WEATHERCN_API_KEY Actions secret');

  // Persist the reservation before making provider calls. The caller must reject
  // a concurrent ledger update. Only this run consumes its in-memory reservation.
  const deadline = startedAt + slot;
  // Hold each charge through the last instant at which its request could start.
  state.calls.fill(deadline, state.calls.length - state.pending.length);
  state.reservationId = randomUUID();
  await persist(state, previous, 'reserve');
  await collect(state, key, fetcher, now, pause, deadline);
  const snapshot = { version: 1, generatedAt: now(), entries: state.entries };
  const latest = hasPublishableChecks(snapshot, previous, snapshot.generatedAt) ? snapshot : previous;
  state.alertObservations = mergeAlertObservations('china', state.alertObservations, [snapshot], snapshot.generatedAt);
  await persist(state, latest, 'collect');
  return latest;
}

export function pushWarningLedger(repository, parent, ledger, snapshot, phase) {
  const git = (args, input) => execFileSync('git', args, { cwd: repository, encoding: 'utf8', input }).trim();
  const blob = value => git(['hash-object', '-w', '--stdin'], JSON.stringify(value));
  const tree = entries => git(['mktree'], entries.join('\n') + '\n');
  const backend = tree(['040000 tree ' + tree(['100644 blob ' + blob(ledger) + '\tstate.json']) + '\tdata']);
  const publicData = tree([
    '100644 blob ' + blob(snapshot) + '\twarnings.json',
    '100644 blob ' + blob({ source: 'WeatherCN', records: Object.values(ledger.alertHistory || {}) }) + '\tchina-warning-history.json'
  ]);
  const rootTree = tree(['040000 tree ' + backend + '\tbackend', '040000 tree ' + publicData + '\tpublic-data']);
  const commit = git(['commit-tree', rootTree, ...(parent ? ['-p', parent] : []), '-m', 'Update shared warning ' + phase]);
  // A normal fast-forward push rejects another job's sibling reservation.
  git(['push', 'origin', commit + ':refs/heads/ndw-data']);
  return commit;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  if (process.argv[2] !== 'run') throw Error('Expected run');
  const snapshotPath = 'public-data/warnings.json';
  const published = validateSnapshot(readWarningData(root, 'HEAD', snapshotPath));
  const remote = git('ls-remote', '--heads', 'origin', 'ndw-data');
  let parent = '';
  if (remote) {
    git('fetch', 'origin', 'ndw-data'); parent = git('rev-parse', 'FETCH_HEAD');
  }
  const previous = parent ? validateSnapshot(readWarningData(root, parent, snapshotPath)) : published;
  const state = parent ? readWarningData(root, parent, 'backend/data/state.json') :
    { calls: [], entries: { ...published.entries }, cursor: 0, lastAttempt: 0 };

  const latest = await runWarningCollection(state, previous, process.env.WEATHERCN_API_KEY, {
    persist: (ledger, snapshot, phase) => { parent = pushWarningLedger(root, parent, ledger, snapshot, phase); },
    priority: process.env.PRIORITY_CITY || '', recoveryOnly: process.env.RECOVERY_ONLY === '1'
  });
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'publish=' + hasPublishableChecks(latest, published) + '\n');
  }
}
