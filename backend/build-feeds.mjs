/* Generate static Atom 1.0 syndication feeds and a unified GeoJSON active-alerts feed. */
import jma from '../js/jma.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://geowarning.cn/';

function xmlEsc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeJson(filePath) {
  try { return JSON.parse(fs.readFileSync(filePath, 'utf8')); } catch (_) { return null; }
}

function isoTime(value) {
  const ms = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : new Date(0).toISOString();
}

export function buildAtomXml({ id, title, subtitle, updated, entries }) {
  const items = entries.slice(0, 100).map(e => {
    const link = xmlEsc(e.url || SITE);
    return '  <entry>\n' +
      '    <id>' + xmlEsc(e.id) + '</id>\n' +
      '    <title>' + xmlEsc(e.title) + '</title>\n' +
      '    <link href="' + link + '"/>\n' +
      '    <updated>' + xmlEsc(isoTime(e.updated)) + '</updated>\n' +
      (e.summary ? '    <summary>' + xmlEsc(String(e.summary).slice(0, 600)) + '</summary>\n' : '') +
      (e.severity ? '    <category term="' + xmlEsc(e.severity) + '"/>\n' : '') +
      '  </entry>';
  }).join('\n');
  return '<?xml version="1.0" encoding="utf-8"?>\n' +
    '<feed xmlns="http://www.w3.org/2005/Atom">\n' +
    '  <id>' + xmlEsc(id) + '</id>\n' +
    '  <title>' + xmlEsc(title) + '</title>\n' +
    '  <subtitle>' + xmlEsc(subtitle) + '</subtitle>\n' +
    '  <link href="' + SITE + '"/>\n' +
    '  <updated>' + xmlEsc(isoTime(updated)) + '</updated>\n' +
    items + (items ? '\n' : '') +
    '</feed>\n';
}

