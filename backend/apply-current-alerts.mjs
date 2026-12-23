// Apply completed feeds independently in a disposable fresh-main checkout.
// Never stage the collector's working tree, even after a partial failure.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeQuakeRows } from './alert-history.mjs';
import { mergeEvents, verifyCurrentFeed } from './collect-gdacs.mjs';
import { mergeAlertObservations, recordAlertObservations } from './alert-observations.mjs';
import { writeAnalysisCatalogs } from './analysis-catalogs.mjs';
import bulletins from '../js/live-bulletins.js';
import gdacs from '../js/gdacs-status.js';

const feeds = {
  quake: ['global-earthquakes.json', 'fetchedAt', 'generatedAt'],
  gdacs: ['gdacs-events.json', 'checkedAt', 'feedPublishedAt'],
  nws: ['nws-active-alerts.json', 'checkedAt', 'updated']
};
function requireValid(ok) {
  if (!ok) throw Error('Invalid or incomplete snapshot');
}
function stamp(value) {
  const ms = Date.parse(value);
  requireValid(typeof value === 'string' && Number.isFinite(ms));
  return ms;
}

export function newerSnapshot(key, next, previous, now = Date.now()) {
  const [,clock,provider] = feeds[key];
  const checked = stamp(next[clock]);
  const issued = stamp(next[provider]);
  requireValid(checked <= now + 300000 && issued <= checked + 300000);
  if (checked <= stamp(previous[clock]) ||
      (previous[provider] && issued < stamp(previous[provider]))) return false;
  requireValid(now - checked < 1800000);
  if (key === 'quake') {
    const rows = next.earthquakes;
    requireValid(next.source === 'USGS' && next.period === 'day' && Array.isArray(rows) &&
      rows.length > 0 && rows.length === next.summary?.count && rows.length === next.summary.total &&
      checked - issued < 3600000 && rows.every(q => q.id && Number.isFinite(q.magnitude) &&
        Number.isFinite(q.longitude) && Math.abs(q.longitude) <= 180 &&
        Number.isFinite(q.latitude) && Math.abs(q.latitude) <= 90 &&
        Number.isSafeInteger(q.timestamp) && q.timestamp > 0 && q.timestamp <= checked + 300000));
  } else if (key === 'gdacs') {
    verifyCurrentFeed({ publishedAt: next.feedPublishedAt }, checked);
    const points = mergeAlertObservations('global', null, [next], checked).observations;
    requireValid(points.length === 1 && points[0].count === next.count && next.count === next.features.length);
    requireValid(next.features.every(f => {
      const coords = f.geometry?.coordinates;
      return Array.isArray(coords) && Number.isFinite(coords[0]) && Math.abs(coords[0]) <= 180 &&
        Number.isFinite(coords[1]) && Math.abs(coords[1]) <= 90;
    }));
  } else {
    bulletins.readFeed(next, checked);
    requireValid(next.features.every(f => f.properties.id) &&
      new Set(next.features.map(f => f.properties.id)).size === next.features.length);
  }
  return true;
}

const json = file => JSON.parse(readFileSync(file, 'utf8'));
const save = (file, data, indent) => writeFileSync(file, JSON.stringify(data, null, indent) + '\n');
const git = (cwd, ...args) => execFileSync('git', args, {cwd, encoding:'utf8'}).trim();

function quakeArchive(dest, snapshot) {
  const file = join(dest, 'global-quakes-history.json');
  const archive = json(file);
  requireValid(Array.isArray(archive.rows) && (!archive.generatedAt || stamp(archive.generatedAt) <= stamp(snapshot.fetchedAt)));
  const rows = mergeQuakeRows(archive.rows, snapshot.earthquakes.map(q =>
    [q.timestamp,q.longitude,q.latitude,q.depth_km,q.magnitude,q.place,q.event_type || 'earthquake',q.id]));
  save(file, {...archive, rows, count:rows.length, range:[rows.at(-1)[0],rows[0][0]]});
}

