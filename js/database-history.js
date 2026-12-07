/* Historical summaries of published archives. Visitors only read static files. */
(function (root) {
  'use strict';
  const { esc, lang, web } = root.NDCore;
  const words = {
    title: ['历史统计', 'Historical analytics', 'Análisis histórico', 'Statistiques historiques', 'Analisi storica'],
    batch: ['查询批次', 'Query period', 'Periodo consultado', 'Période interrogée', 'Periodo interrogato'],
    currentArchive: ['常规档案', 'Regular archive', 'Archivo habitual', 'Archives courantes', 'Archivio ordinario'],
    source: ['档案', 'Archive', 'Archivo', 'Archives', 'Archivio'],
    quake: ['全球地震', 'Global earthquakes', 'Sismos mundiales', 'Séismes mondiaux', 'Terremoti globali'],
    gdacs: ['全球灾害', 'Global disasters', 'Desastres mundiales', 'Catastrophes mondiales', 'Disastri globali'],
    china: ['中国预警', 'China warnings', 'Alertas de China', 'Alertes en Chine', 'Allerte in Cina'],
    us: ['美国预警', 'U.S. alerts', 'Alertas de EE. UU.', 'Alertes aux États-Unis', 'Allerte USA'],
    measure: ['显示', 'Display', 'Mostrar', 'Affichage', 'Visualizza'],
    count: ['数量', 'Count', 'Cantidad', 'Nombre', 'Conteggio'],
    percent: ['百分比', 'Percentage', 'Porcentaje', 'Pourcentage', 'Percentuale'],
    from: ['从', 'From', 'Desde', 'Du', 'Dal'],
    to: ['至', 'Through', 'Hasta', 'Au', 'Al'],
    all: ['全部', 'All', 'Todo', 'Tout', 'Tutto'],
    type: ['类别', 'Category', 'Categoría', 'Catégorie', 'Categoria'],
    place: ['地点', 'Location', 'Ubicación', 'Lieu', 'Località'],
    period: ['时段', 'Period', 'Periodo', 'Période', 'Periodo'],
    trend: ['时间分布', 'Timeline', 'Cronología', 'Chronologie', 'Cronologia'],
    records: ['匹配记录', 'Matching records', 'Registros coincidentes', 'Enregistrements correspondants', 'Record corrispondenti'],
    raw: ['存档字段', 'Archived fields', 'Campos archivados', 'Champs archivés', 'Campi archiviati'],
    basis: ['百分比以匹配记录总数为基数。', 'Percentages use the total number of matching records.', 'El porcentaje se calcula sobre los registros coincidentes.', 'Les pourcentages portent sur les enregistrements correspondants.', 'Le percentuali si riferiscono ai record corrispondenti.'],
    gap: ['空白时段表示未找到存档记录，采集可能不完整。', 'A dash marks a period with no matching archived records. Collection may have gaps.', 'Un guion indica un periodo sin registros coincidentes. Puede haber lagunas.', 'Un tiret indique une période sans enregistrement correspondant. La collecte peut être incomplète.', 'Un trattino indica un periodo senza record corrispondenti. La raccolta può avere lacune.'],
    noData: ['没有匹配的存档记录', 'No matching archived records', 'Sin registros coincidentes', 'Aucun enregistrement correspondant', 'Nessun record corrispondente'],
    invalid: ['结束日期须晚于或等于开始日期', 'End date must be on or after the start date', 'La fecha final debe ser igual o posterior a la inicial', 'La fin doit suivre ou égaler le début', 'La fine deve essere uguale o successiva all’inizio'],
    reset: ['重置筛选', 'Reset filters', 'Restablecer filtros', 'Réinitialiser les filtres', 'Azzera filtri'],
    unknown: ['未提供', 'Unspecified', 'Sin especificar', 'Non précisé', 'Non specificato'],
    quakeNote: ['按发生时间统计地震；位置按经纬度 10° 分组。历史 USGS 回填门槛为 M2.5。', 'Earthquakes by origin time, grouped into 10° map cells. The USGS historical backfill uses M2.5 and above.', 'Sismos por hora de origen y celdas de 10°. El histórico USGS usa M2,5 o más.', 'Séismes par date d’origine et par maille de 10°. Le rattrapage USGS couvre M2,5 et plus.', 'Terremoti per ora di origine e celle di 10°. Lo storico USGS usa M2,5 e oltre.'],
    gdacsNote: ['每个 GDACS 事件计一次，按最早存档的开始日期统计。详情含已保存的各期报告。', 'One record per GDACS event, dated by its earliest archived start. Details include the retained episodes.', 'Un registro por evento GDACS, según el primer inicio archivado. El detalle incluye los episodios.', 'Un enregistrement par événement GDACS, selon son premier début archivé. Le détail inclut les épisodes.', 'Un record per evento GDACS, secondo il primo inizio archiviato. Il dettaglio include gli episodi.'],
    chinaNote: ['按首次采集时间统计各城市的预警版本。两次查询之间可能漏报。地图为监测城市中心。', 'Warning versions per monitored city, dated by first observation. Notices between checks can be missed. Map points represent city centers.', 'Versiones por ciudad según la primera observación. Puede haber avisos entre consultas. Los puntos indican centros urbanos.', 'Versions par ville selon la première observation. Des avis peuvent manquer entre deux relevés. Les points indiquent les centres des villes.', 'Versioni per città secondo la prima osservazione. Alcuni avvisi possono sfuggire tra i controlli. I punti indicano i centri urbani.'],
    usNote: ['按发布时间统计实际 NWS 消息，包括更新和撤销。多州消息可出现在多个州。历史来自保存的快照及最近七天接口。', 'Actual NWS messages by issue time, including updates and cancellations. A message can cover several states. History comes from retained snapshots and the seven-day API.', 'Mensajes reales del NWS por emisión, incluidas actualizaciones y cancelaciones. Un aviso puede cubrir varios estados. Fuentes: instantáneas y API de siete días.', 'Messages réels du NWS par date d’émission, mises à jour et annulations incluses. Un avis peut couvrir plusieurs États. Sources : instantanés et API sur sept jours.', 'Messaggi effettivi NWS per emissione, inclusi aggiornamenti e annullamenti. Un avviso può coprire più stati. Fonti: istantanee e API di sette giorni.'],
    archiveRange: ['存档记录日期', 'Archived record dates', 'Fechas archivadas', 'Dates archivées', 'Date archiviate'],
    windows: ['已完成 NWS 查询的时段', 'Completed NWS query windows', 'Intervalos consultados del NWS', 'Périodes interrogées du NWS', 'Intervalli interrogati NWS'],
    more: ['下一页', 'Next', 'Siguiente', 'Suivant', 'Avanti'],
    prev: ['上一页', 'Previous', 'Anterior', 'Précédent', 'Indietro']
  };
  function text(key) { return words[key][Math.max(0, ['zh','en','es','fr','it'].indexOf(lang()))]; }
  const archives = ['quake', 'gdacs', 'china', 'us'];
  const filenames = { quake: 'global-quakes-history', gdacs: 'gdacs-disaster-history', china: 'china-warning-history', us: 'nws-history/index' };
  const sourceNames = { quake: 'USGS / APIZERO', gdacs: 'GDACS', china: 'WeatherCN', us: 'NWS' };
  const dayMs = 86400000;
  const dateKey = time => new Date(time).toISOString().slice(0, 10);
  const json = async path => {
    const response = await fetch(path, {cache: 'no-cache'});
    if (!response.ok) throw Error('Archive unavailable');
    return response.json();
  };
  const archiveFile = name => json('public-data/' + name + '.json');
  const format = n => n.toLocaleString(lang());
  function point(coords) {
    return Array.isArray(coords) && coords.length >= 2 && coords.slice(0, 2).every(Number.isFinite) &&
      Math.abs(coords[0]) <= 180 && Math.abs(coords[1]) <= 90 ? coords.slice(0, 2) : null;
  }
  function cell(coords) {
    const [lon, lat] = coords;
    const west = Math.min(170, Math.floor(lon / 10) * 10);
    const south = Math.min(80, Math.floor(lat / 10) * 10);
    return [west, south];
  }
  function cellLabel(coords) {
    const [w, s] = cell(coords);
    return s + '°…' + (s + 10) + '° N, ' + w + '°…' + (w + 10) + '° E';
  }
  function normalize(key, data) {
    const unknown = text('unknown');
    if (key === 'quake') return root.GdacsStatus.uniqueCatalogRows(data.rows).filter(r => root.GdacsStatus.isEarthquakeType(r[6])).map(r => {
      const xy = point([r[1], r[2]]);
      const m = r[4];
      const type = !Number.isFinite(m) ? unknown : m < 3 ? 'M < 3' : m >= 7 ? 'M ≥ 7' : Math.floor(m) + ' ≤ M < ' + (Math.floor(m) + 1);
      return {time:r[0], type, places:[xy ? cellLabel(xy) : unknown], xy, title:r[5], detail:{id:r[7], originTime:new Date(r[0]).toISOString(), place:r[5], eventType:r[6], magnitude:m, depthKm:r[3], longitude:r[1], latitude:r[2]}};
    });
    if (key === 'gdacs') {
      const events = new Map();
      for (const f of data.features) {
        const p = f.properties;
        if (!p?.eventtype || !p.eventid) continue;
        const id = p.eventtype + ':' + p.eventid;
        if (!events.has(id)) events.set(id, []);
        events.get(id).push(f);
      }
      return Array.from(events.values(), episodes => {
        episodes.sort((a,b) => root.GdacsStatus.reportTime(b.properties) - root.GdacsStatus.reportTime(a.properties));
        const f = episodes[0], p = f.properties;
        const starts = episodes.map(e => root.GdacsStatus.time(e.properties.fromdate)).filter(Number.isFinite);
        const countries = [...new Set(episodes.flatMap(e => (e.properties.affectedcountries || []).map(c => c.countryname)).filter(Boolean))];
        return {time:starts.length ? Math.min(...starts) : null, type:root.NDGlobal.typeLabel(p.eventtype), places:countries.length ? countries : [p.country || unknown], xy:point(f.geometry?.coordinates), title:p.name, detail:episodes.map(e => e.properties)};
      });
    }
    if (key === 'china') {
      const cities = __require('cities'), districts = __require('districts'), i18n = __require('i18n');
      const byRoute = new Map();
      for (const province of cities.PROVINCES) for (const city of cities.getCitiesOfProvince(province.name)) {
        if (city.key) byRoute.set('/alerts/v1/' + city.key + '.json', city);
      }
      return data.records.map(r => {
        const city = byRoute.get(r.route), geo = city && districts.getCityGeo(city.adcode);
        const a = r.alert, label = a.Description || {};
        return {time:r.firstSeen, type:i18n.disasterName(a.Type || unknown, lang()), places:[city ? i18n.placeName(city.name, lang()) : r.route], xy:geo && point([geo.lng, geo.lat]), title:(lang() === 'zh' ? label.Localized : label.English) || label.Localized || a.Type, detail:r};
      });
    }
    return data.map(([id, sent, event, severity, states, kind]) => ({
      time:Date.parse(sent), type:event || unknown, places:states.length ? states : [unknown], title:[event, severity, kind].filter(Boolean).join(' · '), id
    }));
  }

  function bins(rows, getKeys) {
    const groups = new Map();
    for (const row of rows) for (const k of getKeys(row)) groups.set(k, (groups.get(k) || 0) + 1);
    return groups;
  }
  function timeline(rows, start, end) {
    if (!start || !end || start > end) return [];
    const monthly = Date.parse(end) - Date.parse(start) > 62 * dayMs;
    const size = monthly ? 7 : 10;
    const groups = bins(rows, row => [row.day?.slice(0,size)]);
    const entries = [];
    const cursor = new Date(start + 'T00:00:00Z');
    if (monthly) cursor.setUTCDate(1);
    while (cursor.getTime() <= Date.parse(end)) {
      const k = dateKey(cursor).slice(0,size);
      entries.push([k, groups.get(k)]);
      if (monthly) cursor.setUTCMonth(cursor.getUTCMonth()+1);
      else cursor.setUTCDate(cursor.getUTCDate()+1);
    }
    return entries;
  }

  let chartObserver;
  function unmount() {
    chartObserver?.disconnect();
    chartObserver = null;
  }

  function mount(host) {
    unmount();
    const observer = root.IntersectionObserver && new root.IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!target.isConnected) observer.unobserve(target);
        else if (isIntersecting) {
          target.classList.replace('hist-chart-pending', 'chart-reveal');
          observer.unobserve(target);
        }
      }
    });
    chartObserver = observer;
    function watchChart(chart) {
      if (!observer || !chart || observer !== chartObserver) return;
      chart.classList.add('hist-chart-pending');
      observer.observe(chart);
    }

    let source = 'quake', mode = 'count', rows = [], windows = [], map, page = 0, revision = 0;
    let batch = '', archivedMonths = [];
    let dates = [], from = '', to = '', category = '', location = '', period = '';
    const labels = key => source === 'us' && root.NDLiveBulletins.areas[key] || key;
    const cachedDays = new Map();
    function options(items, selected, label = k => k) {
      return items.map(k => '<option value="' + esc(k) + '"' + (k === selected ? ' selected' : '') + '>' + esc(label(k)) + '</option>').join('');
    }
    function select(id, title, body) {
      return '<label>' + esc(title) + '<select data-filter="' + id + '">' + body + '</select></label>';
    }
    function choice(id, title, keys, current, label) {
      return select(id, title, '<option value="">' + text('all') + '</option>' + options([...keys].sort(), current, label));
    }
    function controls() {
      return '<div class="hist-controls">' +
        select('source', text('source'), options(archives, source, text)) +
        (archivedMonths.length ? select('batch', text('batch'), '<option value="">' + text('currentArchive') + '</option>' + options(archivedMonths,batch)) : '') +
        select('mode', text('measure'), options(['count','percent'],mode,text)) +
        ['from','to'].map(k => '<label>' + text(k) + ' (UTC)<input type="date" data-filter="' + k + '" value="' + esc(k === 'from' ? from : to) + '"></label>').join('') +
        choice('type',text('type'), bins(rows, r => [r.type]).keys(), category) +
        choice('place',text('place'), bins(rows, r => r.places).keys(), location, labels) +
        (period ? '<button data-hist="period" value="">' + esc(period) + ' ×</button>' : '') +
        '<button data-hist="reset">' + text('reset') + '</button></div>';
    }
    function display(n, total) {
      return mode === 'percent' ? (n / total).toLocaleString(lang(), {style:'percent', maximumFractionDigits:2}) : format(n);
    }
    function bars(title, entries, filter, total) {
      const max = Math.max(1,...entries.map(e=> e[1] || 0));
      return '<section><h3>' + esc(title) + '</h3><div class="hist-bars">' + entries.map(([key,n]) =>
        n ? '<button data-hist="' + filter + '" value="' + esc(key) + '"><span>' + esc(filter === 'place' ? labels(key) : key) + '</span><b>' +
          display(n,total) + '</b><i aria-hidden="true" style="width:' + (100*n/(mode === 'percent' ? total : max)) + '%"></i></button>' :
          '<div class="hist-gap">' + esc(key) + '　—</div>').join('') + '</div></section>';
    }
    function geoMap(filtered) {
      if (!map || !filtered.length) return '';
      const groups = bins(filtered, r => r.places);
      let shapes = '', viewBox;
      if (source === 'us') {
        viewBox = map.viewBox.join(' ');
        for (const [code, name] of Object.entries(root.NDLiveBulletins.areas)) {
          if (!map.states[name]) continue;
          const n = groups.get(code);
          shapes += '<path d="' + esc(map.states[name][0]) + '"' + (n ? ' class="hist-state" data-place="' + code + '" style="fill-opacity:' +
            (.35 + .65 * Math.sqrt(n/filtered.length)) + '"' : '') + '><title>' + esc(name + (n ? ' · ' + display(n,filtered.length) : '')) + '</title></path>';
        }
      } else {
        viewBox = source === 'china' ? '70 -56 67 42' : '-180 -85 360 155';
        shapes = map;
        const markers = new Map();
        for (const r of filtered) {
          if (!r.xy) continue;
          let [x,y] = r.xy;
          if (source === 'quake' || source === 'gdacs') {
            const [w,s] = cell(r.xy);
            x = w + 5; y = s + 5;
          }
          const k = [x,y,r.places[0]].join('|');
          if (!markers.has(k)) markers.set(k,{x,y,place:r.places[0],n:0});
          markers.get(k).n++;
        }
        for (const m of markers.values()) {
          const radius = (source === 'china' ? .35 : .8) + Math.sqrt(m.n / filtered.length) * (source === 'china' ? 3 : 6);
          shapes += '<circle data-place="' + esc(m.place) + '" cx="' + m.x + '" cy="' + -m.y + '" r="' + radius + '"><title>' +
            esc(m.place + ' · ' + display(m.n,filtered.length)) + '</title></circle>';
        }
      }
      return '<svg class="hist-map" viewBox="' + viewBox + '" role="img" aria-label="' + esc(text('place')) + '">' + shapes + '</svg>';
    }
    function matches(r) {
      return (!from || r.day && r.day >= from) && (!to || r.day && r.day <= to) &&
        (!period || r.day?.startsWith(period)) && (!category || category === r.type) && (!location || r.places.includes(location));
    }
    function render(focusKey, animate = true) {
      observer?.disconnect();
      const start = from || dates[0], end = to || dates[1];
      const filtered = rows.filter(matches);
      const number = filtered.length;
      const offset = page * 20;
      const fit = [...new Set(filtered.map(r=>r.day).filter(Boolean))].sort();
      const rank = groups => [...groups].sort((a,b)=> b[1]-a[1] || a[0].localeCompare(b[0]));
      host.innerHTML = '<div class="hist-panel"><h2>' + text('title') + '</h2>' + controls() +
        '<p>' + sourceNames[source] + ' · ' + text(source+'Note') + '</p><p>' + text('archiveRange') + ' (UTC) · ' +
        (dates.length ? dates.join(' — ') : '—') + '</p>' +
        (source === 'us' && windows.length ? '<details><summary>' + text('windows') + '</summary>' + windows.map(w=>'<p>' + esc(w.join(' — ')) + '</p>').join('') + '</details>' : '') +
        '<p>' + text('gap') + (mode === 'percent' ? ' ' + text('basis') : '') + '</p>' +
        '<strong aria-live="polite">' + text('records') + ' · ' + format(number) + '</strong>' +
        (start && end && start > end ? '<p role="status">' + text('invalid') + '</p>' : !number ? '<p>' + text('noData') + '</p>' :
          '<div class="hist-grid">' + bars(text('trend') + ' · UTC',timeline(filtered, period ? fit[0] : [start, dates[0]].sort().at(-1), period ? fit.at(-1) : [end, dates[1]].sort()[0]), 'period', number) +
          bars(text('type'),rank(bins(filtered,r=>[r.type])),'type',number) + '</div>' +
          '<div class="hist-geo">' + geoMap(filtered) + bars(text('place'),rank(bins(filtered,r=>r.places)),'place',number) + '</div>' +
          '<section data-records><h3 tabindex="-1">' + text('records') + '</h3>' + filtered.slice(offset,offset+20).map((r,i)=>
            '<details data-row="' + i + '"><summary><time>' + esc(r.day || '—') + '</time> ' + esc(r.title || r.type) + ' · ' +
            esc(r.places.map(labels).join(', ')) + '</summary><div class="hist-detail"></div></details>').join('') +
          '<div class="db-pager"><button data-hist="prev"' + (!page ? ' disabled' : '') + '>' + text('prev') + '</button>' +
          (page+1) + ' / ' + Math.ceil(number/20) + '<button data-hist="next"' + (offset+20 >= number ? ' disabled' : '') + '>' + text('more') + '</button></div></section>') + '</div>';
      if (animate) host.querySelectorAll('.hist-bars, .hist-map').forEach(watchChart);
      if (focusKey) host.querySelector('[data-filter="' + focusKey + '"]')?.focus({preventScroll:true});
      for (const el of host.querySelectorAll('[data-row]')) {
        el.addEventListener('toggle', async () => {
          if (!el.open) return;
          const row = filtered[offset+Number(el.dataset.row)], detail = el.querySelector('.hist-detail');
          try {
            let record = row.detail;
            if (source === 'us') {
              if (!cachedDays.has(row.day)) cachedDays.set(row.day,archiveFile('nws-history/'+row.day).catch(err=>{cachedDays.delete(row.day); throw err;}));
              record = (await cachedDays.get(row.day)).find(r => r.id === row.id);
              if (!record) throw Error('Missing message');
            }
            const summary = source === 'us' ? record.description || record.headline :
              source === 'gdacs' ? record[0]?.description :
              source === 'china' ? record.alert.Area?.[0]?.Text : record.place;
            const fields = document.createElement('details');
            const heading = document.createElement('summary');
            heading.textContent = text('raw');
            const pre = document.createElement('pre');
            pre.textContent = JSON.stringify(record,null,2);
            fields.append(heading,pre);
            detail.replaceChildren();
            if (typeof summary === 'string' && summary) detail.append(document.createTextNode(summary));
            else fields.open = true;
            detail.append(fields);
          } catch { detail.textContent = web('dataUnavailable'); }
        });
      }
    }
    async function load() {
      observer?.disconnect();
      const version = ++revision;
      const key = source;
      rows = []; map = null; windows = []; dates = []; page = 0;
      host.innerHTML = '<p role="status">' + root.NDCore.T().loading + '</p>';
      try {
        let months = [];
        if (key === 'quake' || key === 'gdacs') {
          const manifest = await archiveFile('global-history/index').catch(() => ({}));
          months = (manifest[key] || []).filter(m => /^\d{4}-\d{2}$/.test(m)).sort().reverse();
        }
        const dataPath = batch ? 'global-history/' + key + '-' + batch : filenames[key];
        let data = await archiveFile(dataPath);
        let covered = [];
        if (key === 'us') {
          covered = data.windows;
          const shards = await Promise.all(Object.keys(data.months).sort().map(m => archiveFile('nws-history/'+m)));
          data = shards.flatMap(shard => Object.values(shard).flat());
        }
        if (!host.isConnected || version !== revision) return;
        archivedMonths = months;
        rows = normalize(key,data).sort((a,b)=> (b.time || 0)-(a.time || 0));
        for (const r of rows) r.day = Number.isFinite(r.time) ? dateKey(r.time) : '';
        const dated = rows.filter(r => r.day);
        dates = dated.length ? [dated.at(-1).day, dated[0].day] : [];
        windows = covered || [];
        render();
      } catch {
        if (host.isConnected && version === revision) host.innerHTML = '<p>' + web('dataUnavailable') + '</p>' + select('source',text('source'),options(archives,source,text)) + (batch ? ' <button data-hist="regular">' + text('currentArchive') + '</button>' : '') + ' <button data-hist="retry">↻</button>';
        return;
      }
      try {
        const geometry = await json(key === 'us' ? 'assets/us-states-map.json' : 'assets/world-countries.geojson');
        if (!host.isConnected || version !== revision) return;
        map = key === 'us' ? geometry : landPaths(geometry);
        // Only insert the map; a delayed asset must preserve filters, focus, and open records.
        const picker = host.querySelector('[data-filter="place"]');
        if (picker && host.querySelector('.hist-geo')) {
          const subset = rows.filter(matches);
          host.querySelector('.hist-geo').insertAdjacentHTML('afterbegin',geoMap(subset));
          watchChart(host.querySelector('.hist-map'));
        }
      } catch { /* The location list also works without map geometry. */ }
    }
    host.onchange = e => {
      const key = e.target.dataset.filter, val = e.target.value;
      if (!key) return;
      page = 0;
      if (key === 'source') { source = val; batch = category = location = period = ''; load(); return; }
      if (key === 'batch') { batch = val; category = location = period = ''; load(); return; }
      if (key === 'mode') mode = val;
      if (key === 'from') { from = val; period = ''; }
      if (key === 'to') { to = val; period = ''; }
      if (key === 'type') category = val;
      if (key === 'place') location = val;
      render(key);
    };
    host.onclick = e => {
      const el = e.target.closest('[data-hist],[data-place]');
      if (!el) return;
      const action = el.dataset.hist || 'place', value = el.dataset.place || el.value;
      if (action === 'regular') { batch = ''; load(); return; }
      if (action === 'retry') { load(); return; }
      if (action === 'prev') page--; else if (action === 'next') page++; else page = 0;
      if (action === 'period') period = value;
      if (action === 'type') category = value;
      if (action === 'place') location = value;
      if (action === 'reset') { from = to = category = location = period = ''; }
      render(undefined, action !== 'prev' && action !== 'next');
      if (action !== 'reset') host.querySelector('[data-records] h3')?.focus();
    };
    load();
  }
  function landPaths(data) {
    return data.features.map(f => {
      const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      const d = polys.flatMap(p => p.map(r => r.map(([x,y],i)=>(i?'L':'M')+Number(x)+','+(-Number(y))).join('')+'Z')).join('');
      return '<path d="' + d + '"/>';
    }).join('');
  }
  root.NDDatabaseHistory = {mount, unmount, title:() => text('title')};
})(window);