export function buildFeeds(rootDir) {
  const folder = path.join(rootDir, 'public-data');
  const outDir = path.join(folder, 'feeds');
  fs.mkdirSync(outDir, { recursive: true });

  const quakesData = safeJson(path.join(folder, 'global-earthquakes.json'));
  const gdacsData = safeJson(path.join(folder, 'gdacs-events.json'));
  const nwsData = safeJson(path.join(folder, 'nws-active-alerts.json'));
  const chinaData = safeJson(path.join(folder, 'warnings.json'));
  const europeData = safeJson(path.join(folder, 'europe-alerts.json'));
  const japanData = safeJson(path.join(folder, 'japan-alerts.json'));

  const nowIso = new Date().toISOString();
  const globalEntries = [];
  const geoFeatures = [];

  // USGS Earthquakes (M5.5+ in Atom; M4.5+ in unified GeoJSON)
  for (const q of quakesData?.earthquakes || []) {
    if (!q?.id || !Number.isFinite(q.magnitude)) continue;
    const isMajor = q.magnitude >= 5.5 || q.alert === 'red' || q.alert === 'orange' || q.tsunami === true;
    const title = 'M' + q.magnitude.toFixed(1) + ' · ' + (q.place || 'Earthquake');
    if (isMajor) {
      globalEntries.push({
        id: 'urn:geowarning:usgs:' + q.id,
        title,
        url: q.url || SITE + '#/disasters?mode=live&event=' + encodeURIComponent(q.id),
        updated: q.updated || q.timestamp || quakesData.fetchedAt,
        severity: q.alert || (q.magnitude >= 7 ? 'red' : 'orange'),
        summary: 'Depth: ' + (Number.isFinite(q.depth_km) ? q.depth_km + ' km' : '—') + (q.tsunami ? ' · Tsunami flag set' : '')
      });
    }
    if (q.magnitude >= 4.5 && Number.isFinite(q.longitude) && Number.isFinite(q.latitude)) {
      geoFeatures.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [q.longitude, q.latitude] },
        properties: {
          id: 'usgs:' + q.id, source: 'USGS', severity: q.alert || (q.magnitude >= 6 ? 'orange' : 'moderate'),
          title, issued: isoTime(q.timestamp), expires: null, url: q.url || ''
        }
      });
    }
  }

  // GDACS Active Red/Orange in Atom; active events in GeoJSON
  for (const f of gdacsData?.features || []) {
    const p = f?.properties;
    if (!p || p._active === false) continue;
    const level = String(p.alertlevel || '').toLowerCase();
    const id = [p.eventtype, p.eventid, p.episodeid].join(':');
    const title = (p.name || p.description || p.eventtype || 'GDACS Event');
    if (level === 'red' || level === 'orange') {
      globalEntries.push({
        id: 'urn:geowarning:gdacs:' + id,
        title: '[GDACS ' + level.toUpperCase() + '] ' + title,
        url: p.url?.report || SITE + '#/disasters?mode=live&event=' + encodeURIComponent(id),
        updated: p.datemodified || p.fromdate || gdacsData.checkedAt,
        severity: level,
        summary: p.severitydata?.severitytext || p.description || ''
      });
    }
    const coords = f.geometry?.coordinates;
    if (Array.isArray(coords) && Number.isFinite(coords[0]) && Number.isFinite(coords[1])) {
      geoFeatures.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [coords[0], coords[1]] },
        properties: {
          id: 'gdacs:' + id, source: 'GDACS', severity: level || 'unknown',
          title, issued: isoTime(p.fromdate), expires: p.todate ? isoTime(p.todate) : null, url: p.url?.report || ''
        }
      });
    }
  }

  // U.S. NWS Severe & Extreme
  const usEntries = [];
  for (const f of nwsData?.features || []) {
    const p = f?.properties;
    if (!p || p.status !== 'Actual' || p.messageType === 'Cancel') continue;
    const sev = String(p.severity || '').toLowerCase();
    if (sev === 'extreme' || sev === 'severe') {
      usEntries.push({
        id: 'urn:geowarning:nws:' + p.id,
        title: p.event + (p.areaDesc ? ' — ' + p.areaDesc.slice(0, 120) : ''),
        url: 'https://api.weather.gov/alerts/' + encodeURIComponent(p.id),
        updated: p.sent || nwsData.checkedAt,
        severity: sev,
        summary: p.headline || p.instruction || p.description || ''
      });
    }
    if (f.geometry && (sev === 'extreme' || sev === 'severe' || sev === 'moderate')) {
      geoFeatures.push({
        type: 'Feature',
        geometry: f.geometry,
        properties: {
          id: 'nws:' + p.id, source: 'NWS', severity: sev,
          title: p.event, issued: p.sent ? isoTime(p.sent) : null, expires: p.expires ? isoTime(p.expires) : null,
          url: 'https://api.weather.gov/alerts/' + encodeURIComponent(p.id)
        }
      });
    }
  }

  // China active WeatherCN warnings
  const chinaEntries = [];
  for (const [routeKey, entry] of Object.entries(chinaData?.entries || {})) {
    const alerts = Array.isArray(entry?.data) ? entry.data : [];
    for (const a of alerts) {
      if (!a?.id) continue;
      chinaEntries.push({
        id: 'urn:geowarning:cn:' + a.id,
        title: a.title || (a.city || '') + ' ' + (a.type || ''),
        url: SITE + '#/detail?id=' + encodeURIComponent(a.id),
        updated: a.issuedAt || entry.checkedAt || chinaData.generatedAt,
        severity: a.level || '',
        summary: a.area || a.content || routeKey
      });
    }
  }

  // Optional Phase 4 regional feeds in unified GeoJSON when checkedAt exists
  for (const reg of [europeData, japanData]) {
    if (!reg?.checkedAt || !Array.isArray(reg.alerts)) continue;
    for (const a of reg === japanData ? jma.view(reg).alerts : reg.alerts) {
      if (!Number.isFinite(a.lon) || !Number.isFinite(a.lat)) continue;
      geoFeatures.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [a.lon, a.lat] },
        properties: {
          id: (reg.source || 'regional').toLowerCase() + ':' + a.id,
          source: reg.source, severity: a.severity || 'unknown',
          title: a.headline || a.event, issued: a.effective ? isoTime(a.effective) : null,
          expires: a.expires ? isoTime(a.expires) : null, url: a.url || ''
        }
      });
    }
  }

  const globalXml = buildAtomXml({
    id: SITE + 'public-data/feeds/global-major.xml',
    title: 'GeoWarning — Global Major Hazards',
    subtitle: 'Active Red/Orange GDACS events and M5.5+ / PAGER / Tsunami-flagged USGS earthquakes.',
    updated: quakesData?.fetchedAt || gdacsData?.checkedAt || nowIso,
    entries: globalEntries
  });
  const usXml = buildAtomXml({
    id: SITE + 'public-data/feeds/us-severe.xml',
    title: 'GeoWarning — U.S. Severe & Extreme Alerts (NWS)',
    subtitle: 'Active Severe and Extreme National Weather Service CAP alerts.',
    updated: nwsData?.checkedAt || nowIso,
    entries: usEntries
  });
  const chinaXml = buildAtomXml({
    id: SITE + 'public-data/feeds/china-active.xml',
    title: 'GeoWarning — China Active Warnings (WeatherCN)',
    subtitle: 'Active official meteorological warnings across 77 monitored Chinese cities.',
    updated: chinaData?.generatedAt || nowIso,
    entries: chinaEntries
  });
  const geoJson = {
    type: 'FeatureCollection',
    generatedAt: nowIso,
    features: geoFeatures.slice(0, 1000)
  };

  fs.writeFileSync(path.join(outDir, 'global-major.xml'), globalXml);
  fs.writeFileSync(path.join(outDir, 'us-severe.xml'), usXml);
  fs.writeFileSync(path.join(outDir, 'china-active.xml'), chinaXml);
  fs.writeFileSync(path.join(outDir, 'all-active.geojson'), JSON.stringify(geoJson));

  return {
    globalCount: Math.min(100, globalEntries.length),
    usCount: Math.min(100, usEntries.length),
    chinaCount: Math.min(100, chinaEntries.length),
    geoCount: Math.min(1000, geoFeatures.length)
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rootDir = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  console.log('Feeds built:', JSON.stringify(buildFeeds(rootDir)));
}
