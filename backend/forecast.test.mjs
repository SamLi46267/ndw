import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { catalog, collect, steps, parsePoint, save } from './forecast.mjs';

const points = catalog();
const now = () => Date.UTC(2026, 11, 22, 7, 26);
const start = Date.UTC(2026, 11, 22, 7);
function fixture(point, i) {
  return {
    latitude: point.lat, longitude: point.lon, location_id: i, utc_offset_seconds: 0,
    hourly_units: {
      time: 'unixtime', temperature_2m: '°C', wind_gusts_10m: 'km/h',
      rain: 'mm', precipitation_probability: '%', weather_code: 'wmo code'
    },
    hourly: {
      time: Array.from({ length: steps }, (_, t) => start/1000 + 3600*t),
      temperature_2m: Array(steps).fill(-3), wind_gusts_10m: Array(steps).fill(10),
      rain: Array(steps).fill(0), precipitation_probability: Array(steps).fill(0),
      weather_code: Array(steps).fill(1)
    }
  };
}
const ok = data => ({ ok: true, status: 200, json: async () => data });

test('public reference catalog includes monitored points without provider keys', () => {
  assert.equal(points.filter(p => p.id.startsWith('cn:')).length, 77);
  assert.equal(points.filter(p => /^us:[A-Z]{2}$/.test(p.id)).length, 55);
  assert.ok(points.some(p => p.id === 'us:NY:new-york'));
  assert.ok(points.some(p => p.id === 'world:tokyo'));
  assert.ok(points.every(p => !('key' in p) && p.name));
  assert.equal(new Set(points.map(p => p.id)).size, points.length);
});

test('validates response geography, unit, forecast timestamp, sequence and missing observations', () => {
  const p = points[0];
  const row = parsePoint(p, fixture(p, 0), now(), 0);
  assert.deepEqual(row.values[0], [-3, 10, 0, 0, 1]);
  assert.equal(row.start, start);
  for (const mutate of [
    r => r.hourly.rain[0] = null, r => r.hourly.temperature_2m.pop(),
    r => r.hourly_units.wind_gusts_10m = 'mph', r => r.hourly.precipitation_probability[0] = 101,
    r => r.hourly.time[0] -= 3600, r => r.hourly.time[2] += 3600, r => r.longitude = -45,
    r => r.location_id = 1, r => r.utc_offset_seconds = 3600
  ]) {
    const data = fixture(p, 0);
    mutate(data);
    assert.equal(parsePoint(p, data, now(), 0), null);
  }
});

test('a partial update keeps the previous fetch time, archives only new forecasts, and expires stale points', async () => {
  const selected = points.slice(0, 3);
  const data = selected.map(fixture);
  const old = data.map((r, i) => parsePoint(selected[i], r, now(), i));
  old[1].at -= 6*3600000;
  old[1].start -= 6*3600000;
  old[2].at -= 12*3600000;
  old[2].start -= 12*3600000;
  data[1].hourly.wind_gusts_10m[100] = null;
  data[2].hourly.weather_code[0] = null;
  const result = await collect({ points: selected, now, request: async () => ok(data),
    previous: { version: 1, points: old } });
  assert.equal(result.failed, 2);
  assert.equal(result.snapshot.points.length, 2);
  assert.equal(result.snapshot.points[1].at, old[1].at);
  assert.deepEqual(result.archive.points.map(p => p.id), [selected[0].id]);
});

test('stops on rate limits and does not publish an empty snapshot', async () => {
  let count = 0;
  await assert.rejects(collect({ points, now, request: async () => {
    count++;
    return { ok: false, status: 429 };
  } }), /No valid forecast/);
  assert.equal(count, 1);
});

test('one shared retry, backoff and bounded batch size', async () => {
  const selected = points.slice(0, 21);
  let calls = 0;
  let waits = 0;
  const result = await collect({ points: selected, now, delay: async () => { waits++; },
    request: async url => {
      assert.equal(new URL(url).hostname, 'api.open-meteo.com');
      assert.ok(new URL(url).searchParams.get('latitude').split(',').length <= 20);
      if (++calls !== 2) throw Error('Offline');
      return ok(selected.slice(0, 20).map(fixture));
    } });
  assert.equal(calls, 3);
  assert.equal(waits, 1);
  assert.equal(result.failed, 1);
});

test('archive is point-in-time, replay-safe, and separate from public snapshots', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'forecast-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const options = { points: points.slice(0, 1), now, request: async () => ok(fixture(points[0], 0)) };
  await save(root, options);
  const archive = path.join(root, 'forecasts/2026-12-22/07.json.gz');
  const published = path.join(root, 'public-data/forecasts.json');
  const original = fs.readFileSync(published, 'utf8');
  assert.equal(gunzipSync(fs.readFileSync(archive)).toString(), original);
  const frames=JSON.parse(fs.readFileSync(path.join(root,'public-data/forecast-replay.json'))).frames;
  assert.deepEqual(frames,[[[points[0].id,points[0].name,now(),start,0,10,-3,-3]]]);
  await assert.rejects(save(root, options), /already been archived/);
  await assert.rejects(save(root, { ...options, now: () => now() + 3600000 }), /No valid forecast/);
  assert.equal(fs.readFileSync(published, 'utf8'), original);
});
