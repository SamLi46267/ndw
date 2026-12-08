#!/usr/bin/env node
/**
 * Collect GDACS disaster events, merge them with the existing snapshot and
 * preserve event history. Designed for GitHub Actions (Node 20).
 *
 *   node backend/collect-gdacs.mjs
 *   node backend/collect-gdacs.mjs --reconcile
 *
 * Storage is the static JSON snapshots in public-data/ (the GitHub Pages
 * "database"). Live contains only current reports within their reported time interval.
 * Complete records are retained in gdacs-disaster-history.json on every run.
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import status from '../js/gdacs-status.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const EVENTS_FILE = path.join(ROOT, 'public-data', 'gdacs-events.json');
const HISTORY_FILE = path.join(ROOT, 'public-data', 'gdacs-disaster-history.json');

const API = process.env.GDACS_API_URL || 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH';
const TYPES = process.env.GDACS_TYPES || 'WF;FL;TC;DR';
const DAYS = Math.max(1, Number(process.env.GDACS_DAYS || 60));
const NOW = new Date();
const NOW_ISO = NOW.toISOString();
const FROM = new Date(NOW.getTime() - DAYS * 86400000).toISOString().slice(0, 10);
const TO = NOW.toISOString().slice(0, 10);

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err; // Never replace an unreadable archive with an empty one.
  }
}

function writeJson(file, value) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, file);
}

function keyOf(props) {
  return [props.eventtype, props.eventid, props.episodeid].join(':');
}

async function fetchFresh() {
  const url = API + '?eventlist=' + encodeURIComponent(TYPES) +
    '&fromDate=' + encodeURIComponent(FROM) +
    '&toDate=' + encodeURIComponent(TO) +
    '&alertlevel=' + encodeURIComponent('Green;Orange;Red');
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'GeoWarning/1.0 (+https://geowarning.cn)',
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(30000)
      });
      if (!res.ok) {
        throw new Error('GDACS API HTTP ' + res.status);
      }
      const body = await res.text();
      if (!body.trim()) throw Error('GDACS SEARCH returned an empty response');
      const data = JSON.parse(body);
      if (!data || !Array.isArray(data.features)) {
        throw new Error('GDACS API returned no FeatureCollection');
      }
      return { data, url };
    } catch (err) {
      lastErr = err;
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

function bboxOf(features) {
  let minLon = 180, minLat = 90, maxLon = -180, maxLat = -90;
  features.forEach((f) => {
    const c = f && f.geometry && f.geometry.coordinates;
    if (!Array.isArray(c) || !isFinite(c[0]) || !isFinite(c[1])) { return; }
    minLon = Math.min(minLon, c[0]);
    maxLon = Math.max(maxLon, c[0]);
    minLat = Math.min(minLat, c[1]);
    maxLat = Math.max(maxLat, c[1]);
  });
  return minLon <= maxLon ? [minLon, minLat, maxLon, maxLat] : undefined;
}

// Keep complete GeoJSON records, including ended and superseded episodes.
export function mergeEvents(existing, fresh, archive, now = Date.now()) {
  const map = new Map();
  for (const f of [...(archive.features || []), ...(existing.features || []), ...fresh.features]) {
    const p = f && f.properties;
    if (p && p.eventtype != null && p.eventid != null) map.set(keyOf(p), f);
  }
  const present = new Set(fresh.features.map(f => keyOf(f.properties || {})));
  const features = [...map.values()].map(f => ({ ...f, properties: {
    ...f.properties,
    _active: present.has(keyOf(f.properties)) && status.active({ ...f.properties, _active: true }, now)
  }}));
  // A newer episode replaces an older location/report for the same event.
  const latest = new Map();
  for (const f of features) {
    const p = f.properties, key = p.eventtype + ':' + p.eventid;
    const prev = latest.get(key);
    if (!p._active) continue;
    if (!prev || Number(p.episodeid) > Number(prev.properties.episodeid)) latest.set(key, f);
  }
  for (const f of features) {
    if (latest.get(f.properties.eventtype + ':' + f.properties.eventid) !== f) f.properties._active = false;
  }
  return { live: features.filter(f => f.properties._active), history: features };
}

export function verifyCurrentFeed(feed, now = Date.now()) {
  if (feed.publishedAt) {
    const published = Date.parse(feed.publishedAt);
    if (!Number.isFinite(published) || now - published > 30 * 60000 || published > now + 5 * 60000) {
      throw Error('GDACS current RSS channel date could not be verified as recent');
    }
  }
  return feed;
}

async function fetchCurrent() {
  const response = await fetch('https://www.gdacs.org/xml/rss.xml', {
    headers: { 'User-Agent': 'GeoWarning/1.0 (+https://geowarning.cn)', Accept: 'application/rss+xml, application/xml' }, signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw Error('GDACS current feed HTTP ' + response.status);
  const feed = JSON.parse(execFileSync('python3', [path.join(HERE, 'parse-gdacs-feed.py')], {
    input: await response.text(), encoding: 'utf8', maxBuffer: 16 * 1024 * 1024
  }));
  return verifyCurrentFeed(feed);
}

export function enrichCurrentReports(current, search, savedReports, verifiedAt) {
  const exact = new Map();
  const newest = new Map();
  for (const report of [...savedReports, ...search]) {
    const p = report?.properties;
    if (!p?.eventtype || !p.eventid) continue;
    exact.set(keyOf(p), p);
    const id = p.eventtype + ':' + p.eventid;
    const previous = newest.get(id);
    if (!previous || Number(p.episodeid) >= Number(previous.episodeid)) newest.set(id, p);
  }
  return current.features.map(feature => {
    const p = feature.properties;
    const detail = p.episodeid ? exact.get(keyOf(p)) : newest.get(p.eventtype + ':' + p.eventid);
    return { ...feature, properties: {
      ...detail, ...p, name: detail?.name || p.name, description: detail?.description || p.description,
      episodeid: p.episodeid || detail?.episodeid || '', _verifiedAt: verifiedAt
    }};
  });
}

async function main() {
  const search = fetchFresh().catch(() => {
    console.warn('::warning::GDACS SEARCH enrichment unavailable; using the verified current RSS feed');
    return null;
  });
  const [enrichment, current] = await Promise.all([search, fetchCurrent()]);
  const existing = readJson(EVENTS_FILE, { features: [] });
  const archive = readJson(HISTORY_FILE, { features: [] });
  const historical = [...(archive.features || []), ...(enrichment?.data.features || [])];
  const fresh = { features: enrichCurrentReports(current, enrichment?.data.features || [],
    [...(archive.features || []), ...(existing.features || [])], NOW_ISO) };
  const merged = mergeEvents(existing, fresh, { features: historical }, NOW.getTime());
  const output = {
    type: 'FeatureCollection', generatedAt: NOW_ISO, source: 'GDACS',
    endpoint: enrichment?.url, currentFeed: 'https://www.gdacs.org/xml/rss.xml', checkedAt: NOW_ISO,
    feedPublishedAt: current.publishedAt, fromDate: FROM, toDate: TO,
    count: merged.live.length, bbox: bboxOf(merged.live), features: merged.live
  };
  // Persist history first so removal from Live can never discard a record.
  writeJson(HISTORY_FILE, {
    ...archive, type: 'FeatureCollection', source: 'GDACS', updatedAt: NOW_ISO,
    count: merged.history.length, features: merged.history
  });
  writeJson(EVENTS_FILE, output);
  console.log('GDACS: ' + merged.live.length + ' live, ' + merged.history.length + ' archived records');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((err) => {
  console.error('::error::GDACS collection failed: ' + String(err?.message || err).replace(/\r/g, '%0D').replace(/\n/g, '%0A'));
  process.exitCode = 1;
});
