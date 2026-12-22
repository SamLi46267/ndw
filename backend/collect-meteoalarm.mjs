/* Collect official EUMETNET MeteoAlarm CAP/Atom warnings into public-data/europe-alerts.json. */
import { rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const FEED_URL = 'https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-europe';

function decodeXml(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .trim();
}

function tag(block, name) {
  const m = new RegExp('<(?:[a-z0-9_-]+:)?' + name + '\\b[^>]*>([\\s\\S]*?)</(?:[a-z0-9_-]+:)?' + name + '>', 'i').exec(block);
  return m ? decodeXml(m[1]) : '';
}

function linkHref(block) {
  const m = /<link\b[^>]*href=["']([^"']+)["'][^>]*\/?>/i.exec(block);
  if (!m) return '';
  try {
    const u = new URL(decodeXml(m[1]));
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch (_) { return ''; }
}

function mapSeverity(raw) {
  const s = String(raw || '').toLowerCase();
  if (s.includes('extreme') || s === 'red') return 'extreme';
  if (s.includes('severe') || s === 'orange') return 'severe';
  if (s.includes('moderate') || s === 'yellow') return 'moderate';
  if (s.includes('minor') || s === 'green') return 'minor';
  return 'unknown';
}

export function parseMeteoAlarmAtom(xml, nowMs = Date.now()) {
  if (typeof xml !== 'string' || !xml.includes('<feed')) throw Error('Unexpected MeteoAlarm Atom response');
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('Refusing XML with DOCTYPE/ENTITY declaration');
  const entries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
  const seen = new Set();
  const alerts = [];
  for (const block of entries) {
    const id = tag(block, 'id') || tag(block, 'identifier');
    if (!id || seen.has(id)) continue;
    const status = tag(block, 'status');
    if (status && status.toLowerCase() !== 'actual') continue;
    const expiresRaw = tag(block, 'expires');
    const expiresMs = expiresRaw ? Date.parse(expiresRaw) : NaN;
    if (Number.isFinite(expiresMs) && expiresMs <= nowMs) continue;
    seen.add(id);
    const event = tag(block, 'event') || tag(block, 'title');
    const area = tag(block, 'areaDesc');
    const country = tag(block, 'country') || '';
    const effective = tag(block, 'effective') || tag(block, 'onset') || tag(block, 'sent') || tag(block, 'updated');
    alerts.push({
      id,
      country,
      area,
      event,
      severity: mapSeverity(tag(block, 'severity') || tag(block, 'awareness_level')),
      urgency: tag(block, 'urgency'),
      certainty: tag(block, 'certainty'),
      effective: effective || null,
      expires: expiresRaw || null,
      headline: tag(block, 'title') || event,
      description: tag(block, 'summary').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600),
      url: linkHref(block)
    });
    if (alerts.length >= 250) break;
  }
  return {
    version: 1,
    source: 'MeteoAlarm',
    sourceName: 'EUMETNET MeteoAlarm',
    sourceUrl: 'https://meteoalarm.org/',
    checkedAt: new Date(nowMs).toISOString(),
    alerts
  };
}

export async function collectMeteoAlarm(fetcher = fetch, now = Date.now) {
  const res = await fetcher(FEED_URL, {
    headers: { Accept: 'application/atom+xml, application/xml, text/xml', 'User-Agent': 'GeoWarning (https://geowarning.cn)' },
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw Error('MeteoAlarm HTTP ' + res.status);
  const xml = await res.text();
  return parseMeteoAlarmAtom(xml, now());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dest = process.argv[2] || fileURLToPath(new URL('../public-data/europe-alerts.json', import.meta.url));
  try {
    const snapshot = await collectMeteoAlarm();
    await writeFile(dest + '.tmp', JSON.stringify(snapshot) + '\n');
    await rename(dest + '.tmp', dest);
    console.log('MeteoAlarm collected at ' + snapshot.checkedAt + ' with ' + snapshot.alerts.length + ' alerts');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
