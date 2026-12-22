// Six-hour UTC snapshots of public reference points only. No device locations.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import core from "../js/forecast-core.js";
import { gzipSync, gunzipSync } from 'node:zlib';
import { setTimeout as sleep } from 'node:timers/promises';
import { cities } from './china-cities.mjs';
import saved from '../js/saved-places.js';
import bulletins from '../js/live-bulletins.js';

const hour = 3600000;
export const steps = 186;
const units = {
  temperature_2m: '°C', wind_gusts_10m: 'km/h', rain: 'mm',
  precipitation_probability: '%', weather_code: 'wmo code'
};
const fields = Object.keys(units);
const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const slug = name => name.normalize('NFD').replace(/[^a-zA-Z ]/g, '').toLowerCase().replace(/ +/g, '-');

export function catalog() {
  const window = { __modules: {} };
  runInNewContext(read('js/i18n.js'), { window });
  const points = cities.map(({ adcode, name, lat, lng }) => ({
    id: 'cn:' + adcode, name: window.__modules.i18n.placeName(name, 'en'), lat, lon: lng
  }));
  for (const [code, name] of Object.entries(bulletins.areas)) {
    const [lat, lon] = saved.usPoints[code];
    points.push({ id: 'us:' + code, name, lat, lon });
  }
  const states = {
    'new-york': 'NY', 'los-angeles': 'CA', chicago: 'IL', miami: 'FL', atlanta: 'GA',
    houston: 'TX', 'washington-dc': 'DC', 'san-francisco': 'CA', denver: 'CO'
  };
  let international = 0;
  for (const { name, lat, lon, country } of JSON.parse(read('assets/world-cities.json'))) {
    if (['China', 'Hong Kong S.A.R.', 'Taiwan'].includes(country)) continue;
    const key = slug(name);
    const us = country === 'United States of America';
    if (us ? !states[key] : international >= 60) continue;
    if (!us) international++;
    points.push({ id: us ? 'us:' + states[key] + ':' + key : 'world:' + key, name, lat, lon });
  }
  if (points.length > 210 || new Set(points.map(p => p.id)).size !== points.length ||
    points.some(p => !validCoords(p.lat, p.lon))) throw Error('Invalid or over-budget forecast catalog');
  return points;
}

