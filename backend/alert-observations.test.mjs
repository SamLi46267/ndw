import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chinaPoint, mergeAlertObservations } from './alert-observations.mjs';
import { cities } from './china-cities.mjs';

const hour = 3600000;
const at = Date.parse('2026-12-08T06:15:00Z');
const iso = time => new Date(time).toISOString();
const gdacs = (time, features) => ({ source: 'GDACS', currentFeed: 'https://www.gdacs.org/xml/rss.xml',
  type: 'FeatureCollection', checkedAt: iso(time), features });
const report = (id, time) => ({ properties: {
  eventtype: 'FL', eventid: id, iscurrent: true, _active: true, _currentFeed: true, _verifiedAt: iso(time)
}});

test('GDACS deduplicates live RSS IDs, retains the latest hourly sample and skips invalid observations', () => {
  const before = at - 3 * hour;
  const lastCheck = at + 60000;
  const previous = { version: 1, source: 'GDACS', observations: [
    { at: at - 32 * 24 * hour, count: 9 }, { at: before, count: 4 }
  ] };
  const samples = [
    gdacs(at - hour, [report('1', at)]),
    gdacs(at, [report('1', at), report('1', at), report('2', at)]),
    gdacs(lastCheck, [report('1', lastCheck)]),
    { ...gdacs(at - 2 * hour, []), currentFeed: undefined },
    gdacs(at + hour, [])
  ];
  assert.deepEqual(mergeAlertObservations('global', previous, samples, lastCheck).observations, [
    { at: before, count: 4 }, { at: lastCheck, count: 1 }
  ]);
  assert.deepEqual(mergeAlertObservations('global', null, [gdacs(at, [])], at).observations, [{ at, count: 0 }]);
});

test('NWS counts effective unique messages and removes referenced cancellations', () => {
  const message = id => ({ properties: { id, status: 'Actual', messageType: 'Alert', event: 'Flood Warning',
    areaDesc: 'Fixture', sent: iso(at - 20000), effective: iso(at - 20000), expires: iso(at + hour) } });
  const cancellation = { properties: { ...message('cancel').properties, messageType: 'Cancel', sent: iso(at - 10000),
    references: [{ identifier: 'first' }] } };
  const features = [message('first'), message('second'), message('second'), cancellation];
  const feed = { type: 'FeatureCollection', checkedAt: iso(at), features };
  assert.deepEqual(mergeAlertObservations('us', null, [feed], at).observations, [{ at, count: 1 }]);
  assert.deepEqual(mergeAlertObservations('us', null, [{ ...feed, features: [null] }], at).observations, []);
});

test('WeatherCN uses real effective area intervals, deduplicates notices and omits an ambiguous observation', () => {
  const area = { StartTime: '2026-12-08 14:00:00', EndTime: '2026-12-08 15:00:00' };
  const notice = { AlertID: 12, Area: [area, { ...area, LastAction: { English: 'Cancel' } }] };
  const future = { AlertID: 14, Area: [{ ...area, StartTime: '2026-12-08 14:30:00' }] };
  const expired = { AlertID: 16, Area: [{ ...area, EndTime: '2026-12-08 14:10:00' }] };
  assert.deepEqual(chinaPoint({ checkedAt: at, data: [notice, notice, future, expired] }), { at, count: 1 });
  assert.deepEqual(chinaPoint({ checkedAt: at, data: [notice, { ...notice, HeadlineText: '解除预警' }] }), { at, count: 0 });
  assert.deepEqual(chinaPoint({ checkedAt: at, data: { alerts: [] } }), { at, count: 0 });
  assert.equal(chinaPoint({ checkedAt: at, data: [notice, { AlertID: 18 }] }), null);
  assert.equal(chinaPoint({ checkedAt: at, data: {} }), null);
});

test('WeatherCN merges the completed ledger with verified site history and includes monitored cities only', () => {
  const { adcode, key } = cities[0];
  const route = '/alerts/v1/' + key + '.json';
  const previous = { version: 1, source: 'WeatherCN', cities: { [adcode]: [{ at: at - 2 * hour, count: 2 }] } };
  const ledger = { version: 1, source: 'WeatherCN', cities: { [adcode]: [{ at: at - hour, count: 1 }] } };
  const verified = { version: 1, entries: {
    [route]: { checkedAt: at, data: [] },
    '/alerts/v1/unmonitored.json': { checkedAt: at, data: [] }
  } };
  assert.deepEqual(mergeAlertObservations('china', previous, [ledger, verified], at).cities, {
    [adcode]: [{ at: at - 2 * hour, count: 2 }, { at: at - hour, count: 1 }, { at, count: 0 }]
  });
});
