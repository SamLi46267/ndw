import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cities, warningTime } from './china-cities.mjs';
import gdacs from '../js/gdacs-status.js';
import nws from '../js/live-bulletins.js';

const hour = 3600000;
const retention = 31 * 24 * hour;
const root = fileURLToPath(new URL('../', import.meta.url));
const files = {
  global: { source: 'GDACS', snapshot: 'public-data/gdacs-events.json' },
  us: { source: 'NWS', snapshot: 'public-data/nws-active-alerts.json' },
  china: { source: 'WeatherCN', snapshot: 'public-data/warnings.json' }
};
const cancelled = /cancel|解除|撤销|取消|终止/i;

function hourlySeries(previous, incoming, now) {
  const latest = new Map();
  for (const point of [...previous, ...incoming]) {
    if (!Number.isSafeInteger(point?.at) || point.at <= 0 || point.at < now - retention || point.at > now ||
        !Number.isSafeInteger(point.count) || point.count < 0) continue;
    const key = Math.floor(point.at / hour);
    if (!latest.has(key) || point.at >= latest.get(key).at) latest.set(key, point);
  }
  return [...latest.values()].sort((a, b) => a.at - b.at);
}

function gdacsCount(snapshot, at) {
  // Search-only exports do not contain a verified current RSS observation.
  if (snapshot.source !== 'GDACS' || snapshot.currentFeed !== 'https://www.gdacs.org/xml/rss.xml') return null;
  const events = new Set();
  for (const feature of snapshot.features) {
    const report = feature?.properties;
    if (!report || report._active !== true || !gdacs.active(report, at) ||
        gdacs.time(report._verifiedAt) !== at || !report.eventtype || !report.eventid) return null;
    events.add(report.eventtype + ':' + report.eventid);
  }
  return events.size;
}

function feedPoint(region, snapshot) {
  const at = Date.parse(snapshot?.checkedAt);
  if (!Number.isSafeInteger(at) || snapshot.type !== 'FeatureCollection' || !Array.isArray(snapshot.features)) return [];
  const count = region === 'global' ? gdacsCount(snapshot, at) : nws.readFeed(snapshot, at).allRows.length;
  return count === null ? [] : [{ at, count }];
}

function areaStatus(area, start, end, at) {
  const action = area?.LastAction;
  if (cancelled.test([action?.English, action?.Localized].join(' '))) return 'cancelled';
  const from = warningTime(area?.StartTime || area?.startTime || start);
  const to = warningTime(area?.EndTime || area?.endTime || end);
  if (from && to && to <= from) return 'unknown';
  if ((to && to <= at) || (from && from > at)) return 'inactive';
  return from && to ? 'active' : 'unknown';
}

function warningStatus(notice, at) {
  const title = notice.HeadlineText || notice.headlineText || notice.Description?.Localized || notice.title || '';
  if (cancelled.test(title)) return 'cancelled';
  const start = notice.StartTime || notice.startTime || notice.IssueTime || notice.issueTime;
  const end = notice.ExpirationTime || notice.expirationTime || notice.EndTime || notice.endTime;
  const area = notice.Area || notice.area;
  const statuses = (Array.isArray(area) && area.length ? area : [area]).map(value => areaStatus(value, start, end, at));
  if (statuses.includes('active')) return 'active';
  if (statuses.includes('unknown')) return 'unknown';
  return statuses.every(status => status === 'cancelled') ? 'cancelled' : 'inactive';
}

export function chinaPoint(entry) {
  const at = entry?.checkedAt;
  const list = entry?.data?.alerts ?? entry?.data;
  if (!Number.isSafeInteger(at) || at <= 0 || !Array.isArray(list)) return null;
  const active = new Set();
  const cancelledIds = new Set();
  for (const notice of list) {
    if (!notice || typeof notice !== 'object' || Array.isArray(notice)) return null;
    const status = warningStatus(notice, at);
    if (status === 'inactive') continue;
    const id = notice.AlertID ?? notice.alertId ?? notice.id;
    const validId = typeof id === 'string' && id.trim() || typeof id === 'number' && Number.isSafeInteger(id);
    if (status === 'cancelled') {
      if (validId) cancelledIds.add(String(id).trim());
      continue;
    }
    if (!validId || status === 'unknown') return null;
    active.add(String(id).trim());
  }
  for (const id of cancelledIds) active.delete(id);
  return { at, count: active.size };
}

export function mergeAlertObservations(region, previous, snapshots, now = Date.now()) {
  const source = files[region].source;
  if (previous && (previous.version !== 1 || previous.source !== source)) throw Error('Invalid observation archive');
  if (region !== 'china') {
    const incoming = snapshots.flatMap(snapshot => {
      try { return feedPoint(region, snapshot); } catch { return []; }
    });
    return { version: 1, source, observations: hourlySeries(previous?.observations ?? [], incoming, now) };
  }
  const cityHistory = {};
  for (const { adcode, key } of cities) {
    const route = '/alerts/v1/' + key + '.json';
    const incoming = snapshots.flatMap(snapshot => {
      if (snapshot?.version !== 1) return [];
      if (snapshot.source === source && Array.isArray(snapshot.cities?.[adcode])) return snapshot.cities[adcode];
      const point = chinaPoint(snapshot.entries?.[route]);
      return point ? [point] : [];
    });
    const points = hourlySeries(previous?.cities?.[adcode] ?? [], incoming, now);
    if (points.length) cityHistory[adcode] = points;
  }
  return { version: 1, source, cities: cityHistory };
}

export function recordAlertObservations(region, base, snapshots, now = Date.now()) {
  const folder = path.join(base, 'public-data', 'alert-observations');
  const file = path.join(folder, region + '.json');
  let previous;
  try { previous = JSON.parse(readFileSync(file, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const result = mergeAlertObservations(region, previous, snapshots, now);
  if (JSON.stringify(result) === JSON.stringify(previous)) return result;
  mkdirSync(folder, { recursive: true });
  writeFileSync(file + '.tmp', JSON.stringify(result) + '\n');
  renameSync(file + '.tmp', file);
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [region, mode] = process.argv.slice(2);
  if (!Object.hasOwn(files, region) || mode !== undefined && mode !== '--seed') {
    throw Error('Usage: node backend/alert-observations.mjs global|us|china [--seed]');
  }
  const file = files[region].snapshot;
  const args = { cwd: root, encoding: 'utf8', maxBuffer: 100 * 1024 * 1024 };
  const local = JSON.parse(readFileSync(path.join(root, file), 'utf8'));
  const snapshots = [];
  if (mode === '--seed') {
    const commits = execFileSync('git', ['log', '--since=32.days', '--format=%H', '--', file], args).trim();
    for (const commit of commits ? commits.split('\n').reverse() : []) {
      snapshots.push(JSON.parse(execFileSync('git', ['show', commit + ':' + file], args)));
    }
  }
  const result = recordAlertObservations(region, root, [...snapshots, local]);
  const observations = result.observations?.length ?? Object.values(result.cities).reduce((total, series) => total + series.length, 0);
  console.log(result.source + ': ' + observations + ' saved active count observations');
}
