// Combine monthly API searches with the rolling archives at publish time.
// The raw files stay intact. Only expand GDACS reports on demand in the UI.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import geography from '../js/history-geography.js';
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
    const modifiedDates = episodes.map(row=>status.time(row.datemodified)).filter(Number.isFinite);
    const modified = modifiedDates.length ? Math.max(...modifiedDates) : null;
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
      datemodified: modified === null ? null : new Date(modified).toISOString(),
      affectedcountries:[...areas.values()], detailMonth:bucket}});
  }
  for (const [bucket,data] of details) save(bucket,data);
  return result;
}

function writeCatalog(file, fields, rows) {
  // One event per line keeps the diffs small when a collection adds or revises records.
  const header = JSON.stringify(fields).slice(0,-1);
  fs.writeFileSync(file, header + ',"rows":[\n' + rows.map(r=>JSON.stringify(r)).join(',\n') + '\n]}\n');
}

export function writeAnalysisCatalogs(folder, source, {reports = true} = {}) {
  const read = name => JSON.parse(fs.readFileSync(path.join(folder, name + '.json'), 'utf8'));
  const dir = path.join(folder, 'history-catalog');
  fs.mkdirSync(dir, {recursive:true});
  const manifest = read('global-history/index');
  const assetsDir = fs.existsSync(path.join(folder, '../assets/world-countries.geojson'))
    ? path.join(folder, '../assets')
    : fileURLToPath(new URL('../assets', import.meta.url));
  let geoIndex;
  function getGeo() {
    if (!geoIndex) {
      const loadMap = name => JSON.parse(fs.readFileSync(path.join(assetsDir, name + '.geojson'), 'utf8'));
      geoIndex = geography.locationIndex(loadMap('world-countries'), loadMap('database-regions'),
        loadMap('database-waters'), 'en', key => key, true);
    }
    return geoIndex;
  }
  function intern(key, value, dict, items) {
    if (!dict.has(key)) {
      dict.set(key, items.length);
      items.push(value);
    }
    return dict.get(key);
  }
  const validCoords = coords => Array.isArray(coords) && coords.length >= 2 &&
    Number.isFinite(coords[0]) && Number.isFinite(coords[1]) &&
    Math.abs(coords[0]) <= 180 && Math.abs(coords[1]) <= 90 ? [coords[0], coords[1]] : null;
  for (const kind of source ? [source] : ['quake','gdacs']) {
    if (!['quake','gdacs'].includes(kind)) throw Error('Invalid catalog source');
    const months = [...new Set(manifest[kind])].sort();
    const quake = kind === 'quake';
    const latest = quake ? 'global-quakes-history' : 'gdacs-disaster-history';
    const files = months.map(month => {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error('Invalid month');
      return 'global-history/'+kind+'-'+month;
    });
    files.push(latest);
    const from = months.length ? Date.parse(months[0]+'-01') : -Infinity;
    const outfile = path.join(dir, kind+'.json');
    if (quake) {
      const geo = getGeo();
      const sourceRows = files.map(file=>read(file).rows);
      const events = mergeQuakeRows(sourceRows.slice(0,-1).flat(),sourceRows.at(-1));
      const places = [], placeIds = new Map();
      const rows = [], details = new Map(), detailVersions = {};
      let previousTime = 0;
      for (const [time,x,y,depth,mag,title,eventType,id] of events.reverse()) {
        if (!Number.isFinite(time) || !status.isEarthquakeType(eventType)) continue;
        const labels = geo.places(validCoords([x,y]));
        const placeId = intern(labels.join('|'),labels.map(l=>l.startsWith('[') ? JSON.parse(l) : l),placeIds,places);
        const month = new Date(time).toISOString().slice(0,7);
        if (!details.has(month)) details.set(month,[]);
        const group = details.get(month);
        const slot = group.length;
        group.push([time,x,y,depth,mag,title,eventType,id]);
        const cell = Number.isFinite(x) && Number.isFinite(y) && Math.abs(x)<=180 && Math.abs(y)<=90
          ? (Math.min(35,Math.floor((x+180)/10)) * 18 + Math.min(17,Math.floor((y+90)/10))) : null;
        rows.push([time-previousTime,cell,Number.isFinite(mag) ? Math.min(7,Math.max(2,Math.floor(mag))) : null,placeId,slot]);
        previousTime = time;
      }
      for (const [month,group] of details) {
        const version = createHash('sha256').update(JSON.stringify(group)).digest('hex').slice(0,12);
        detailVersions[month] = version;
        writeCatalog(path.join(dir,'quake-'+month+'.json'),{version},group);
      }
      writeCatalog(outfile,{version:1,months,places,detailVersions},rows);
      continue;
    }
    const geo = getGeo();
    const gdacsPlaces = [], gdacsPlaceIds = new Map();
    const eventFiles = new Map();
    const features = files.flatMap((file,i) => read(file).features.map(feature=>{
      const p = feature.properties;
      if (p?.eventtype && p.eventid) {
        const key = p.eventtype+':'+p.eventid;
        if (!eventFiles.has(key)) eventFiles.set(key,new Set());
        eventFiles.get(key).add(i);
      }
      return feature;
    }));
    const detailsDir = path.join(folder,'analysis');
    if (reports) fs.mkdirSync(detailsDir,{recursive:true});
    const events = combineReports(features,from,(bucket,episodes)=>{
      if (reports) fs.writeFileSync(path.join(detailsDir,'reports-'+bucket+'.json'),JSON.stringify(episodes));
    });
    writeCatalog(outfile,{version:1,months,files,places:gdacsPlaces},events.map(({geometry,properties:p})=>{
      const coords = validCoords(geometry?.coordinates);
      const reported = (Array.isArray(p.affectedcountries) ? p.affectedcountries : []).map(c => geo.reported(c?.countryname, c?.iso2));
      const labels = geo.places(coords, reported);
      const placeId = intern(labels.join('|'), labels.map(l => l.startsWith('[') ? JSON.parse(l) : l), gdacsPlaceIds, gdacsPlaces);
      return [
        p.eventtype,p.eventid,p.alertlevel,p.name,p.fromdate,geometry?.coordinates,p.affectedcountries,
        p.detailMonth,[...eventFiles.get(p.eventtype+':'+p.eventid)],p.datemodified,placeId
      ];
    }));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeAnalysisCatalogs(fileURLToPath(new URL('../public-data/',import.meta.url)),process.argv[2],{reports:false});
}