function validCoords(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

function validValues(row) {
  return Array.isArray(row) && row.length === fields.length && row.every(Number.isFinite) &&
    row[0] >= -100 && row[0] <= 70 && row[1] >= 0 && row[1] <= 600 &&
    row[2] >= 0 && row[2] <= 1000 && row[3] >= 0 && row[3] <= 100 &&
    Number.isInteger(row[4]) && row[4] >= 0 && row[4] <= 99;
}

export function parsePoint(point, data, at, index) {
  const series = data?.hourly;
  const u = data?.hourly_units;
  const start = series?.time?.[0] * 1000;
  if (!validCoords(data?.latitude, data?.longitude) ||
      saved.distanceKm(data.latitude, data.longitude, point.lat, point.lon) > 75 ||
      (data.location_id ?? 0) !== index || data.utc_offset_seconds !== 0 ||
      start !== Math.floor(at / hour) * hour || u?.time !== 'unixtime' ||
      !Array.isArray(series.time) || series.time.length !== steps ||
      fields.some(k => u[k] !== units[k] || !Array.isArray(series[k]) || series[k].length !== steps)) return null;
  const values = [];
  for (let i = 0; i < steps; i++) {
    const row = fields.map(k => series[k][i]);
    if (series.time[i] !== (start + i * hour) / 1000 || !validValues(row)) return null;
    values.push(row);
  }
  return { ...point, at, start, values };
}

function urlFor(batch) {
  const params = new URLSearchParams({
    latitude: batch.map(p => p.lat).join(','), longitude: batch.map(p => p.lon).join(','),
    hourly: fields.join(','), forecast_hours: steps, timeformat: 'unixtime'
  });
  return 'https://api.open-meteo.com/v1/forecast?' + params;
}

export async function collect({ points = catalog(), previous, request = fetch, now = Date.now, delay = sleep } = {}) {
  const last = new Map((previous?.version === 1 ? previous.points : []).map(p => [p.id, p]));
  const fresh = new Map();
  // At most 11 batches plus a single retry across the whole run. Stop on quota responses.
  let retry = true;
  outer: for (let i = 0; i < points.length; i += 20) {
    const batch = points.slice(i, i + 20);
    while (true) {
      try {
        const response = await request(urlFor(batch), { signal: AbortSignal.timeout(20000) });
        if (response.status === 429 || response.status === 403) break outer;
        if (!response.ok && response.status < 500) break;
        if (!response.ok) throw Error('Provider unavailable');
        const json = await response.json();
        const data = Array.isArray(json) ? json : [json];
        const at = now();
        if (data.length === batch.length) batch.forEach((point, index) => {
          const parsed = parsePoint(point, data[index], at, index);
          if (parsed) fresh.set(point.id, parsed);
        });
        break;
      } catch {
        if (!retry) break;
        retry = false;
        await delay(2500);
      }
    }
  }
  if (!fresh.size) throw Error('No valid forecast returned, keeping the previous snapshot');
  const available = [];
  for (const p of points) {
    const old = last.get(p.id);
    if (fresh.has(p.id)) available.push(fresh.get(p.id));
    else if (old && old.lat === p.lat && old.lon === p.lon && old.at <= now() && now() - old.at < 12 * hour &&
      old.start === Math.floor(old.at / hour) * hour && Array.isArray(old.values) &&
      old.values.length === steps && old.values.every(validValues)) available.push(old);
  }
  return {
    snapshot: { version: 1, points: available },
    archive: { version: 1, points: [...fresh.values()] },
    failed: points.length - fresh.size
  };
}

export function replay(folder) {
  const frames = [];
  // Only already archived public reference forecasts, no labels or trial scores.
  const names = fs.readdirSync(folder).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)).sort().slice(-8);
  for (const day of names) {
    const base = path.join(folder, day);
    for (const name of fs.readdirSync(base).filter(f=>/^\d{2}\.json\.gz$/.test(f)).sort()) {
      const batch = JSON.parse(gunzipSync(fs.readFileSync(path.join(base,name))));
      if (batch.version!==1) throw Error('Unknown forecast archive');
      const rows = batch.points.flatMap(point=>{
        const s=core.summarize(point,24,point.at);
        return s ? [[s.id,s.name,s.at,s.from,s.rain,s.gust,s.low,s.high]] : [];
      });
      if (rows.length) frames.push(rows);
    }
  }
  return {version:1,frames:frames.slice(-28)};
}

export async function save(root, options = {}) {
  const snapshotFile = path.join(root, 'public-data/forecasts.json');
  const now = new Date((options.now ?? Date.now)()).toISOString();
  const archiveFile = path.join(root, 'forecasts', now.slice(0, 10), now.slice(11, 13) + '.json.gz');
  if (fs.existsSync(archiveFile)) throw Error('This forecast hour has already been archived');
  const previous = fs.existsSync(snapshotFile) ? JSON.parse(fs.readFileSync(snapshotFile, 'utf8')) : null;
  const { snapshot, archive, failed } = await collect({ ...options, previous });
  fs.mkdirSync(path.dirname(archiveFile), { recursive: true });
  fs.mkdirSync(path.dirname(snapshotFile), { recursive: true });
  fs.writeFileSync(archiveFile, gzipSync(JSON.stringify(archive)), { flag: 'wx' });
  fs.writeFileSync(snapshotFile + '.tmp', JSON.stringify(snapshot));
  fs.renameSync(snapshotFile + '.tmp', snapshotFile);
  const replayFile = path.join(root,'public-data/forecast-replay.json');
  fs.writeFileSync(replayFile + '.tmp',JSON.stringify(replay(path.join(root,'forecasts'))));
  fs.renameSync(replayFile + '.tmp',replayFile);
  console.log('Updated forecast points:', archive.points.length);
  if (failed) console.warn('::warning::Forecast points missing a fresh update: ' + failed);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await save(process.argv[2] || fileURLToPath(new URL('../', import.meta.url)));
}
