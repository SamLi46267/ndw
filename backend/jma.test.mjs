import test from 'node:test';
import assert from 'node:assert/strict';
import jma from '../js/jma.js';
import { collectJma, normalizeJmaFeeds } from './collect-jma.mjs';

const stamp = '2026-12-23T13:00:00+09:00';
const at = Date.parse(stamp);
const expires = '2026-12-23T13:15:00+09:00';
const quake = { eid:'1', ttl:'震源・震度情報', at:'2026-12-23T12:58:00+09:00', rdt:stamp };
const advisory = { eid:'2', ttl:'津波注意報', rdt:stamp, ift:'発表', kind:[{code:'100',kind:'津波注意報'}],
  json:'20261223130000_2_VTSE41_1.json' };
function detail() {
  return { Control:{ Status:'通常' },
    Head:{ Title:'津波注意報', InfoType:'発表', EventID:'2', ReportDateTime:stamp, TargetDateTime:stamp, ValidDateTime:expires },
    Body:{ Tsunami:{ Forecast:{ Item:[
      { Area:{ Name:'A', Code:'100' }, Category:{ Kind:{ Name:'津波注意報' } } },
      { Area:{ Name:'B', Code:'101' }, Category:{ Kind:{ Name:'津波予報' } } }
    ] } } } };
}
function collect(q, t, bulletin, previous) {
  return collectJma(async url => {
    const data = url.includes('/quake/') ? q : url.endsWith('list.json') ? t : bulletin;
    if (data instanceof Error) throw data;
    return { ok:data != null, json:async () => data };
  }, () => at, previous);
}

test('historical JMA list and old-format snapshots never become active alerts', () => {
  const dates = ['2026-11-30T13:00:00+09:00','2026-12-18T22:00:00+09:00'];
  const snap = normalizeJmaFeeds(Array.from({length:43},(_,i)=>({...quake,eid:String(i)})),
    dates.map((rdt,i)=>({eid:String(i),rdt,ttl:'津波予報',ift:'発表'})),at);
  assert.equal(snap.alerts.length,0);
  assert.equal(snap.reports.filter(a=>a.category==='observation').length,43);
  assert.deepEqual(snap.reports.filter(a=>a.category==='forecast').map(a=>a.issued), dates.reverse());
  assert.equal(snap.reports[0].effective,quake.at);
  assert.equal(snap.reports[0].issued,stamp);
  const old = jma.view({version:1,source:'JMA',checkedAt:stamp,alerts:snap.reports.map(a=>({...a,urgency:'Immediate',certainty:'Observed'}))},at);
  assert.equal(old.state,'partial');
  assert.equal(old.alerts.length,0);
  assert.equal(old.reports.length,45);
  assert.ok(old.reports.every(a=>!a.urgency && !a.certainty && a.url.startsWith('https://www.data.jma.go.jp/')));
});

test('matching actual JMA area bulletin expires at the provider deadline', async () => {
  const snap = await collect([], [advisory],detail());
  assert.equal(snap.alerts.length,1);
  assert.equal(snap.alerts[0].area,'A');
  assert.equal(snap.alerts[0].level,'advisory');
  assert.equal(snap.alerts[0].expires,expires);
  assert.equal(jma.view(snap,Date.parse(expires)-1).alerts.length,1);
  const after = jma.view(snap,Date.parse(expires));
  assert.equal(after.alerts.length,0);
  assert.equal(after.reports[0].category,'expired');
  snap.alerts[0].expires='2026-12-24T00:00:00Z';
  assert.equal(jma.view(snap,at+7200001).alerts.length,0);
});

test('unverified titles, training bulletins, mismatched identities and missing validity stay unknown', async () => {
  for (const edit of [d=>d.Control.Status='訓練',d=>d.Head.ValidDateTime=null,d=>d.Head.EventID='3',
    d=>d.Head.Title='津波予報',d=>d.Body.Tsunami.Forecast.Item[0].Area.Code='101']) {
    const d=detail(); edit(d);
    const snap=await collect([], [advisory],d);
    assert.equal(snap.alerts.length,0);
    assert.equal(snap.reports[0].category,'unknown');
    assert.equal(jma.view(snap,at).state,'partial');
  }
});

test('later cancellations win in either delivery order',async()=>{
  const cancelled = {...advisory,ift:'取消'};
  for (const rows of [[cancelled,advisory],[advisory,cancelled]]) {
    const snap=await collect([],rows,detail());
    assert.equal(snap.alerts.length,0);
    assert.equal(snap.reports[0].category,'cancelled');
  }
});

test('independent HTTP, schema and network failures retain original times without promoting old alerts',async()=>{
  const snap=await collect([quake],[advisory],detail());
  const fail=new Error('network');
  for (const failure of [null,{},fail]) {
    const q=await collect(failure,[advisory],detail(),snap);
    assert.equal(q.reports[0].effective,quake.at);
    assert.equal(q.alerts.length,1);
    assert.equal(jma.view(q,at).state,'partial');
    const t=await collect([quake],failure,null,snap);
    assert.equal(t.alerts.length,0);
    assert.equal(jma.view(t,at).state,'partial');
    assert.equal(t.reports.find(a=>a.kind==='tsunami').category,'unknown');
    await assert.rejects(collect(failure,fail),/No usable/);
  }
});

test('a verified withdrawal in the JMA bulletin overrides the list',async()=>{
  const d = detail();
  d.Head.InfoType = '取消';
  const snap = await collect([], [advisory],d);
  assert.equal(snap.alerts.length,0);
  assert.equal(snap.reports[0].category,'cancelled');
  const old = await collect([], [advisory],detail());
  assert.equal(jma.view({...snap,alerts:old.alerts},at).alerts.length,0);
});