function gdacsArchive(dest, src, snapshot) {
  const name = 'gdacs-disaster-history.json';
  const existing = json(join(dest, name)), incoming = json(join(src, name));
  requireValid(incoming.updatedAt === snapshot.checkedAt && incoming.count === incoming.features.length);
  requireValid(!existing.updatedAt || stamp(existing.updatedAt) <= stamp(snapshot.checkedAt));
  // Concurrent history recovery can add episodes or revise an older one.
  // Never replace a newer revision with a stale copy from the collecting job.
  const reports = new Map();
  for (const feature of [...existing.features, ...incoming.features]) {
    const p = feature.properties;
    requireValid(p?.eventtype && p.eventid);
    const key = [p.eventtype, p.eventid, p.episodeid].join(':');
    const prev = reports.get(key);
    if (!prev || gdacs.reportTime(prev.properties) < gdacs.reportTime(p)) reports.set(key, feature);
  }
  // A newer channel publication can still carry an older episode revision.
  for (const feature of snapshot.features) {
    const p = feature.properties;
    const archived = reports.get([p.eventtype, p.eventid, p.episodeid].join(':'));
    if (archived) requireValid(gdacs.reportTime(archived.properties) <= gdacs.reportTime(p));
  }
  const combined = mergeEvents({features:[]}, snapshot,
    {features:[...reports.values()]}, stamp(snapshot.checkedAt));
  save(join(dest, name), {...existing, updatedAt:snapshot.checkedAt,
    features:combined.history, count:combined.history.length}, 2);
}

function nwsArchive(root, target, history) {
  const dir = 'public-data/nws-history';
  // Only accept a complete recovery window against its exact input archive.
  // Otherwise keep main's windows and replay this snapshot offline. The
  // next due recovery retries the unacknowledged interval.
  if (history === 'success' && git(root,'rev-parse','HEAD:'+dir) === git(target,'rev-parse','HEAD:'+dir)) {
    const changed = git(root,'ls-files','-m','-o','--exclude-standard','--',dir);
    for (const file of changed ? changed.split('\n') : []) {
      requireValid(/^public-data\/nws-history\/(index|\d{4}-\d\d(-\d\d)?)\.json$/.test(file));
      json(join(root,file));
      copyFileSync(join(root,file),join(target,file));
    }
  }
  execFileSync('python3',['backend/archive-nws.py','--snapshots-only'],{cwd:target});
}

export function applyBatch(root, target, outcomes, now = Date.now()) {
  const src = join(root,'public-data'), dest = join(target,'public-data');
  const saved = [], invalid = [];
  for (const [key,[name]] of Object.entries(feeds)) {
    if (outcomes[key.toUpperCase()] !== 'success') continue;
    try {
      const incoming = json(join(src,name));
      if (!newerSnapshot(key,incoming,json(join(dest,name)),now)) {
        console.log(key + ': retained newer main snapshot');
        continue;
      }
      const files = [name];
      if (key === 'nws') {
        copyFileSync(join(src,name),join(dest,name));
        nwsArchive(root,target,outcomes.HISTORY);
        files.push('nws-history');
      } else {
        if (key === 'quake') quakeArchive(dest,incoming);
        else gdacsArchive(dest,src,incoming);
        writeAnalysisCatalogs(dest,key,{reports:false});
        files.push(key === 'quake' ? 'global-quakes-history.json' : 'gdacs-disaster-history.json',
          'history-catalog/'+key+'*.json');
        copyFileSync(join(src,name),join(dest,name));
      }
      if (key !== 'quake') {
        const region = key === 'gdacs' ? 'global' : 'us';
        recordAlertObservations(region,target,[incoming],now);
        files.push('alert-observations/'+region+'.json');
      }
      git(target,'add','--',...files.map(f => 'public-data/'+f));
      saved.push(key);
    } catch (error) {
      console.error('Rejected ' + key + ' batch: ' + error.message.split('\n')[0]);
      invalid.push(key);
    }
  }
  return {saved, invalid};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , root, target, result] = process.argv;
  const batch = applyBatch(root,target,process.env);
  console.log(batch);
  writeFileSync(result,'invalid=' + Boolean(batch.invalid.length) + '\n');
}
