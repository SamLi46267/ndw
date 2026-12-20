import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const script = fs.readFileSync(new URL('../js/global-feeds.js', import.meta.url), 'utf8');
const at = minutes => new Date(Date.now() - minutes * 60000).toISOString();
const published = minutes => ({ fetchedAt: at(minutes), earthquakes: [] });
const live = minutes => ({ type:'FeatureCollection', metadata:{generated:Date.parse(at(minutes))}, features:[] });
function load(responses) {
  const requests = [];
  const window = { NDCore:{recordDataCheck(){}}, NDAlertRevisions:{rememberGdacsLive(){}} };
  const fetch = async url => {
    requests.push(url);
    const response = responses.shift();
    if (!response) throw Error('Fixture network failure');
    return {ok:true,json:async()=>response};
  };
  vm.runInNewContext(script,{window,fetch,AbortSignal});
  return {requests,...window.NDGlobalFeeds};
}
test('a fresh first-party earthquake snapshot avoids the external request and retains source attribution', async()=>{
  const snapshot = published(1);
  const feed = load([snapshot]);
  const result = await feed.quakes();
  assert.equal(result.data,snapshot);
  assert.equal(result.live,false);
  assert.equal(result.fetched,true);
  assert.deepEqual(feed.requests,['public-data/global-earthquakes.json']);
});
test('a delayed snapshot can receive a newer live fallback, with overlapping calls coalesced', async()=>{
  const feed = load([published(20),live(1)]);
  const first = feed.quakes();
  assert.equal(feed.quakes(),first);
  const result = await first;
  assert.equal(result.live,true);
  assert.equal(result.fetched,true);
  assert.equal(feed.requests.length,2);
});
test('older or failed feeds retain the newest observation with accurate fetch status', async()=>{
  const snapshot = published(1), older = published(6);
  const feed = load([snapshot,older,live(10),null,null]);
  assert.equal((await feed.quakes()).data,snapshot);
  for (let i=0;i<2;i++) {
    const result = await feed.quakes();
    assert.equal(result.data,snapshot);
    assert.equal(result.live,false);
    assert.equal(result.fetched,false);
  }
});

test('GDACS accepts a verified empty collection and rejects malformed lookalikes', async () => {
  const zero = {source: 'GDACS', currentFeed: 'https://www.gdacs.org/xml/rss.xml', checkedAt: at(1), features: []};
  const malformed = { ...zero, features: [{ geometry: { coordinates: {} } }] };
  const feed = load([zero, malformed, null]);
  assert.equal((await feed.gdacs()).data, zero);
  assert.equal(feed.requests.length, 1);
  const result = await feed.gdacs();
  assert.equal(result.data, zero);
  assert.equal(result.fetched, false);
  assert.equal(feed.requests.length, 3);

  const unverified = load([{ checkedAt: at(1), features: [] }, null]);
  assert.equal((await unverified.gdacs()).data, null);
});

test('concurrent hero and map reads reuse one publication and keep the newest USGS revision in either order', async () => {
  const latest = { id: 'one', updated: at(2), timestamp: Date.parse(at(12)), magnitude: 4.5, latitude: 11, longitude: 142 };
  const older = { ...latest, updated: at(9), magnitude: 4 };
  for (const earthquakes of [[latest, older], [older, latest]]) {
    const snapshot = { ...published(1), summary: { count: 2 }, earthquakes };
    const feed = load([snapshot]);
    const [home, map] = await Promise.all([feed.quakes({ publishedOnly: true }), feed.quakes()]);
    assert.equal(feed.requests.length, 1);
    assert.equal(home.data, map.data);
    assert.equal(feed.quakes.latest().earthquakes.length, 1);
    assert.equal(home.data.earthquakes[0], latest);
    assert.equal(home.data.summary.count, 1);
    assert.equal(snapshot.earthquakes.length, 2);
  }
});

test('GDACS groups only the same type and event and keeps the latest revision of the highest episode', async () => {
  const feature = (eventtype, episodeid, age) => ({
    geometry: { coordinates: [18, 56] },
    properties: { eventtype, eventid: 7, episodeid, iscurrent: true, _currentFeed: true,
      datemodified: at(age), _verifiedAt: at(1) }
  });
  const newest = feature('TC', '12', 4);
  const separate = feature('FL', '2', 9);
  const features = [newest, separate, feature('TC', '12', 7), feature('TC', '9', 2)];
  const feed = load([{ checkedAt: at(1), features, count: features.length }]);
  const { data } = await feed.gdacs({ publishedOnly: true });
  assert.equal(data.features.length, 2);
  assert.equal(data.features[0], newest);
  assert.equal(data.features[1], separate);
  assert.equal(data.count, 2);
});

test('truncated or malformed publications retain verified coverage without making homepage provider requests', async () => {
  const valid = published(5);
  const feed = load([valid, { ...published(2), summary: { count: 3 } },
    { ...published(1), earthquakes: [{ id: 'only-an-id' }] }, { ...published(-10) }]);
  for (let i = 0; i < 4; i++) {
    const result = await feed.quakes({ publishedOnly: true });
    assert.equal(result.data, valid);
    assert.equal(result.fetched, i === 0);
  }
  assert.ok(feed.requests.every(url => url === 'public-data/global-earthquakes.json'));
  const partial = { source: 'GDACS', currentFeed: 'https://www.gdacs.org/xml/rss.xml', checkedAt: at(1), features: [], count: 1 };
  assert.equal((await load([partial]).gdacs({ publishedOnly: true })).data, null);
  const raw = live(1);
  raw.metadata.count = 1;
  const retry = await load([valid, raw]).quakes();
  assert.equal(retry.data, valid);
  assert.equal(retry.live, false);
});

test('one valid USGS feature cannot make a mixed, incomplete provider feed supersede the archive', async () => {
  const valid = published(7);
  const raw = live(1);
  raw.features.push({id: 'valid', properties: {mag: 3, time: Date.parse(at(4))},
    geometry: {coordinates: [-123.1, 37.4, 8]}}, {id: 'broken', properties: {}});
  raw.metadata.count = raw.features.length;
  const result = await load([valid, raw]).quakes();
  assert.equal(result.data, valid);
  assert.equal(result.live, false);
});
