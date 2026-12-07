/* Regional charts use the same feed checks as the maps and bulletin list. */
(function (root) {
  'use strict';

  const { esc, lang, T, web, magnitudeColor } = root.NDCore;
  const feeds = root.NDGlobalFeeds;
  const bulletins = root.NDLiveBulletins;
  const status = root.GdacsStatus;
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
    globalBasis: ['GDACS 当前灾害报告 · 每日最近一次成功记录 · 14 天（UTC）', 'Current GDACS hazard reports · Latest verified observation per day · 14 days (UTC)', 'Informes vigentes de GDACS · Última observación verificada por día · 14 días (UTC)', 'Signalements GDACS en cours · Dernière observation vérifiée par jour · 14 jours (UTC)', 'Segnalazioni GDACS in corso · Ultima osservazione verificata al giorno · 14 giorni (UTC)'],
    usBasis: ['NWS 生效预警 · 每日最近一次成功记录 · 14 天（UTC）', 'Active NWS alerts · Latest verified observation per day · 14 days (UTC)', 'Alertas NWS vigentes · Última observación verificada por día · 14 días (UTC)', 'Alertes NWS en vigueur · Dernière observation vérifiée par jour · 14 jours (UTC)', 'Allerte NWS attive · Ultima osservazione verificata al giorno · 14 giorni (UTC)'],
    noHistory: ['此浏览器暂无历史记录', 'No verified history in this browser yet', 'Aún no hay historial verificado en este navegador', 'Aucun historique vérifié dans ce navigateur', 'Nessuno storico verificato in questo browser'],
    empty: ['此数据源暂无记录', 'No records in this feed', 'Sin registros en esta fuente', 'Aucun relevé dans cette source', 'Nessun dato in questa fonte']
  };
  const text = key => labels[key][Math.max(0, ['zh', 'en', 'es', 'fr', 'it'].indexOf(lang()))];
  const chartViews = new Map();
  const viewTypes = ['ring', 'bar', 'pie', 'table'];
  let cleanup;
  let observeCharts = () => {};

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

  function bars(rows) {
    const max = Math.max(1, ...rows.map(row => row.value));
    return '<ul class="real-time-bars">' + rows.map(row =>
      '<li style="--series-color:' + esc(row.color) + '"><span>' + esc(row.label) +
      '</span><strong>' + esc(row.value) + '</strong><i aria-hidden="true"><b style="width:' +
      (100 * row.value / max) + '%"></b></i></li>').join('') + '</ul>';
  }

  function radialChart(rows, hole) {
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    let cursor = 0;
    const stops = rows.filter(row => row.value > 0).map(row => {
      const start = cursor;
      cursor += row.value;
      return row.color + ' ' + (100 * start / total) + '% ' + (100 * cursor / total) + '%';
    });
    return '<div class="real-time-ring-layout"><div class="real-time-ring" aria-hidden="true" style="--ring-segments:' +
      esc(stops.join(',')) + '">' + (hole ? '<span>' + total.toLocaleString(lang()) + '</span>' : '') + '</div>' +
      '<ul class="real-time-ring-key">' + rows.map(row =>
        '<li><i aria-hidden="true" style="--series-color:' + esc(row.color) + '"></i><span>' + esc(row.label) +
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
    const chart = select.closest('[data-chart-key]');
    chartViews.set(chart.dataset.chartKey, select.value);
    chart.querySelectorAll('[data-chart-format]').forEach(panel => {
      panel.hidden = panel.dataset.chartFormat !== select.value;
      if (panel.hidden) panel.classList.remove('chart-reveal');
    });
    observeCharts(chart);
  }

  function updateChartCards(panel, html) {
    const focused = panel.contains(document.activeElement) && document.activeElement.matches('[data-chart-view]')
      ? document.activeElement.id : '';
    panel.innerHTML = html;
    if (focused) panel.querySelector('#' + CSS.escape(focused))?.focus({ preventScroll: true });
    observeCharts(panel);
  }

  function card(key, title, source, state, rows) {
    return '<section class="panel-card real-time-chart"><h3>' + esc(title) + '</h3>' +
      '<p class="real-time-chart-source">' + esc(source + (rows ? ' · ' + state : '')) + '</p>' +
      (rows?.some(row => row.value > 0) ? chart(key, title, rows) :
        '<p class="state-box">' + esc(rows ? text('empty') : web('dataUnavailable')) + '</p>') + '</section>';
  }

  const dayMs = 86400000;
  function renderTrend(panel, key, observation) {
    const storageKey = 'ndw-trend-v1-' + key;
    const today = Math.floor(Date.now() / dayMs);
    const days = Array.from({ length: 14 }, (_, i) => today - 13 + i);
    let history = {};
    try { history = JSON.parse(root.localStorage.getItem(storageKey)) || {}; } catch (_) { /* Storage is optional. */ }
    history = Object.fromEntries(days.filter(day => Number.isInteger(history[day]?.count) && history[day].count >= 0)
      .map(day => [day, history[day]]));
    if (observation) {
      const day = Math.floor(observation.at / dayMs);
      if (days.includes(day) && !(history[day]?.at >= observation.at)) {
        history[day] = observation;
        try { root.localStorage.setItem(storageKey, JSON.stringify(history)); } catch (_) { /* Storage is optional. */ }
      }
    }
    const values = days.map(day => history[day]?.count ?? null);
    const hasHistory = values.some(Number.isInteger);
    panel.innerHTML = '<h3>' + esc(text('trend')) + '</h3><p class="real-time-chart-source">' + esc(text(key + 'Basis')) +
      '</p>' + (hasHistory ? '<canvas data-h="180" data-chart-animation="' + key + '-trend" role="img" aria-label="' +
        esc(values.flatMap((count, i) => count === null ? [] : [new Date(days[i] * dayMs).toISOString().slice(0, 10) + ': ' + count]).join(', ')) +
        '"></canvas>' : '<p class="state-box">' + esc(text('noHistory')) + '</p>');
    if (hasHistory) root.__modules.charts.line(panel.querySelector('canvas'),
      days.map(day => new Date(day * dayMs).toISOString().slice(5, 10)), values);
    observeCharts(panel);
  }

  function mode(result, current) {
    if (!result?.data) return web('dataUnavailable');
    if (!current || root.navigator.onLine === false || !result.fetched) return text('previous');
    return text(result.live ? 'live' : 'published');
  }

  function renderGlobal(panel, gdacs, quakes) {
    const now = Date.now();
    const entries = gdacs?.data?.features || [];
    const latest = new Map();
    entries.forEach(feature => {
      const p = feature.properties;
      if (!p?.eventid || !status.active(p, now)) return;
      const id = p.eventtype + ':' + p.eventid;
      if (!latest.has(id) || status.reportTime(latest.get(id)) < status.reportTime(p)) latest.set(id, p);
    });
    const checkedAt = Date.parse(gdacs?.data?.checkedAt);
    const current = checkedAt > now - 1800000;
    const reports = Array.from(latest.values());
    const useCurrent = current && reports.every(p => status.fresh(p, now));
    const typeRows = gdacs?.data ? ['WF', 'FL', 'TC', 'DR', 'VO', 'TS'].map(type => ({
      label: root.NDGlobal.typeLabel(type),
      value: reports.filter(p => p.eventtype === type).length,
      color: ({ DR: 'var(--gdacs-other, #c9a227)', VO: 'var(--red)', TS: 'var(--holo)' })[type] || root.NDGlobal.typeColor(type, true)
    })) : null;
    const quakeWindow = status.quakeWindow(quakes?.data, now);
    const bands = [[-Infinity, 3, 'M < 3', 3], [3, 4, '3 ≤ M < 4', 3], [4, 5, '4 ≤ M < 5', 4],
      [5, 6, '5 ≤ M < 6', 5], [6, 7, '6 ≤ M < 7', 6], [7, Infinity, 'M ≥ 7', 7]];
    const quakeRows = quakeWindow ? bands.map(([low, high, label, colorBand]) => ({
      label, color: magnitudeColor(colorBand, true),
      value: quakeWindow.quakes.filter(q => q.magnitude >= low && q.magnitude < high).length
    })) : null;
    updateChartCards(panel, card('gdacs', text('gdacs'), 'GDACS', mode(gdacs, useCurrent), typeRows) +
      card('earthquakes', text('magnitude'), (quakes?.data?.source || 'USGS') + ' · ' + web('last24h'), mode(quakes, quakeWindow?.fresh), quakeRows));
    renderTrend(panel.nextElementSibling, 'global', useCurrent && gdacs?.fetched && root.navigator.onLine !== false
      ? { at: checkedAt, count: typeRows.reduce((sum, row) => sum + row.value, 0) } : null);
  }

  function renderUS(panel, feed) {
    if ((feed?.published || feed?.retained) && Date.now() - feed.checkedAt >= bulletins.maxSnapshotAge) feed = null;
    const levels = { extreme: 'var(--red)', severe: 'var(--orange)', moderate: 'var(--yellow)', minor: 'var(--blue)', '': 'var(--text-mid)' };
    const rows = feed ? bulletins.activeRows(feed, Date.now()) : [];
    const series = feed ? Object.entries(levels).map(([level, color]) => ({
      color, label: bulletins.severityLabel(level, lang()), value: rows.filter(row => row.severity === level).length
    })) : null;
    const state = feed ? text(feed.retained || root.navigator.onLine === false ? 'previous' : feed.published ? 'published' : 'live') : web('dataUnavailable');
    updateChartCards(panel, card('us-severity', text('severity'), 'NWS', state, series));
    renderTrend(panel.nextElementSibling, 'us', feed && !feed.retained && root.navigator.onLine !== false
      ? { at: feed.checkedAt, count: bulletins.activeRows(feed, feed.checkedAt).length } : null);
  }

  function region(key, title, href, linkText, body) {
    return '<section class="real-time-region real-time-' + key + '" aria-labelledby="realTimeTitle-' + key + '">' +
      '<header><h2 id="realTimeTitle-' + key + '">' + esc(title) + '</h2>' +
      '<a class="btn btn-outline" href="' + href + '">' + esc(linkText) + ' →</a></header>' + body + '</section>';
  }

  function unmount() {
    cleanup?.();
    cleanup = null;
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
          previous = key;
          const format = value => value.toLocaleString(lang());
          const categories = [['fresh', 'coverageFresh'], ['older', 'coverageOlder'], ['missing', 'coverageMissing']];
          const hours = root.__modules.reliability.maxAge / 3600000;
          body.innerHTML = '<div class="coverage-summary"><strong>' + esc(format(data.fresh)) +
            ' <small>/ ' + esc(format(data.total)) + '</small></strong><span>' + esc(text('coverageCount')) + '</span></div>' +
            '<p class="real-time-chart-source">' + esc('WeatherCN · ' + text(isCached ? 'coverageCached' : 'published')) + '</p>' +
            '<div class="coverage-track" data-chart-animation="china-coverage" aria-hidden="true"><div class="coverage-segments">' +
            categories.filter(([name]) => data[name] > 0).map(([name]) =>
              '<span class="coverage-' + name + '" style="flex:' + data[name] + '"></span>').join('') + '</div></div>' +
            '<ul class="coverage-key">' + categories.map(([name, label]) =>
              '<li><i aria-hidden="true" class="coverage-' + name + '"></i><span>' + esc(text(label)) +
              '</span><strong>' + esc(format(data[name])) + '</strong></li>').join('') + '</ul>' +
            '<p class="coverage-note">' + esc(text('coverageWindow').replace('{hours}', format(hours))) + '</p>';
        }
        if (Number.isFinite(data.nextExpiry)) expiryTimer = setTimeout(paint, Math.max(0, data.nextExpiry - Date.now()));
      } else {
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

  function mount(view) {
    unmount();
    const loading = '<p class="state-box" role="status">' + esc(T().loading) + '</p>';
    const trendPanel = '<section class="panel-card real-time-chart real-time-trend"></section>';
    view.innerHTML = '<div class="container real-time-page"><h1>' + esc(web('realTimeData')) + '</h1>' +
      region('global', web('globalTab'), '#/global', web('mainGlobalCta'),
        '<div class="real-time-card-grid" data-real-time-global>' + loading + '</div>' + trendPanel) +
      region('china', text('china'), '#/china', web('mainChinaCta'), '<div id="realTimeChinaContent"></div>') +
      '<section class="panel-card real-time-coverage" aria-labelledby="coverageHeading"><h2 id="coverageHeading">' +
      esc(text('coverage')) + '</h2><div data-coverage-body>' + loading + '</div></section>' +
      region('us', text('us'), '#/bulletins', web('bulletinsNav'), '<div data-real-time-us>' + loading + '</div>' + trendPanel) + '</div>';
    const globalPanel = view.querySelector('[data-real-time-global]');
    const usPanel = view.querySelector('[data-real-time-us]');
    const stopChartAnimations = watchChartAnimations(view);
    const coverage = mountChinaCoverage(view.querySelector('.real-time-coverage'));
    const controller = new AbortController();
    let globalResult;
    let usResult;
    let pending;
    let expiryTimer;
    function paintUS() {
      clearTimeout(expiryTimer);
      renderUS(usPanel, usResult);
      if (!usResult) return;
      const now = Date.now();
      const boundaries = Array.from(usResult.reports.values(), row => [row.effective, row.expires]).flat();
      boundaries.push(...usResult.replacements.map(row => row.at));
      if (usResult.published || usResult.retained) boundaries.push(usResult.checkedAt + bulletins.maxSnapshotAge);
      const next = Math.min(...boundaries.filter(time => time > now));
      if (Number.isFinite(next)) expiryTimer = setTimeout(paintUS, next - now);
    }
    function refresh() {
      coverage.refresh();
      if (pending || document.hidden || root.navigator.onLine === false) return;
      pending = Promise.allSettled([
        Promise.all([feeds.gdacs().catch(() => null), feeds.quakes().catch(() => null)]).then(result => {
          if (controller.signal.aborted) return;
          globalResult = result;
          renderGlobal(globalPanel, ...result);
        }),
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
      coverage.refresh();
      renderGlobal(globalPanel, ...(globalResult || []));
      paintUS();
    }
    const interval = setInterval(refresh, feeds.interval);
    view.addEventListener('change', setChartView);
    root.addEventListener('online', refresh);
    root.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', refresh);
    cleanup = () => {
      controller.abort();
      coverage.stop();
      stopChartAnimations();
      view.removeEventListener('change', setChartView);
      clearInterval(interval);
      clearTimeout(expiryTimer);
      root.removeEventListener('online', refresh);
      root.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', refresh);
    };
    if (root.navigator.onLine === false) offline();
    else refresh();
  }

  root.NDRealTimeData = { mount, unmount, chart, observeCharts: panel => observeCharts(panel) };
})(window);
