import test from 'node:test';
import assert from 'node:assert/strict';
import revisions from '../js/alert-revisions.js';
import gdacs from '../js/gdacs-status.js';

test('missing severity and coverage do not imply a change', () => {
  assert.deepEqual(revisions.compare({ rank: 0 }, { rank: 4, areas: ['A'], end: 100 }), []);
  assert.deepEqual(revisions.compare({ areas: ['A', 'B'] }, { areas: ['B', 'A'] }, { expansion: true }), []);
  assert.deepEqual(revisions.compare({ areas: ['A', 'B'] }, { areas: ['B', 'C'] }, { expansion: true }), ['areaChanged']);
  assert.deepEqual(revisions.compare({ rank: 4 }, { cancelled: true }), ['cancelled']);
});

test('GDACS compares the preceding episode of the same incident and labels report periods separately', () => {
  const earlier = { eventtype: 'FL', eventid: '42', episodeid: '1', alertlevel: 'Green',
    country: 'Country A', todate: '2026-11-28' };
  const latest = { ...earlier, episodeid: '2', alertlevel: 'Red', country: 'Country B', todate: '2026-11-29' };
  const index = new Map([['FL:42', [{ ...latest, episodeid: '3' }, earlier]]]);
  assert.deepEqual(revisions.gdacsChanges(latest, index, gdacs.time), ['raised', 'areaChanged', 'periodChanged']);
  assert.deepEqual(revisions.gdacsChanges({ ...latest, eventid: '99' }, index, gdacs.time), []);
});

test('GDACS uses a newly observed preceding episode and avoids a specific claim across an archive gap', () => {
  const earlier = { eventtype: 'FL', eventid: '101', episodeid: '2', alertlevel: 'Red' };
  const previous = { ...earlier, episodeid: '3', alertlevel: 'Green' };
  const latest = { ...earlier, episodeid: '4' };
  const archive = new Map([['FL:101', [earlier]]]);
  assert.deepEqual(revisions.gdacsChanges(latest, archive, gdacs.time), ['revised']);
  revisions.rememberGdacsLive({ features: [{ properties: previous }, { properties: latest }] });
  assert.deepEqual(revisions.gdacsChanges(latest, archive, gdacs.time), ['raised']);
});
