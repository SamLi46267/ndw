import fs from 'node:fs';
import path from 'node:path';
import { cities } from './china-cities.mjs';
import { mergeAlertObservations } from './alert-observations.mjs';
import gdacs from '../js/gdacs-status.js';

const day = 86400000;

function read(folder, name) {
  try {
    return JSON.parse(fs.readFileSync(path.join(folder, name + '.json'), 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Cannot read optional feed', name);
    return null;
  }
}

// A recorded zero is a successful observation. Missing hours remain unobserved.
function history(points, until) {
  const hours = new Set();
  const start = until - 7 * day;
  for (const row of points || []) {
    if (!Number.isSafeInteger(row?.at) || row.at < start || row.at >= until ||
        !Number.isSafeInteger(row.count) || row.count < 0) continue;
    hours.add(Math.floor((row.at - start) / 3600000));
  }
  const counts = Array(7).fill(0);
  for (const hour of hours) counts[Math.floor(hour / 24)]++;
  return counts;
}

export function buildSourceHealth(folder, now = Date.now()) {
  const until = Math.floor(now / day) * day;
  const manifest = { version: 1, until, cities: {} };
  const alerts = read(folder, 'warnings');
  const checks = read(folder, 'alert-observations/china');
  for (const { adcode, key } of cities) {
    const entry = alerts?.entries?.['/alerts/v1/' + key + '.json'];
    const points = checks?.version === 1 && checks.source === 'WeatherCN' ? checks.cities?.[adcode] : null;
    manifest.cities[adcode] = { at: entry?.checkedAt ?? null, hours: history(Array.isArray(points) ? points : [], until) };
  }
  for (const [region, name, source] of [['global', 'gdacs-events', 'GDACS'], ['us', 'nws-active-alerts', 'NWS']]) {
    const snapshot = read(folder, name);
    const archive = read(folder, 'alert-observations/' + region);
    const valid = mergeAlertObservations(region, null, [snapshot], now).observations;
    const points = archive?.version === 1 && archive.source === source ? archive.observations : null;
    manifest[source] = { at: valid[0]?.at ?? null, hours: history(Array.isArray(points) ? points : [], until) };
  }
  const quakes = read(folder, 'global-earthquakes');
  const quakeWindow = gdacs.quakeWindow(quakes, now);
  if (quakeWindow && ['USGS', 'APIZERO'].includes(quakes.source)) {
    manifest.quakes = { at: quakeWindow.checkedAt, source: quakes.source };
  }
  const catalog = read(folder, 'global-quakes-history');
  if (Array.isArray(catalog?.range) && catalog.range.length === 2 && catalog.range.every(Number.isSafeInteger)) {
    manifest.quakeRange = catalog.range;
  }
  return manifest;
}

export function writeRecentGdacs(folder, now = Date.now()) {
  const archive = read(folder, 'gdacs-disaster-history');
  const filename = path.join(folder, 'gdacs-map-recent.json');
  if (!Array.isArray(archive?.features)) {
    fs.rmSync(filename, { force: true });
    return;
  }
  const start = now - 32 * day;
  const features = archive.features.filter(feature => {
    const p = feature?.properties;
    return p && [p.fromdate, p.todate, p.datemodified].some(value => gdacs.time(value) >= start);
  });
  const range = [start, now].map(at => new Date(at).toISOString().slice(0, 10));
  fs.writeFileSync(filename, JSON.stringify({ ...archive, count: features.length, range, features }));
}
