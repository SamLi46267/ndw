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
  const window = { NDCore:{recordDataCheck(){}}, NDAlertRevisions:{} };
  const fetch = async url => {
    requests.push(url);
    const response = responses.shift();
    if (!response) throw Error('Fixture network failure');
    return {ok:true,json:async()=>response};
  };
  vm.runInNewContext(script,{window,fetch,AbortSignal});
  return {requests,quakes:window.NDGlobalFeeds.quakes};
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
