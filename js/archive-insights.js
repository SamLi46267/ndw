/* Date-based analysis of the selected archive. An absent day is never a zero. */
(function (root) {
  'use strict';
  const {esc, lang} = root.NDCore;
  const words = {
    trends: ['趋势','Trends','Tendencias','Tendances','Tendenze','トレンド'],
    daily: ['每日记录 · UTC','Daily records · UTC','Registros diarios · UTC','Relevés quotidiens · UTC','Record giornalieri · UTC','日次記録 · UTC'],
    average: ['7 天移动平均','7-day moving average','Media móvil de 7 días','Moyenne mobile sur 7 jours','Media mobile a 7 giorni','7日移動平均'],
    season: ['各月每日平均记录数','Seasonality · records per reporting day','Estacionalidad · registros por día con datos','Saisonnalité · relevés par jour avec données','Stagionalità · record per giorno con dati','季節性 · 記録日あたりの平均件数'],
    year: ['同比变化','Year over year','Variación interanual','Variation annuelle','Variazione annua','前年比'],
    days: ['可比较的天数','Matched days','Días comparables','Jours comparables','Giorni comparabili','比較可能な日数'],
    pairs: ['只比较两年中来源相同且均有记录的对应日期。','Only matching calendar days with records from the same sources in both years are compared.','Solo se comparan fechas equivalentes con registros de las mismas fuentes en ambos años.','Seuls les mêmes jours avec des relevés des mêmes sources les deux années sont comparés.','Sono confrontati solo i giorni corrispondenti con record delle stesse fonti in entrambi gli anni.','両年とも同じデータ元から記録がある同一日付のみを比較します。'],
    note: ['按已筛选的存档记录统计。空白表示无匹配记录。平均值仅使用有记录的日期，7 天均值要求连续 7 天均有记录。','Counts use matching archive records. Blanks mean no matching records. Averages use only days with records. The 7-day line requires seven consecutive reporting days.','Los recuentos usan el archivo filtrado. Los huecos indican que no hay registros coincidentes. Las medias usan días con datos y la línea requiere siete días consecutivos.','Les décomptes utilisent les archives filtrées. Les blancs indiquent une absence de relevés correspondants. Les moyennes utilisent les jours avec relevés et la courbe exige sept jours consécutifs.','I conteggi usano i record filtrati. I vuoti indicano giorni senza record corrispondenti. Le medie usano i giorni con dati e la linea richiede sette giorni consecutivi.','絞り込まれたアーカイブ記録を集計しています。空白は一致する記録がない日です。平均は記録のある日のみを使用し、7日移動平均は7日連続で記録がある場合のみ表示します。'],
    coverage: ['各来源有记录的天数','Days with records by source','Días con datos por fuente','Jours avec relevés par source','Giorni con dati per fonte','データ元別の記録日数'],
    coverageNote: ['记录的存在不代表采集完整。','Archive coverage can vary within each month.','Los registros no garantizan una recopilación completa.','Les relevés ne garantissent pas une collecte complète.','La presenza di record non garantisce una raccolta completa.','記録の有無は収集の完全性を保証するものではありません。'],
    rank: ['国家和地区排名','Country and region rankings','Clasificación por país y región','Classement par pays et région','Classifica per paese e regione','国・地域ランキング'],
    share: ['复制链接','Copy link','Copiar enlace','Copier le lien','Copia link','リンクをコピー'],
    copied: ['已复制链接','Link copied','Enlace copiado','Lien copié','Link copiato','リンクをコピーしました'],
    image: ['下载图表 (SVG)','Save chart (SVG)','Guardar gráfico (SVG)','Enregistrer le graphique (SVG)','Salva grafico (SVG)','グラフを保存 (SVG)'],
    export: ['导出匹配记录 (CSV)','Export matching records (CSV)','Exportar registros (CSV)','Exporter les relevés (CSV)','Esporta record (CSV)','一致する記録を出力 (CSV)'],
    language: ['请切换到链接的原始语言以查看筛选结果','Switch to the shared view’s language to restore localized filters','Cambia al idioma original para recuperar los filtros','Sélectionnez la langue d’origine pour rétablir les filtres','Seleziona la lingua originale per ripristinare i filtri','フィルターを復元するには共有元の言語に切り替えてください']
  };
  const t = key => words[key][['zh','en','es','fr','it','ja'].indexOf(lang())] || words[key][1];
  const number = n => n.toLocaleString(lang(),{maximumFractionDigits:1});
  const dayKey = ms => new Date(ms).toISOString().slice(0,10);
  const dayMs = 86400000;

  function summarize(rows) {
    const days = new Map(), feeds = new Map();
    for (const {day,feed} of rows) {
      if (!day) continue;
      if (!days.has(day)) days.set(day,{count:0,sources:new Set()});
      const entry = days.get(day);
      entry.count++;
      entry.sources.add(feed);
      if (!feeds.has(feed)) feeds.set(feed,new Map());
      const months = feeds.get(feed), month = day.slice(0,7);
      if (!months.has(month)) months.set(month,new Set());
      months.get(month).add(day);
    }
    const dates = [...days.keys()].sort();
    const seasons = Array.from({length:12},()=>({count:0,size:0}));
    const years = new Map();
    for (const day of dates) {
      const entry = days.get(day);
      const month = seasons[Number(day.slice(5,7))-1];
      month.count += entry.count;
      month.size++;
      const year = Number(day.slice(0,4));
      const prior = days.get((year-1) + day.slice(4));
      if (prior && prior.sources.size === entry.sources.size && [...entry.sources].every(key=>prior.sources.has(key))) {
        if (!years.has(year)) years.set(year,{before:0,after:0,size:0});
        const pair = years.get(year);
        pair.before += prior.count;
        pair.after += entry.count;
        pair.size++;
      }
      const end = Date.parse(day);
      let sum = 0;
      for (let offset=0; offset<7; offset++) {
        const match = days.get(dayKey(end-offset*dayMs));
        if (!match) break;
        sum += match.count;
        if (offset===6) entry.average = sum/7;
      }
    }
    return {days,dates,seasons,years,feeds};
  }

  function calendar(month,days) {
    const start = Date.parse(month+'-01');
    const date = new Date(start);
    const count = new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
    const dates = Array.from({length:count},(_,i)=>dayKey(start+i*dayMs));
    const max = Math.max(...dates.map(d=>days.get(d)?.count || 0));
    const week = new Intl.DateTimeFormat(lang(),{weekday:'short',timeZone:'UTC'});
    const headings = Array.from({length:7},(_,i)=>'<span>'+esc(week.format(Date.UTC(2024,0,i+1)))+'</span>');
    return '<div class="archive-calendar">'+headings.join('')+dates.map((day,i)=>{
      const entry = days.get(day);
      const offset = i===0 ? 'grid-column:'+((date.getUTCDay()+6)%7+1)+';' : '';
      const style = offset+(entry ? '--heat:'+Math.round(12+55*Math.sqrt(entry.count/max))+'%' : '');
      const inner = '<time datetime="'+day+'">'+(i+1)+'</time><strong>'+(entry ? number(entry.count) : '—')+'</strong>';
      return entry ? '<button type="button" data-hist="day" value="'+day+'" aria-label="'+day+' · '+number(entry.count)+'" style="'+style+'">'+inner+'</button>' :
        '<div style="'+style+'">'+inner+'</div>';
    }).join('')+'</div>';
  }

  function dailyPlot(month, days) {
    const dates = [...days.keys()].filter(day=>day.startsWith(month)).sort();
    const max = Math.max(...dates.map(d=>Math.max(days.get(d).count,days.get(d).average || 0)));
    const scale = n=>192-150*n/max;
    const width = Math.max(470,dates.length*28+70);
    const step = (width-66)/dates.length;
    const marks = [], segments = [];
    let previous;
    for (const [i,day] of dates.entries()) {
      const {count,average} = days.get(day);
      const x = 52+(i+.5)*step;
      const label = day+' · '+number(count)+(average ? ' · '+t('average')+' '+number(average) : '');
      marks.push('<g data-chart-value="'+esc(label)+'" aria-label="'+esc(label)+'" tabindex="-1">'+
        '<rect x="'+(x-9)+'" y="'+scale(count)+'" width="18" height="'+(192-scale(count))+'" rx="2.4" fill="#4c8df6"/>'+
        '<text x="'+x+'" y="212" text-anchor="middle">'+day.slice(-2)+'</text><title>'+esc(label)+'</title></g>');
      if (average) {
        const y = scale(average);
        if (previous && Date.parse(day)-previous.date===dayMs) {
          segments.push('<polyline points="'+previous.x+','+previous.y+' '+x+','+y+'" stroke="#f9ab00"/>');
        }
        segments.push('<circle cx="'+x+'" cy="'+y+'" r="3" fill="#f9ab00"/>');
        previous = {date:Date.parse(day),x,y};
      }
    }
    const ticks = root.NDHistoryPlots.numericTicks(max).map(n=>'<text x="42" y="'+(scale(n)+4)+'" text-anchor="end">'+number(n)+'</text>'+
      '<line x1="50" x2="'+(width-10)+'" y1="'+scale(n)+'" y2="'+scale(n)+'"/>');
    return '<div class="hist-plot-scroll" tabindex="0"><svg class="hist-plot" role="img" aria-label="'+esc(t('daily')+' · '+month)+'" viewBox="0 0 '+width+' 230" style="width:'+width+'px">'+
      '<text x="12" y="19">'+month+' · '+t('daily')+'</text>'+ticks.join('')+'<g class="hist-plot-marks">'+marks.join('')+
      '<g pointer-events="none">'+segments.join('')+'</g></g></svg></div>';
  }

  function trends(rows, {month, labels, sourceNames, text, countries}) {
    const {days,dates,seasons,years,feeds} = summarize(rows);
    if (!dates.length) return '<p>'+text('noData')+'</p>';
    const months = [...new Set(dates.map(d=>d.slice(0,7)))].reverse();
    if (!months.includes(month)) month = months[0];
    const options = months.map(m=>'<option'+(m===month?' selected':'')+'>'+m+'</option>');
    const formatter = new Intl.DateTimeFormat(lang(),{month:'short',timeZone:'UTC'});
    const means = seasons.map(m=>m.size ? m.count/m.size : null);
    const peak = Math.max(...means);
    const rankings = new Map();
    for (const row of rows) {
      for (const place of row.places) {
        if (place===text('noPlace') || (countries && !countries.has(place))) continue;
        rankings.set(place,(rankings.get(place)||0)+1);
      }
    }
    const rank = [...rankings].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,10);
    const rankingsHtml = rank.map(([place,count])=>'<li><button type="button" data-place="'+esc(place)+'"><span>'+esc(labels(place))+'</span><strong>'+number(count)+'</strong></button></li>');
    const yearRows = [...years].reverse().map(([year,pair])=>{
      const delta = pair.after-pair.before;
      return '<tr><th scope="row">'+(year-1)+' → '+year+'</th><td>'+number(pair.size)+'</td><td>'+number(pair.before)+' → '+number(pair.after)+'</td><td>'+(delta>0?'+':'')+number(100*delta/pair.before)+'%</td></tr>';
    });
    const timeline = months.map(m=>'<tr><th scope="row">'+m+'</th>'+[...feeds.values()].map(series=>{
      const [year,month] = m.split('-').map(Number);
      const monthLength = new Date(Date.UTC(year,month,0)).getUTCDate();
      const size = series.get(m)?.size;
      return '<td>'+(size ? '<span class="archive-meter" style="--share:'+100*size/monthLength+'%">'+size+'</span>' : '—')+'</td>';
    }).join('')+'</tr>');
    return '<p class="hist-coverage-caveat">'+esc(text('coverageCaveat') || t('coverageNote'))+'</p><p class="hist-caption">'+t('note')+'</p><div class="archive-card"><div class="hist-controls"><label>'+t('daily')+
      '<select data-filter="trend-month">'+options.join('')+'</select></label><span class="archive-key">'+t('average')+'</span></div>'+
      dailyPlot(month,days)+'</div><div class="archive-grid"><section><h3>'+month+' · UTC</h3>'+calendar(month,days)+'</section>'+
      '<section><h3>'+t('season')+'</h3><div class="archive-season">'+means.map((mean,i)=>
        '<div><span>'+esc(formatter.format(Date.UTC(2024,i,1)))+'</span><i style="width:'+100*mean/peak+'%"></i><strong>'+(mean ? number(mean) : '—')+'</strong></div>').join('')+
      '</div></section></div><section class="archive-card"><h3>'+t('year')+'</h3><p class="hist-caption">'+t('pairs')+'</p>'+
      (years.size ? '<div class="hist-values-scroll"><table><thead><tr><th>'+text('time')+'</th><th>'+t('days')+'</th><th>'+text('count')+'</th><th>Δ %</th></tr></thead><tbody>'+yearRows.join('')+'</tbody></table></div>' : '<p>—</p>')+'</section>'+
      '<div class="archive-grid"><section><h3>'+t('coverage')+'</h3><p class="hist-caption">'+t('coverageNote')+'</p><div class="hist-values-scroll"><table><thead><tr><th>UTC</th>'+
      [...feeds.keys()].map(feed=>'<th>'+esc(sourceNames[feed])+'</th>').join('')+'</tr></thead><tbody>'+timeline.join('')+'</tbody></table></div></section>'+
      '<section><h3>'+t('rank')+'</h3><p class="hist-caption">'+text('overlap')+'</p><ol>'+rankingsHtml.join('')+'</ol>'+(rank.length?'':'—')+'</section></div>';
  }

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }

  function csv(rows,labels,sourceNames) {
    const field = value => {
      const str = String(value ?? '');
      const prefix = typeof value==='string' && /^\s*[=+@-]/.test(str) ? "'" : '';
      return '"' + prefix + str.replaceAll('"','""') + '"';
    };
    const lines = rows.map(r=>[
      r.day ? new Date(r.time).toISOString() : '', sourceNames[r.feed],
      r.type, r.places.map(labels).join(' | '), r.severity, r.origin?.magnitude ?? r.detail?.magnitude,
      r.xy?.[1], r.xy?.[0], r.title
    ].map(field).join(','));
    lines.unshift('time_utc,source,hazard,places,severity,magnitude,latitude,longitude,title');
    download(new Blob(['\uFEFF',lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),'geowarning-archive.csv');
  }

  function image(svg,caption) {
    const copy = svg.cloneNode(true);
    const {width,height} = svg.viewBox.baseVal;
    const title = document.createElementNS(svg.namespaceURI,'text');
    title.textContent = caption;
    title.setAttribute('x','12');
    title.setAttribute('y','-12');
    copy.removeAttribute('style');
    copy.setAttribute('viewBox','0 -36 '+width+' '+(height+36));
    copy.setAttribute('width',width);
    copy.setAttribute('height',height+36);
    const style = document.createElementNS(svg.namespaceURI,'style');
    style.textContent = 'svg{background:#1e1f20} text{font:13px sans-serif;fill:#e3e3e3} line{stroke:#5f6368} polyline{fill:none;stroke-width:2.5}';
    copy.prepend(style,title);
    download(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}),'geowarning-chart.svg');
  }

  async function copyLink(container,params) {
    const url = new URL(root.location.href);
    url.hash = '/home?'+new URLSearchParams({category:'analytics',...params});
    try {
      await navigator.clipboard.writeText(url.href);
      container.textContent = t('copied');
    } catch {
      const input = document.createElement('input');
      input.readOnly = true;
      input.value = url.href;
      input.setAttribute('aria-label',t('share'));
      container.replaceChildren(input);
      input.select();
    }
  }

  root.NDArchiveInsights = {trends, t, copyLink, csv, image};
})(window);
