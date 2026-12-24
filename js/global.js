/* 全球灾害监测：卫星底图 + 实时/历史地震 + 影响圈 + 国家筛选 + 图层 */
(function () {
  var W = 1000, H = 500;
  var state = {
    mode: 'live', hmin: 4.5, selected: null, country: null,
    layers: { cities: false, gdacs: true, plates: false, radii: false }, mobileOptionsOpen: false,
    majorOnly: false,
    sideCollapsed: false, mobileSheetOpen: false, listSource: null,
    loading: true, error: '', live: null, history: null, el: null, ctx: null,
    zoom: 1, panX: 0, panY: 0, fullscreen: false, gdacsType: 'all', gdacsAlert: 'all', historyRange: '30d'
  };
  var cache = { live: null, history: null, countries: null, cities: null, paths: null, gdacs: null, gdacsRaw: null, gdacsHistory: null, plates: null };
  var wms = { key: '', timer: null };
  var bound = false;
  var feeds = window.NDGlobalFeeds;
  var dataRefresh = null;
  var updateMapSheet = function () {};

  let globe, disposeMonitor, disposePlayback;
  let projection = '3d';
  let globeView = { lat: 15, lon: 115, zoom: 1 };
  let playbackDate = null;
  let frame = null;
  let unavailable3D = false;
  let threeUnavailable = false;
  const symbols = window.NDHazardMarkers;
  let flatRows = [], flatGroups = [];
  const flatVisible = new Map();
  let flatResize;

  function disposeMap() {
    globe?.destroy();
    globe = null;
    flatResize?.disconnect();
    flatResize = null;
    flatVisible.clear();
    flatGroups = flatRows = flatSamples = [];
    disposeMonitor?.();
    disposePlayback?.();
    disposeMonitor = disposePlayback = null;
  }

  // Forecast samples never join the alert arrays, country filters or counts.
  const outlook = { hours: 0, field: 'rain', rows: [], pending: false, request: 0 };
  let flatSamples = [], projectedOutlookRows = [];
  const outlookText = {
    title: ['天气预报', 'Weather outlook', 'Previsión', 'Prévisions', 'Previsioni', '気象予報'],
    rain: ['累计降雨', 'Rain total', 'Lluvia acumulada', 'Cumul de pluie', 'Pioggia totale', '総雨量'],
    gust: ['最大阵风', 'Peak gust', 'Racha máxima', 'Rafale maximale', 'Raffica massima', '最大瞬間風速'],
    low: ['最低温度', 'Low temperature', 'Temperatura mínima', 'Température minimale', 'Temperatura minima', '最低気温'],
    high: ['最高温度', 'High temperature', 'Temperatura máxima', 'Température maximale', 'Temperatura massima', '最高気温'],
    week: ['7 天','7 days','7 días','7 jours','7 giorni','7 日'],
    places: ['查看预报点', 'Explore points', 'Explorar puntos', 'Explorer les points', 'Esplora punti', '地点を選択'],
    note: ['菱形仅为各点的预报值，空白表示无数据。', 'Diamonds show point forecasts. Blank areas lack coverage.', 'Rombos de previsión puntual. Zonas vacías sin cobertura.', 'Losanges de prévisions locales. Zones vides sans données.', 'Rombi di previsione puntuale. Aree vuote senza dati.', 'ひし形は地点予報です。空白はデータなし。'],
    checked: ['查询时间', 'Retrieved', 'Consulta', 'Collecte', 'Rilevato', '取得'],
    retry: ['重试','Retry','Reintentar','Réessayer','Riprova','再試行']
  };
  const outlookUnits = { rain: 'mm', gust: 'km/h', low: '°C', high: '°C' };
  function outlookLabel(key) {
    const index = ['zh', 'en', 'es', 'fr', 'it', 'ja'].indexOf(lang());
    return outlookText[key][index] || outlookText[key][1];
  }
  function outlookPeriod(hours) {
    return hours === 168 ? outlookLabel('week') : hours ? hours + ' h' : web('live');
  }
  function outlookControls() {
    if (state.mode !== 'live' || state.ctx.embedded || !window.NDForecast?.points) return '';
    return '<section class="map-outlook"><b>' + outlookLabel('title') + '</b>' +
      '<div class="map-outlook-times">' + [0,6,12,24,48,72,168].map(h =>
        '<button type="button" data-g="outlook-time" data-v="' + h + '" aria-pressed="' +
        (outlook.hours === h) + '">' + esc(outlookPeriod(h)) + '</button>').join('') + '</div>' +
      '<select data-outlook-field aria-label="' + outlookLabel('title') + '">' +
      Object.keys(outlookUnits).map(key => '<option value="' + key + '"' +
        (outlook.field === key ? ' selected' : '') + '>' + outlookLabel(key) + ' · ' + outlookUnits[key] + '</option>').join('') +
      '</select><div class="map-outlook-key" role="status"></div></section>';
  }
  function outlookRows() {
    if (!outlook.hours || state.mode !== 'live' || state.ctx.embedded) return [];
    const { field, hours } = outlook;
    const rows = outlook.rows.filter(row => Number.isFinite(row[field]));
    const values = rows.map(row => row[field]);
    const min = Math.min(...values), max = Math.max(...values);
    return rows.map(row => {
      const value = row[field];
      const t = max === min ? 0 : (value - min) / (max - min);
      const text = value + ' ' + outlookUnits[field];
      return {
        ...row, source: 'Open-Meteo', text, tint: 'hsl(' + (185 + 93 * t) + ',95%,72%)',
        label: row.name + ' · ' + outlookLabel(field) + ' ' + outlookPeriod(hours) + ' · ' + text
      };
    }).sort((a,b) => a[field] - b[field]);
  }
  function outlookKey(rows) {
    const node = state.el.querySelector('.map-outlook-key');
    if (!node) return;
    if (!outlook.hours) { node.replaceChildren(); return; }
    if (outlook.pending) { node.textContent = window.NDAlertTools.t('checking', lang()) + '…'; return; }
    if (!rows.length) {
      node.innerHTML = esc(web('dataUnavailable')) + ' <button type="button" data-g="outlook-time" data-v="' +
        outlook.hours + '">' + outlookLabel('retry') + '</button>';
      return;
    }
    const utc = time => new Date(time).toISOString().slice(0,16).replace('T',' ') + ' UTC';
    const oldest = utc(Math.min(...rows.map(row => row.at)));
    const range = rows[0].from && rows[0].to ? utc(rows[0].from) + ' → ' + utc(rows[0].to) + ' · ' : '';
    node.innerHTML = '<span class="outlook-scale">' + esc(rows[0].text) + '<i></i>' +
      esc(rows[rows.length-1].text) + '</span><select data-outlook-point aria-label="' + outlookLabel('places') +
      '"><option value="">' + outlookLabel('places') + ' (' + rows.length + ')</option>' +
      rows.map((row,i) => '<option value="' + i + '">' + esc(row.name + ' · ' + row.text) + '</option>').join('') +
      '</select><small>' + range + outlookLabel('note') + ' <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> · ' +
      outlookLabel('checked') + ' ' + oldest + '</small>';
  }
  function drawOutlook(ctx, rows) {
    // Do not interpolate isolated forecast points into region-wide hazard zones.
    ctx.save();
    ctx.lineWidth = 1.65;
    ctx.strokeStyle = '#07151a';
    for (const {x, y, tint} of rows) {
      ctx.fillStyle = tint;
      ctx.globalAlpha = .14;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 6, y);
      ctx.lineTo(x, y + 6);
      ctx.lineTo(x - 6, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  function inspectSample(row) {
    if (window.NDForecast.open) window.NDForecast.open(row.lat, row.lon, row.name, outlook.hours, row.id);
    else if (globe) globe.focus(row.lat, row.lon);
    else {
      const point = proj(row.lon, row.lat);
      const zoom = Math.max(4, state.zoom);
      animateView(zoom, W / 2 - zoom * point.x, H / 2 - zoom * point.y);
    }
  }
  function refreshOutlook() {
    const bar = state.el.querySelector('.map-outlook');
    if (!bar) return;
    for (const button of bar.querySelectorAll('.map-outlook-times button')) {
      button.setAttribute('aria-pressed', String(+button.dataset.v === outlook.hours));
    }
    const rows = projectedOutlookRows = outlookRows();
    outlookKey(rows);
    globe?.setSamples(rows);
    const vp = state.el.querySelector('#gmapViewport');
    if (vp) drawFlat(vp);
  }
  async function loadOutlook(hours) {
    const request = ++outlook.request;
    outlook.hours = hours;
    outlook.rows = [];
    outlook.pending = Boolean(hours);
    refreshOutlook();
    if (!hours) return;
    try {
      const data = await window.NDForecast.points(hours);
      if (request !== outlook.request) return;
      outlook.rows = data.filter(row => Number.isFinite(row?.lat) && Math.abs(row.lat) <= 90 &&
        Number.isFinite(row.lon) && Math.abs(row.lon) <= 180 && Number.isFinite(row.at) &&
        row.at > 0 && row.at <= Date.now() + 300000);
    } catch (_) {
      // The live controls and event layer remain usable even with no forecast.
    } finally {
      if (request === outlook.request) {
        outlook.pending = false;
        refreshOutlook();
      }
    }
  }

  function projectionControls() {
    const index = Math.max(0, ['zh', 'en', 'es', 'fr', 'it', 'ja'].indexOf(lang()));
    const country = state.country;
    const hints = unavailable3D
      ? ['此设备暂不支持三维显示', '3D unavailable on this device', '3D no disponible', '3D indisponible', '3D non disponibile', 'この端末では3D表示を利用できません']
      : ['拖动旋转 · 点击标记查看报告', 'Drag to rotate · Select a marker for details', 'Gira y selecciona un marcador', 'Faites pivoter et sélectionnez un repère', 'Ruota e seleziona un indicatore', 'ドラッグで回転 · マーカー選択で詳細表示'];
    const panelToggle = (state.sideCollapsed
      ? ['显示事件列表', 'Show events', 'Mostrar eventos', 'Afficher la liste', 'Mostra eventi', '一覧を表示']
      : ['收起事件列表', 'Hide events', 'Ocultar eventos', 'Masquer la liste', 'Nascondi eventi', '一覧を隠す'])[index];
    const plateLabel = ['板块边界', 'Tectonic plates', 'Placas tectónicas', 'Plaques tectoniques', 'Placche tettoniche', 'プレート境界'][index];
    const radiiLabel = ['关注半径', 'Watch radii', 'Radios de vigilancia', 'Rayons de veille', 'Raggi di controllo', '監視半径'][index];
    const majorLabel = window.NDAlertIntel?.t('majorOnly', lang()) || 'Major / Urgent only';
    return '<div class="map-projection">' + ['3d', '2d'].map(mode =>
      '<button type="button" data-g="projection" data-v="' + mode + '" aria-pressed="' + (mode === projection) + '">' + mode.toUpperCase() + '</button>'
    ).join('') + '<span class="' + (unavailable3D ? 'is-fallback-note' : '') + '">' + (projection === '3d' || unavailable3D ? hints[index] : '') + '</span>' +
      (country ? '<button type="button" data-g="clear-country">' + esc(country) + ' ×</button>' : '') +
      '<button type="button" class="urgent-filter-chip" data-g="toggle-major" aria-pressed="' + Boolean(state.majorOnly) + '">' + esc(majorLabel) + '</button>' +
      '<button type="button" class="nws-layer-toggle" data-g="toggle-plates" aria-pressed="' + Boolean(state.layers.plates) + '">' + esc(plateLabel) + '</button>' +
      '<button type="button" class="nws-layer-toggle" data-g="toggle-radii" aria-pressed="' + Boolean(state.layers.radii) + '">' + esc(radiiLabel) + '</button>' +
      '<button type="button" class="global-side-toggle" data-g="toggle-side" aria-expanded="' + (!state.sideCollapsed) + '">' + esc(panelToggle) + '</button>' +
      '<button type="button" data-g="zoom" data-v="fullscreen">⛶ ' + esc(web('fullscreen')) + '</button></div>';
  }

  // Both projections and the homepage share the same hazard identity, source,
  // timestamp and styling. History is selected explicitly by the map only.
  function eventMarker(event, selected, stale) {
    const quake = event.kind === 'quake';
    const level = !quake && ['red', 'orange', 'green'].includes(event.alert) ? event.alert : '';
    const levelLabel = level && window.NDCore.web('gdacs' + level[0].toUpperCase() + level.slice(1));
    const ref = quake ? event.id : [event.type, event.status.eventid, event.status.episodeid].join(':');
    return {
      type: quake ? 'EQ' : event.type, kind: event.kind, id: event.id, key: event.kind + ':' + event.id,
      typeLabel: quake ? window.NDCore.web('earthquakeType') : gdacsTypeLabel(event.type),
      lat: event.lat, lon: event.lon, selected: event.id === selected?.id && event.kind === selected?.kind,
      level, mag: event.mag, color: quake ? window.NDCore.magnitudeColor(event.mag) : null,
      placeLabel: quake ? event.place : event.country,
      overdue: !!stale, source: quake ? event.source : 'GDACS',
      at: quake ? event.time : GdacsStatus.reportTime(event.status),
      label: (quake ? ['M' + event.mag.toFixed(1), event.place] :
        [gdacsTypeLabel(event.type), event.name, levelLabel]).filter(Boolean).join(' · '),
      href: '#/disasters?mode=live&source=' + event.kind + '&event=' + encodeURIComponent(ref)
    };
  }

  function liveMarkers(data, report, gdacs, now) {
    const quakes = quakeEvents(data, report?.quakes || []);
    const events = normalizeGdacs({ features: gdacs?.events || [] });
    return quakes.map(q => eventMarker(q, null, !report.fresh)).concat(
      events.map(g => eventMarker(g, null, !gdacs.fresh || !GdacsStatus.fresh(g.status, now))));
  }

  function globeMarkers(quakes, gdacs) {
    const now = Date.now();
    const live = state.mode === 'live';
    const staleQuakes = live && !GdacsStatus.quakeSnapshotFresh(state.live, now);
    const staleFeed = live && !feeds.gdacsWindow(cache.gdacsRaw, now)?.fresh;
    const markers = quakes.map(q => eventMarker(q, state.selected, staleQuakes)).concat(
      gdacs.map(g => eventMarker(g, state.selected, live && (staleFeed || !GdacsStatus.fresh(g.status, now)))));
    for (const place of window.ndwPlaces?.mapPlaces('global') || []) {
      markers.push({ kind: 'place', key: 'place:' + place.id, lat: place.lat, lon: place.lon, label: place.name });
    }
    return markers;
  }

  function chooseEvent(kind, id) {
    if (kind === 'quake') selectQuake(id);
    else selectGdacs(id);
    centerSelected();
  }

  function mountEarth(host, quakes, gdacs) {
    function fallback() {
      if (!host.isConnected) return;
      projection = '2d';
      unavailable3D = true;
      paint();
    }
    function mountGlobe() {
      if (!host.isConnected || projection !== '3d' || globe) return false;
      if (!window.THREE || !window.NDHazardGlobe || typeof window.NDHazardGlobe.mount !== 'function') {
        threeUnavailable = true;
        fallback();
        return false;
      }
      let lastListUpdate = -Infinity;
      try {
        globe = window.NDHazardGlobe.mount(host, {
          countries: cache.countries, selectedCountry: state.country, onCountry: selectCountry,
          ...globeView, lang: lang(), markers: globeMarkers(quakes, gdacs),
          samples: outlookRows(), drawSamples: drawOutlook, onSample: inspectSample,
          cities: state.layers.cities ? cache.cities : [],
          plates: state.layers.plates ? cache.plates : null,
          onView(view, spinning) {
            globeView = view;
            if (spinning && performance.now() - lastListUpdate < 250) return;
            lastListUpdate = performance.now();
            if (state.selected) positionMapSummary();
            updateMapSheet();
          },
          onSelect(key) {
            const split = key.indexOf(':');
            const kind = key.slice(0, split), id = key.slice(split + 1);
            if (kind === 'place') {
              const place = window.ndwPlaces.mapPlaces('global').find(item => item.id === id);
              if (place) globe.focus(place.lat, place.lon);
            } else if (kind === 'quake') selectQuake(id);
            else selectGdacs(id);
          },
          onFailure: fallback
        });
      } catch (_) {
        globe = null;
      }
      if (!globe) {
        threeUnavailable = true;
        fallback();
        return false;
      }
      return true;
    }
    if (threeUnavailable) { fallback(); return false; }
    if (window.THREE) return mountGlobe();
    var loader = window.NDCore && window.NDCore.loadScript;
    if (!loader) { fallback(); return false; }
    loader('js/three.min.js?v=20261114n', { check: function () { return Boolean(window.THREE); }, timeout: 15000 }).then(function () {
      if (!host.isConnected || projection !== '3d' || globe) return;
      if (mountGlobe()) updateMapSheet();
    }).catch(function () {
      if (!window.THREE) threeUnavailable = true;
      if (!host.isConnected || projection !== '3d' || globe) return;
      fallback();
    });
    return true;
  }

  function loadMapArchive() {
    return fetchJson('public-data/gdacs-map-recent.json')
      .catch(() => fetchJson('public-data/gdacs-disaster-history.json'))
      .catch(() => null);
  }

  function showFrame(day, allQuakes, allGdacs) {
    frame = day;
    playbackDate = day?.date || null;
    state.selected = null;
    const el = state.el;
    el.querySelector('.gmap-summary')?.remove();
    const quakes = day?.quakes || allQuakes;
    const gdacs = day?.gdacs || allGdacs;
    if (globe) globe.setMarkers(globeMarkers(quakes, gdacs));
    else {
      el.querySelector('.gmap').outerHTML = mapSvg(quakes);
      applyView();
    }
    el.querySelector('.gside-body').innerHTML = sideHtml(quakes);
    updateMapSheet.dispose?.();
    mountMapSheet(quakes);
  }

  function web(k) { return state.ctx.web(k); }
  function esc(v) { return state.ctx.esc(v); }
  function lang() { return state.ctx.lang(); }

  var mapLabels = {
    controls: ['地图筛选与图层', 'Map filters and layers', 'Filtros y capas del mapa', 'Filtres et couches de la carte', 'Filtri e livelli della mappa', '地図フィルターとレイヤー'],
    cities: ['城市位置', 'City locations', 'Ubicaciones de ciudades', 'Emplacement des villes', 'Posizioni delle città', '都市の位置'],
    flag: ['海啸标记', 'Tsunami flags', 'Indicadores de tsunami', 'Indicateurs de tsunami', 'Indicatori di tsunami', '津波フラグ'],
    flagMeaning: ['地震记录中的海啸标记用于提示查阅海啸信息。请查看官方公告以确认警报状态。', 'An earthquake record’s tsunami flag points readers to tsunami information. Check official bulletins for warning status.', 'El indicador de un registro sísmico remite a información sobre tsunamis. Consulta los boletines oficiales para conocer el estado de las alertas.', 'L’indicateur d’une fiche sismique renvoie aux informations sur les tsunamis. Consultez les bulletins officiels pour connaître les alertes en vigueur.', 'L’indicatore in una scheda sismica rimanda a informazioni sugli tsunami. Consulta i bollettini ufficiali per lo stato delle allerte.', '地震記録の津波フラグは津波情報の確認を促す表示です。警報状況は公式発表を確認してください。'],
    tsunamiCentre: ['海啸官方公告', 'Official tsunami bulletins', 'Boletines oficiales de tsunami', 'Bulletins officiels sur les tsunamis', 'Bollettini ufficiali sugli tsunami', '公式津波情報'],
    glossary: ['USGS 字段说明', 'USGS field definitions', 'Definiciones de campos del USGS', 'Définitions des champs de l’USGS', 'Definizioni dei campi USGS', 'USGS 項目定義'],
    flagged: ['来源已标记', 'Flagged by source', 'Marcado por la fuente', 'Signalé par la source', 'Segnalato dalla fonte', 'データ元フラグあり'],
    unflagged: ['来源未标记', 'No source flag', 'Sin indicador de la fuente', 'Aucun indicateur de la source', 'Nessun indicatore della fonte', 'データ元フラグなし'],
    significance: ['显著性评分', 'Significance score', 'Puntuación de relevancia', 'Indice d’importance', 'Indice di rilevanza', '重要度スコア'],
    recent: ['近期地震', 'Recent earthquakes', 'Terremotos recientes', 'Séismes récents', 'Terremoti recenti', '最近の地震'],
    list: ['地图上的报告', 'Mapped reports', 'Informes en el mapa', 'Rapports sur la carte', 'Rapporti sulla mappa', '地図上のレポート'],
    overdue: ['地震快照已过期或采集时间未知。请查看事件时间及官方来源。', 'The earthquake snapshot is overdue or has no verified collection time. Check event times and the source.', 'Los datos sísmicos están atrasados o carecen de una hora de consulta verificada. Consulta las horas de los eventos y la fuente.', 'Les données sismiques sont en retard ou la date de collecte est inconnue. Consultez les heures des événements et la source.', 'I dati sismici sono in ritardo o privi di un orario di raccolta verificato. Controlla gli orari degli eventi e la fonte.', '地震スナップショットの更新が遅延しているか確認時刻が不明です。発生時刻と公式データ元を確認してください。'],
    lastListed: ['上次列出', 'Last listed', 'En la última lista', 'Dernière liste', 'Nell’ultimo elenco', '前回掲載'],
    significanceFilter: ['M4.5 及以上', 'Magnitude 4.5 and above', 'Magnitud 4,5 o superior', 'Magnitude de 4,5 ou plus', 'Magnitudo di almeno 4,5', 'M4.5 以上'],
    unknown: ['未报告', 'Unreported', 'Sin informar', 'Non indiqué', 'Non segnalato', '未報告']
  };
  function label(key) { return mapLabels[key][Math.max(0, ['zh', 'en', 'es', 'fr', 'it', 'ja'].indexOf(lang()))]; }

  function fetchJson(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) { throw new Error(url + ' HTTP ' + r.status); }
      return r.json();
    });
  }
  function fmt(value, dateOnly) {
    return window.NDCore.formatLocalDate(value, lang(), dateOnly);
  }
  function proj(lon, lat) { return { x: (lon + 180) / 360 * W, y: (90 - lat) / 180 * H }; }
  function ringPath(ring) {
    var out = '';
    for (var i = 0; i < ring.length; i++) {
      var p = proj(ring[i][0], ring[i][1]);
      out += (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
    }
    return out + 'Z';
  }
  function geoPath(geo) {
    if (!geo) { return ''; }
    if (geo.type === 'Polygon') { return geo.coordinates.map(ringPath).join(' '); }
    if (geo.type === 'MultiPolygon') {
      return geo.coordinates.map(function (poly) { return poly.map(ringPath).join(' '); }).join(' ');
    }
    return '';
  }
  function refreshGdacs() {
    return feeds.gdacs().then(function (result) {
      if (result.data && result.data !== cache.gdacsRaw) {
        cache.gdacsRaw = result.data;
        cache.gdacs = normalizeGdacs(result.data);
        if (state.mode === 'live' && state.selected && state.selected.kind === 'gdacs') {
          var selectedId = state.selected.id;
          state.selected = currentGdacs().find(function (event) { return event.id === selectedId; }) || null;
        }
      }
      return result;
    });
  }

  function refreshControls() {
    if (state.mode !== 'live') return '';
    return '<button type="button" class="btn btn-outline global-refresh" data-g="refresh" aria-label="' +
      esc(web('globalUpdate')) + '" title="' + esc(web('globalUpdate')) + '"' + (dataRefresh ? ' aria-disabled="true"' : '') +
      '>' + window.ND_ICONS.refresh + '<span>' + esc(web('globalUpdate')) + '</span></button>';
  }

  function ensureGeo() {
    return Promise.all([
      cache.countries ? Promise.resolve(cache.countries) : fetchJson('assets/world-countries.geojson'),
      cache.cities ? Promise.resolve(cache.cities) : fetchJson('assets/world-cities.json')
    ]).then(function (res) {
      cache.countries = res[0];
      cache.cities = res[1];
      if (cache.paths) { return; }
        var paths = [];
      (cache.countries.features || []).forEach(function (f) {
        var d = geoPath(f.geometry);
        if (!d) { return; }
        var minLon = 180, maxLon = -180, minLat = 90, maxLat = -90;
        var sx = 0, sy = 0, n = 0;
        function scanRing(ring) {
          (ring || []).forEach(function (c) {
            if (typeof c[0] !== 'number') { return; }
            minLon = Math.min(minLon, c[0]);
            maxLon = Math.max(maxLon, c[0]);
            minLat = Math.min(minLat, c[1]);
            maxLat = Math.max(maxLat, c[1]);
            sx += c[0];
            sy += c[1];
            n++;
          });
        }
        var geo = f.geometry;
        var polygons = geo.type === 'MultiPolygon' ? geo.coordinates : [geo.coordinates];
        polygons.forEach(function (poly) { poly.forEach(scanRing); });
        var bbox = { minLon: minLon, maxLon: maxLon, minLat: minLat, maxLat: maxLat };
        // The basemap ends at ±180°. Frame the largest contiguous landmass
        // when a country's polygons sit on both edges of the map.
        var focusBounds = minLon <= -179.5 && maxLon >= 179.5 ? largestPolygonBounds(polygons) : bbox;
        paths.push({
          name: f.properties.name,
          iso: f.properties.iso2 || '',
          d: d,
          polygons: polygons,
          lon: n ? sx / n : 0,
          lat: n ? sy / n : 0,
          bbox: bbox,
          focusBounds: focusBounds
        });
      });
      cache.paths = paths;
    });
  }
  function largestPolygonBounds(polygons) {
    var largest = null, largestArea = -1;
    polygons.forEach(function (polygon) {
      var ring = polygon[0];
      if (!ring || ring.length < 3) return;
      var area = 0;
      var box = { minLon: 180, maxLon: -180, minLat: 90, maxLat: -90 };
      ring.forEach(function (point, i) {
        var next = ring[(i + 1) % ring.length];
        area += point[0] * next[1] - next[0] * point[1];
        box.minLon = Math.min(box.minLon, point[0]);
        box.maxLon = Math.max(box.maxLon, point[0]);
        box.minLat = Math.min(box.minLat, point[1]);
        box.maxLat = Math.max(box.maxLat, point[1]);
      });
      if (Math.abs(area) > largestArea) {
        largestArea = Math.abs(area);
        largest = box;
      }
    });
    return largest;
  }
  function historyDays() {
    if (state.historyRange === '3d') { return 3; }
    if (state.historyRange === '7d') { return 7; }
    return 30;
  }
  function historyRows() {
    var hist = state.history;
    if (!hist || !hist.rows) { return []; }
    var now = Date.now();
    var minTime = now - historyDays() * 86400000;
    var rows = hist.rows.filter(function (r) {
      return GdacsStatus.isEarthquakeType(r[6]) &&
        Number.isFinite(r[0]) && r[0] >= minTime && r[0] <= now &&
        Number.isFinite(r[1]) && Number.isFinite(r[2]) &&
        Number.isFinite(r[4]) && r[4] >= state.hmin;
    });
    rows.sort(function (a, b) { return b[4] - a[4] || b[0] - a[0]; });
    return rows;
  }
  function quakeEvents(live, rows) {
    return rows.map(q => ({
      kind: 'quake', id: String(q.id), updated: q.updated, mag: q.magnitude, place: q.place, time: q.timestamp,
      lon: q.longitude, lat: q.latitude, depth: q.depth_km,
      tsunami: q.tsunami, alert: q.alert, significance: q.significance, felt: q.felt,
      mmi: q.intensity_mmi, url: GdacsStatus.reportUrl(q.url), source: live.sourceName || live.source || 'USGS',
      eventType: q.event_type || 'earthquake'
    }));
  }
  function currentQuakes() {
    if (state.mode === 'live') {
      const report = GdacsStatus.quakeWindow(state.live, Date.now());
      return quakeEvents(state.live, report?.quakes || []);
    }
    var hist = state.history;
    if (!hist || !hist.rows) { return []; }
    return historyRows().map(function (r) {
      return {
        kind: 'quake',
        id: String(r[7] || [r[0], r[1], r[2]].join(':')), mag: Number(r[4]), place: r[5], time: r[0], lon: Number(r[1]), lat: Number(r[2]),
        depth: r[3], tsunami: null, alert: null, significance: null, mmi: null, url: '',
        source: hist.source || 'USGS', eventType: r[6] || 'earthquake'
      };
    });
  }
  function gdacsParse(s) {
    var time = GdacsStatus.time(s);
    return isFinite(time) ? time : 0;
  }
  function gdacsMs(g) { return gdacsParse(g && (g.from || g.modified)); }
  function gdacsColor(type, text) {
    if (type === 'WF') { return text ? 'var(--gdacs-wildfire, #ff7a1a)' : '#ff7a1a'; }
    if (type === 'FL') { return text ? 'var(--gdacs-flood, #4aa8ff)' : '#4aa8ff'; }
    if (type === 'TC') { return text ? 'var(--gdacs-cyclone, #b388ff)' : '#b388ff'; }
    return text ? 'var(--gdacs-other, #c9a227)' : '#c9a227';
  }
  function gdacsAlertColor(alert, text) {
    if (alert === 'red') { return text ? 'var(--gdacs-alert-red, #ff5252)' : '#ff5252'; }
    if (alert === 'orange') { return text ? 'var(--gdacs-alert-orange, #ff9a3c)' : '#ff9a3c'; }
    if (alert === 'green') return text ? 'var(--gdacs-alert-green, #43e8a0)' : '#43e8a0';
    return 'var(--text-mid)';
  }
  function gdacsTypeLabel(type) {
    var core = window.NDCore;
    if (type === 'WF') { return core.web('gdacsWildfire'); }
    if (type === 'FL') { return core.web('gdacsFlood'); }
    if (type === 'TC') { return core.web('gdacsCyclone'); }
    if (type === 'VO') return window.NDLocale.phrase('火山','Volcano',core.lang());
    if (type === 'TS') return window.NDLocale.phrase('海啸','Tsunami',core.lang());
    if (type === 'DR') return core.web('gdacsDrought');
    return type || core.web('unknown');
  }
  function gdacsAlertLabel(alert) {
    if (alert === 'red') { return web('gdacsRed'); }
    if (alert === 'orange') { return web('gdacsOrange'); }
    return alert === 'green' ? web('gdacsGreen') : label('unknown');
  }
  function normalizeGdacs(data) {
    var seen = {};
    var out = [];
    ((data && data.features) || []).forEach(function (f) {
      var p = f.properties || {};
      var c = (f.geometry && f.geometry.coordinates) || [];
      var id = p.eventtype + '-' + p.eventid + '-' + p.episodeid;
      if (seen[id] || !Number.isFinite(c[0]) || Math.abs(c[0]) > 180 || !Number.isFinite(c[1]) || Math.abs(c[1]) > 90) { return; }
      seen[id] = 1;
      out.push({
        kind: 'gdacs', id: id, type: p.eventtype, name: /^event in rss format$/i.test(p.name || '') ? (p.htmldescription || p.eventtype + ' · ' + p.country) : (p.name || p.description || ''),
        country: p.country || '', alert: String(p.alertlevel || '').toLowerCase(),
        active: p._active !== false, status: p,
        from: p.fromdate || '', to: p.todate || '', modified: p.datemodified || '',
        source: p.source || 'GDACS', url: GdacsStatus.reportUrl(p.url && p.url.report),
        description: p.htmldescription || p.description || '',
        severity: (p.severitydata && p.severitydata.severitytext) || '',
        lon: Number(c[0]), lat: Number(c[1])
      });
    });
    out.sort(function (a, b) { return GdacsStatus.reportTime(b.status) - GdacsStatus.reportTime(a.status); });
    return out;
  }
  function currentGdacs() {
    if (frame) return frame.gdacs;
    return gdacsForRange();
  }
  function gdacsForRange() {
    if (!state.layers.gdacs) { return []; }
    if (state.mode === 'history') {
      var historical = cache.gdacs || [];
      var combined = {};
      (cache.gdacsHistory || []).concat(historical).forEach(function (g) { combined[g.id] = g; });
      var now = Date.now();
      var minTime = now - historyDays() * 86400000;
      return Object.keys(combined).map(function (id) { return combined[id]; }).filter(function (g) {
        const reported = GdacsStatus.reportTime(g.status);
        if (Math.max(gdacsMs(g), gdacsParse(g.to), reported) < minTime || reported > now) return false;
        if (state.gdacsType === 'EQ') { return false; }
        if (state.gdacsType !== 'all' && g.type !== state.gdacsType) { return false; }
        if (state.gdacsAlert !== 'all' && g.alert !== state.gdacsAlert) { return false; }
        if (state.majorOnly && g.alert !== 'red' && g.alert !== 'orange') { return false; }
        return true;
      });
    }
    if (!cache.gdacs) { return []; }
    if (state.gdacsType === 'EQ') { return []; }
    return cache.gdacs.filter(function (g) {
      if (!GdacsStatus.active(g.status, Date.now())) { return false; }
      if (state.gdacsType !== 'all' && g.type !== state.gdacsType) { return false; }
      if (state.gdacsAlert !== 'all' && g.alert !== state.gdacsAlert) { return false; }
      if (state.majorOnly && g.alert !== 'red' && g.alert !== 'orange') { return false; }
      return true;
    });
  }
  function hazardTypeLabel(type) {
    if (type === 'EQ') { return web('earthquakeType'); }
    if (type === 'all') { return web('all'); }
    return gdacsTypeLabel(type);
  }
  function filteredQuakes(quakes) {
    if (state.gdacsType !== 'all' && state.gdacsType !== 'EQ') { return []; }
    return quakes.filter(function (q) {
      if (state.gdacsAlert !== 'all' && String(q.alert || '').toLowerCase() !== state.gdacsAlert) return false;
      if (state.majorOnly && !(q.mag >= 6 || q.alert === 'red' || q.alert === 'orange' || q.tsunami === true)) return false;
      return true;
    });
  }
  function insideRing(lon, lat, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var a = ring[i], b = ring[j];
      if ((a[1] > lat) !== (b[1] > lat) && lon < (b[0] - a[0]) * (lat - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }
  function recordsInCountry(records, name = state.country) {
    if (!name) return records;
    var country = cache.paths.find(function (p) { return p.name === name; });
    if (!country) return [];
    return records.filter(function (record) {
      var lon = record.lon, lat = record.lat, box = country.bbox;
      if (lon < box.minLon || lon > box.maxLon || lat < box.minLat || lat > box.maxLat) return false;
      return country.polygons.some(function (rings) {
        return insideRing(lon, lat, rings[0]) && !rings.slice(1).some(function (hole) { return insideRing(lon, lat, hole); });
      });
    });
  }

  function help(key, subject, paragraphs) {
    return window.__modules.explanations.disclosure(lang(), key, subject, paragraphs);
  }

  function globalOverview() {
    return help('global-overview', web('globalTitle'), [
      web('globalSub'), web('globalNote'),
      window.NDLocale.phrase('GDACS 当前事件列表；非现场确认', 'GDACS current-event feed; not on-site confirmation', lang())
    ]);
  }

  function sourceTimes(name, latest) {
    var tools = window.NDAlertTools;
    return '<span><strong>' + esc(name) + '</strong> · ' + esc(tools.t('reported', lang())) + ' ' +
      (latest ? '<time datetime="' + new Date(latest).toISOString() + '">' + esc(fmt(latest)) + '</time>' : '—') + '</span>';
  }

  function header(data, quakes) {
    var isLive = state.mode === 'live';
    var total = quakes.length;
    var max = quakes.reduce(function (m, q) { return Math.max(m, q.mag); }, -Infinity);
    var sig = quakes.filter(function (q) { return q.mag >= 4.5; }).length;
    var quakeWindow = isLive ? GdacsStatus.quakeWindow(data, Date.now()) : null;
    var hasQuakeData = !isLive || !!quakeWindow;
    var tsu = quakes.filter(function (q) { return q.tsunami; }).length;
    var source = isLive ? (data.source || 'USGS') : (data.source || 'CnOpenData');
    var windowLabel = isLive ? source + ' · 24h' : web('records');
    var dataTime = data.range ? data.range[1] : '';
    var listHref = '#/disasters?mode=' + state.mode + (isLive ? '' : '&days=' + historyDays());
    var quakeHref = listHref + '&source=quake&type=EQ' +
      (isLive ? '' : '&catalog=recent&minMag=' + state.hmin) +
      (state.gdacsAlert === 'all' ? '' : '&alert=' + state.gdacsAlert);
    var hazardHref = listHref + '&source=gdacs&type=' + encodeURIComponent(state.gdacsType) +
      (state.gdacsAlert === 'all' ? '' : '&alert=' + state.gdacsAlert);
    function kpi(label, value, sub, href, magnitude) {
      return '<a class="gkpi detail-card-link" href="' + esc(href) + '"><span>' + esc(label) + '</span><b style="color:' + (magnitude == null ? 'var(--text)' : window.NDCore.magnitudeColor(magnitude, true)) + '">' + esc(value) + '</b><small>' + esc(sub || '') + '</small></a>';
    }
    var layerDefs = [
      ['gdacs', web('gdacsLayer')], ['cities', label('cities')]
    ];
    var layers = layerDefs.map(function (l) {
      return '<button type="button" class="glayer' + (state.layers[l[0]] ? ' active' : '') + '" aria-pressed="' + !!state.layers[l[0]] + '" data-g="layer" data-v="' + l[0] + '">' + esc(l[1]) + '</button>';
    }).join('');
    var countryOpts = '<option value="">' + esc(web('countryLabel')) + '</option>' + (cache.paths || []).slice().sort(function (a, b) { return a.name < b.name ? -1 : 1; }).map(function (p) {
      return '<option value="' + esc(p.name) + '"' + (state.country === p.name ? ' selected' : '') + '>' + esc(p.name) + '</option>';
    }).join('');
    var gdacsTypeOpts = '<option value="all">' + esc(web('gdacsAllTypes')) + '</option>' + [['EQ', web('earthquakeType')], ['WF', web('gdacsWildfire')], ['FL', web('gdacsFlood')], ['TC', web('gdacsCyclone')], ['DR', web('gdacsDrought')], ['VO', gdacsTypeLabel('VO')], ['TS', gdacsTypeLabel('TS')]].map(function (x) {
      return '<option value="' + x[0] + '"' + (state.gdacsType === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>';
    }).join('');
    var gdacsAlertOpts = '<option value="all">' + esc(web('gdacsAllAlerts')) + '</option>' + [['green', web('gdacsGreen')], ['orange', web('gdacsOrange')], ['red', web('gdacsRed')]].map(function (x) {
      return '<option value="' + x[0] + '"' + (state.gdacsAlert === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>';
    }).join('');
    var showQuakes = state.gdacsType === 'all' || state.gdacsType === 'EQ';
    var gdacs = currentGdacs();
    var gdacsAvailable = isLive ? !!cache.gdacsRaw : !!cache.gdacsHistory;
    var combined = isLive && state.gdacsType === 'all' && state.layers.gdacs;
    var kpiHtml;
    if (showQuakes) {
      kpiHtml = kpi(isLive ? label('recent') : web('quakeRecords'), hasQuakeData ? total : '—', windowLabel, quakeHref) +
        (combined ? kpi(web('gdacsEvents'), gdacsAvailable ? gdacs.length : '—', 'GDACS', hazardHref) : '') +
        kpi(web('maxMagnitude'), hasQuakeData && total ? 'M' + max.toFixed(1) : '—', '', quakeHref + '&sort=magnitude', total ? max : null) +
        kpi('M ≥ 4.5', hasQuakeData ? sig : '—', '', quakeHref + '&significant=1') +
        (isLive ? kpi(label('flag'), hasQuakeData ? tsu : '—', '', quakeHref + '&tsunami=1') : '');
    } else {
      var active = gdacs.filter(function (g) { return g.active !== false; }).length;
      var alertRank = { green: 1, orange: 2, red: 3 };
      var maxAlert = '', countries = {};
      gdacs.forEach(function (g) {
        if ((alertRank[g.alert] || 0) > (alertRank[maxAlert] || 0)) { maxAlert = g.alert; }
        if (g.country) { countries[g.country] = 1; }
      });
      kpiHtml = kpi(web('gdacsEvents'), gdacsAvailable ? String(gdacs.length) : '—', web('gdacsLayer'), hazardHref) +
        kpi(label('lastListed'), gdacsAvailable ? String(active) : '—', '', hazardHref + '&active=1') +
        kpi(web('gdacsAlert'), maxAlert ? gdacsAlertLabel(maxAlert) : '—', '', hazardHref + (state.gdacsAlert === 'all' && maxAlert ? '&alert=' + maxAlert : '')) +
        kpi(web('countryLabel'), gdacsAvailable ? String(Object.keys(countries).length) : '—', '', hazardHref + '&withCountry=1');
    }
    var controls = '<div class="global-head">' +
        '<div class="global-head-main">' +
          '<div class="feed-kicker">' + window.ND_ICONS.iGlobe + esc(source) + (state.layers.gdacs ? ' · GDACS' : '') + '</div>' +
          '<h1>' + esc(web('globalTitle')) + '</h1>' + globalOverview() + '</div>' +
        '<div class="global-head-actions">' +
          refreshControls() +
          '<button type="button" class="btn btn-green global-live-list-btn" data-g="live-list">' + esc(web('liveDisasterList')) + '</button>' +
          '<div class="global-mode">' +
            '<button type="button" class="' + (isLive ? 'active' : '') + '" data-g="mode" data-v="live">' + esc(web('live')) + '</button>' +
            '<button type="button" class="' + (!isLive ? 'active' : '') + '" data-g="mode" data-v="history">' + esc(web('history')) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      (isLive ? '<div class="global-refresh-status" role="status">' +
        esc(state.checking ? web('globalChecking') : state.refreshMessage || '') + '</div>' : '') +
      '<div class="global-kpis' + (combined ? ' is-combined' : '') + '">' + kpiHtml + '</div>' +
      '<details class="global-map-options"' + (window.innerWidth <= 620 ? ' data-compact' : '') +
        (window.innerWidth > 620 || state.mobileOptionsOpen ? ' open' : '') + '>' +
      '<summary>' + esc(label('controls')) + '</summary>' +
      '<div class="global-toolbar">' +
        '<div class="global-filters"><span class="gfl">' + esc(web('countryLabel')) + '</span><select data-g="country-select" aria-label="' + esc(web('countryLabel')) + '">' + countryOpts + '</select>' +
        (state.layers.gdacs ? '<span class="gfl">' + esc(web('hazardType')) + '</span><select data-g="gdacstype" aria-label="' + esc(web('hazardType')) + '">' + gdacsTypeOpts + '</select>' +
          '<select data-g="gdacsalert" aria-label="' + esc(web('gdacsAlert')) + '">' + gdacsAlertOpts + '</select>' : '') +
        (isLive ? '' : '<span class="gfl">' + esc(web('historyRange')) + '</span>' +
          [['3d', web('last3d')], ['7d', web('last7d')], ['30d', web('last30d')]].map(function (x) {
            return '<button type="button" class="gchip' + (state.historyRange === x[0] ? ' active' : '') + '" data-g="historyrange" data-v="' + x[0] + '">' + esc(x[1]) + '</button>';
          }).join('') +
          '<span class="gfl">M</span>' +
          ['7', '4.5', '2.5'].map(function (v) {
            return '<button type="button" class="gchip' + (String(state.hmin) === v ? ' active' : '') + '" data-g="hmin" data-v="' + v + '">M' + v + '+</button>';
          }).join('')) +
        '</div>' +
        '<div class="global-layers"><span class="gfl">' + esc(web('layers')) + '</span>' + layers + '</div>' +
      '</div></details>';
    var metadata = '<div class="global-meta">' +
        (isLive ? (showQuakes ? sourceTimes(source, feeds.latest(data, 0)) : '') +
          (state.layers.gdacs && state.gdacsType !== 'EQ' ? sourceTimes('GDACS', feeds.latest(cache.gdacsRaw, 1)) : '') :
          '<span>' + esc(source + ' · ' + web('dataTime') + ' ' + fmt(dataTime)) + '</span>') +
        (!isLive && state.layers.gdacs && state.gdacsType !== 'EQ' ? '<span>' + esc(hazardTypeLabel(state.gdacsType)) + ' · GDACS ' + (gdacsAvailable ? gdacs.length : '—') + '</span>' : '') +
        (isLive ? '' : '<span>' + esc(web('historyRange')) + ': ' + esc(fmt(data.range && data.range[0], true)) + ' → ' + esc(fmt(data.range && data.range[1], true)) + '</span>') +
        '</div>';
    return { controls: controls, metadata: metadata };
  }

  function mapSvg(quakes) {
    var parts = [];
    parts.push('<g id="gmapViewport" transform="translate(' + state.panX + ' ' + state.panY + ') scale(' + state.zoom + ')">');
    parts.push('<image id="gmapBase" href="assets/world-satellite.webp" x="0" y="0" width="' + W + '" height="' + H + '" preserveAspectRatio="none"></image>');
    parts.push('<image id="gmapHi" href="" x="0" y="0" width="' + W + '" height="' + H + '" preserveAspectRatio="none" style="display:none"></image>');
    parts.push('<image id="gmapWms" href="" x="0" y="0" width="0" height="0" preserveAspectRatio="none" style="display:none"></image>');
    parts.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="transparent"></rect>');
    parts.push('<g class="gcountries">');
    (cache.paths || []).forEach(function (p) {
      var cls = 'gcountry' + (state.country === p.name ? ' sel' : '');
      parts.push('<path class="' + cls + '" d="' + p.d + '" data-country="' + esc(p.name) + '" vector-effect="non-scaling-stroke"><title>' + esc(p.name) + '</title></path>');
    });
    parts.push('</g>');
    parts.push('<g id="gmapCountryLabels" class="glables" style="display:none">');
    (cache.paths || []).forEach(function (p) {
      var c = proj(p.lon, p.lat);
      parts.push('<text x="' + c.x.toFixed(1) + '" y="' + c.y.toFixed(1) + '" text-anchor="middle">' + esc(p.name) + '</text>');
    });
    parts.push('</g>');
    if (state.layers.cities) {
      parts.push('<g class="gcities">');
      (cache.cities || []).forEach(function (c) {
        var p = proj(c.lon, c.lat);
        var r = Math.max(0.8, Math.min(2.6, Math.log10(c.pop + 1) - 3.2));
        parts.push('<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="#8ef0ff" opacity=".55"></circle>');
      });
      parts.push('</g>');
    }
    parts.push('<g id="gmapCityLabels" class="glables glables-city" style="display:none">');
    (cache.cities || []).slice(0, 45).forEach(function (c) {
      var q = proj(c.lon, c.lat);
      parts.push('<text x="' + q.x.toFixed(1) + '" y="' + (q.y - 2).toFixed(1) + '" text-anchor="middle">' + esc(c.name) + '</text>');
    });
    parts.push('</g>');
    if (state.layers.plates && cache.plates?.features?.length) {
      parts.push('<g class="gmap-plates" aria-hidden="true" pointer-events="none">');
      cache.plates.features.forEach(function (f) {
        var coords = f?.geometry?.coordinates || [];
        var seg = [];
        for (var i = 0; i < coords.length; i++) {
          var pt = coords[i];
          if (i > 0 && Math.abs(pt[0] - coords[i - 1][0]) > 180) {
            if (seg.length > 1) parts.push('<polyline points="' + seg.join(' ') + '" fill="none" stroke="#ff9a3c" stroke-width="0.9" stroke-opacity="0.72" vector-effect="non-scaling-stroke"/>');
            seg = [];
          }
          var p = proj(pt[0], pt[1]);
          seg.push(p.x.toFixed(1) + ',' + p.y.toFixed(1));
        }
        if (seg.length > 1) parts.push('<polyline points="' + seg.join(' ') + '" fill="none" stroke="#ff9a3c" stroke-width="0.9" stroke-opacity="0.72" vector-effect="non-scaling-stroke"/>');
      });
      parts.push('</g>');
    }
    if (state.layers.radii) {
      parts.push('<g class="gmap-radii" aria-hidden="true" pointer-events="none">');
      (window.ndwPlaces?.mapPlaces('global') || []).forEach(function (place) {
        var p = proj(place.lon, place.lat);
        var km = Number(place.radiusKm) || 150;
        var latDeg = km / 111.32;
        var lonDeg = km / (111.32 * Math.max(0.2, Math.cos(place.lat * Math.PI / 180)));
        var rx = (lonDeg / 360) * W;
        var ry = (latDeg / 180) * H;
        parts.push('<ellipse cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" rx="' + rx.toFixed(2) + '" ry="' + ry.toFixed(2) + '" fill="#a8c7fa" fill-opacity="0.14" stroke="#a8c7fa" stroke-width="1" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>');
      });
      parts.push('</g>');
    }
    parts.push('<g class="gmap-saved-places">');
    (window.ndwPlaces?.mapPlaces('global') || []).forEach(function (place) {
      var p = proj(place.lon, place.lat);
      parts.push('<g data-saved-place="' + esc(place.id) + '" transform="translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) +
        ')"><g class="gmarker-inner"><circle class="gmap-saved-outer" r="8"/><circle class="gmap-saved-inner" r="5"/>' +
        '<title>' + esc(place.name + ' · ' + window.ndwPlaces.savedLabel()) + '</title></g></g>');
    });
    parts.push('</g>');
    flatRows = symbols.prepare(globeMarkers(quakes, currentGdacs()).filter(row => row.kind !== 'place'));
    parts.push('</g>');
    return '<svg class="gmap" data-map-custom-gestures viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(web('globalTitle')) + '">' + parts.join('') + '</svg>';
  }

  // The actual SVG matrix includes letterboxing, pan, fullscreen and zoom.
  // Drawing in CSS pixels keeps symbols readable and targets the same size.
  function drawFlat(vp) {
    const canvas = state.el.querySelector('.flat-points');
    const matrix = vp.getScreenCTM();
    if (!canvas || !matrix) return;
    const { width, height, left, top } = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const ctx = canvas.getContext('2d');
    if (!ctx || !width || !height) return;
    if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
    if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    flatVisible.clear();
    flatSamples = [];
    for (const row of projectedOutlookRows) {
      const p = proj(row.lon, row.lat);
      const x = p.x * matrix.a + p.y * matrix.c + matrix.e - left;
      const y = p.x * matrix.b + p.y * matrix.d + matrix.f - top;
      if (x >= 0 && x <= width && y >= 0 && y <= height) flatSamples.push({ x, y, rows: [row] });
    }
    drawOutlook(ctx, flatSamples.map(({x,y,rows}) => ({ x, y, tint: rows[0].tint })));
    for (const row of flatRows) {
      const p = proj(row.lon, row.lat);
      row.x = p.x * matrix.a + p.y * matrix.c + matrix.e - left;
      row.y = p.x * matrix.b + p.y * matrix.d + matrix.f - top;
      if (row.x >= 0 && row.x <= width && row.y >= 0 && row.y <= height) flatVisible.set(row.key, row);
    }
    flatGroups = symbols.group(flatVisible.values(), width < 500 ? 34 : 32);
    symbols.draw(ctx, flatGroups, width < 500);
    state.el.querySelector('.flat-label').hidden = true;
  }

  function pickFlat(event, map) {
    const canvas = map?.parentElement?.querySelector('.flat-points');
    if (!canvas) return false;
    const group = symbols.hit(flatGroups, event, canvas);
    if (!group) {
      const sample = symbols.hit(flatSamples, event, canvas);
      if (sample) inspectSample(sample.rows[0]);
      return Boolean(sample);
    }
    const select = row => row.kind === 'quake' ? selectQuake(row.id) : selectGdacs(row.id);
    if (group.rows.length === 1) select(group.rows[0]);
    else symbols.picker(group.rows, lang(), select);
    return true;
  }

  function applyView() {
    if (!state.el) { return; }
    var vp = state.el.querySelector('#gmapViewport');
    if (!vp) { return; }
    vp.setAttribute('transform', 'translate(' + state.panX + ' ' + state.panY + ') scale(' + state.zoom + ')');
    var svgEl = state.el.querySelector('.gmap');
    var mapWrap = state.el.querySelector('.global-map-wrap');
    if (svgEl) {
      svgEl.setAttribute('preserveAspectRatio', mapWrap && mapWrap.classList.contains('gfull') ? 'xMidYMid slice' : 'xMidYMid meet');
    }
    var inv = 1 / state.zoom;
    var inner = state.el.querySelectorAll('.gmarker-inner');
    for (var i = 0; i < inner.length; i++) {
      inner[i].setAttribute('transform', 'scale(' + inv + ')');
    }
    var hi = state.el.querySelector('#gmapHi');
    if (hi) {
      if (state.zoom >= 2) {
        if (!hi.getAttribute('href')) { hi.setAttribute('href', 'assets/world-satellite-hi.webp'); }
        hi.style.display = '';
      } else {
        hi.style.display = 'none';
      }
    }
    var cl = state.el.querySelector('#gmapCountryLabels');
    if (cl) {
      cl.style.display = state.zoom >= 1.7 ? '' : 'none';
      cl.style.fontSize = (7 / state.zoom) + 'px';
    }
    var cil = state.el.querySelector('#gmapCityLabels');
    if (cil) {
      cil.style.display = state.zoom >= 3 ? '' : 'none';
      cil.style.fontSize = (5 / state.zoom) + 'px';
    }
    drawFlat(vp);
    positionMapSummary();
    updateMapSheet();
    updateWms();
  }

  function positionMapSummary() {
    var wrap = state.el.querySelector('.global-map-wrap');
    var card = wrap && wrap.querySelector('.gmap-summary');
    if (!card) return;
    const point = globe ? globe.point(card.dataset.event) : flatVisible.get(card.dataset.event);
    const x = point?.x, y = point?.y;
    var width = wrap.clientWidth;
    var height = wrap.clientHeight;
    card.hidden = !point || x < 0 || y < 0 || x > width || y > height;
    if (card.hidden) return;

    var gap = 16;
    var right = x + gap;
    var left = x - gap - card.offsetWidth;
    var top = y - card.offsetHeight / 2;
    if (right + card.offsetWidth <= width - 8) {
      left = right;
    } else if (left < 8) {
      left = x - card.offsetWidth / 2;
      top = y + gap + card.offsetHeight <= height - 8 ? y + gap : y - gap - card.offsetHeight;
    }
    left = Math.max(8, Math.min(left, width - card.offsetWidth - 8));
    top = Math.max(8, Math.min(top, height - card.offsetHeight - 8));
    var controls = wrap.querySelector('.gzoom');
    if (left + card.offsetWidth > controls.offsetLeft - 8 &&
        top < controls.offsetTop + controls.offsetHeight + 8) {
      top = Math.min(height - card.offsetHeight - 8, controls.offsetTop + controls.offsetHeight + 8);
    }
    card.style.left = left + 'px';
    card.style.top = Math.max(8 + (wrap.querySelector('.hazard-monitor')?.offsetHeight || 0), top) + 'px';
  }
  function exitFullscreen() {
    state.fullscreen = false;
    document.body.classList.remove('gmap-lock');
    var el = document.querySelector('.global-map-wrap.gfull');
    if (el) { el.classList.remove('gfull'); }
  }
  function syncSideHeight() {
    if (!state.el) { return; }
    var side = state.el.querySelector('.global-side');
    var wrap = state.el.querySelector('.global-map-wrap');
    if (!side || !wrap) { return; }
    if (window.matchMedia('(max-width: 1023px)').matches) {
      side.style.maxHeight = '';
      return;
    }
    side.style.maxHeight = Math.max(320, Math.round(wrap.getBoundingClientRect().height)) + 'px';
  }
  function updateWms() {
    if (!state.el) { return; }
    var img = state.el.querySelector('#gmapWms');
    if (!img) { return; }
    if (state.zoom < 8) {
      img.style.display = 'none';
      wms.key = '';
      return;
    }
    var x0 = -state.panX / state.zoom;
    var y0 = -state.panY / state.zoom;
    var x1 = x0 + W / state.zoom;
    var y1 = y0 + H / state.zoom;
    var lon0 = Math.max(-180, x0 / W * 360 - 180);
    var lon1 = Math.min(180, x1 / W * 360 - 180);
    var lat0 = Math.max(-90, 90 - y1 / H * 180);
    var lat1 = Math.min(90, 90 - y0 / H * 180);
    var key = state.zoom.toFixed(2) + '|' + lon0.toFixed(2) + ',' + lat0.toFixed(2) + ',' + lon1.toFixed(2) + ',' + lat1.toFixed(2);
    if (key === wms.key) { return; }
    wms.key = key;
    if (wms.timer) { clearTimeout(wms.timer); }
    wms.timer = setTimeout(function () {
      var url = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=BlueMarble_ShadedRelief_Bathymetry&STYLES=&FORMAT=image/jpeg&WIDTH=2048&HEIGHT=1024&SRS=EPSG:4326&BBOX=' +
        [lon0, lat0, lon1, lat1].map(function (v) { return v.toFixed(3); }).join(',');
      var probe = new Image();
      probe.onload = function () {
        if (wms.key !== key) { return; }
        var el = state.el && state.el.querySelector('#gmapWms');
        if (!el) { return; }
        el.setAttribute('href', url);
        el.setAttribute('x', x0.toFixed(2));
        el.setAttribute('y', y0.toFixed(2));
        el.setAttribute('width', (x1 - x0).toFixed(2));
        el.setAttribute('height', (y1 - y0).toFixed(2));
        el.style.display = '';
      };
      probe.onerror = function () { /* keep the baked basemap */ };
      probe.src = url;
    }, 350);
  }
  function clampPan() {
    var minX = W * (1 - state.zoom), minY = H * (1 - state.zoom);
    state.panX = Math.min(0, Math.max(minX, state.panX));
    state.panY = Math.min(0, Math.max(minY, state.panY));
  }
  var zoomAnimation = null;
  var zoomDestination = null;
  function stopMapAnimation() {
    if (zoomAnimation !== null) cancelAnimationFrame(zoomAnimation);
    zoomAnimation = null;
    zoomDestination = null;
  }
  function setView(z, x, y) {
    state.zoom = z;
    state.panX = x;
    state.panY = y;
    clampPan();
    applyView();
  }
  function animateView(z, x, y, duration) {
    stopMapAnimation();
    x = Math.min(0, Math.max(W * (1 - z), x));
    y = Math.min(0, Math.max(H * (1 - z), y));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('reduce-motion') ||
        (state.zoom === z && state.panX === x && state.panY === y)) {
      setView(z, x, y);
      return;
    }
    var from = { z: state.zoom, x: state.panX, y: state.panY }, started = null;
    zoomDestination = { z: z, x: x, y: y };
    function frame(time) {
      if (started === null) started = time;
      var t = Math.min(1, (time - started) / (duration || 370));
      var ease = 1 - Math.pow(1 - t, 3);
      setView(from.z + (z - from.z) * ease, from.x + (x - from.x) * ease, from.y + (y - from.y) * ease);
      if (t < 1) zoomAnimation = requestAnimationFrame(frame);
      else stopMapAnimation();
    }
    zoomAnimation = requestAnimationFrame(frame);
  }
  function zoomAt(px, py, factor, animated) {
    if (!animated) stopMapAnimation();
    var from = (animated && zoomDestination) || { z: state.zoom, x: state.panX, y: state.panY };
    var z = Math.max(1, Math.min(96, from.z * factor));
    if (Math.abs(z - from.z) < 0.001) return;
    var k = z / from.z;
    var x = px - (px - from.x) * k;
    var y = py - (py - from.y) * k;
    if (animated) {
      animateView(z, x, y, 220);
    } else {
      setView(z, x, y);
    }
  }
  // A country scopes the side list only. Keep other events, filters, the
  // playback date and the user's zoom intact in both map projections.
  function selectCountry(name, fromMenu = false) {
    state.country = name && (fromMenu || state.country !== name) ? name : null;
    state.listSource = null;
    state.selected = null;
    if (fromMenu && state.country && globe) {
      const box = cache.paths.find(item => item.name === name)?.focusBounds;
      if (box) globeView = { ...globeView, lat: (box.minLat + box.maxLat) / 2, lon: (box.minLon + box.maxLon) / 2 };
    }
    paint();
  }
  function selectQuake(id) {
    var list = frame?.quakes || currentQuakes();
    state.selected = list.filter(function (x) { return x.id === id; })[0] || null;
    paint();
  }
  function selectGdacs(id) {
    var list = currentGdacs();
    state.selected = list.filter(function (x) { return x.id === id; })[0] || null;
    paint();
  }
  var gesture = null;
  var paintAfterGesture = false;
  var suppressClickUntil = 0;

  function mapPoint(map, x, y) {
    var matrix = map.getScreenCTM();
    if (!matrix) return null;
    var point = map.createSVGPoint();
    point.x = x;
    point.y = y;
    return point.matrixTransform(matrix.inverse());
  }

  function onWheel(e) {
    var map = e.target.closest('.gmap');
    if (!map?.closest('[data-map-active]')) return;
    e.preventDefault();
    var point = mapPoint(map, e.clientX, e.clientY);
    if (point) zoomAt(point.x, point.y, Math.exp(-e.deltaY * 0.0015));
  }

  function pointerGeometry() {
    var points = Array.from(gesture.pointers.values());
    var first = points[0], second = points[1];
    return second ? {
      x: (first.x + second.x) / 2, y: (first.y + second.y) / 2,
      distance: Math.hypot(first.x - second.x, first.y - second.y)
    } : { x: first.x, y: first.y, distance: 0 };
  }

  // Start from the current view each time a finger joins or leaves.
  function beginGestureSegment() {
    var center = pointerGeometry();
    gesture.center = center;
    gesture.anchor = mapPoint(gesture.map, center.x, center.y);
    gesture.zoom = state.zoom;
    gesture.panX = state.panX;
    gesture.panY = state.panY;
  }

  function captureMapPointers() {
    gesture.pointers.forEach(function (_, id) {
      if (gesture.map.hasPointerCapture(id)) return;
      try { gesture.map.setPointerCapture(id); } catch (_) { /* Pointer already released. */ }
    });
  }

  function onPointerDown(e) {
    var map = e.target.closest('.gmap');
    if (!map || e.button !== 0) return;
    if (!map.closest('[data-map-active]')) {
      suppressClickUntil = 0;
      return;
    }
    if (gesture && (gesture.map !== map || gesture.type !== 'touch' || e.pointerType !== 'touch' ||
        gesture.pointers.size >= 2)) return;
    stopMapAnimation();
    if (!gesture) gesture = { map: map, type: e.pointerType, target: e.target, pointers: new Map(), moved: false };
    gesture.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    beginGestureSegment();
    if (gesture.pointers.size === 2) {
      gesture.moved = true;
      captureMapPointers();
    }
  }

  function onPointerMove(e) {
    if (!gesture?.pointers.has(e.pointerId)) {
      if (projection !== '2d' || e.pointerType !== 'mouse' || (!flatRows.length && !flatSamples.length)) return;
      const label = state.el.querySelector('.flat-label');
      const map = e.target.closest?.('.gmap');
      if (!label || !map) { if (label) label.hidden = true; return; }
      const canvas = state.el.querySelector('.flat-points');
      const group = symbols.hit(flatGroups, e, canvas) || symbols.hit(flatSamples, e, canvas);
      map.toggleAttribute('data-hover', !!group);
      symbols.hover(label, group, lang(), canvas.clientWidth, canvas.clientHeight);
      return;
    }
    gesture.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    var center = pointerGeometry();
    if (!gesture.moved) {
      if (Math.hypot(center.x - gesture.center.x, center.y - gesture.center.y) <= 8) return;
      gesture.moved = true;
      captureMapPointers();
    }
    var point = mapPoint(gesture.map, center.x, center.y);
    if (!point || !gesture.anchor) return;
    var factor = gesture.center.distance ? center.distance / gesture.center.distance : 1;
    state.zoom = Math.max(1, Math.min(96, gesture.zoom * factor));
    var scale = state.zoom / gesture.zoom;
    state.panX = point.x - (gesture.anchor.x - gesture.panX) * scale;
    state.panY = point.y - (gesture.anchor.y - gesture.panY) * scale;
    clampPan();
    applyView();
  }

  function endPointer(e) {
    if (e.type === 'lostpointercapture' && e.target !== gesture?.map) return;
    if (!gesture?.pointers.delete(e.pointerId)) return;
    if (gesture.pointers.size) {
      beginGestureSegment();
      return;
    }
    var target = !gesture.moved && e.type === 'pointerup' ? gesture.target : null;
    var repaint = paintAfterGesture;
    gesture = null;
    paintAfterGesture = false;
    suppressClickUntil = Date.now() + 350;
    if (target) window.NDAlertTools.releaseMapControls();
    if (target && pickFlat(e, target.closest('.gmap'))) return;
    const country = target?.closest('[data-country]');
    if (country) selectCountry(country.dataset.country);
    else if (target && state.selected) closeMapSummary();
    else if (repaint) paint();
  }

  function coordinates(event) {
    return Math.abs(event.lat).toFixed(2) + '° ' + (event.lat < 0 ? 'S' : 'N') + ', ' +
      Math.abs(event.lon).toFixed(2) + '° ' + (event.lon < 0 ? 'W' : 'E');
  }
  function detailHtml(q) {
    var tsu = q.tsunami == null ? label('unknown') : label(q.tsunami ? 'flagged' : 'unflagged');
    var mmi = q.mmi == null ? '—' : String(q.mmi);
    var alertBadge = q.alert ? '<span class="galert ' + esc(q.alert) + '">' + esc(String(q.alert).toUpperCase()) + '</span>' : '';
    var actions = [
      window.NDLocale.phrase('趴下、掩护、抓牢；远离窗户与外墙。','Drop, Cover and Hold On; stay away from windows and outer walls.',lang()),
      window.NDLocale.phrase('强震后如身处海岸，立即向高处转移。','If near the coast after strong shaking, move to high ground immediately.',lang()),
      window.NDLocale.phrase('关注当地应急部门与海啸预警。','Follow local emergency authorities and tsunami warnings.',lang()),
      window.NDLocale.phrase('检查燃气、电力与建筑结构，谨防余震。','Check gas, power and structural damage; expect aftershocks.',lang())
    ];
    return '<div class="gdetail">' +
      '<div class="gdetail-top"><div><div class="gkicker">' + esc(web('quakeDetail')) + '</div>' +
        '<h3>' + esc(q.place || '—') + '</h3><div class="gcoords">' + coordinates(q) + '</div></div>' +
        '<div class="gmag" style="color:' + window.NDCore.magnitudeColor(q.mag, true) + '">M' + esc(q.mag.toFixed(1)) + '</div></div>' +
      '<div class="gcards">' +
        '<div><span>' + esc(web('depth')) + '</span><b>' + esc(Number.isFinite(q.depth) ? q.depth.toFixed(1) + ' km' : '—') + '</b></div>' +
        '<div><span>' + esc(web('intensity')) + ' (MMI)' + '</span><b>' + esc(mmi) + '</b></div>' +
        '<div><span>' + esc(label('flag')) + '</span><b>' + esc(tsu) + '</b></div>' +
      '</div>' +
      '<div class="grows">' +
        '<div><span>' + esc(web('issued')) + '</span><b>' + esc(fmt(q.time)) + '</b></div>' +
        '<div><span>' + esc(web('sourceLabel')) + '</span><b>' + esc(q.source) + '</b></div>' +
        '<div><span>' + esc(label('significance')) + '</span><b>' + esc(q.significance == null ? '—' : q.significance) + '</b></div>' +
        '<div><span>PAGER</span><b>' + (alertBadge || '—') + '</b></div>' +
      '</div>' +
      (window.NDAlertIntel ? window.NDAlertIntel.quakeImpactHtml(q, lang()) : '') +
      window.NDHazardMonitor.detail(q, 'quake', { quakes: currentQuakes(), gdacs: [], lang: lang() }) +
      (window.NDAlertIntel ? window.NDAlertIntel.actionBarHtml({
        source: q.source || 'USGS', title: 'M' + q.mag.toFixed(1) + ' · ' + (q.place || ''),
        severity: alertBadge ? 'PAGER ' + String(q.alert || '').toUpperCase() : 'M' + q.mag.toFixed(1),
        location: (q.place || '') + ' (' + coordinates(q) + ')', issued: q.time, url: q.url
      }, lang()) : '') +
      (window.NDAlertIntel ? window.NDAlertIntel.localRescuePlaceholder(state.country || '', lang(), '#/guide?topic=earthquake') : '') +
      (q.url ? '<a class="btn btn-outline" href="' + esc(q.url) + '" target="_blank" rel="noopener noreferrer">' + esc(window.NDLocale.phrase('官方报告','Official report',lang())) + ' ↗</a>' : '') +
      '<div class="gactions"><b>' + window.NDAlertRevisions.text('guidance', lang()) + '</b><ul>' + actions.map(function (a) { return '<li>' + esc(window.NDLocale.text(a,lang())) + '</li>'; }).join('') + '</ul></div>' +
      help('global-tsunami', label('flag'), [label('flagMeaning')]) + '<p><a href="https://www.tsunami.gov/" target="_blank" rel="noopener noreferrer">' + esc(label('tsunamiCentre')) + ' ↗</a> · ' +
      '<a href="https://earthquake.usgs.gov/data/comcat/data-eventterms.php#tsunami" target="_blank" rel="noopener noreferrer">' + esc(label('glossary')) + ' ↗</a></p>' +
      '</div>';
  }

  function gdacsDetailHtml(g) {
    var typeLabel = gdacsTypeLabel(g.type);
    var alertLabel = gdacsAlertLabel(g.alert);
    var zh = lang() === 'zh';
    var actions = {
      WF: zh ? ['远离火场与浓烟，关闭门窗。', '听从当地疏散指令，准备随时撤离。', '关注空气质量与官方火情通报。'] : ['Stay away from the fire and smoke; keep windows closed.', 'Follow local evacuation orders and be ready to leave.', 'Monitor air quality and official fire updates.'],
      FL: zh ? ['立即转移到高处，不要穿越积水。', '远离河道、山谷与地下空间。', '关注当地洪水与降雨预警。'] : ['Move to high ground immediately; never cross flood water.', 'Stay away from rivers, valleys and underground spaces.', 'Monitor local flood and rainfall warnings.'],
      TC: zh ? ['留在坚固建筑内，远离窗户。', '固定室外物品，准备停电与断水。', '听从当地疏散与避难指令。'] : ['Shelter in a sturdy building, away from windows.', 'Secure outdoor items and prepare for power/water outages.', 'Follow local evacuation and shelter instructions.'],
      DR: zh ? ['节约用水，优先保障饮用与卫生。', '关注当地限水与农业援助政策。', '防范高温与粮食短缺的次生影响。'] : ['Conserve water for drinking and sanitation.', 'Follow local water restrictions and agricultural aid programs.', 'Watch for heat and food-security impacts.']
    }[g.type] || [];
    return '<div class="gdetail gdacs-detail">' + (state.mode === 'live' && !GdacsStatus.fresh(g.status, Date.now()) ? '<p class="history-notice">' + window.NDLocale.phrase('上次报告 · 等待 GDACS 更新','Last reported · awaiting GDACS refresh',lang()) + '</p>' : '') +
      '<div class="gdetail-top"><div><div class="gkicker">GDACS · ' + esc(typeLabel) + '</div>' +
        '<h3>' + esc(g.name || '—') + '</h3><div class="gcoords">' + (g.country ? '<strong class="ghazard-place">' + esc(g.country) + '</strong> · ' : '') + coordinates(g) + '</div></div>' +
        '<div class="gdacs-badge" style="color:' + gdacsAlertColor(g.alert, true) + '">' + esc(alertLabel) + '</div></div>' +
      '<div class="gcards">' +
        '<div class="ghazard-fact"><span>' + esc(web('disasterType')) + '</span><b>' + esc(typeLabel) + '</b></div>' +
        '<div><span>' + esc(web('gdacsAlert')) + '</span><b>' + esc(alertLabel) + '</b></div>' +
        '<div class="ghazard-fact"><span>' + esc(web('countryLabel')) + '</span><b>' + esc(g.country || '—') + '</b></div>' +
      '</div>' +
      '<div class="grows">' +
        '<div><span>' + esc(window.NDLocale.phrase('报告时间范围','Reported period',lang())) + '</span><b>' + esc(fmt(g.from)) + ' → ' + esc(fmt(g.to)) + '</b></div>' +
        '<div><span>' + esc(web('gdacsUpdated')) + '</span><b>' + esc(fmt(g.modified)) + '</b></div>' +
        '<div><span>' + esc(web('sourceLabel')) + '</span><b>' + esc(g.source) + '</b></div>' +
        (g.severity ? '<div><span>' + esc(window.NDLocale.text('Severity',lang())) + '</span><b>' + esc(g.severity) + '</b></div>' : '') +
      '</div>' +
      window.NDHazardMonitor.detail(g, 'gdacs', { quakes: [], gdacs: cache.gdacsHistory || cache.gdacs || [], lang: lang() }) +
      '<div data-gdacs-revisions></div>' +
      (window.NDAlertIntel ? window.NDAlertIntel.actionBarHtml({
        source: g.source || 'GDACS', title: g.name || typeLabel,
        severity: alertLabel + (g.severity ? ' · ' + g.severity : ''),
        location: (g.country ? g.country + ' · ' : '') + coordinates(g),
        issued: GdacsStatus.time(g.from), expires: GdacsStatus.time(g.to),
        instruction: g.description ? String(g.description).replace(/<[^>]+>/g, ' ') : '', url: g.url
      }, lang()) : '') +
      (window.NDAlertIntel ? window.NDAlertIntel.localRescuePlaceholder(g.country || '', lang(), '#/guide') : '') +
      (g.url ? '<a class="btn btn-outline" href="' + esc(g.url) + '" target="_blank" rel="noopener noreferrer">' + esc(web('gdacsReport')) + ' ↗</a>' : '') +
      (g.description ? '<p class="rescue-type">' + esc(window.NDLocale.text('Original source text',lang())) + '</p><p class="gdacs-desc">' + esc(g.description) + '</p>' : '') +
      (actions.length ? '<div class="gactions"><b>' + window.NDAlertRevisions.text('guidance', lang()) + '</b><ul>' + actions.map(function (a) { return '<li>' + esc(window.NDLocale.text(a,lang())) + '</li>'; }).join('') + '</ul></div>' : '') +
      '</div>';
  }

  function quakeItem(q) {
    return '<button type="button" class="gitem" data-quake="' + esc(q.id) + '"><b style="color:' + window.NDCore.magnitudeColor(q.mag, true) + '">' + esc(web('earthquakeType')) + ' · M' + q.mag.toFixed(1) + '</b><span>' + esc(q.place) + '</span><small>' + esc(fmt(q.time)) + '</small></button>';
  }
  function gdacsItem(g) {
    const urgent = state.mode === 'live' && String(g.alert).toLowerCase() === 'red' && navigator.onLine !== false &&
      GdacsStatus.active(g.status, Date.now()) && GdacsStatus.fresh(g.status, Date.now());
    return '<button type="button" class="gitem gitem-gdacs"' + (urgent ? ' data-urgency="red"' : '') + ' data-gdacs="' + esc(g.id) + '"><b style="color:' + gdacsColor(g.type, true) + '">' + esc(gdacsTypeLabel(g.type)) + '</b><span>' + esc(g.name) + '</span><small>' + esc(gdacsAlertLabel(g.alert)) + ' · ' + esc(web('gdacsUpdated')) + ' ' + esc(fmt(GdacsStatus.reportTime(g.status))) + '</small></button>';
  }

  function mapSummary(event) {
    if (!event) return '';
    var gdacs = event.kind === 'gdacs';
    var type = gdacs ? gdacsTypeLabel(event.type) : web('earthquakeType');
    var status = gdacs ? gdacsAlertLabel(event.alert) : 'M' + event.mag.toFixed(1);
    var accent = gdacs ? gdacsColor(event.type, true) : window.NDCore.magnitudeColor(event.mag, true);
    var statusColor = gdacs ? gdacsAlertColor(event.alert, true) : accent;
    var location = gdacs ? event.country : Number.isFinite(event.depth) && web('depth') + ' ' + event.depth.toFixed(1) + ' km';
    var time = gdacs ? GdacsStatus.reportTime(event.status) : event.time;
    var overdue = gdacs && state.mode === 'live' && !GdacsStatus.fresh(event.status, Date.now());
    return '<div class="gmap-summary" data-event="' + esc(event.kind + ':' + event.id) + '" style="--summary-accent:' + accent + ';--summary-status:' + statusColor + '" hidden>' +
      '<button type="button" class="gmap-summary-close" data-g="close-summary" aria-describedby="gmap-summary-details" aria-label="' + esc(window.NDCore.T().close) + '">×</button>' +
      '<div id="gmap-summary-details"><div class="gkicker">' + esc(type) + ' <span class="gmap-summary-status">' + esc(status) + '</span></div>' +
      '<h3>' + esc((gdacs ? event.name : event.place) || '—') + '</h3>' +
      '<p>' + (location ? (gdacs ? '<strong class="ghazard-place">' + esc(location) + '</strong>' : esc(location)) + ' · ' : '') + esc(fmt(time)) + '</p>' +
      (overdue ? '<p>' + esc(label('lastListed')) + '</p>' : '') +
      '<button type="button" class="map-detail-link" data-g="detail">' + esc(gdacs ? web('gdacsReport') : web('quakeDetail')) + ' ↓</button>' +
      (event.url ? '<p><a href="' + esc(event.url) + '" target="_blank" rel="noopener noreferrer">' +
        esc(window.NDLocale.phrase('官方报告','Official report',lang())) + ' ↗</a></p>' : '') + '</div></div>';
  }

  function sideHtml(quakes) {
    if (state.selected) {
      return state.selected.kind === 'gdacs' ? gdacsDetailHtml(state.selected) : detailHtml(state.selected);
    }
    const country = state.country;
    var matchedQuakes = recordsInCountry(quakes);
    var qs = matchedQuakes.slice().sort(function (a, b) { return (b.time || 0) - (a.time || 0); }).slice(0, 8);
    var gs = recordsInCountry(currentGdacs()).slice().sort(function (a, b) { return GdacsStatus.reportTime(b.status) - GdacsStatus.reportTime(a.status); });
    var showQuakes = state.gdacsType === 'all' || state.gdacsType === 'EQ';
    var showGdacs = state.layers.gdacs && state.gdacsType !== 'EQ';
    var gdacsAvailable = state.mode === 'live' ? !!cache.gdacsRaw : !!cache.gdacsHistory;
    var title = country || label('list');
    var quakeAvailable = state.mode !== 'live' || !!GdacsStatus.quakeWindow(state.live, Date.now());
    var sub = country ? hazardTypeLabel(state.gdacsType) + ' · ' + (matchedQuakes.length + gs.length) :
      (state.gdacsType === 'EQ' ? web('earthquakeType') :
        (state.gdacsType === 'all' ? (showGdacs ? 'GDACS + ' + web(state.mode === 'history' ? 'quakeRecords' : 'activeQuakes') : web(state.mode === 'history' ? 'quakeRecords' : 'activeQuakes')) : hazardTypeLabel(state.gdacsType)));
    const both = showGdacs && showQuakes;
    const selected = state.listSource || (!gs.length && matchedQuakes.length ? 'quake' : 'gdacs');
    function choice(key, name, total) {
      return '<button type="button" data-g="list-source" data-v="' + key + '" aria-pressed="' +
        (selected === key) + '">' + esc(name) + ' <strong>' + total + '</strong></button>';
    }
    var html = '<div class="gside-head"><h3>' + esc(title) + '</h3>' +
      (both ? '<div class="gside-sources" role="group" aria-label="' + esc(label('list')) + '">' +
        choice('gdacs', 'GDACS', gdacsAvailable ? gs.length : '—') +
        choice('quake', state.mode === 'live' ? state.live?.source || 'USGS' : web('earthquakeType'), quakeAvailable ? matchedQuakes.length : '—') +
        '</div>' : '<span>' + esc(sub) + '</span>') + '</div>';
    const empty = '<div class="ops-empty">' + esc(window.NDLocale.phrase('没有匹配记录。','No matching records.',lang())) + '</div>';
    function list(key, title, available, rows, item) {
      return '<div class="glist" data-list-source="' + key + '"' + (both && key !== selected ? ' hidden' : '') + '>' +
        '<div class="glist-label">' + esc(title) + '</div>' +
        (!available ? '<div class="ops-empty">' + esc(web('dataUnavailable')) + '</div>' :
          rows.length ? rows.map(item).join('') : empty) + '</div>';
    }
    if (showGdacs) {
      html += list('gdacs', web('gdacsEvents') + ' · ' + (gdacsAvailable ? gs.length : '—'), gdacsAvailable, gs, gdacsItem);
    }
    if (showQuakes) {
      html += list('quake', web(state.mode === 'history' ? 'quakeRecords' : 'activeQuakes') + ' · ' +
        (quakeAvailable ? qs.length + ' / ' + matchedQuakes.length : '—'), quakeAvailable, qs, quakeItem);
    }
    return html;
  }

  function mountMapSheet(quakes) {
    var sheet = state.el.querySelector('.map-alert-sheet');
    var wrap = state.el.querySelector('.global-map-wrap');
    var events = [
      ...quakes.map(event => [event, 'quake', quakeItem(event)]),
      ...currentGdacs().map(event => [event, 'gdacs', gdacsItem(event)])
    ];
    var visibleRows = events.map(function ([event, kind, html]) {
      var selected = state.selected?.kind === kind && state.selected.id === event.id;
      return { key: kind + ':' + event.id, html: html.replace('<button ', '<button data-map-row="' + esc(kind + ':' + event.id) +
        '" aria-pressed="' + Boolean(selected) + '" ') };
    });
    updateMapSheet = window.NDAlertTools.mountMapList(sheet, wrap, function () {
      return visibleRows.filter(function (row) { return globe ? globe.visible(row.key) : flatVisible.has(row.key); });
    }, lang());
  }

  function centerSelected() {
    if (!state.selected) return;
    if (globe) return globe.focus(state.selected.lat, state.selected.lon);
    var point = proj(state.selected.lon, state.selected.lat);
    var zoom = state.zoom;
    animateView(zoom, W / 2 - zoom * point.x, H / 2 - zoom * point.y);
  }

  function paint() {
    if (state.ctx && !state.ctx.embedded && (location.hash || '#/home').split('?')[0] !== '#/global') return;
    if (state.mode === 'live' && state.selected && state.selected.kind === 'gdacs' &&
        !GdacsStatus.active(state.selected.status, Date.now())) { state.selected = null; }
    var el = state.el;
    if (!el) { return; }
    if (gesture?.map.isConnected) { paintAfterGesture = true; return; }
    disposeMap();
    frame = null;
    var focusedControls = el.contains(document.activeElement) && document.activeElement.matches('[data-map-toggle]');
    var focusedHelp = el.contains(document.activeElement) && document.activeElement.closest('details[data-help]');
    var focusedPlace = el.contains(document.activeElement) && document.activeElement.matches('[data-g="saved-place"]') &&
      document.activeElement.dataset.v;
    var refreshFocused = el.contains(document.activeElement) && document.activeElement.matches('[data-g="refresh"]');
    var previousSummary = el.querySelector('.gmap-summary:not([hidden])');
    var visibleSummary = previousSummary?.dataset.event;
    var focusedSummary = previousSummary?.contains(document.activeElement);
    var focusedReport = focusedSummary && document.activeElement.getAttribute('href');
    var previousSheet = el.querySelector('.map-alert-sheet');
    var focusedMapRow = previousSheet?.contains(document.activeElement) && document.activeElement.dataset.mapRow;
    var sheetWasFocused = document.activeElement === previousSheet?.querySelector('summary');
    var sheetWasOpen = previousSheet?.open;
    updateMapSheet.dispose?.();
    updateMapSheet = function () {};
    var compactOptions = el.querySelector('.global-map-options[data-compact]');
    if (compactOptions) state.mobileOptionsOpen = compactOptions.open;
    if (state.loading) {
      el.innerHTML = '<section class="global-page"><div class="container"><div class="global-head"><div><h1>' + esc(web('globalTitle')) + '</h1>' + globalOverview() + '</div></div><div class="state-box"><div class="spinner"></div>' + esc(web('live')) + '…</div></div></section>';
      return;
    }
    if (state.error && (!state.live || (state.mode === 'history' && !state.history))) {
      el.innerHTML = '<section class="global-page"><div class="container"><div class="state-box error">' +
        esc(web('dataUnavailable')) + '</div><div class="global-mode">' +
        '<button type="button" data-g="mode" data-v="live">' + esc(web('live')) + '</button>' +
        '<button type="button" data-g="mode" data-v="history">' + esc(web('history')) + '</button></div></div></section>';
      return;
    }
    var data = state.mode === 'live' ? (state.live || {}) : state.history;
    if (!data) { return; }
    var allQuakes = filteredQuakes(currentQuakes());
    var allGdacs = currentGdacs();
    var days = state.mode === 'history' ? window.NDMapPlayback.frames(allQuakes, allGdacs, Date.now() - historyDays() * 86400000, Date.now()) : [];
    var overview = header(data, allQuakes);
    frame = days.find(day => day.date === playbackDate) || null;
    playbackDate = frame?.date || null;
    var quakes = frame?.quakes || allQuakes;
    var quakesOverdue = state.mode === 'live' && !GdacsStatus.quakeSnapshotFresh(data, Date.now());
    var showGdacs = state.layers.gdacs && state.gdacsType !== 'EQ';
    var gdacsOverdue = state.mode === 'live' && showGdacs && cache.gdacsRaw &&
      !feeds.gdacsWindow(cache.gdacsRaw, Date.now())?.fresh;
    var outdated = window.__modules.reliability.text('outdated', lang());
    var statusItems = [];
    var statusNotes = [];
    if (quakesOverdue && (state.gdacsType === 'all' || state.gdacsType === 'EQ')) {
      statusItems.push(esc(web('earthquakeType') + ' · ' + (GdacsStatus.quakeWindow(data, Date.now()) ? outdated : web('dataUnavailable'))));
      statusNotes.push(label('overdue'));
    }
    if (showGdacs && (state.mode === 'live' ? !cache.gdacsRaw : !cache.gdacsHistory)) {
      statusItems.push('GDACS · ' + esc(web('dataUnavailable')));
    } else if (gdacsOverdue) {
      statusItems.push('GDACS · ' + esc(outdated));
      statusNotes.push(window.NDLocale.phrase('GDACS 更新已延迟。虚线标记为上次报告的位置，当前状态尚未确认；这不代表灾害已结束。', 'GDACS updates are overdue. Dashed markers show last-reported locations; current status is unconfirmed. A delayed update does not mean the disasters have ended.', lang()));
    }
    var statusStrip = statusItems.length
      ? '<div class="global-status-strip" role="status"><p class="history-notice">' + statusItems.join(' · ') + '</p>' +
        (statusNotes.length ? help('global-feed-status', web('globalStatus'), statusNotes) : '') + '</div>'
      : '';
    el.innerHTML = '<section class="global-page"><div class="container">' +
      overview.controls +
      '<div class="global-timing">' + overview.metadata + statusStrip + '</div>' +
      (window.ndwPlaces?.mapNav('global') || '') +
      projectionControls() + outlookControls() +
      (days.length ? '<section class="map-playback"></section>' : '') +
      '<div class="global-layout' + (state.sideCollapsed ? ' is-side-collapsed' : '') + '"><div id="globalMapControls" data-map-control class="global-map-wrap' + (state.fullscreen ? ' gfull' : '') + '">' +
        (projection === '3d' ? '<div class="hazard-globe"></div>' :
          mapSvg(quakes) + '<canvas class="flat-points" aria-hidden="true"></canvas><div class="hazard-globe-label flat-label" hidden></div>') +
        (state.fullscreen ? '<div class="hazard-monitor" data-map-engage></div>' : '') +
        mapSummary(state.selected) +
        '<div class="gzoom" data-map-engage>' +
          '<button type="button" data-g="zoom" data-v="in" aria-label="' + esc(web('zoomIn')) + '" title="' + esc(web('zoomIn')) + '">+</button>' +
          '<button type="button" data-g="zoom" data-v="out" aria-label="' + esc(web('zoomOut')) + '" title="' + esc(web('zoomOut')) + '">−</button>' +
          '<button type="button" data-g="zoom" data-v="reset" aria-label="' + esc(web('resetView')) + '" title="' + esc(web('resetView')) + '">⟲</button>' +
          '<button type="button" data-g="zoom" data-v="fullscreen" aria-label="' + esc(web('fullscreen')) + '" title="' + esc(web('fullscreen')) + '">⛶</button>' +
        '</div>' +
        '<div class="gmap-help">' + window.NDAlertTools.mapControlButton('globalMapControls', lang()) +
          help('global-map-controls', label('controls'), [window.NDAlertTools.t('mapSymbols', lang()),
            window.NDAlertTools.t('tapReleaseHint', lang()), web('zoomHint')]) + '</div>' +
        ((state.gdacsType === 'all' || state.gdacsType === 'EQ') ? '<div class="glegend" aria-label="' +
          esc(web('earthquakeType')) + '">' + symbols.symbol('EQ') + ['M&lt;4', 'M4', 'M5', 'M6', 'M7+'].map(function (label, index) {
          return '<span style="color:' + window.NDCore.magnitudeColor(index + 3, true) + '">' + label + '</span>';
        }).join('') + '</div>' : '') +
        ((state.layers.gdacs && state.gdacsType !== 'EQ') ? '<div class="gdacs-legend">' +
          [...new Set(currentGdacs().map(g => g.type))].sort().map(type =>
            '<span title="' + esc(gdacsTypeLabel(type)) + '">' + symbols.symbol(type) + esc(type) + '</span>').join('') + '</div>' : '') +
        (state.fullscreen ? window.NDAlertTools.mapList(lang()) : '') +
      '</div>' + (state.fullscreen ? '' : window.NDAlertTools.mapList(lang())) + '<aside class="global-side' + (state.mobileSheetOpen ? ' is-sheet-expanded' : '') + '"><button type="button" class="gside-mobile-toggle" data-g="toggle-sheet" aria-expanded="' + Boolean(state.mobileSheetOpen) + '"><span class="gside-handle" aria-hidden="true"></span><span>' + esc(label('list')) + '</span></button>' +
      '<div class="gside-body">' + sideHtml(quakes) + '</div>' +
      '<nav class="disaster-list-actions" aria-label="' + (window.NDLocale.phrase('灾害列表','Disaster lists',lang())) + '"><a class="btn btn-green" href="#/disasters?mode=' + state.mode + '">' + (state.mode === 'live' ? (window.NDLocale.phrase('查看全部当前灾害','View all live disasters',lang())) : (window.NDLocale.phrase('查看灾害历史','Browse disaster history',lang()))) + ' →</a></nav></aside></div>' +
      '<p class="global-foot global-credits">' + esc(web('credits')) + ': ' +
        '<a href="https://www.gdacs.org" target="_blank" rel="noopener noreferrer">GDACS</a> (EU JRC / UN OCHA) · ' +
        '<a href="https://apizero.cn" target="_blank" rel="noopener noreferrer">极数本源 apizero.cn</a> · ' +
        '<a href="https://earthquake.usgs.gov" target="_blank" rel="noopener noreferrer">USGS</a> · ' +
        '<a href="https://earthdata.nasa.gov/gibs" target="_blank" rel="noopener noreferrer">NASA GIBS</a>' +
      '</p>' +
      '</div></section>';
    projectedOutlookRows = outlookRows();
    outlookKey(projectedOutlookRows);
    const host = el.querySelector('.hazard-globe');
    if (host && !mountEarth(host, quakes, currentGdacs())) return;
    if (!host && window.ResizeObserver) {
      flatResize = new ResizeObserver(() => { if (projection === '2d') applyView(); });
      flatResize.observe(el.querySelector('.global-map-wrap'));
    }
    if (days.length) {
      disposePlayback = window.NDMapPlayback.mount(el.querySelector('.map-playback'), days, playbackDate, lang(),
        day => showFrame(day, allQuakes, allGdacs));
    }
    if (state.fullscreen) {
      disposeMonitor = window.NDHazardMonitor.mount(el.querySelector('.hazard-monitor'), {
        quakes, gdacs: currentGdacs(), lang: lang(), live: state.mode === 'live',
        quakeAvailable: Boolean(state.mode === 'history' || GdacsStatus.quakeWindow(data, Date.now())),
        gdacsAvailable: Boolean(state.mode === 'history' ? cache.gdacsHistory : cache.gdacsRaw),
        stale: Boolean(quakesOverdue || gdacsOverdue || !cache.gdacsRaw), onSelect: chooseEvent
      });
    }
    if (window.NDUnits) window.NDUnits.enhance(el);
    state.ctx.explainView && state.ctx.explainView();
    if (focusedHelp) el.querySelector('details[data-help="' + CSS.escape(focusedHelp.dataset.help) + '"] summary')?.focus({ preventScroll: true });
    if (state.selected?.kind === 'gdacs') {
      window.NDAlertRevisions.showGdacs(el.querySelector('[data-gdacs-revisions]'), state.selected.status, lang());
    }
    window.NDAlertTools.restoreMapControls(el.querySelector('#globalMapControls'));
    if (focusedControls) el.querySelector('[data-map-toggle]')?.focus({ preventScroll: true });
    if (focusedPlace) el.querySelector('[data-g="saved-place"][data-v="' + CSS.escape(focusedPlace) + '"]')?.focus({ preventScroll: true });
    if (refreshFocused) el.querySelector('[data-g="refresh"]')?.focus({ preventScroll: true });
    var sheet = el.querySelector('.map-alert-sheet');
    sheet.open = Boolean(sheetWasOpen);
    mountMapSheet(quakes);
    if (focusedMapRow || sheetWasFocused) requestAnimationFrame(function () {
      if (!sheet.isConnected) return;
      var row = focusedMapRow && sheet.querySelector('[data-map-row="' + CSS.escape(focusedMapRow) + '"]');
      (row || sheet.querySelector('summary')).focus({ preventScroll: true });
    });
    var summary = el.querySelector('.gmap-summary');
    var sameSummary = summary && summary.dataset.event === visibleSummary;
    if (sameSummary) summary.setAttribute('data-keep-visible', '');
    wms.key = '';
    applyView();
    if (focusedSummary) {
      if (sameSummary && !summary.hidden) {
        var report = focusedReport && summary.querySelector('a[href="' + CSS.escape(focusedReport) + '"]');
        (report || summary.querySelector('.gmap-summary-close')).focus({ preventScroll: true });
      } else {
        el.querySelector('[data-map-toggle]')?.focus({ preventScroll: true });
      }
    }
    syncSideHeight();
  }

  function onClick(e) {
    var map = e.target.closest('.gmap');
    if (map && e.detail) {
      if (Date.now() < suppressClickUntil || pickFlat(e, map)) return;
      window.NDAlertTools.activateMapControls(map.closest('[data-map-control]'));
    }
    var g = e.target.closest('[data-g]');
    if (g) {
      var k = g.getAttribute('data-g'), v = g.getAttribute('data-v');
      if (k === 'outlook-time') { loadOutlook(+v); return; }
      if (k === 'list-source') {
        state.listSource = v;
        const side = g.closest('.global-side');
        side.querySelectorAll('[data-g="list-source"]').forEach(button =>
          button.setAttribute('aria-pressed', String(button.dataset.v === v)));
        side.querySelectorAll('[data-list-source]').forEach(list => { list.hidden = list.dataset.listSource !== v; });
        side.querySelector('.gside-body').scrollTop = 0;
        side.scrollTop = 0;
        return;
      }
      if (k === 'toggle-side') {
        state.sideCollapsed = !state.sideCollapsed;
        paint();
        return;
      }
      if (k === 'toggle-major') {
        state.majorOnly = !state.majorOnly;
        state.selected = null;
        paint();
        return;
      }
      if (k === 'toggle-plates') {
        state.layers.plates = !state.layers.plates;
        if (state.layers.plates && !cache.plates) {
          fetch('assets/tectonic-plates.geojson', { cache: 'force-cache' })
            .then(r => r.ok ? r.json() : null)
            .then(data => { cache.plates = data; if (state.layers.plates) paint(); })
            .catch(() => {});
        }
        paint();
        return;
      }
      if (k === 'toggle-radii') {
        state.layers.radii = !state.layers.radii;
        paint();
        return;
      }
      if (k === 'toggle-sheet') {
        state.mobileSheetOpen = !state.mobileSheetOpen;
        var aside = state.el.querySelector('.global-side');
        aside?.classList.toggle('is-sheet-expanded', state.mobileSheetOpen);
        g.setAttribute('aria-expanded', String(state.mobileSheetOpen));
        return;
      }
      if (k === 'clear-country') {
        selectCountry(null);
        return;
      }
      if (k === 'projection') {
        projection = v;
        unavailable3D = false;
        stopMapAnimation();
        paint();
        if (state.selected) centerSelected();
        return;
      }
      if (k === 'saved-place') {
        var place = window.ndwPlaces?.mapPlaces('global').find(function (point) { return point.id === v; });
        if (place) {
          if (globe) return globe.focus(place.lat, place.lon);
          var point = proj(place.lon, place.lat);
          var zoom = Math.max(4, state.zoom);
          animateView(zoom, W / 2 - zoom * point.x, H / 2 - zoom * point.y);
        }
        return;
      }
      if (k === 'refresh') { refreshData(true); return; }
      if (k === 'detail') {
        if (state.fullscreen) { exitFullscreen(); paint(); }
        const details = state.el.querySelector('.global-side .gdetail');
        if (details) {
          details.tabIndex = -1;
          details.focus({ preventScroll: true });
          details.scrollIntoView({ block: 'start' });
        }
        return;
      }
      if (k === 'close-summary') { closeMapSummary(); return; }
      if (k === 'zoom') {
        if (globe && v !== 'fullscreen') {
          if (v === 'reset') globe.reset();
          else globe.zoomBy(v === 'in' ? 1.6 : 1 / 1.6);
          return;
        }
        if (v === 'in') { zoomAt(W / 2, H / 2, 1.6, true); }
        else if (v === 'out') { zoomAt(W / 2, H / 2, 1 / 1.6, true); }
        else if (v === 'fullscreen') {
          var wrap = state.el.querySelector('.global-map-wrap');
          if (wrap) {
            var on = wrap.classList.toggle('gfull');
            state.fullscreen = on;
            document.body.classList.toggle('gmap-lock', on);
            paint();
          }
        } else { animateView(1, 0, 0, 280); }
        return;
      }
      if (k === 'live-list') {
        openLiveDisasterDialog();
        return;
      }
      if (k === 'mode' && v && (v !== state.mode || state.error)) {
        if (state.error && !cache.paths) return render(state.el, state.ctx);
        state.error = ''; playbackDate = null;
        if (v !== state.mode) loadOutlook(0);
        state.mode = v; state.selected = null; state.country = null;
        if (v === 'history') { state.gdacsType = 'all'; state.gdacsAlert = 'all'; }
        if (v === 'history' && !state.history) {
          state.loading = true; paint();
          Promise.all([
            fetchJson('public-data/global-quakes-recent.json'),
            loadMapArchive()
          ]).then(function (res) {
            cache.history = res[0];
            state.history = res[0];
            if (res[1]) {
              window.NDAlertRevisions.rememberGdacs(res[1]);
              cache.gdacsHistory = normalizeGdacs(res[1]);
            }
            state.loading = false;
            paint();
          }).catch(function (err) { state.loading = false; state.error = String(err); paint(); });
        } else { paint(); if (v === 'live') refreshData(); }
        return;
      }
      if (['hmin', 'historyrange', 'layer'].includes(k)) playbackDate = null;
      if (k === 'hmin') { state.hmin = parseFloat(v); state.selected = null; paint(); return; }
      if (k === 'historyrange') { state.historyRange = v; state.selected = null; paint(); return; }
      if (k === 'layer') {
        state.layers[v] = !state.layers[v];
        if (v === 'gdacs' && !state.layers[v]) {
          state.gdacsType = 'all';
          state.gdacsAlert = 'all';
          state.selected = null;
        }
        paint();
        return;
      }
      return;
    }
    var d = e.target.closest('[data-gdacs]');
    if (d) {
      selectGdacs(d.getAttribute('data-gdacs'));
      if (d.closest('.map-alert-sheet, .global-side')) centerSelected();
      if (e.detail === 0 && !d.closest('.map-alert-sheet')) focusMapSummary();
      return;
    }
    var q = e.target.closest('[data-quake]');
    if (q) {
      if (q.closest('.watch-details')) {
        playbackDate = null;
        state.country = null;
      }
      selectQuake(q.getAttribute('data-quake'));
      if (q.closest('.map-alert-sheet, .global-side')) centerSelected();
      if (e.detail === 0 && !q.closest('.map-alert-sheet')) focusMapSummary();
      return;
    }
    var c = e.target.closest('[data-country]');
    if (c) {
      selectCountry(c.getAttribute('data-country'));
    } else if (state.selected && e.target.closest('.gmap')) {
      closeMapSummary();
    }
  }

  function focusMapSummary() {
    var close = state.el.querySelector('.gmap-summary:not([hidden]) .gmap-summary-close');
    if (close) close.focus({ preventScroll: true });
  }

  function closeMapSummary() {
    var selected = state.selected;
    state.selected = null;
    paint();
    if (!selected) return;
    var key = selected.kind === 'gdacs' ? 'gdacs' : 'quake';
    var item = state.el.querySelector('button[data-' + key + '="' + CSS.escape(selected.id) + '"]');
    if (item && !state.fullscreen) item.focus({ preventScroll: true });
  }

  function onChange(e) {
    if (e.target.matches('[data-outlook-field]')) {
      outlook.field = e.target.value;
      if (outlook.hours) refreshOutlook();
      else loadOutlook(24);
      return;
    }
    if (e.target.matches('[data-outlook-point]')) {
      const row = outlookRows()[e.target.value];
      e.target.value = '';
      if (row) inspectSample(row);
      return;
    }
    var s = e.target.closest('[data-g="country-select"]');
    if (s) { selectCountry(s.value, true); return; }
    if (e.target.matches('select[data-g]')) playbackDate = null;
    var gt = e.target.closest('[data-g="gdacstype"]');
    if (gt) { state.gdacsType = gt.value || 'all'; state.selected = null; paint(); }
    var ga = e.target.closest('[data-g="gdacsalert"]');
    if (ga) { state.gdacsAlert = ga.value || 'all'; state.selected = null; paint(); }
  }

  function globalPageVisible() {
    var path = (location.hash || '#/home').split('?')[0];
    return state.el && state.el.isConnected && state.el.querySelector('.global-page') &&
      path === (state.ctx.embedded ? '#/home' : '#/global');
  }

  function refreshData(manual) {
    if (!globalPageVisible() || state.loading || state.mode !== 'live') return;
    if (manual) {
      window.NDAlertRevisions.refreshGdacsArchive();
      state.checking = true;
      state.refreshMessage = '';
      var status = state.el.querySelector('.global-refresh-status');
      if (status) status.textContent = web('globalChecking');
    }
    if (dataRefresh) return dataRefresh;
    var previous = [state.live, cache.gdacsRaw];
    state.el.querySelector('[data-g="refresh"]')?.setAttribute('aria-disabled', 'true');
    dataRefresh = Promise.all([feeds.quakes(), refreshGdacs()]).then(function (results) {
      var quake = results[0];
      if (quake.data) { state.live = quake.data; cache.live = quake.data; }
      if (state.mode === 'live' && state.selected && state.selected.kind === 'quake') {
        var selectedId = state.selected.id;
        state.selected = currentQuakes().find(function (q) { return q.id === selectedId; }) || null;
      }
      if (state.checking) {
        state.checking = false;
        state.refreshMessage = feeds.summary(results, previous, lang());
      }
    }).finally(function () {
      dataRefresh = null;
      if (globalPageVisible()) paint();
    });
    return dataRefresh;
  }

  var liveDialog = null;
  function closeLiveDisasterDialog(restoreFocus) {
    if (!liveDialog) return;
    var dlg = liveDialog;
    liveDialog = null;
    window.NDDisasterList?.unmount?.();
    if (dlg.open) dlg.close();
    dlg.remove();
    if (restoreFocus !== false) {
      state.el?.querySelector('.global-live-list-btn')?.focus({ preventScroll: true });
    }
  }

  function openLiveDisasterDialog() {
    if (liveDialog && liveDialog.isConnected) return;
    closeLiveDisasterDialog(false);
    var dlg = document.createElement('dialog');
    dlg.className = 'global-disaster-dialog';
    dlg.setAttribute('aria-labelledby', 'globalLiveDialogTitle');
    var closeLabel = window.__modules?.i18n?.t('close', lang()) || 'Close';
    dlg.innerHTML =
      '<div class="global-disaster-dialog-head">' +
        '<h2 id="globalLiveDialogTitle">' + esc(web('liveDisasterList')) + '</h2>' +
        '<button type="button" class="global-disaster-close" aria-label="' + esc(closeLabel) + '">×</button>' +
      '</div>' +
      '<div class="global-disaster-dialog-body"></div>';
    document.body.appendChild(dlg);
    liveDialog = dlg;
    dlg.querySelector('.global-disaster-close')?.addEventListener('click', function () {
      closeLiveDisasterDialog(true);
    });
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) closeLiveDisasterDialog(true);
    });
    dlg.addEventListener('cancel', function (e) {
      e.preventDefault();
      closeLiveDisasterDialog(true);
    });
    dlg.showModal();
    var body = dlg.querySelector('.global-disaster-dialog-body');
    if (body && window.NDDisasterList) {
      window.NDDisasterList.render(body, { mode: 'live' }, { embedded: true });
    }
    dlg.querySelector('.global-disaster-close')?.focus({ preventScroll: true });
  }

  function render(viewEl, ctx) {
    if (state.el && state.el !== viewEl && state.el.__ndGlobalBound) {
      state.el.removeEventListener('click', onClick);
      state.el.removeEventListener('change', onChange);
      state.el.removeEventListener('wheel', onWheel);
      state.el.removeEventListener('pointerdown', onPointerDown);
      state.el.__ndGlobalBound = false;
    }
    gesture = null;
    paintAfterGesture = false;
    state.el = viewEl;
    state.ctx = ctx;
    var requestedMode = new URLSearchParams((location.hash || '').split('?')[1] || '').get('mode');
    if ((requestedMode === 'live' || requestedMode === 'history') && requestedMode !== state.mode) {
      loadOutlook(0);
      state.mode = requestedMode; state.selected = null; state.country = null; state.gdacsType = 'all'; state.gdacsAlert = 'all';
    }
    state.loading = !state.live || !cache.paths || (state.mode === 'history' && !state.history);
    state.error = '';
    if (!viewEl.__ndGlobalBound) {
      viewEl.addEventListener('click', onClick);
      viewEl.addEventListener('change', onChange);
      viewEl.addEventListener('wheel', onWheel, { passive: false });
      viewEl.addEventListener('pointerdown', onPointerDown);
      viewEl.__ndGlobalBound = true;
    }
    if (!bound) {
      window.addEventListener('ndw-saved-places-changed', function () { if (globalPageVisible()) paint(); });
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', endPointer);
      window.addEventListener('pointercancel', endPointer);
      window.addEventListener('lostpointercapture', endPointer);
      window.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' || document.querySelector('.hazard-choices[open]')) { return; }
        if (globalPageVisible() && state.el.querySelector('.gmap-summary:not([hidden])')) {
          closeMapSummary();
          return;
        }
        var full = state.el && state.el.querySelector('.global-map-wrap.gfull');
        if (full) {
          exitFullscreen();
          paint();
        }
      });
      window.addEventListener('hashchange', function () {
        if ((location.hash || '').split('?')[0] !== '#/global') {
          closeLiveDisasterDialog(false);
          disposeMap();
          outlook.request++;
          outlook.hours = 0;
          outlook.pending = false;
          projectedOutlookRows = outlook.rows = [];
          stopMapAnimation();
          gesture = null;
          paintAfterGesture = false;
          updateMapSheet.dispose?.();
          updateMapSheet = function () {};
          exitFullscreen();
        }
      });
      window.addEventListener('resize', function () {
        var options = state.el && state.el.querySelector('.global-map-options');
        var compact = window.innerWidth <= 620;
        if (options && options.hasAttribute('data-compact') !== compact) {
          if (!compact) state.mobileOptionsOpen = options.open;
          options.toggleAttribute('data-compact', compact);
          options.open = !compact || state.mobileOptionsOpen;
        }
        syncSideHeight();
        if (state.el) positionMapSummary();
      });
      function checkOutlook() {
        if (!document.hidden && globalPageVisible() && state.mode === 'live' && outlook.hours && !outlook.pending) {
          loadOutlook(outlook.hours);
        }
      }
      // Forecast windows roll at the top of each UTC hour.
      window.setInterval(function () {
        if (outlook.rows.length && outlook.rows[0].from !== Math.floor(Date.now()/3600000)*3600000) checkOutlook();
      }, 60000);
      window.setInterval(function () {
        if (!state.el || !state.el.isConnected || document.hidden) { return; }
        refreshData();
      }, feeds.interval);
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) { refreshData(); checkOutlook(); }
      });
      bound = true;
    }
    if (!ctx.embedded) { (window.NDCore?.setTitle || function (t) { document.title = t; })(ctx.web('globalTitle')); }
    paint();
    Promise.all([
      state.mode === 'live' || !state.live ? feeds.quakes() : Promise.resolve({ data: state.live }),
      ensureGeo(),
      refreshGdacs(),
      state.mode === 'history' && !state.history ? Promise.all([
        fetchJson('public-data/global-quakes-recent.json'), loadMapArchive()
      ]) : Promise.resolve(null)
    ]).then(function(res) {
      state.live = res[0].data; cache.live = state.live;
      if (res[3]) {
        state.history = res[3][0];
        cache.history = state.history;
        window.NDAlertRevisions.rememberGdacs(res[3][1]);
        cache.gdacsHistory = res[3][1] ? normalizeGdacs(res[3][1]) : null;
      }
      state.loading = false; paint();
    }).catch(function(err) { state.loading = false; state.error = String(err.message || err); paint(); });
  }

  window.NDGlobal = {
    render: render,
    liveMarkers,
    typeLabel: gdacsTypeLabel,
    typeColor: gdacsColor,
    loadLive: function () {
      return feeds.quakes({ publishedOnly: true }).then(function (result) {
        if (!result.data) throw Error('No valid earthquake snapshot');
        cache.live = result.data;
        return result.data;
      });
    },
    cached: function () { return cache.live; },
    history: function () { return cache.history; }
  };
})();
