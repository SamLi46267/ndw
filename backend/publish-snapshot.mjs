import fs from 'node:fs';
import { archiveWarnings } from './alert-history.mjs';
import { recordAlertObservations } from './alert-observations.mjs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const maxAge = 6 * 3600000;

export function validateSnapshot(snapshot) {
  if (snapshot.version !== 1 || !Number.isFinite(snapshot.generatedAt) || snapshot.generatedAt <= 0 ||
      !snapshot.entries || typeof snapshot.entries !== 'object' || Array.isArray(snapshot.entries)) {
    throw Error('Invalid public warning snapshot');
  }
  for (const [route, entry] of Object.entries(snapshot.entries)) {
    if (!entry || !/^\/alerts\/v1\/[A-Za-z0-9_-]+\.json$/.test(route) || !Number.isFinite(entry.checkedAt) || entry.checkedAt <= 0 ||
        (!Array.isArray(entry.data) && !Array.isArray(entry.data?.alerts))) {
      throw Error('Invalid city warning entry');
    }
    if ((entry.data.alerts || entry.data).some(alert => {
      if (!alert || typeof alert !== 'object' || Array.isArray(alert)) return true;
      return ![alert.AlertID, alert.alertId, alert.id, alert.HeadlineText, alert.headlineText, alert.title, alert.Description?.Localized, alert.Description].some(identity =>
        typeof identity === 'string' && identity.trim() || typeof identity === 'number' && Number.isFinite(identity));
    })) throw Error('Invalid warning record');
  }
  return snapshot;
}

export function assertSnapshotReady(snapshot, now = Date.now()) {
  validateSnapshot(snapshot);
  const entries = Object.values(snapshot.entries);
  if (!entries.length) throw Error('Refusing to publish an empty warning snapshot');
  if (snapshot.generatedAt > now + 300000 || entries.some(entry => entry.checkedAt > now + 300000)) throw Error('Snapshot timestamp is in the future');
  const fresh = entries.filter(entry => now - entry.checkedAt < maxAge).length;
  if (!fresh) throw Error('No fresh city data; collection needs attention');
  return { cities: entries.length, fresh };
}

export function hasPublishableChecks(candidate, current, now = Date.now()) {
  return Object.entries(candidate.entries).some(([route, entry]) =>
    entry.checkedAt <= now && now - entry.checkedAt < maxAge && entry.checkedAt > (current.entries[route]?.checkedAt || 0));
}

export function verifyWarningPublication(snapshot, expected, now = Date.now()) {
  const health = assertSnapshotReady(snapshot, now);
  if (expected && !isDeepStrictEqual(snapshot, expected)) throw Error('Pages has not served the staged warning snapshot yet');
  return health;
}

export function prepareWarningPublication(current, candidate, ledger, previousHistory, now = Date.now()) {
  validateSnapshot(current);
  validateSnapshot(candidate);
  if (!hasPublishableChecks(candidate, current, now)) return null;
  assertSnapshotReady(candidate, now);
  const entries = { ...current.entries };
  for (const [route, entry] of Object.entries(candidate.entries)) {
    if (!entries[route] || entry.checkedAt > entries[route].checkedAt) entries[route] = entry;
  }
  const snapshot = { ...candidate, entries };
  assertSnapshotReady(snapshot, now);
  const records = new Map();
  for (const record of [...previousHistory.records, ...Object.values(archiveWarnings(ledger.alertHistory, entries))]) {
    const key = JSON.stringify([record.route, record.alert]);
    const previous = records.get(key);
    records.set(key, previous ? { ...record, firstSeen: Math.min(previous.firstSeen, record.firstSeen),
      lastSeen: Math.max(previous.lastSeen, record.lastSeen) } : record);
  }
  return { snapshot, history: { source: 'WeatherCN', records: [...records.values()] } };
}

export function readWarningData(root, ref, file) {
  // The ledger and warning archive can exceed Node's default 1 MiB buffer.
  // GitHub accepts individual Git blobs up to 100 MiB.
  return JSON.parse(execFileSync('git', ['show', ref + ':' + file], {
    cwd: root, encoding: 'utf8', maxBuffer: 100 * 1024 * 1024
  }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const ref = process.argv[2] || 'origin/ndw-data';
  const snapshotFile = 'public-data/warnings.json';
  const historyFile = 'public-data/china-warning-history.json';
  const readLocal = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
  const candidate = readWarningData(root, ref, snapshotFile);
  const current = readLocal(snapshotFile);
  const updated = hasPublishableChecks(validateSnapshot(candidate), validateSnapshot(current));
  if (updated) {
    const ledger = readWarningData(root, ref, 'backend/data/state.json');
    const publication = prepareWarningPublication(current, candidate, ledger, readLocal(historyFile));
    if (!publication) throw Error('New warning snapshot expired before staging');
    recordAlertObservations('china', root, [ledger.alertObservations, publication.snapshot]);
    fs.writeFileSync(path.join(root, snapshotFile), JSON.stringify(publication.snapshot));
    fs.writeFileSync(path.join(root, historyFile), JSON.stringify(publication.history));
    console.log('Prepared public snapshot:', assertSnapshotReady(publication.snapshot));
  }
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'updated=' + updated + '\n');
}
