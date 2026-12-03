import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { prepareWarningPublication, readWarningData, validateSnapshot, verifyWarningPublication } from './publish-snapshot.mjs';

test('reads a warning ledger larger than the default Git subprocess buffer', t => {
  const root = mkdtempSync(path.join(tmpdir(), 'ndw-warning-ledger-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (args, input) => execFileSync('git', args, { cwd: root, encoding: 'utf8', input }).trim();
  git(['init', '--quiet', '--bare']);
  const ledger = { entries: {}, alertHistory: { sample: '警'.repeat(400000) } };
  const blob = git(['hash-object', '-w', '--stdin'], JSON.stringify(ledger));
  const tree = git(['mktree'], '100644 blob ' + blob + '\tstate.json\n');
  assert.deepEqual(readWarningData(root, tree, 'state.json'), ledger);
});

test('publishing preserves warning payloads and original timestamps', () => {
  const data = { version: 1, generatedAt: 1000, entries: {
    '/alerts/v1/101924.json': { checkedAt: 900, data: [{ AlertID: 'test', Level: 'red' }] }
  } };
  assert.deepEqual(validateSnapshot(JSON.parse(JSON.stringify(data))), data);
  assert.throws(() => validateSnapshot({ version: 1, generatedAt: 1000, entries: { '/bad': {} } }));
  assert.throws(() => validateSnapshot({ version: 1, entries: {} }));
});

test('publication preserves newer city data and archives and verifies the exact served artifact', () => {
  const now = Date.parse('2026-07-10T06:00:00Z');
  const first = '/alerts/v1/102255.json', second = '/alerts/v1/101924.json';
  const older = { checkedAt: now - 60000, data: [] };
  const fresh = { checkedAt: now, data: [{ AlertID: 'synthetic-new-record' }] };
  const current = { version: 1, generatedAt: now - 60000, entries: { [first]: older, [second]: fresh } };
  const candidate = { version: 1, generatedAt: now, entries: { [first]: fresh, [second]: older } };
  const prior = { route: first, alert: { AlertID: 'synthetic-prior-record' }, firstSeen: now - 3600000, lastSeen: now - 60000 };
  const expected = prepareWarningPublication(current, candidate, {}, { records: [prior] }, now);
  assert.deepEqual(expected.snapshot.entries, { [first]: fresh, [second]: fresh });
  assert(expected.history.records.some(record => record.alert.AlertID === prior.alert.AlertID));
  assert.throws(() => verifyWarningPublication(current, expected.snapshot, now), /staged warning snapshot/);
  assert.deepEqual(verifyWarningPublication(structuredClone(expected.snapshot), expected.snapshot, now), { cities: 2, fresh: 2 });
});
