import assert from 'node:assert/strict';
import test from 'node:test';
import core from '../js/forecast-core.js';
import nws from '../js/live-bulletins.js';
const {hour,parse,fields,summarize,eligible,sampleCountry}=core;
const start=Date.UTC(2026,11,20,10);
const at=start+20*60000;
const p={lat:31,lon:121};
function fixture(){
  const time=Array.from({length:186},(_,i)=>start/1000+i*3600);
  return {latitude:p.lat,longitude:p.lon,utc_offset_seconds:0,
    hourly_units:{time:'unixtime',temperature_2m:'°C',rain:'mm',wind_gusts_10m:'km/h',precipitation_probability:'%',weather_code:'wmo code'},
    hourly:{time,...Object.fromEntries(fields.map((f,i)=>[f,time.map((_,k)=>[5,k,1,20,k===3?95:1][i])]))}};
}
test('trailing hourly rain, peak time and lead shift together for all horizons',()=>{
  const data=fixture();
  data.hourly.rain[0]=99;
  const point=parse(data,p,at);
  for(const h of core.windows){
    const r=summarize(point,h,at);
    assert.equal(r.rain,h);
    assert.equal(r.gust,h);
    assert.equal(r.gustAt,start+h*hour);
    assert.deepEqual(r.conditions,[{key:'storm',at:start+3*hour}]);
    assert.equal(summarize(point,h,at+5*hour).gust,h+5);
  }
});
test('wrong grid, units, stale or incomplete hours cannot imply zero risk',()=>{
  for(const change of [d=>d.latitude=12,d=>d.hourly_units.rain='inch',d=>d.hourly.time[9]++]){
    const data=fixture();change(data);
    assert.throws(()=>parse(data,p,at));
  }
  const data=parse(fixture(),p,at);
  assert.equal(summarize(data,24,at+12*hour),null);
  data.values[2][3]=null;
  assert.equal(summarize(data,24,at).chance,null);
  data.values[2][2]=null;
  assert.equal(summarize(data,24,at),null);
});
test('warning estimates require evidence and matching skill gates',()=>{
  const good={validated:true,positives:100,brier:.02,baseline:.04,shadowDays:30,probability:.1};
  assert.ok(eligible(good));
  for(const bad of [{validated:false},{positives:99},{brier:.04},{shadowDays:29},{probability:null},{probability:2}])
    assert.ok(!eligible({...good,...bad}));
});
test('multiple country samples exclude interior holes and do not duplicate cells',()=>{
  const ring=(a,b)=>[[a,a],[a,b],[b,b],[b,a],[a,a]];
  const result=sampleCountry({type:'Polygon',coordinates:[ring(0,8),ring(1,7)]});
  assert.equal(result.length,5);
  assert.equal(new Set(result.map(x=>x.lat+','+x.lon)).size,5);
  assert.ok(result.every(({lat,lon})=>lat<1||lon<1||lat>7||lon>7));
});
test('issued future bulletins stay outside active totals and honor replacements',()=>{
  const reports=new Map([['A',{id:'A',effective:at,expires:at+hour}],['B',{id:'B',effective:at+hour,expires:at+2*hour}]]);
  const feed={reports,replacements:[]};
  assert.deepEqual(nws.activeRows(feed,at).map(r=>r.id),['A']);
  assert.deepEqual(nws.upcomingRows(feed,at).map(r=>r.id),['B']);
  feed.replacements.push({references:['B'],at:at+1});
  assert.deepEqual(nws.upcomingRows(feed,at),[]);
});
test('ensemble requires all 31 members, correct time alignment and units',()=>{
  const data=fixture();
  for(let i=1;i<=30;i++) for(const k of fields.slice(0,3)){
    const member=k+'_member'+String(i).padStart(2,'0');
    data.hourly[member]=[...data.hourly[k]];
    data.hourly_units[member]=data.hourly_units[k];
  }
  const runs=core.ensemble(data,p,24,at);
  assert.equal(runs.length,31);
  assert.equal(runs[0].rain,24);
  data.hourly.rain_member19[20]=null;
  assert.throws(()=>core.ensemble(data,p,24,at));
});
test('river guidance rejects missing cells, time gaps and inverted quartiles',()=>{
  const d=fixture(), day=Math.floor(at/86400000)*86400;
  d.daily={time:Array.from({length:7},(_,i)=>day+i*86400)};
  d.daily_units={time:'unixtime'};
  for(const k of ['river_discharge','river_discharge_p25','river_discharge_p75']){
    d.daily[k]=Array(7).fill(4);
    d.daily_units[k]='m³/s';
  }
  assert.equal(core.flow(d,p,at).length,7);
  for(const v of [null,5]){
    d.daily.river_discharge_p25[4]=v;
    assert.throws(()=>core.flow(d,p,at));
  }
  d.daily.river_discharge_p25[4]=4;
  d.daily.time[3]=day;
  assert.throws(()=>core.flow(d,p,at));
});
