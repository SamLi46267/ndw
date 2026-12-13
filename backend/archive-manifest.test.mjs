import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import status from '../js/gdacs-status.js';

const read = name => JSON.parse(readFileSync(new URL('../public-data/global-history/' + name + '.json', import.meta.url), 'utf8'));
const index = read('index');

test('older query months have an unbroken manifest and usable, deduplicated shards', () => {
  for (const kind of ['quake', 'gdacs']) {
    const months = [...index[kind]].sort();
    for (const [i, month] of months.entries()) {
      const start = new Date(month + '-01T00:00:00Z');
      const next = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
      if (i + 1 < months.length) {
        assert.equal(months[i + 1], next.toISOString().slice(0, 7), kind + ' after ' + month);
      }
      const name = kind + '-' + month;
      const shard = read(name);
      const ids = new Set();
      if (kind === 'quake') {
        for (const row of shard.rows) {
          assert.ok(row[0] >= +start && row[0] < +next && row[4] >= 2.5 && row[7], name);
          ids.add(row[7]);
        }
        assert.equal(ids.size, shard.rows.length, name);
      } else {
        // GDACS may return an ongoing event in multiple query months.
        for (const {properties:p} of shard.features) {
          assert.ok(p.eventtype && p.eventid && p.eventid !== '0', name);
          ids.add([p.eventtype, p.eventid, p.episodeid].join(':'));
        }
        assert.equal(ids.size, shard.features.length, name);
      }
    }
  }
});

test('November 2024 is selectable with stored earthquake observations on every UTC day', () => {
  const month = '2024-11';
  for (const kind of ['quake', 'gdacs']) assert.ok(index[kind].includes(month));
  const rows = read('quake-' + month).rows.filter(row => status.isEarthquakeType(row[6]));
  assert.equal(new Set(rows.map(row => new Date(row[0]).getUTCDate())).size, 30);
  assert.ok(read('gdacs-' + month).features.some(f => f.properties.fromdate?.startsWith(month)));
});
