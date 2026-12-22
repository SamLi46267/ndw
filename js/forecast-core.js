/* Forecasts never enter the warning feed, counts or notification pipeline. */
(function (root) {
  'use strict';
  const hour = 3600000;
  const windows = [6,12,24,48,72,168];
  const fields = ['temperature_2m','wind_gusts_10m','rain','precipitation_probability','weather_code'];
  const validPoint = p => p && Number.isFinite(p.lat) && Math.abs(p.lat)<=90 &&
    Number.isFinite(p.lon) && Math.abs(p.lon)<=180;
  function parse(data, place, at) {
    const h = data.hourly, times = h?.time;
    checkGrid(data,place);
    if (times?.[0]*1000!==Math.floor(at/hour)*hour || !Array.isArray(times) || !times.length || data.utc_offset_seconds !== 0 ||
        !['°C','km/h','mm','%','wmo code'].every((unit,i)=>data.hourly_units?.[fields[i]] === unit) ||
        data.hourly_units.time !== 'unixtime' ||
        !fields.every(f=>Array.isArray(h[f]) && h[f].length===times.length) ||
        !times.every((v,i)=>Number.isInteger(v) && v===times[0]+3600*i)) throw Error('Invalid hourly response');
    return {...place, at, start:times[0]*1000, values:times.map((_,i)=>fields.map(k=>h[k][i]))};
  }
  function summarize(p,hours,now=Date.now()) {
    if (!validPoint(p) || !windows.includes(hours) || !Number.isSafeInteger(p.at) ||
        p.at>now+300000 || now-p.at>=12*hour || !Number.isSafeInteger(p.start) ||
        p.start%hour || !Array.isArray(p.values)) return null;
    // Rain and gusts at 15:00 describe the preceding hour. Include the current
    // hour through its ending timestamp, never an already completed interval.
    const from = Math.floor(now/hour)*hour, first = (from-p.start)/hour+1;
    const rows = p.values.slice(first,first+hours);
    if(first<0 || rows.length!==hours || !rows.every(v=>Array.isArray(v) &&
        v.length>=4 && v.slice(0,3).every(Number.isFinite) &&
        Math.abs(v[0])<=100 && v[1]>=0 && v[1]<=550 && v[2]>=0 && v[2]<=2000)) return null;
    const extreme = (i,dir=1)=>rows.reduce((j,v,k)=>dir*v[i]>dir*rows[j][i]?k:j,0);
    const time = i=>from+(i+1)*hour;
    const peak = extreme(1), wet = extreme(2), hot = extreme(0), cold = extreme(0,-1);
    const chance = rows.every(v=>Number.isFinite(v[3]) && v[3]>=0 && v[3]<=100)?extreme(3):null;
    const conditions = [];
    for (const [key,codes] of [['storm',[95,96,99]],['ice',[56,57,66,67]],['snow',[71,73,75,77,85,86]],['heavy',[65,82]]]) {
      const index = rows.findIndex(v=>codes.includes(v[4]));
      if(index>=0) conditions.push({key,at:time(index)});
    }
    return {id:p.id,name:p.name,lat:p.lat,lon:p.lon,at:p.at,from,to:time(hours-1),rows,conditions,
      rain:+rows.reduce((sum,v)=>sum+v[2],0).toFixed(2),rainAt:time(wet),peakRain:rows[wet][2],
      gust:rows[peak][1],gustAt:time(peak),high:rows[hot][0],highAt:time(hot),low:rows[cold][0],lowAt:time(cold),
      chance:chance===null?null:rows[chance][3],chanceAt:chance===null?null:time(chance)};
  }
  function eligible(g) {
    return g?.validated===true && Number.isInteger(g.positives) && g.positives>=100 &&
      Number.isFinite(g.shadowDays) && g.shadowDays>=30 && Number.isFinite(g.brier) &&
      Number.isFinite(g.baseline) && g.brier>=0 && g.brier<g.baseline && g.baseline<=1 &&
      Number.isFinite(g.probability) && g.probability>=0 && g.probability<=1;
  }
  // Pick up to five points inside the published country outline. Holes are
  // excluded. These are independent point samples, never a coverage polygon.
  function sampleCountry(geometry) {
    const inside=([x,y],ring)=>{
      let hit=false;
      for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
        const [a,b]=ring[i], [c,d]=ring[j];
        if((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) hit=!hit;
      }
      return hit;
    };
    const polys=geometry.type==='MultiPolygon'?geometry.coordinates:[geometry.coordinates];
    const candidates=[];
    for(const polygon of polys) {
      const xs=polygon[0].map(p=>p[0]),ys=polygon[0].map(p=>p[1]);
      const left=Math.min(...xs),bottom=Math.min(...ys);
      const w=Math.max(...xs)-left,h=Math.max(...ys)-bottom;
      for(let x=0;x<7;x++) for(let y=0;y<7;y++) {
        const pos=[left+w*(x+.5)/7,bottom+h*(y+.5)/7];
        if(inside(pos,polygon[0]) && !polygon.slice(1).some(r=>inside(pos,r))) {
          candidates.push({lat:pos[1],lon:pos[0],size:w*h/(1+(x-3)**2+(y-3)**2)});
        }
      }
    }
    if(!candidates.length) return [];
    const result=[candidates.sort((a,b)=>b.size-a.size)[0]];
    while(result.length<5) {
      let best, distance=25;
      for(const c of candidates) {
        const nearest=Math.min(...result.map(r=>Math.hypot(c.lat-r.lat,(c.lon-r.lon)*Math.cos(c.lat*Math.PI/180))*111));
        if(nearest>distance){best=c; distance=nearest;}
      }
      if(!best) break;
      result.push(best);
    }
    return result;
  }
  function checkGrid(data,p) {
    const rad = Math.PI/180;
    const chord = Math.sin((p.lat-data.latitude)*rad/2)**2 +
      Math.cos(p.lat*rad)*Math.cos(data.latitude*rad)*Math.sin((p.lon-data.longitude)*rad/2)**2;
    if (!validPoint(p) || !validPoint({lat:data.latitude,lon:data.longitude}) ||
        chord>Math.sin(75/12742)**2 || data.utc_offset_seconds!==0) throw Error('Unexpected grid');
  }
  function ensemble(data,p,hours,now) {
    checkGrid(data,p);
    const h=data.hourly, units=data.hourly_units;
    const from=Math.floor(now/hour)*hour;
    const first=h.time.indexOf((from+hour)/1000);
    if(!windows.includes(hours) || first<0 || units.time!=='unixtime') throw Error('Missing ensemble window');
    const result=[];
    for(let i=0;i<31;i++){
      const suffix=i?'_member'+String(i).padStart(2,'0'):'';
      const keys=fields.slice(0,3).map(k=>k+suffix);
      if(!['°C','km/h','mm'].every((unit,k)=>units[keys[k]]===unit)) throw Error('Unexpected ensemble units');
      const values=Array.from({length:hours},(_,k)=>{
        if(h.time[first+k]!==from/1000+(k+1)*3600) throw Error('Ensemble time gap');
        return [...keys.map(key=>h[key][first+k]),null];
      });
      const row=summarize({lat:p.lat,lon:p.lon,start:from+hour,at:now,values},hours,now);
      if(!row) throw Error('Incomplete ensemble');
      result.push(row);
    }
    return result;
  }
  function flow(data,p,now) {
    checkGrid(data,p);
    const d=data.daily,units=data.daily_units;
    const keys=['river_discharge','river_discharge_p25','river_discharge_p75'];
    if(units.time!=='unixtime' || !keys.every(k=>units[k]==='m³/s') ||
       d.time.length!==7) throw Error('Unexpected river forecast');
    return d.time.map((time,i)=>{
      const values=keys.map(key=>d[key][i]);
      if(time!==(Math.floor(now/(24*hour))+i)*86400 ||
        !values.every(v=>Number.isFinite(v)&&v>=0) || values[1]>values[2]) throw Error('Incomplete river forecast');
      return [time*1000,...values];
    });
  }
  const core = {ensemble,flow,sampleCountry,hour,windows,fields,validPoint,parse,summarize,eligible};
  if(typeof module==='object') module.exports=core;
  else root.NDForecastCore=core;
})(globalThis);
