/* Chart layouts for the Database's two-axis plot builder. */
(function (root) {
  'use strict';
  const {esc} = root.NDCore;
  const palette = ['#35bfc2','#f59a56','#8b92ed','#e6bd42','#64b977','#d97dad','#69a6e9','#bf915f'];
  const severityColors = {red:'#f76371',orange:'#f59a56',yellow:'#e6bd42',green:'#64b977',blue:'#69a6e9',
    extreme:'#d97dad',severe:'#f76371',moderate:'#f59a56',minor:'#e6bd42'};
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

  function timeKeys(start, end, monthly) {
    if (!start || !end) return [];
    const cursor = new Date(start + 'T00:00:00Z');
    const last = Date.parse(end);
    if (monthly) cursor.setUTCDate(1);
    const keys = [];
    while (cursor.getTime() <= last) {
      keys.push(cursor.toISOString().slice(0, monthly ? 7 : 10));
      if (monthly) cursor.setUTCMonth(cursor.getUTCMonth()+1);
      else cursor.setUTCDate(cursor.getUTCDate()+1);
    }
    return keys;
  }

  function aggregate(rows, x, y, start, end, label) {
    const monthly = Date.parse(end) - Date.parse(start) > 62 * 86400000;
    const precision = monthly ? 7 : 10;
    const frequenciesX = new Map(), frequenciesY = new Map(), cells = new Map();
    const add = (map, key) => map.set(key,(map.get(key) || 0)+1);
    for (const row of rows) {
      for (const a of keysFor(row,x,precision)) {
        add(frequenciesX,a);
        if (!cells.has(a)) cells.set(a,new Map());
        for (const b of y === 'value' ? ['value'] : keysFor(row,y,precision)) {
          add(cells.get(a),b);
        }
      }
      if (y !== 'value') for (const b of keysFor(row,y,precision)) add(frequenciesY,b);
    }
    function axisKeys(axis, frequencies, limit) {
      if (axis === 'time') return timeKeys(start,end,monthly);
      const selected = [...frequencies].sort((a,b) => b[1]-a[1]).slice(0,limit).map(([key]) => key);
      if (axis === 'severity') return selected.sort((a,b)=>severityOrder.indexOf(a)-severityOrder.indexOf(b));
      if (axis === 'magnitude') return selected.sort((a,b)=>label(axis,a).localeCompare(label(axis,b),undefined,{numeric:true}));
      return selected;
    }
    const xs = axisKeys(x,frequenciesX,18);
    const ys = y === 'value' ? ['value'] : axisKeys(y,frequenciesY,14);
    return {xs,ys,cells,precision,limited:frequenciesX.size>xs.length || frequenciesY.size>ys.length};
  }

  function formats(x,y) {
    if (y !== 'value') return ['heat','dot'];
    return x === 'time' ? ['bar','line','dot'] : ['bar','dot'];
  }

  function draw({rows,x,y,kind,start,end,label,measure,display,word}) {
    if (!rows.length) return '<p>' + esc(word('noData')) + '</p>';
    const {xs,ys,cells,precision,limited} = aggregate(rows,x,y,start,end,label);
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
    const levels = numeric ? [0,Math.ceil(max/2),max].filter((n,i,a)=>i===0 || n!==a[i-1]) : ys;
    for (const [i,b] of levels.entries()) {
      const py = numeric ? bottom-b/max*height : top+(i+.5)*height/ys.length;
      const tick = numeric ? display(b,rows.length) : label(y,b);
      axes.push('<line x1="' + left + '" x2="' + (width-22) + '" y1="' + py + '" y2="' + py + '"/>' +
        '<text x="' + (left-8) + '" y="' + (py+4) + '" text-anchor="end"><title>' + esc(tick) + '</title>' + abbreviated(tick,21) + '</text>');
    }
    const paths = [];
    let segment = [];
    for (const [i,a] of xs.entries()) {
      const px = left+(i+.5)*step;
      const tick = label(x,a);
      if (!time || i%Math.max(1,Math.ceil(72/step)) === 0 || i === xs.length-1) {
        axes.push('<text transform="translate(' + px + ' ' + (bottom+12) + ') rotate(42)"><title>' + esc(tick) + '</title>' + abbreviated(tick,16) + '</text>');
      }
      if (kind === 'line' && !cells.get(a)?.get('value')) {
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
            '" height="' + (bottom-py) + '" rx="3"' + style + '>' + title + '</rect>';
        } else if (kind === 'heat') {
          const h = Math.min(29,height/ys.length-4);
          shape = '<rect x="' + (px-step*.46) + '" y="' + (py-h/2) + '" width="' + (step*.92) +
            '" height="' + h + '" opacity="' + (.22+.78*Math.sqrt(n/max)) + '" rx="3"' + style + '>' + title + '</rect>';
        } else {
          const radius = numeric ? 5 : 3+Math.sqrt(n/max)*Math.min(11,step*.38);
          shape = '<circle cx="' + px + '" cy="' + py + '" r="' + radius + '"' + style + '>' + title + '</circle>';
        }
        if (kind === 'line') segment.push(px+','+py);
        marks.push('<g' + action + '>' + shape + '</g>');
        data.push('<tr><th scope="row">' + esc(tick) + '</th>' + (numeric ? '' : '<td>' + esc(label(y,b)) + '</td>') +
          '<td><button type="button"' + action + ' aria-label="' + esc(name) + '">' + esc(value) + '</button></td></tr>');
      }
    }
    if (segment.length>1) paths.push(segment);
    return '<div class="hist-plot-scroll" tabindex="0" role="region" aria-label="' + esc(word('plot')) + '">' +
      '<svg class="hist-plot" role="img" aria-label="' + esc(yText + ' / ' + xText) + '" viewBox="0 0 ' + width + ' ' +
      (bottom+119) + '" style="width:' + width + 'px">' + axes.join('') + '<g class="hist-plot-marks">' +
      paths.map(p=>'<polyline points="' + p.join(' ') + '" stroke="' + palette[0] + '"/>').join('') +
      marks.join('') + '</g></svg></div>' +
      (!numeric ? '<p>' + esc(kind === 'heat' ? word('heatKey') : word('dotKey')) + ' · ' + esc(measure) + '</p>' : '') +
      (limited ? '<p>' + esc(word('plotLimit')) + '</p>' : '') +
      '<details class="hist-plot-values"><summary>' + esc(word('plotValues')) + '</summary><div class="hist-values-scroll"><table><thead><tr><th scope="col">' +
      esc(xText) + '</th>' + (numeric ? '' : '<th scope="col">' + esc(yText) + '</th>') + '<th scope="col">' + esc(measure) +
      '</th></tr></thead><tbody>' + data.join('') + '</tbody></table></div></details>';
  }

  root.NDHistoryPlots = {draw, formats, color, keysFor};
})(window);
