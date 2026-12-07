// Recover observations already present in the repository, without a provider call.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { readWarningData, validateSnapshot } from './publish-snapshot.mjs';

const root = new URL('../', import.meta.url);
const snapshotFile = 'public-data/warnings.json';
const historyFile = new URL('public-data/china-warning-history.json', root);
const history = JSON.parse(fs.readFileSync(historyFile));
const records = new Map(history.records.map(r => [JSON.stringify([r.route, r.alert]), r]));
const commits = execFileSync('git', ['log', '--format=%H', '--reverse', 'HEAD', '--', snapshotFile], {cwd:root, encoding:'utf8'}).trim().split(/\s+/);
for (const commit of commits) {
  const snapshot = readWarningData(root, commit, snapshotFile);
  if (!Object.keys(snapshot.entries).length) continue;
  validateSnapshot(snapshot);
  for (const [route, entry] of Object.entries(snapshot.entries)) {
    for (const alert of entry.data.alerts || entry.data) {
      const key = JSON.stringify([route, alert]);
      const previous = records.get(key);
      if (previous) {
        previous.firstSeen = Math.min(previous.firstSeen, entry.checkedAt);
        previous.lastSeen = Math.max(previous.lastSeen, entry.checkedAt);
      } else {
        records.set(key, { route, alert, firstSeen:entry.checkedAt, lastSeen:entry.checkedAt });
      }
    }
  }
}
history.records = [...records.values()];
fs.writeFileSync(historyFile, JSON.stringify(history));
console.log(history.records.length + ' observed city warning versions');
