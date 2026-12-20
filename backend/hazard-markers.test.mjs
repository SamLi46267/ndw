import { test } from 'node:test';
import assert from 'node:assert/strict';
import symbols from '../js/hazard-markers.js';

function report(key, x, y, props = {}) {
  return { key, x, y, lat: 0, lon: 0, type: 'WF', kind: 'gdacs', ...props };
}

test('collision groups anchor to important reports without changing any projection coordinates', () => {
  const rows = [
    report('unknown', 44, 42), report('green', 38, 44, { level: 'green' }),
    report('red', 40, 40, { level: 'red' }), report('distant', 72, 70),
    report('off-map', 99, 40, { lon: 190 })
  ];
  const before = structuredClone(rows);
  const groups = symbols.group(symbols.prepare(rows), 32);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].x, 40);
  assert.equal(groups[0].y, 40);
  assert.deepEqual(groups[0].rows.map(r => r.key), ['red', 'green', 'unknown']);
  assert.equal(symbols.closest(groups, 18, 40, true), groups[0]);
  assert.equal(symbols.closest(groups, 18, 40, false), null);
  assert.equal(symbols.closest(groups, 71, 70, true), groups[1]);
  assert.deepEqual(rows, before);
  rows[0].selected = true;
  const alternate = symbols.group(symbols.prepare(rows), 32);
  assert.equal(alternate[0].rows[0].key, 'unknown');
  assert.equal(alternate[0].rows.length, 3);
});

test('the same source records remain reachable when a crowded area regroups at a higher zoom', () => {
  const rows = Array.from({ length: 280 }, (_, index) => report(String(index), index % 20, Math.floor(index / 20)));
  rows[250].type = 'EQ';
  rows[250].kind = 'quake';
  rows[250].mag = 6.1;
  const all = symbols.prepare(rows);
  assert.equal(all[0].key, '250');
  for (const zoom of [1, 2, 8, 34]) {
    const groups = symbols.group(all.map(row => ({ ...row, x: row.x * zoom, y: row.y * zoom })), 34);
    const keys = groups.flatMap(group => group.rows.map(row => row.key));
    assert.equal(keys.length, rows.length);
    assert.equal(new Set(keys).size, rows.length);
    if (zoom === 1) assert.equal(groups.length, 1);
    if (zoom === 34) assert.equal(groups.length, rows.length);
  }
});
