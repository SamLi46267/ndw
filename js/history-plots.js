/* Chart layouts for the Database's two-axis plot builder. */
(function (root) {
  'use strict';
  const {esc} = root.NDCore;
  const palette = ['#4c8df6','#24c1e0','#34a853','#f9ab00','#a142f4','#fa7b17','#f538a0','#7cb342'];
  const severityColors = {red:'#ea4335',orange:'#fa7b17',yellow:'#f9ab00',green:'#34a853',blue:'#4c8df6',
    extreme:'#d93025',severe:'#e8710a',moderate:'#f29900',minor:'#1a73e8'};
  const severityOrder = ['extreme','red','severe','orange','moderate','yellow','minor','blue','green','unknown'];
  function color(key, axis) {
    if (axis === 'severity') return severityColors[key] || '#909aaf';
    let index = 0;
    for (const ch of key) index = (index * 31 + ch.codePointAt(0)) >>> 0;
    return palette[index % palette.length];
  }

  const keysFor = (row, axis, precision) => {
    if (axis === 'time') return row.day ? [row.day.slice(0,precision)] : [];
    if (axis === 'place') return row.places;
    return [row[axis]];
  };

  function adjacentDates(previous, current) {
    if (!previous) return false;
    if (previous.length===7) {
      const [year,month] = previous.split('-').map(Number);
      return new Date(Date.UTC(year,month,1)).toISOString().slice(0,7)===current;
    }
    return Date.parse(current)-Date.parse(previous)===86400000;
  }

  function numericTicks(peak, whole = true) {
    const target = peak/5;
    const scale = 10**Math.floor(Math.log10(target));
    const step = [1,2,2.5,5,10].map(n=>n*scale).find(n=>n>=target);
    const interval = whole ? Math.max(1,Math.ceil(step)) : Math.max(.001,step);
    return Array.from({length:Math.floor(peak/interval)+1},(_,i)=>i*interval);
  }

  function timePrecision(groups) {
    let first, last;
    for (const rows of groups) {
      for (const {day} of rows) {
        if (!day) continue;
        if (!first || day < first) first = day;
        if (!last || day > last) last = day;
      }
    }
    return Date.parse(last) - Date.parse(first) > 62 * 86400000 ? 7 : 10;
  }

  function aggregate(rows, x, y, label) {
    const frequenciesX = new Map(), frequenciesY = new Map(), cells = new Map(), sources = new Map();
    if (x === 'time' && y === 'value') {
      let first = '', last = '';
      for (let i = 0; i < rows.length; i++) {
        const day = rows[i].day;
        if (!day) continue;
        if (!first || day < first) first = day;
        if (!last || day > last) last = day;
      }
      const precision = first && Date.parse(last) - Date.parse(first) > 62 * 86400000 ? 7 : 10;
      let prevDay = '', prevKey = '', prevCell = null, prevSrc = null;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i], day = row.day;
        if (!day) continue;
        if (day !== prevDay) {
          prevDay = day;
          const nextKey = precision === 7 ? day.slice(0, 7) : day;
          if (nextKey !== prevKey) {
            prevKey = nextKey;
            prevCell = cells.get(prevKey);
            if (!prevCell) {
              cells.set(prevKey, prevCell = new Map());
              sources.set(prevKey, prevSrc = new Map());
            } else {
              prevSrc = sources.get(prevKey);
            }
          }
        }
        const n = (prevCell.get('value') || 0) + 1;
        prevCell.set('value', n);
        frequenciesX.set(prevKey, n);
        if (row.feed) prevSrc.set(row.feed, (prevSrc.get(row.feed) || 0) + 1);
      }
      return { xs: [...frequenciesX.keys()].sort(), ys: ['value'], cells, sources, precision, limited: false };
    }
    const precision = x === 'time' ? timePrecision([rows]) : 10;
    const add = (map, key) => map.set(key,(map.get(key) || 0)+1);
    for (const row of rows) {
      const xKeys = keysFor(row,x,precision);
      const yKeys = y === 'value' ? ['value'] : keysFor(row,y,precision);
      if (!xKeys.length || !yKeys.length) continue;
      for (const a of xKeys) {
        add(frequenciesX,a);
        if (!cells.has(a)) cells.set(a,new Map());
        if (x === 'time' && y === 'value' && row.feed) {
          if (!sources.has(a)) sources.set(a,new Map());
          add(sources.get(a),row.feed);
        }
        for (const b of yKeys) add(cells.get(a),b);
      }
      if (y !== 'value') for (const b of yKeys) add(frequenciesY,b);
    }
    function axisKeys(axis, frequencies, limit) {
      if (axis === 'time') return [...frequencies.keys()].sort();
      const selected = [...frequencies].sort((a,b) => b[1]-a[1]).slice(0,limit).map(([key]) => key);
      if (axis === 'severity') return selected.sort((a,b)=>severityOrder.indexOf(a)-severityOrder.indexOf(b));
      if (axis === 'magnitude') return selected.sort((a,b)=>label(axis,a).localeCompare(label(axis,b),undefined,{numeric:true}));
      return selected;
    }
    const ys = y === 'value' ? ['value'] : axisKeys(y,frequenciesY,14);
    const candidates = axisKeys(x,frequenciesX,18);
    const xs = x==='time' ? candidates.filter(a=>ys.some(b=>cells.get(a).has(b))) : candidates;
    return {xs,ys,cells,sources,precision,limited:(x!=='time' && frequenciesX.size>xs.length) || frequenciesY.size>ys.length};
  }

  function formats(x,y) {
    if (y !== 'value') return ['heat','dot'];
    return x === 'time' ? ['line','area','bar','dot'] : ['bar','dot'];
  }

  function markAttributes(name) {
    const label = esc(name);
    return ' data-chart-value="' + label + '" aria-label="' + label + '" tabindex="-1"';
  }

  function draw({rows,x,y,kind,label,measure,display,word}) {
    if (!rows.length) return '<p>' + esc(word('noData')) + '</p>';
    const {xs,ys,cells,sources,precision,limited} = aggregate(rows,x,y,label);
    if (!xs.length || !ys.length) return '<p>' + esc(word('noData')) + '</p>';
    const numeric = y === 'value', time = x === 'time';
    const max = Math.max(1,...xs.flatMap(a=>ys.map(b=>cells.get(a)?.get(b) || 0)));
    const step = time ? Math.max(18,528/xs.length) : Math.max(75,528/xs.length);
    const left = numeric ? 68 : 148, top = 36;
    const height = numeric ? 218 : Math.max(110,ys.length*34);
    const bottom = top + height, width = left + xs.length * step + 30;
    const marks = [], axes = [], data = [];
    const xText = label('axis',x) + (time ? ' · UTC' : '');
    const yText = numeric ? measure : label('axis',y);
    const abbreviated = (s,n) => esc(s.length > n ? s.slice(0,n-1)+'…' : s);
    axes.push('<text x="12" y="18">' + esc(yText) + '</text>');
    axes.push('<text x="' + (width-12) + '" y="' + (bottom+112) + '" text-anchor="end">' + esc(xText) + '</text>');
    const levels = numeric ? numericTicks(max) : ys;
    for (const [i,b] of levels.entries()) {
      const py = numeric ? bottom-b/max*height : top+(i+.5)*height/ys.length;
      const tick = numeric ? display(b,rows.length,4) : label(y,b);
      axes.push('<line x1="' + left + '" x2="' + (width-22) + '" y1="' + py + '" y2="' + py + '"/>' +
        '<text x="' + (left-8) + '" y="' + (py+4) + '" text-anchor="end"><title>' + esc(tick) + '</title>' + abbreviated(tick,21) + '</text>');
    }
    const paths = [];
    const linked = kind === 'line' || kind === 'area';
    let segment = [];
    for (const [i,a] of xs.entries()) {
      const px = left+(i+.5)*step;
      const tick = label(x,a);
      if (!time || i%Math.max(1,Math.ceil(72/step)) === 0 || i === xs.length-1) {
        axes.push('<text transform="translate(' + px + ' ' + (bottom+12) + ') rotate(42)"><title>' + esc(tick) + '</title>' + abbreviated(tick,16) + '</text>');
      }
      if (linked && !adjacentDates(xs[i-1],a)) {
        if (segment.length > 1) paths.push(segment);
        segment = [];
      }
      for (const [j,b] of ys.entries()) {
        const n = cells.get(a)?.get(b);
        if (!n) continue;
        const py = numeric ? bottom-n/max*height : top+(j+.5)*height/ys.length;
        const accent = time && numeric ? palette[0] : color(numeric ? a : b,numeric ? x : y);
        const value = display(n,rows.length);
        const name = [tick,numeric ? '' : label(y,b),value].filter(Boolean).join(' · ');
        const action = ' data-plot-pick="' + esc(JSON.stringify({x,a,y,b,precision})) + '"';
        const title = '<title>' + esc(name) + '</title>';
        const style = ' fill="' + accent + '"';
        let shape;
        if (kind === 'bar') {
          const w = Math.min(52,step*.72);
          shape = '<rect class="hist-plot-bar" x="' + (px-w/2) + '" y="' + py + '" width="' + w +
            '" height="' + (bottom-py) + '" rx="2.4"' + style + '>' + title + '</rect>';
        } else if (kind === 'heat') {
          const h = Math.min(29,height/ys.length-4);
          shape = '<rect x="' + (px-step*.46) + '" y="' + (py-h/2) + '" width="' + (step*.92) +
            '" height="' + h + '" opacity="' + (.22+.78*Math.sqrt(n/max)) + '" rx="2.4"' + style + '>' + title + '</rect>';
        } else {
          const radius = numeric ? 5 : 3+Math.sqrt(n/max)*Math.min(11,step*.38);
          shape = '<circle cx="' + px + '" cy="' + py + '" r="' + radius + '"' + style + '>' + title + '</circle>';
        }
        if (linked) segment.push([px,py]);
        // In wide-ranging charts, a real low count can appear to sit at zero.
        const smallCount = time && numeric && bottom-py < 12 && value.length*7 <= step ?
          '<text class="hist-plot-small-count" x="' + px + '" y="' + (py-8) + '" text-anchor="middle" aria-hidden="true">' +
          esc(value) + '</text>' : '';
        const breakdown = [...(sources.get(a) || [])];
        const detail = breakdown.length > 1 ? name + ' · ' +
          breakdown.map(([feed,count])=>label('feed',feed) + ' ' + count).join(' · ') : name;
        marks.push('<g' + markAttributes(detail) + ' role="button">' + shape + smallCount + '</g>');
        data.push('<tr><th scope="row">' + esc(tick) + '</th>' + (numeric ? '' : '<td>' + esc(label(y,b)) + '</td>') +
          '<td><button type="button"' + action + ' aria-label="' + esc(name) + '">' + esc(value) + '</button></td></tr>');
      }
    }
    if (segment.length>1) paths.push(segment);
    return (time ? '<p>' + esc(word('gap')) + '</p>' : '') +
      '<div class="hist-plot-scroll" tabindex="0" role="region" aria-label="' + esc(word('plot')) + '">' +
      '<svg class="hist-plot" role="img" aria-label="' + esc(yText + ' / ' + xText) + '" viewBox="0 0 ' + width + ' ' +
      (bottom+119) + '" style="width:' + width + 'px">' + axes.join('') + '<g class="hist-plot-marks">' +
      paths.map(points=>trendShape(points,palette[0],kind === 'area' ? bottom : null,false)).join('') +
      marks.join('') + '</g></svg></div>' +
      (!numeric ? '<p>' + esc(kind === 'heat' ? word('heatKey') : word('dotKey')) + ' · ' + esc(measure) + '</p>' : '') +
      (limited ? '<p>' + esc(word('plotLimit')) + '</p>' : '') +
      '<details class="hist-plot-values"><summary>' + esc(word('plotValues')) + '</summary><div class="hist-values-scroll"><table><thead><tr><th scope="col">' +
      esc(xText) + '</th>' + (numeric ? '' : '<th scope="col">' + esc(yText) + '</th>') + '<th scope="col">' + esc(measure) +
      '</th></tr></thead><tbody>' + data.join('') + '</tbody></table></div></details>';
  }

  function trendShape(points, accent, baseline, dashed) {
    const path = points.map(point=>point.join(',')).join(' ');
    const area = baseline === null ? '' : '<polygon points="' + points[0][0] + ',' + baseline + ' ' + path +
      ' ' + points.at(-1)[0] + ',' + baseline + '" fill="' + accent + '" fill-opacity=".18"/>';
    return area + '<polyline points="' + path + '" stroke="' + accent + '"' +
      (dashed ? ' stroke-dasharray="6 4"' : '') + '/>';
  }

  function comparison(series, {kind,mode,word,lang}) {
    const precision = timePrecision(series.map(side => side.matching));
    const percent = mode === 'percent';
    const value = (n,total) => percent ? 100*n/total : n;
    const format = (n) => n.toLocaleString(lang,{maximumFractionDigits:percent ? 3 : 0}) + (percent ? '%' : '');
    const models = series.map(({name,scope,matching},i)=>{
      const counts = new Map();
      for (const row of matching) {
        for (const key of keysFor(row,'time',precision)) counts.set(key,(counts.get(key) || 0)+1);
      }
      return {name,total:scope,matching:matching.length,counts,accent:palette[i],dashed:i===1};
    });
    const dates = [...new Set(models.flatMap(m=>[...m.counts.keys()]))].sort();
    if (!dates.length) return '';
    const measure = word(mode);
    const step = Math.max(24,500/dates.length), left = 73, top = 33, bottom = 218;
    const width = left + dates.length*step + 21;
    const max = Math.max(0.001,...models.flatMap(m=>[...m.counts.values()].map(n=>value(n,m.total))));
    const levels = numericTicks(max,!percent);
    const axes = ['<text x="12" y="18">' + esc(measure) + '</text>'];
    for (const tick of levels) {
      const y = bottom-tick/max*(bottom-top);
      axes.push('<line x1="' + left + '" x2="' + (width-12) + '" y1="' + y + '" y2="' + y +
        '"/><text text-anchor="end" x="' + (left-8) + '" y="' + (y+4) + '">' + esc(format(tick)) + '</text>');
    }
    const marks = [], paths = [], table = [];
    const segments = models.map(()=>[]);
    const finish = i => {
      const m = models[i], segment = segments[i];
      if (segment.length>1) paths.push(trendShape(segment,m.accent,kind==='area' ? bottom : null,m.dashed));
      segments[i] = [];
    };
    for (const [i,key] of dates.entries()) {
      const x = left+(i+.5)*step;
      if (i%Math.ceil(72/step)===0 || i===dates.length-1) {
        axes.push('<text transform="translate(' + x + ' ' + (bottom+12) + ') rotate(42)">' + esc(key) + '</text>');
      }
      if (!adjacentDates(dates[i-1],key)) models.forEach((_,j)=>finish(j));
      const cells = [];
      for (const [j,m] of models.entries()) {
        const n = m.counts.get(key);
        if (!n) { finish(j); cells.push('<td>—</td>'); continue; }
        const amount = value(n,m.total);
        const y = bottom-amount/max*(bottom-top);
        const name = key + ' · ' + m.name + ' · ' + format(amount);
        const title = '<title>' + esc(name) + '</title>';
        const group = '<g' + markAttributes(name) + '>';
        if (kind==='bar') {
          const w = Math.min(32,step*.76/models.length);
          marks.push(group + '<rect class="hist-plot-bar" x="' + (x+(j-models.length/2)*w) + '" y="' + y + '" width="' + (w-1) +
            '" height="' + (bottom-y) + '" fill="' + m.accent + '" rx="1.6">' + title + '</rect></g>');
        } else {
          segments[j].push([x,y]);
          marks.push(group + '<circle cx="' + x + '" cy="' + y + '" r="' + (j===1 ? 3 : 5) + '" fill="' + m.accent + '">' + title + '</circle></g>');
        }
        cells.push('<td>' + esc(format(amount)) + '</td>');
      }
      table.push('<tr><th scope="row">' + esc(key) + '</th>' + cells.join('') + '</tr>');
    }
    models.forEach((_,i)=>finish(i));
    axes.push('<text x="' + (width-12) + '" y="' + (bottom+101) + '" text-anchor="end">' + esc(word('time')) + ' · UTC</text>');
    return '<p>' + esc(word('gap')) + '</p><div class="hist-plot-scroll" tabindex="0" role="region" aria-label="' + esc(word('compare')) +
      '"><svg class="hist-plot hist-comparison" role="img" aria-label="' + esc(models.map(m=>m.name).join(' / ')) +
      '" viewBox="0 0 ' + width + ' ' + (bottom+110) + '" style="width:' + width + 'px">' + axes.join('') +
      '<g class="hist-plot-marks">' + paths.join('') + marks.join('') + '</g></svg></div>' +
      '<details class="hist-plot-values"><summary>' + esc(word('plotValues')) + '</summary><div class="hist-values-scroll">' +
      '<table><thead><tr><th scope="col">' + esc(word('time')) + '</th>' +
      models.map(m=>'<th scope="col">' + esc(m.name) + '</th>').join('') + '</tr></thead><tbody>' +
      table.join('') + '</tbody></table></div></details>';
  }

  function monthlyChange(rows, now = new Date()) {
    const year = now.getUTCFullYear(), month = now.getUTCMonth();
    const days = Math.min(now.getUTCDate()-1,new Date(Date.UTC(year,month,0)).getUTCDate());
    if (days===0) {
      return {
        current:{first:'',last:'',count:0,bySource:new Map()},
        previous:{first:'',last:'',count:0,bySource:new Map()},
        change:null
      };
    }
    const cFirst = new Date(Date.UTC(year, month, 1)).toISOString().slice(0,10);
    const cLast = new Date(Date.UTC(year, month, days)).toISOString().slice(0,10);
    const pFirst = new Date(Date.UTC(year, month-1, 1)).toISOString().slice(0,10);
    const pLast = new Date(Date.UTC(year, month-1, days)).toISOString().slice(0,10);
    const current = {first:cFirst,last:cLast,count:0,bySource:new Map()};
    const previous = {first:pFirst,last:pLast,count:0,bySource:new Map()};
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i], d = row.day;
      if (!d) continue;
      if (d >= cFirst && d <= cLast) {
        current.count++;
        current.bySource.set(row.feed,(current.bySource.get(row.feed) || 0)+1);
      } else if (d >= pFirst && d <= pLast) {
        previous.count++;
        previous.bySource.set(row.feed,(previous.bySource.get(row.feed) || 0)+1);
      }
    }
    const sameSources = current.bySource.size === previous.bySource.size &&
      [...current.bySource.keys()].every(feed=>previous.bySource.has(feed));
    return {current,previous,change: current.count && previous.count && sameSources ? current.count-previous.count : null};
  }

  root.NDHistoryPlots = {draw, comparison, monthlyChange, formats, color, keysFor, numericTicks};
})(window);
