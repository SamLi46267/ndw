/* The two JMA lists are bulletin histories, not inventories of active warnings. */
import { readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import jma from '../js/jma.js';

const base = 'https://www.jma.go.jp/bosai/';
const issued = row => jma.time(row.rdt || row.at);
const cancelled = row => /取消|解除|撤回|cancel|lifted|withdraw/i.test([row.ift, row.ttl, row.en_ttl].join(' '));

function latest(rows, now) {
  const byId = new Map();
  let complete = Array.isArray(rows);
  for (const row of complete ? rows : []) {
    const id = row?.eid || row?.ctt;
    if (!id || !(issued(row) <= now)) { complete = false; continue; }
    const old = byId.get(id);
    if (!old || issued(row) > issued(old) || (issued(row) === issued(old) &&
        (cancelled(row) || (!cancelled(old) && Number(row.ser) > Number(old.ser))))) byId.set(id, row);
  }
  return { complete, items: [...byId.values()].sort((a,b) => issued(b) - issued(a)) };
}

function report(row, kind) {
  const quake = kind === 'earthquake';
  const area = row.en_anm || row.anm || 'Japan';
  const event = row.en_ttl || row.ttl || 'JMA';
  const item = {
    id: (quake ? 'eq:' : 'ts:') + (row.eid || row.ctt), kind, event, area,
    effective: (quake && row.at) || row.rdt || row.at, issued: row.rdt || null,
    headline: (quake ? [area, row.mag && 'M' + row.mag, row.maxi && 'Shindo ' + row.maxi] : [event, area]).filter(Boolean).join(' · '),
    description: row.ift || '', url: jma.links[kind]
  };
  const coord = /^([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/.exec(row.cod);
  if (quake && coord && Math.abs(+coord[1]) <= 90 && Math.abs(+coord[2]) <= 180) {
    item.lat = +coord[1]; item.lon = +coord[2];
  }
  item.category = cancelled(row) ? 'cancelled' : jma.category(item);
  return item;
}

function confirmedAreas(row, detail, item, now) {
  const head = detail?.Head;
  const areas = detail?.Body?.Tsunami?.Forecast?.Item;
  if (detail?.Control?.Status !== '通常' || !head || !row.eid || head.EventID !== row.eid ||
      jma.time(head.ReportDateTime) !== issued(row)) return [];
  if (head.InfoType === '取消' || /解除|取消/.test(head.Title || '')) {
    item.category = 'cancelled';
    return [];
  }
  if (!['発表','訂正'].includes(head.InfoType) ||
      !['発表','訂正'].includes(row.ift) ||
      !(jma.time(head.TargetDateTime) <= now) ||
      !(jma.time(head.ValidDateTime) > issued(row)) || !Array.isArray(areas) ||
      !/(津波警報|津波注意報)/.test(head.Title || '')) return [];
  const kinds = new Map((Array.isArray(row.kind) ? row.kind : []).map(k => [k?.code,k?.kind]));
  const result = [];
  for (const part of areas) {
    const areaKind = part?.Category?.Kind?.Name;
    const code = part?.Area?.Code;
    if (!code || !Object.hasOwn(jma.levels, areaKind) || kinds.get(code) !== areaKind) continue;
    const area = part.Area.enName || part.Area.Name;
    if (!area) continue;
    result.push({ ...item, id: item.id + ':' + code, area, areaKind, confirmed: true,
      category: 'active', effective: head.TargetDateTime, expires: head.ValidDateTime,
      headline: areaKind + ' · ' + area });
  }
  return result;
}

export function normalizeJmaFeeds(quakes, tsunamis, nowMs = Date.now(), details = new Map(), previous) {
  const q = latest(quakes, nowMs), t = latest(tsunamis, nowMs);
  if (!q.complete && !q.items.length && !t.complete && !t.items.length) throw Error('No usable JMA response');
  const coverage = { quake: q.complete, tsunami: t.complete };
  const reports = [], alerts = [];
  for (const row of q.items.slice(0, 60)) {
    const age = nowMs - jma.time(row.at || row.rdt);
    if (!Number.isFinite(age) || age < 0) { coverage.quake = false; continue; }
    if (age <= 7 * 86400000) reports.push(report(row, 'earthquake'));
  }
  for (const row of t.items.slice(0, 30)) {
    const item = report(row, 'tsunami');
    const areas = item.category === 'unknown' ? confirmedAreas(row, details.get(row.json), item, nowMs) : [];
    if (areas.length) alerts.push(...areas);
    else reports.push(item);
  }
  // A failed component keeps original report timestamps, never an active count.
  if (previous && previous.source === 'JMA') {
    const old = jma.view(previous, nowMs);
    for (const row of [...old.alerts, ...old.reports]) {
      if ((row.kind === 'tsunami' ? !t.complete : !q.complete) &&
          ![...alerts,...reports].some(a => a.id === row.id || row.id.startsWith(a.id + ':'))) {
        reports.push({ ...row, category: row.category === 'active' ? 'unknown' : row.category });
      }
    }
  }
  const data = { version: 2, source: 'JMA', sourceName: 'Japan Meteorological Agency', sourceUrl: 'https://www.jma.go.jp/',
    checkedAt: new Date(nowMs).toISOString(), coverage, reports, alerts };
  const view = jma.view(data, nowMs);
  return { ...data, reports: view.reports, alerts: view.alerts };
}

export async function collectJma(fetcher = fetch, now = Date.now, previous) {
  async function get(path) {
    try {
      const res = await fetcher(base + path, { headers: { Accept: 'application/json', 'User-Agent': 'GeoWarning (https://geowarning.cn)' },
        signal: AbortSignal.timeout(15000) });
      return res.ok ? await res.json() : null;
    } catch { return null; }
  }
  const [quakes, tsunamis] = await Promise.all([get('quake/data/list.json'), get('tsunami/data/list.json')]);
  const details = new Map();
  // Only follow recent potential alerts. Never request a URL supplied by a bulletin.
  const at = now();
  const candidates = latest(tsunamis, at).items.filter(row => !cancelled(row) &&
    at - issued(row) < 86400000 && /^\d{14}_\d+_VTSE41_\d+\.json$/.test(row.json) &&
    Array.isArray(row.kind) && row.kind.some(k => Object.hasOwn(jma.levels,k?.kind)));
  await Promise.all(candidates.slice(0, 4).map(async row => details.set(row.json, await get('tsunami/data/' + row.json))));
  return normalizeJmaFeeds(quakes, tsunamis, at, details, previous);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dest = process.argv[2] || fileURLToPath(new URL('../public-data/japan-alerts.json', import.meta.url));
  try {
    const raw = await readFile(dest, 'utf8').catch(e => { if (e.code !== 'ENOENT') throw e; });
    const previous = raw && JSON.parse(raw);
    const snapshot = await collectJma(fetch, Date.now, previous);
    if (jma.time(snapshot.checkedAt) <= jma.time(previous?.checkedAt)) throw Error('Newer JMA snapshot already present');
    await writeFile(dest + '.tmp', JSON.stringify(snapshot) + '\n');
    await rename(dest + '.tmp', dest);
    console.log('JMA', snapshot.checkedAt, snapshot.coverage, snapshot.alerts.length, 'confirmed areas,', snapshot.reports.length, 'reports');
    if (jma.view(snapshot).state === 'partial') console.warn('::warning::Partial JMA coverage. Check official JMA bulletins.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
