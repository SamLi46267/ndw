import { rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import bulletins from '../js/live-bulletins.js';

const endpoint = 'https://api.weather.gov/alerts/active';
const fields = ['id', 'status', 'messageType', 'event', 'severity', 'urgency', 'certainty', 'response', 'category',
  'areaDesc', 'effective', 'sent', 'expires', 'senderName', 'headline', 'description', 'instruction', 'references', 'geocode'];

function simplifyRing(ring, maxPoints = 48) {
  if (!Array.isArray(ring) || ring.length < 4) return null;
  const step = ring.length > maxPoints ? (ring.length - 1) / (maxPoints - 1) : 1;
  const out = [];
  if (step === 1) {
    for (const pt of ring) {
      if (!Array.isArray(pt) || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return null;
      out.push([Math.round(pt[0] * 1000) / 1000, Math.round(pt[1] * 1000) / 1000]);
    }
  } else {
    for (let i = 0; i < maxPoints - 1; i++) {
      const pt = ring[Math.round(i * step)];
      if (!Array.isArray(pt) || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return null;
      out.push([Math.round(pt[0] * 1000) / 1000, Math.round(pt[1] * 1000) / 1000]);
    }
    const last = ring[ring.length - 1];
    out.push([Math.round(last[0] * 1000) / 1000, Math.round(last[1] * 1000) / 1000]);
  }
  return out.length >= 4 ? out : null;
}

export function simplifyGeometry(geom) {
  if (!geom || typeof geom !== 'object' || !Array.isArray(geom.coordinates)) return null;
  if (geom.type === 'Polygon') {
    const outer = simplifyRing(geom.coordinates[0]);
    return outer ? { type: 'Polygon', coordinates: [outer] } : null;
  }
  if (geom.type === 'MultiPolygon') {
    const polys = geom.coordinates.slice(0, 4).map(poly => {
      const outer = Array.isArray(poly) ? simplifyRing(poly[0], 32) : null;
      return outer ? [outer] : null;
    }).filter(Boolean);
    return polys.length ? { type: 'MultiPolygon', coordinates: polys } : null;
  }
  return null;
}

export async function collectNws(fetcher = fetch, now = Date.now) {
  const features = [];
  const seen = new Set();
  let next = endpoint;
  let updated = null;
  let matched = null;
  while (next) {
    const url = new URL(next, endpoint);
    if (url.origin !== 'https://api.weather.gov' || url.pathname !== '/alerts/active' ||
        seen.has(url.href) || seen.size >= 20) {
      throw Error('Unexpected NWS pagination link');
    }
    seen.add(url.href);
    const res = await fetcher(url.href, {
      headers: { Accept: 'application/geo+json', 'User-Agent': 'GeoWarning (https://geowarning.cn)' },
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) {
      const problem = await res.json().catch(() => null);
      const detail = typeof problem?.detail === 'string' ? ' · ' + problem.detail.slice(0, 350) : '';
      throw Error('NWS active alerts HTTP ' + res.status + detail);
    }
    const page = await res.json();
    if (page?.type !== 'FeatureCollection' || !Array.isArray(page.features)) {
      throw Error('Unexpected NWS active alerts response');
    }
    // Check pagination metadata before flattening it out of the public file.
    if ([page.count, page.numberReturned].some(n => n != null && n !== page.features.length) ||
        (matched != null && page.numberMatched != null && matched !== page.numberMatched)) {
      throw Error('Incomplete NWS page');
    }
    matched ??= page.numberMatched;
    if (seen.size === 1) updated = page.updated || null;
    else if (updated && page.updated && Date.parse(updated) !== Date.parse(page.updated)) {
      throw Error('NWS feed changed during pagination');
    }
    for (const feature of page.features) {
      const source = feature?.properties;
      if (!source || typeof source !== 'object') throw Error('Invalid NWS alert properties');
      const properties = Object.fromEntries(fields.filter(key => Object.hasOwn(source, key)).map(key => [key, source[key]]));
      const geometry = simplifyGeometry(feature.geometry);
      features.push(geometry ? { type: 'Feature', properties, geometry } : { type: 'Feature', properties });
    }
    next = page.pagination?.next;
  }
  if (matched != null && matched !== features.length) throw Error('Incomplete NWS collection');
  const checked = now();
  const snapshot = { type: 'FeatureCollection', checkedAt: new Date(checked).toISOString(), updated, features };
  bulletins.readFeed(snapshot, checked);
  return snapshot;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dest = process.argv[2] || fileURLToPath(new URL('../public-data/nws-active-alerts.json', import.meta.url));
  try {
    const snapshot = await collectNws();
    await writeFile(dest + '.tmp', JSON.stringify(snapshot) + '\n');
    await rename(dest + '.tmp', dest);
    console.log('NWS snapshot collected at ' + snapshot.checkedAt + ' with ' + snapshot.features.length + ' messages');
  } catch (error) {
    const message = [error.message, error.cause?.code].filter(Boolean).join(' · ');
    const annotation = message.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
    console.error(process.env.GITHUB_ACTIONS ? '::error title=NWS collection failed::' + annotation : message);
    process.exitCode = 1;
  }
}
