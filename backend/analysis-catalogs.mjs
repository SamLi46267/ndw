// Combine monthly API searches with the rolling archives at publish time.
// The raw files stay intact. Only expand GDACS reports on demand in the UI.
import fs from 'node:fs';
import path from 'node:path';
import status from '../js/gdacs-status.js';
import { mergeQuakeRows } from './alert-history.mjs';

export function combineReports(features, start, save) {
  const events = new Map();
  for (const feature of features) {
    const p = feature.properties;
    if (!p?.eventtype || !p.eventid || p.eventid === '0') continue;
    const id = p.eventtype + ':' + p.eventid;
    if (!events.has(id)) events.set(id, new Map());
    const reports = events.get(id);
    const key = String(p.episodeid ?? '');
    const prev = reports.get(key);
    if (!prev || status.reportTime(prev.properties) <= status.reportTime(p)) reports.set(key, feature);
  }
  const result = [];
  const details = new Map();
  for (const [id,reports] of events) {
    const revisions = [...reports.values()].sort((a,b) => status.reportTime(b.properties) - status.reportTime(a.properties));
    const {geometry,properties:p} = revisions[0];
    const episodes = revisions.map(f=>f.properties);
    const dates = episodes.map(row=>status.time(row.fromdate)).filter(Number.isFinite);
    const time = dates.length ? Math.min(...dates) : null;
    // Searches include incidents already underway before the first queried month.
    // Keep these in the raw query views, outside the time series.
    if (time !== null && time < start) continue;
    const bucket = time === null ? 'undated' : new Date(time).toISOString().slice(0,7);
    if (!details.has(bucket)) details.set(bucket, {});
    details.get(bucket)[id] = episodes;
    const areas = new Map();
    for (const row of episodes) {
      const list = row.affectedcountries?.length ? row.affectedcountries :
        String(row.country || '').split(/[,;]/).map(s=>({countryname:s.trim()}));
      for (const {iso2,countryname} of list) {
        if (countryname) areas.set((iso2 || '')+':'+countryname,{iso2,countryname});
      }
    }
    const {eventtype,eventid,alertlevel,name} = p;
    result.push({geometry, properties:{eventtype,eventid,alertlevel,name,
      fromdate: time === null ? null : new Date(time).toISOString(),
      affectedcountries:[...areas.values()], detailMonth:bucket}});
  }
  for (const [bucket,data] of details) save(bucket,data);
  return result;
}

export function writeAnalysisCatalogs(folder) {
  const read = name => JSON.parse(fs.readFileSync(path.join(folder, name + '.json'), 'utf8'));
  const dir = path.join(folder, 'analysis');
  fs.mkdirSync(dir, {recursive:true});
  const write = (name,data) => fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(data));
  const manifest = read('global-history/index');
  for (const source of ['quake','gdacs']) {
    const months = [...new Set(manifest[source])].sort();
    const quake = source === 'quake';
    const field = quake ? 'rows' : 'features';
    const older = months.flatMap(month => {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error('Invalid month');
      const rows = read('global-history/'+source+'-'+month)[field];
      if (!Array.isArray(rows)) throw Error('Invalid '+source+' archive '+month);
      return rows;
    });
    const latest = read(quake ? 'global-quakes-history' : 'gdacs-disaster-history')[field];
    const start = months.length ? Date.parse(months[0]+'-01') : -Infinity;
    const combined = quake ? mergeQuakeRows(older,latest).filter(row=>status.isEarthquakeType(row[6])) :
      combineReports([...older,...latest],start,(bucket,episodes)=>write('reports-'+bucket, episodes));
    write(source,{months,[field]:combined});
  }
}
