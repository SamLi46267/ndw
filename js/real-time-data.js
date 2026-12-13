/* Regional charts use the same feed checks as the maps and bulletin list. */
(function (root) {
  'use strict';

  const { esc, lang, T, web, magnitudeColor } = root.NDCore;
  const feeds = root.NDGlobalFeeds;
  const bulletins = root.NDLiveBulletins;
  const status = root.GdacsStatus;
  const archive = root.NDMonitorObservations;
  const api = root.__modules.api;
  const labels = {
    china: ['中国', 'China', 'China', 'Chine', 'Cina'],
    us: ['美国', 'United States', 'Estados Unidos', 'États-Unis', 'Stati Uniti'],
    gdacs: ['GDACS 灾害报告', 'GDACS hazard reports', 'Informes de amenazas de GDACS', 'Signalements de risques GDACS', 'Segnalazioni di rischio GDACS'],
    magnitude: ['地震震级分布', 'Earthquakes by magnitude', 'Sismos por magnitud', 'Séismes par magnitude', 'Terremoti per magnitudo'],
    severity: ['按严重程度统计的天气预警', 'Weather alerts by severity', 'Alertas meteorológicas por gravedad', 'Alertes météo par gravité', 'Allerte meteo per gravità'],
    live: ['实时来源', 'Live source', 'Fuente en directo', 'Source en direct', 'Fonte in tempo reale'],
    published: ['已发布快照', 'Published snapshot', 'Instantánea publicada', 'Instantané publié', 'Dati pubblicati'],
    coverage: ['中国预警数据覆盖', 'China warning data coverage', 'Cobertura de datos de alertas en China', 'Couverture des données d’alerte en Chine', 'Copertura dei dati sulle allerte in Cina'],
    coverageCount: ['有近期数据的监测城市', 'Tracked cities with recent data', 'Ciudades monitorizadas con datos recientes', 'Villes suivies avec des données récentes', 'Città monitorate con dati recenti'],
    coverageWindow: ['近期数据：最近 {hours} 小时内成功查询', 'Recent data means a successful check in the past {hours} hours.', 'Datos recientes: consulta correcta en las últimas {hours} horas.', 'Données récentes : vérification réussie dans les {hours} dernières heures.', 'Dati recenti: verifica riuscita nelle ultime {hours} ore.'],
    coverageFresh: ['近期数据', 'Recent data', 'Datos recientes', 'Données récentes', 'Dati recenti'],
    coverageOlder: ['较早数据', 'Older data', 'Datos anteriores', 'Données plus anciennes', 'Dati meno recenti'],
    coverageMissing: ['无可用记录', 'No usable record', 'Sin registro utilizable', 'Aucun relevé utilisable', 'Nessun dato utilizzabile'],
    coverageCached: ['已保存的快照', 'Saved snapshot', 'Instantánea guardada', 'Instantané enregistré', 'Istantanea salvata'],
    previous: ['最近一次报告', 'Last reported', 'Último informe', 'Dernier signalement', 'Ultimo rapporto'],
    chartView: ['图表类型', 'Chart view', 'Tipo de gráfico', 'Type de graphique', 'Tipo di grafico'],
    ring: ['环形图', 'Ring chart', 'Gráfico de anillo', 'Graphique en anneau', 'Grafico ad anello'],
    pie: ['饼图', 'Pie chart', 'Gráfico circular', 'Graphique circulaire', 'Grafico a torta'],
    bar: ['条形图', 'Bar chart', 'Gráfico de barras', 'Graphique à barres', 'Grafico a barre'],
    table: ['表格', 'Table', 'Tabla', 'Tableau', 'Tabella'],
    category: ['类别', 'Category', 'Categoría', 'Catégorie', 'Categoria'],
    count: ['数量', 'Count', 'Cantidad', 'Nombre', 'Conteggio'],
    trend: ['预警数量趋势', 'Alert Count Trend', 'Tendencia de alertas', 'Évolution des alertes', 'Andamento delle allerte'],
    globalBasis: ['GDACS · 每次核验时的当前事件', 'GDACS · Current incidents at each verified observation', 'GDACS · Incidentes vigentes en cada observación verificada', 'GDACS · Incidents en cours à chaque observation vérifiée', 'GDACS · Eventi in corso a ogni osservazione verificata'],
    usBasis: ['NWS · 每次核验时的生效预警', 'NWS · Active alerts at each verified observation', 'NWS · Alertas vigentes en cada observación verificada', 'NWS · Alertes en vigueur à chaque observation vérifiée', 'NWS · Allerte attive a ogni osservazione verificata'],
    chinaBasis: ['WeatherCN · {city}全市生效预警（含各区县）', 'WeatherCN · Active alerts across {city}, all districts', 'WeatherCN · Alertas vigentes en {city}, todos los distritos', 'WeatherCN · Alertes en vigueur à {city}, tous les districts', 'WeatherCN · Allerte attive in tutta {city}, tutti i distretti'],
    noHistory: ['所选时段内暂无已核验记录。', 'No verified observations in this time range.', 'No hay observaciones verificadas en este periodo.', 'Aucune observation vérifiée pour cette période.', 'Nessuna osservazione verificata in questo intervallo.'],
    historyUnavailable: ['历史观测暂不可用。', 'Archived observations are unavailable.', 'Las observaciones archivadas no están disponibles.', 'Les observations archivées sont indisponibles.', 'Le osservazioni archiviate non sono disponibili.'],
    historyNote: ['每{unit}保留最后一次核验（UTC）。缺失时段省略，折线不跨越缺口。', 'Latest observation per {unit} (UTC). Missing periods are omitted and break the line.', 'Última observación por {unit} (UTC). Los periodos sin datos se omiten y cortan la línea.', 'Dernière observation par {unit} (UTC). Les périodes manquantes sont omises et coupent la ligne.', 'Ultima osservazione per {unit} (UTC). I periodi mancanti vengono omessi e interrompono la linea.'],
    hour: ['小时', 'hour', 'hora', 'heure', 'ora'],
    day: ['日', 'day', 'día', 'jour', 'giorno'],
    range: ['时段', 'Time range', 'Periodo', 'Période', 'Intervallo'],
    past24: ['过去 24 小时', 'Past 24 hours', 'Últimas 24 horas', 'Dernières 24 heures', 'Ultime 24 ore'],
    past168: ['过去 7 天', 'Past 7 days', 'Últimos 7 días', '7 derniers jours', 'Ultimi 7 giorni'],
    past720: ['过去 30 天', 'Past 30 days', 'Últimos 30 días', '30 derniers jours', 'Ultimi 30 giorni'],
    values: ['观测记录', 'Observation values', 'Valores observados', 'Valeurs observées', 'Valori osservati'],
    date: ['核验时间（UTC）', 'Observed (UTC)', 'Observación (UTC)', 'Observation (UTC)', 'Osservazione (UTC)'],
    gdacsCurrent: ['当前列表事件', 'Currently listed incidents', 'Incidentes en la lista actual', 'Incidents actuellement répertoriés', 'Eventi attualmente elencati'],
    quakeEvents: ['地震事件', 'Earthquake events', 'Eventos sísmicos', 'Événements sismiques', 'Eventi sismici'],
    usCurrent: ['生效预警', 'Active weather alerts', 'Alertas vigentes', 'Alertes météo en vigueur', 'Allerte meteo attive'],
    usTypes: ['按类型统计的天气预警', 'Weather alerts by type', 'Alertas meteorológicas por tipo', 'Alertes météo par type', 'Allerte meteo per tipo'],
    asOf: ['快照时间', 'Snapshot time', 'Hora de la instantánea', 'Heure de l’instantané', 'Ora dell’istantanea'],
    official: ['查看官方来源', 'Check official source', 'Consultar la fuente oficial', 'Consulter la source officielle', 'Consulta la fonte ufficiale'],
    monitorIntro: ['按地区查看当前数据与已核验的预警记录。', 'Explore current conditions and verified alert counts by region.', 'Consulta las condiciones actuales y los recuentos verificados por región.', 'Consultez les conditions actuelles et les relevés vérifiés par région.', 'Consulta la situazione attuale e i conteggi verificati per regione.'],
    empty: ['此数据源确认无记录', 'No records in this verified feed', 'Sin registros en esta fuente verificada', 'Aucun relevé dans cette source vérifiée', 'Nessun dato in questa fonte verificata'],
    usEmpty: ['暂无生效天气预警', 'No active weather alerts', 'No hay alertas meteorológicas vigentes', 'Aucune alerte météo en vigueur', 'Nessuna allerta meteo attiva']
  };
  const text = key => labels[key][Math.max(0, ['zh', 'en', 'es', 'fr', 'it'].indexOf(lang()))];
  const chartViews = new Map();
  const viewTypes = ['ring', 'bar', 'pie', 'table'];
  const ranges = [24, 168, 720];
  const selectedRanges = new Map();
  let mountState;
  let cleanup;
  let observeCharts = () => {};
  let hideChartValue = () => {};

  function watchChartAnimations(view) {
    if (!root.IntersectionObserver) return () => {};
    const observed = new Set();
    const revealed = new Set();
    const observer = new root.IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !view.contains(target) || target.hidden) continue;
        const key = target.dataset.chartAnimation;
        if (!revealed.has(key)) {
          target.classList.add('chart-reveal');
          revealed.add(key);
        }
        observer.unobserve(target);
        observed.delete(target);
      }
    });
    observeCharts = panel => {
      for (const target of observed) {
        if (view.contains(target) && !target.hidden) continue;
        observer.unobserve(target);
        observed.delete(target);
      }
      panel.querySelectorAll('[data-chart-animation]:not([hidden])').forEach(target => {
        if (revealed.has(target.dataset.chartAnimation) || observed.has(target)) return;
        observed.add(target);
        observer.observe(target);
      });
    };
    return () => {
      observer.disconnect();
      observeCharts = () => {};
    };
  }

  function chartValue(label, count, total) {
    const share = total ? ' (' + (count / total).toLocaleString(lang(), {
      style: 'percent', maximumFractionDigits: 1
    }) + ')' : '';
    return ' data-chart-value="' + esc(label + ' · ' + text('count') + ': ' + count.toLocaleString(lang()) + share) + '"';
  }

  function bars(rows) {
    const max = Math.max(1, ...rows.map(row => row.value));
    return '<ul class="real-time-bars">' + rows.map((row, index) =>
      '<li tabindex="' + (index ? -1 : 0) + '"' + chartValue(row.label, row.value) +
      ' style="--series-color:' + esc(row.color) + '"><span>' + esc(row.label) +
      '</span><strong>' + esc(row.value) + '</strong><i aria-hidden="true"><b style="width:' +
      (100 * row.value / max) + '%"></b></i></li>').join('') + '</ul>';
  }

  function radialChart(rows, hole) {
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    let cursor = 0;
    const stops = [], targets = [];
    const point = fraction => [50 + 50 * Math.sin(2 * Math.PI * fraction),
      50 - 50 * Math.cos(2 * Math.PI * fraction)].join(' ');
    for (const row of rows) {
      if (row.value <= 0) continue;
      const start = cursor / total;
      cursor += row.value;
      const end = cursor / total;
      stops.push(row.color + ' ' + (100 * start) + '% ' + (100 * end) + '%');
      const sector = row.value === total ? '<circle cx="50" cy="50" r="50"' :
        '<path d="M 50 50 L ' + point(start) + ' A 50 50 0 ' + (end - start > .5 ? 1 : 0) +
        ' 1 ' + point(end) + ' Z"';
      targets.push(sector + ' data-chart-pointer' + chartValue(row.label, row.value, total) + '/>');
    }
    return '<div class="real-time-ring-layout"><div class="real-time-ring" aria-hidden="true" style="--ring-segments:' +
      esc(stops.join(',')) + '"><svg class="real-time-ring-hit" viewBox="0 0 100 100">' + targets.join('') + '</svg>' +
      (hole ? '<span>' + total.toLocaleString(lang()) + '</span>' : '') + '</div>' +
      '<ul class="real-time-ring-key">' + rows.map((row, index) =>
        '<li tabindex="' + (index ? -1 : 0) + '"' + chartValue(row.label, row.value, total) +
        '><i aria-hidden="true" style="--series-color:' + esc(row.color) + '"></i><span>' + esc(row.label) +
        '</span><strong>' + esc(row.value) + '</strong></li>').join('') + '</ul></div>';
  }

  function table(rows) {
    return '<table class="real-time-chart-table"><thead><tr><th scope="col">' + esc(text('category')) +
      '</th><th scope="col">' + esc(text('count')) + '</th></tr></thead><tbody>' + rows.map(row =>
      '<tr><th scope="row">' + esc(row.label) + '</th><td>' + esc(row.value) + '</td></tr>').join('') +
      '</tbody></table>';
  }

  function chart(key, title, rows) {
    const view = chartViews.get(key) || 'ring';
    return '<div class="real-time-chart-views" data-chart-key="' + key + '">' +
      '<label class="real-time-chart-picker" for="chart-view-' + key + '">' + esc(text('chartView')) +
      '<select id="chart-view-' + key + '" data-chart-view aria-label="' +
      esc(text('chartView') + ' · ' + title) + '">' + viewTypes.map(type =>
        '<option value="' + type + '"' + (type === view ? ' selected' : '') + '>' + esc(text(type)) + '</option>'
      ).join('') + '</select></label>' +
      [radialChart(rows, true), bars(rows), radialChart(rows, false), table(rows)].map((html, index) => {
        const format = viewTypes[index];
        return '<div data-chart-format="' + format + '"' +
          (format === 'table' ? '' : ' data-chart-animation="' + key + '-' + format + '"') +
          (format === view ? '' : ' hidden') + '>' + html + '</div>';
      }).join('') + '</div>';
  }

  function setChartView(event) {
    const select = event.target.closest('select[data-chart-view]');
    if (!select || !viewTypes.includes(select.value)) return;
    hideChartValue();
    const chart = select.closest('[data-chart-key]');
    chartViews.set(chart.dataset.chartKey, select.value);
    chart.querySelectorAll('[data-chart-format]').forEach(panel => {
      panel.hidden = panel.dataset.chartFormat !== select.value;
      if (panel.hidden) panel.classList.remove('chart-reveal');
    });
    observeCharts(chart);
  }

  function updateChartCards(panel, html) {
    hideChartValue();
    const focused = panel.contains(document.activeElement) && document.activeElement.matches('[data-chart-view]')
      ? document.activeElement.id : '';
    panel.innerHTML = html;
    if (focused) panel.querySelector('#' + CSS.escape(focused))?.focus({ preventScroll: true });
    observeCharts(panel);
  }

  function utcDate(at, options) {
    return new Intl.DateTimeFormat(lang(), { timeZone: 'UTC', ...options }).format(at);
  }

  function stamp(at) {
    return '<time datetime="' + new Date(at).toISOString() + '">' +
      esc(utcDate(at, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })) +
      ' UTC</time>';
  }

  function card(key, title, unit, source, checkedAt, phase, kind, rows, official) {
    const hasRows = rows?.some(row => row.value > 0);
    const showCount = phase === 'current' || (phase === 'previous' && hasRows);
    const count = rows?.reduce((sum, row) => sum + row.value, 0);
    const state = phase === 'current' ? text(kind) : phase === 'previous' ? text('previous') : web('dataUnavailable');
    const fallback = phase === 'current' ? '' : '<p class="monitor-official"><a href="' + official +
      '" target="_blank" rel="noopener noreferrer">' + esc(text('official')) + ' ↗</a></p>';
    return '<section class="panel-card real-time-chart" data-category-group="' + key + '"><h3>' + esc(title) + '</h3>' +
      '<div class="monitor-count" data-monitor-status="' + phase + '">' +
      (showCount ? '<strong data-monitor-count="' + count + '">' + esc(count.toLocaleString(lang())) +
        '</strong><span>' + esc(unit) + '</span>' : '') +
      '<span class="monitor-badge">' + esc(state) + '</span></div>' +
      '<p class="real-time-chart-source">' + esc(source) +
      (checkedAt ? ' · ' + esc(text('asOf')) + ' ' + stamp(checkedAt) : '') + '</p>' +
      (hasRows ? chart(key, title, rows) :
        phase === 'current' ? '<p class="state-box">' + esc(text(key === 'us-types' ? 'usEmpty' : 'empty')) + '</p>' : '') +
      fallback + '</section>';
  }

  function trendGraphic(panel, key, history, hours) {
    const { points, segments } = history;
    const width = Math.max(244, Math.round(panel.clientWidth - 2 * parseFloat(getComputedStyle(panel).paddingLeft)));
    const locale = lang();
    const largest = Math.max(...points.map(point => point.count));
    const rawStep = Math.max(1, largest / 5);
    const scale = 10 ** Math.floor(Math.log10(rawStep));
    const step = ([1, 2, 2.5, 5, 10].find(n => n * scale >= rawStep && Number.isInteger(n * scale))) * scale;
    const top = Math.max(3, Math.ceil(largest / step)) * step;
    const left = 18 + top.toLocaleString(locale).length * 8;
    const right = width - 16;
    const bottom = 151;
    const x = index => points.length === 1 ? (left + right) / 2 : left + (right - left) * index / (points.length - 1);
    const y = count => bottom - (bottom - 14) * (count / top);
    const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
    const grid = ticks.map(value =>
      '<line x1="' + left + '" x2="' + right + '" y1="' + y(value) + '" y2="' + y(value) + '"/>' +
      '<text x="' + (left - 7) + '" y="' + (y(value) + 4) + '" text-anchor="end">' +
      esc(value.toLocaleString(locale)) + '</text>').join('');
    const positions = new Map(points.map((point, index) => [point.at, x(index)]));
    const paths = segments.filter(segment => segment.length > 1).map(segment =>
      '<polyline class="monitor-trend-line" points="' + segment.map(point => positions.get(point.at) + ',' + y(point.count)).join(' ') + '"/>').join('');
    const dots = points.map((point, index) => {
      const time = new Date(point.at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
      const value = text('count') + ': ' + point.count.toLocaleString(locale);
      return '<circle data-observation-at="' + point.at + '" cx="' + positions.get(point.at) + '" cy="' + y(point.count) +
        '" r="3.4" role="img" tabindex="' + (index ? -1 : 0) + '" aria-label="' + esc(time + ' · ' + value) +
        '"' + chartValue(time, point.count) + '/>';
    }).join('');
    const spacing = Math.max(1, Math.ceil((points.length - 1) / Math.max(1, Math.floor((right - left) / 90))));
    const dateLabels = points.map((point, index) => {
      const last = points.length - 1;
      if (index !== last && (index % spacing || (last - index < spacing && index !== 0))) return '';
      const date = new Date(point.period).toISOString();
      const label = hours === 24 ? date.slice(5, 16).replace('T', ' ') : date.slice(5, 10);
      const anchor = last === 0 ? 'middle' : index === 0 ? 'start' : index === last ? 'end' : 'middle';
      return '<text x="' + x(index) + '" y="177" text-anchor="' + anchor + '">' + label + '</text>';
    }).join('');
    const tableRows = points.map(point =>
      '<tr data-observation-at="' + point.at + '" data-observation-count="' + point.count + '"><th scope="row">' +
      stamp(point.at) + '</th><td>' + esc(point.count.toLocaleString(locale)) + '</td></tr>').join('');
    return '<svg class="monitor-trend-graphic" viewBox="0 0 ' + width + ' 186" role="group" aria-labelledby="monitor-trend-title-' +
      key + '"><title id="monitor-trend-title-' + key + '">' + esc(text('trend') + ' · ' + text('past' + hours)) +
      '</title><g class="monitor-trend-axis">' + grid + dateLabels + '</g>' + paths + dots + '</svg>' +
      '<details class="monitor-values"><summary>' + esc(text('values')) + '</summary>' +
      '<table class="real-time-chart-table"><thead><tr><th scope="col">' + esc(text('date')) +
      '</th><th scope="col">' + esc(text('count')) + '</th></tr></thead><tbody>' + tableRows + '</tbody></table></details>';
  }

  function renderTrend(panel, key, city, cityName) {
    if (!mountState || !panel) return;
    hideChartValue();
    mountState.panels.set(key, { panel, city, cityName });
    const hours = selectedRanges.get(key) || 168;
    const archiveState = mountState.archives.get(key);
    const rows = archive.read(archiveState?.data, key, city);
    const history = Array.isArray(rows) ? archive.sample(rows, hours, Date.now()) : null;
    const phase = history?.points.length ? 'ready' : history ? 'empty' :
      !archiveState || archiveState.pending ? 'loading' : 'unavailable';
    const empty = phase === 'unavailable' ? text('historyUnavailable') : phase === 'empty' ? text('noHistory') : T().loading;
    const active = panel.contains(document.activeElement) ? document.activeElement : null;
    const focus = active?.matches('[data-monitor-range]') ? '[data-monitor-range]' : active?.matches('summary') ? 'summary' : '';
    const open = panel.querySelector('.monitor-values')?.open;
    panel.innerHTML = '<div class="monitor-trend-head"><div><h3>' + esc(text('trend')) +
      '</h3><p class="real-time-chart-source">' + esc(text(key + 'Basis').replace('{city}', () => cityName || '')) +
      '</p></div><label class="real-time-chart-picker" for="monitor-range-' + key + '">' + esc(text('range')) +
      '<select id="monitor-range-' + key + '" data-monitor-range="' + key + '">' +
      ranges.map(range => '<option value="' + range + '"' + (range === hours ? ' selected' : '') + '>' +
        esc(text('past' + range)) + '</option>').join('') + '</select></label></div>' +
      '<div data-observation-state="' + phase + '">' + (phase === 'ready' ? trendGraphic(panel, key, history, hours) +
        '<p class="monitor-trend-note">' + esc(text('historyNote').replace('{unit}', text(hours === 24 ? 'hour' : 'day'))) + '</p>' :
        '<p class="state-box" role="status">' + esc(empty) + '</p>') + '</div>';
    if (open && phase === 'ready') panel.querySelector('.monitor-values').open = true;
    if (focus) panel.querySelector(focus)?.focus({ preventScroll: true });
    if (!archiveState) loadArchive(mountState, key);
  }

  function loadArchive(state, key) {
    state.archives.set(key, { pending: true });
    const request = new AbortController();
    const abort = () => request.abort();
    const timer = setTimeout(abort, 8000);
    state.controller.signal.addEventListener('abort', abort, { once: true });
    fetch('public-data/alert-observations/' + key + '.json', { cache: 'no-cache', signal: request.signal })
      .then(response => {
        if (!response.ok) throw Error('Archive HTTP ' + response.status);
        return response.json();
      }).catch(() => null).then(data => {
        if (state.controller.signal.aborted) return;
        state.archives.set(key, { data });
        const { panel, city, cityName } = state.panels.get(key) || {};
        if (panel?.isConnected) renderTrend(panel, key, city, cityName);
      }).finally(() => {
        clearTimeout(timer);
        state.controller.signal.removeEventListener('abort', abort);
      });
  }

  function chooseRange(event) {
    const key = event.target.dataset.monitorRange;
    const hours = Number(event.target.value);
    const target = mountState?.panels.get(key);
    if (!target || !ranges.includes(hours)) return;
    selectedRanges.set(key, hours);
    renderTrend(target.panel, key, target.city, target.cityName);
  }

  function phase(result, fresh, at) {
    if (!at) return 'unavailable';
    return fresh && root.navigator.onLine !== false && result.fetched ? 'current' : 'previous';
  }

  function renderGdacs(panel, gdacs) {
    const now = Date.now();
    const types = ['WF', 'FL', 'TC', 'DR', 'VO', 'TS'];
    const entries = gdacs?.data?.features;
    const checkedAt = status.time(gdacs?.data?.checkedAt);
    const complete = Array.isArray(entries) && entries.every(feature => {
      const p = feature?.properties;
      return p?.eventid != null && p.eventid !== '' && typeof p.eventtype === 'string' &&
        (p._currentFeed !== true || p._active === false || Number.isFinite(status.time(p._verifiedAt)));
    });
    const latest = new Map();
    if (complete) entries.forEach(({ properties: p }) => {
      if (!types.includes(p.eventtype) || !status.active(p, checkedAt)) return;
      const id = p.eventtype + ':' + p.eventid;
      if (!latest.has(id) || status.reportTime(latest.get(id)) < status.reportTime(p)) latest.set(id, p);
    });
    const reports = Array.from(latest.values());
    const fresh = complete && checkedAt <= now + 300000 && checkedAt > now - 1800000 &&
      reports.every(p => status.fresh(p, now));
    const typeRows = complete ? types.map(type => ({
      label: root.NDGlobal.typeLabel(type),
      value: reports.filter(p => p.eventtype === type).length,
      color: ({ DR: 'var(--gdacs-other, #c9a227)', VO: 'var(--red)', TS: 'var(--holo)' })[type] || root.NDGlobal.typeColor(type, true)
    })) : null;
    updateChartCards(panel, card('gdacs', text('gdacs'), text('gdacsCurrent'), 'GDACS',
      complete ? checkedAt : null, phase(gdacs, fresh, complete && checkedAt),
      gdacs?.live ? 'live' : 'published', typeRows, 'https://www.gdacs.org/'));
  }

  function renderEarthquakes(panel, quakes) {
    const quakeWindow = status.quakeWindow(quakes?.data, Date.now());
    const events = quakeWindow && Array.from(new Map(quakeWindow.quakes.map(q => [q.id || q, q])).values());
    const bands = [[-Infinity, 3, 'M < 3', 3], [3, 4, '3 ≤ M < 4', 3], [4, 5, '4 ≤ M < 5', 4],
      [5, 6, '5 ≤ M < 6', 5], [6, 7, '6 ≤ M < 7', 6], [7, Infinity, 'M ≥ 7', 7]];
    const quakeRows = events ? bands.map(([low, high, label, colorBand]) => ({
      label, color: magnitudeColor(colorBand, true),
      value: events.filter(q => q.magnitude >= low && q.magnitude < high).length
    })) : null;
    updateChartCards(panel, card('earthquakes', text('magnitude'), text('quakeEvents'),
      (quakes?.data?.source || 'USGS') + ' · ' + web('last24h'), quakeWindow?.checkedAt,
      phase(quakes, quakeWindow?.fresh, quakeWindow?.checkedAt), quakes?.live ? 'live' : 'published',
      quakeRows, 'https://earthquake.usgs.gov/earthquakes/map/'));
  }

  function renderUS(panel, feed) {
    const now = Date.now();
    const at = feed?.checkedAt;
    const sourceFresh = at <= now + 300000 && at > now - 1800000 && !feed.retained;
    const current = phase({ fetched: sourceFresh }, sourceFresh, at);
    const levels = { extreme: 'var(--red)', severe: 'var(--orange)', moderate: 'var(--yellow)', minor: 'var(--blue)', '': 'var(--text-mid)' };
    const palette = ['var(--blue)', 'var(--orange)', 'var(--holo)', 'var(--yellow)', 'var(--red)', '#ac9cfa'];
    const rows = feed ? bulletins.activeRows(feed, current === 'current' ? now : at) : [];
    const byType = new Map();
    for (const row of rows) byType.set(row.event, (byType.get(row.event) || 0) + 1);
    const series = feed ? Array.from(byType, ([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
      .map((row, index) => ({ ...row, color: palette[index % palette.length] })) : null;
    const severity = feed ? Object.entries(levels).map(([level, color]) => ({
      color, label: bulletins.severityLabel(level, lang()), value: rows.filter(row => row.severity === level).length
    })) : null;
    const official = 'https://www.weather.gov/';
    const kind = feed?.published ? 'published' : 'live';
    updateChartCards(panel, card('us-types', text('usTypes'), text('usCurrent'), 'NWS', at, current, kind, series, official) +
      '<section class="panel-card real-time-chart" data-category-group="us-severity"><h3>' + esc(text('severity')) +
      '</h3><p class="real-time-chart-source">' + esc('NWS · ' + (current === 'current' ? text(kind) :
        current === 'previous' ? text('previous') : web('dataUnavailable'))) + '</p>' +
      (rows.length ? chart('us-severity', text('severity'), severity) : '') + '</section>');
  }

  function region(key, title, href, linkText, body) {
    return '<section class="real-time-region real-time-' + key + '" id="monitor-' + key + '" data-region="' +
      key + '" aria-labelledby="realTimeTitle-' + key + '">' +
      '<header><h2 id="realTimeTitle-' + key + '">' + esc(title) + '</h2>' +
      '<a class="btn btn-outline" href="' + href + '">' + esc(linkText) + ' →</a></header>' + body + '</section>';
  }

  function unmount() {
    cleanup?.();
    cleanup = null;
    hideChartValue = () => {};
  }

  function mountChinaCoverage(panel) {
    const body = panel.querySelector('[data-coverage-body]');
    let snapshot, expiryTimer, pending;
    let active = true, previous = '';

    function paint() {
      clearTimeout(expiryTimer);
      const data = api.getSnapshotCoverage(snapshot);
      if (data) {
        const isCached = data.cached || root.navigator.onLine === false;
        const key = [data.fresh, data.older, data.missing, isCached].join(':');
        if (key !== previous) {
          hideChartValue();
          previous = key;
          const format = value => value.toLocaleString(lang());
          const categories = [['fresh', 'coverageFresh'], ['older', 'coverageOlder'], ['missing', 'coverageMissing']];
          const hours = root.__modules.reliability.maxAge / 3600000;
          body.innerHTML = '<div class="coverage-summary"><strong>' + esc(format(data.fresh)) +
            ' <small>/ ' + esc(format(data.total)) + '</small></strong><span>' + esc(text('coverageCount')) + '</span></div>' +
            '<p class="real-time-chart-source">' + esc('WeatherCN · ' + text(isCached ? 'coverageCached' : 'published')) + '</p>' +
            '<div class="coverage-track" data-chart-animation="china-coverage" aria-hidden="true"><div class="coverage-segments">' +
            categories.filter(([name]) => data[name] > 0).map(([name, label]) =>
              '<span class="coverage-' + name + '" style="flex:' + data[name] + '"' +
                chartValue(text(label), data[name], data.total) + '></span>').join('') + '</div></div>' +
            '<ul class="coverage-key">' + categories.map(([name, label], index) =>
              '<li tabindex="' + (index ? -1 : 0) + '"' + chartValue(text(label), data[name], data.total) + '><i aria-hidden="true" class="coverage-' + name + '"></i><span>' + esc(text(label)) +
              '</span><strong>' + esc(format(data[name])) + '</strong></li>').join('') + '</ul>' +
            '<p class="coverage-note">' + esc(text('coverageWindow').replace('{hours}', format(hours))) + '</p>';
        }
        if (Number.isFinite(data.nextExpiry)) expiryTimer = setTimeout(paint, Math.max(0, data.nextExpiry - Date.now()));
      } else {
        hideChartValue();
        previous = '';
        body.innerHTML = '<p class="state-box" role="status">' + esc(web('dataUnavailable')) + '</p>';
      }
      observeCharts(body);
    }

    function refresh() {
      if (pending || document.hidden) return;
      if (root.navigator.onLine === false && snapshot) {
        paint();
        return;
      }
      pending = api.loadSnapshot().then(data => {
        snapshot = data;
      }, () => { snapshot = null; }).finally(() => {
        pending = null;
        if (active) paint();
      });
    }

    refresh();
    return { refresh, stop: () => {
      active = false;
      clearTimeout(expiryTimer);
    } };
  }

  // Keep one observation request and one set of handlers across city repaints.
  function mountChina(view) {
    const host = view.querySelector('[data-city-statistics]');
    if (!host) return;
    if (mountState?.citySection) {
      host.append(mountState.citySection);
      mountState.coverage.refresh();
      return;
    }
    unmount();
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const citySection = document.createElement('section');
    citySection.className = 'real-time-region real-time-china';
    citySection.innerHTML = '<div id="realTimeChinaContent"></div>' +
      '<details class="panel-card real-time-coverage"><summary>' + esc(text('coverage')) +
      '</summary><div data-coverage-body>' + esc(T().loading) + '</div></details>';
    host.append(citySection);
    const stop = watchChartAnimations(citySection);
    const values = root.__modules.charts.bindValues(citySection, '[data-chart-value]');
    hideChartValue = values.hide;
    const coverage = mountChinaCoverage(citySection.querySelector('.real-time-coverage'));
    mountState = { controller, archives: new Map(), panels: new Map(), citySection, coverage };
    citySection.addEventListener('change', setChartView, options);
    citySection.addEventListener('change', chooseRange, options);
    root.addEventListener('online', () => {
      coverage.refresh();
      if (!mountState.archives.get('china')?.pending) loadArchive(mountState, 'china');
    }, options);
    root.addEventListener('offline', coverage.refresh, options);
    document.addEventListener('visibilitychange', coverage.refresh, options);
    cleanup = () => { controller.abort(); coverage.stop(); stop(); values.stop(); mountState = null; };
  }

  function mount(view) {
    unmount();
    const loading = '<p class="state-box" role="status">' + esc(T().loading) + '</p>';
    const trendPanel = '<section class="panel-card real-time-chart real-time-trend"></section>';
    const headings = { global: web('globalTab'), us: text('us') };
    view.innerHTML = '<div class="container real-time-page"><h1>' + esc(web('realTimeData')) + '</h1>' +
      '<p class="monitor-intro">' + esc(text('monitorIntro')) + '</p><nav class="monitor-nav" aria-label="' +
      esc(web('realTimeData')) + '">' + Object.entries(headings).map(([key, title]) =>
        '<button type="button" class="btn btn-outline" data-monitor-jump="' + key + '">' + esc(title) + '</button>').join('') + '</nav>' +
      region('global', headings.global, '#/global', web('mainGlobalCta'),
        '<div class="real-time-card-grid" data-real-time-global><div data-monitor-feed="gdacs">' + loading +
        '</div><div data-monitor-feed="earthquakes">' + loading + '</div></div>' + trendPanel) +
      region('us', headings.us, '#/bulletins', web('bulletinsNav'),
        '<div class="real-time-card-grid" data-real-time-us>' + loading + '</div>' + trendPanel) + '</div>';
    const globalPanel = view.querySelector('[data-real-time-global]');
    const usPanel = view.querySelector('[data-real-time-us]');
    const globalSources = [
      { panel: globalPanel.querySelector('[data-monitor-feed="gdacs"]'), load: feeds.gdacs, render: renderGdacs },
      { panel: globalPanel.querySelector('[data-monitor-feed="earthquakes"]'), load: feeds.quakes, render: renderEarthquakes }
    ];
    const stopChartAnimations = watchChartAnimations(view);
    const values = root.__modules.charts.bindValues(view, '.real-time-page [data-chart-value]');
    hideChartValue = values.hide;
    const controller = new AbortController();
    mountState = { controller, archives: new Map(), panels: new Map() };
    renderTrend(globalPanel.nextElementSibling, 'global');
    renderTrend(usPanel.nextElementSibling, 'us');
    let usResult;
    let pending;
    let expiryTimer;
    function paintUS() {
      clearTimeout(expiryTimer);
      renderUS(usPanel, usResult);
      if (!usResult) return;
      const now = Date.now();
      const boundaries = Array.from(usResult.reports.values(), row => [row.effective, row.expires]).flat();
      boundaries.push(...usResult.replacements.map(row => row.at), usResult.checkedAt + 1800000);
      const next = Math.min(...boundaries.filter(time => time > now));
      if (Number.isFinite(next)) expiryTimer = setTimeout(paintUS, next - now);
    }
    function refresh() {
      if (pending || document.hidden || root.navigator.onLine === false) return;
      pending = Promise.allSettled([
        ...globalSources.map(source => source.load().catch(() => null).then(result => {
          if (controller.signal.aborted) return;
          source.result = result;
          source.render(source.panel, result);
        })),
        bulletins.loadCurrentBulletins(controller.signal).then(result => {
          if (controller.signal.aborted) return;
          usResult = result;
          paintUS();
        }, () => {
          if (controller.signal.aborted) return;
          usResult = null;
          paintUS();
        })
      ]).finally(() => { pending = null; });
    }
    function offline() {
      for (const source of globalSources) source.render(source.panel, source.result);
      paintUS();
    }
    function online() {
      refresh();
      for (const [key, state] of mountState.archives) {
        if (!state.pending && !state.data) loadArchive(mountState, key);
      }
    }
    function jump(event) {
      const target = event.target.closest('[data-monitor-jump]');
      if (!target) return;
      const heading = view.querySelector('#realTimeTitle-' + target.dataset.monitorJump);
      if (!heading) return;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      heading.closest('.real-time-region').scrollIntoView({ block: 'start' });
    }
    const interval = setInterval(refresh, feeds.interval);
    view.addEventListener('change', setChartView);
    view.addEventListener('change', chooseRange);
    view.addEventListener('click', jump);
    root.addEventListener('online', online);
    root.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', refresh);
    cleanup = () => {
      controller.abort();
      stopChartAnimations();
      values.stop();
      mountState = null;
      view.removeEventListener('change', setChartView);
      view.removeEventListener('change', chooseRange);
      view.removeEventListener('click', jump);
      clearInterval(interval);
      clearTimeout(expiryTimer);
      root.removeEventListener('online', online);
      root.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', refresh);
    };
    if (root.navigator.onLine === false) offline();
    else refresh();
  }

  root.NDRealTimeData = { mount, mountChina, unmount, chart, renderChinaTrend: (panel, city, name) => renderTrend(panel, 'china', city, name),
    observeCharts: panel => observeCharts(panel) };
})(window);
