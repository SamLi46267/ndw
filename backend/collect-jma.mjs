/* Collect official Japan Meteorological Agency (JMA) open JSON earthquake and tsunami advisories. */
import { rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const QUAKE_URL = 'https://www.jma.go.jp/bosai/quake/data/list.json';
const TSUNAMI_URL = 'https://www.jma.go.jp/bosai/tsunami/data/list.json';

function parseJmaCoord(cod) {
  // JMA format e.g. "+35.6+139.7-10000/"
  const m = /([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/.exec(String(cod || ''));
  if (!m) return {};
  const lat = Number(m[1]), lon = Number(m[2]);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : {};
}

function mapQuakeSeverity(maxi) {
  const s = String(maxi || '');
  if (s === '7' || s === '6+' || s === '6-') return 'extreme';
  if (s === '5+' || s === '5-') return 'severe';
  if (s === '4' || s === '3') return 'moderate';
  return 'minor';
}

export function normalizeJmaFeeds(quakes, tsunamis, nowMs = Date.now()) {
  if (!Array.isArray(quakes) && !Array.isArray(tsunamis)) throw Error('Unexpected JMA JSON response');
  const alerts = [];
  const seen = new Set();

  for (const t of Array.isArray(tsunamis) ? tsunamis.slice(0, 30) : []) {
    const id = t?.eid || t?.ctt || t?.rdt;
    if (!id || seen.has('ts:' + id)) continue;
    seen.add('ts:' + id);
    alerts.push({
      id: 'ts:' + id,
      kind: 'tsunami',
      event: t.ttl || 'Tsunami Advisory',
      area: t.anm || 'Japan Coast',
      severity: /Major Tsunami Warning|大津波/i.test(t.ttl || '') ? 'extreme' : /Warning|津波警報/i.test(t.ttl || '') ? 'severe' : 'moderate',
      urgency: 'Immediate',
      certainty: 'Observed',
      effective: t.rdt || t.at || null,
      expires: null,
      headline: [t.ttl, t.anm].filter(Boolean).join(' · '),
      description: t.ift || '',
      url: 'https://www.data.jma.go.jp/multi/tsunami/index.html'
    });
  }

  for (const q of Array.isArray(quakes) ? quakes.slice(0, 60) : []) {
    const id = q?.eid || q?.ctt || q?.rdt;
    if (!id || seen.has('eq:' + id)) continue;
    const atMs = Date.parse(q.at || q.rdt || '');
    if (Number.isFinite(atMs) && nowMs - atMs > 7 * 86400000) continue;
    seen.add('eq:' + id);
    const coords = parseJmaCoord(q.cod);
    alerts.push({
      id: 'eq:' + id,
      kind: 'earthquake',
      event: q.en_ttl || q.ttl || 'Earthquake Information',
      area: q.en_anm || q.anm || 'Japan',
      severity: mapQuakeSeverity(q.maxi),
      urgency: 'Immediate',
      certainty: 'Observed',
      effective: q.at || q.rdt || null,
      expires: null,
      headline: [q.en_anm || q.anm, q.mag ? 'M' + q.mag : '', q.maxi ? 'Shindo ' + q.maxi : ''].filter(Boolean).join(' · '),
      description: q.ift || '',
      ...coords,
      url: 'https://www.data.jma.go.jp/multi/quake/index.html'
    });
  }

  return {
    version: 1,
    source: 'JMA',
    sourceName: 'Japan Meteorological Agency',
    sourceUrl: 'https://www.jma.go.jp/',
    checkedAt: new Date(nowMs).toISOString(),
    alerts
  };
}

export async function collectJma(fetcher = fetch, now = Date.now) {
  const opts = { headers: { Accept: 'application/json', 'User-Agent': 'GeoWarning (https://geowarning.cn)' }, signal: AbortSignal.timeout(15000) };
  const [qRes, tRes] = await Promise.all([fetcher(QUAKE_URL, opts), fetcher(TSUNAMI_URL, opts)]);
  if (!qRes.ok && !tRes.ok) throw Error('JMA HTTP error: ' + qRes.status + '/' + tRes.status);
  const quakes = qRes.ok ? await qRes.json() : null;
  const tsunamis = tRes.ok ? await tRes.json() : null;
  return normalizeJmaFeeds(quakes, tsunamis, now());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dest = process.argv[2] || fileURLToPath(new URL('../public-data/japan-alerts.json', import.meta.url));
  try {
    const snapshot = await collectJma();
    await writeFile(dest + '.tmp', JSON.stringify(snapshot) + '\n');
    await rename(dest + '.tmp', dest);
    console.log('JMA collected at ' + snapshot.checkedAt + ' with ' + snapshot.alerts.length + ' alerts');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
