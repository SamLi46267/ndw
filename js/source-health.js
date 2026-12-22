/* A small build-time summary plus checks already made in the current browser. */
(function (root) {
  'use strict';
  const labels = {
    current: ['近期已查', 'Recent', 'Reciente', 'Récent', 'Recente', '最近確認済み'],
    stale: ['查询已延迟', 'Overdue', 'Con retraso', 'En retard', 'In ritardo', '確認が遅延'],
    unknown: ['查询时间未知', 'No verified check', 'Sin consulta verificada', 'Aucune vérification confirmée', 'Nessun controllo verificato', '確認記録なし'],
    demand: ['按需查询', 'On demand', 'Bajo demanda', 'À la demande', 'Su richiesta', 'オンデマンド'],
    checks: ['有记录的小时数（UTC）', 'Hours with observations (UTC)', 'Horas con observaciones (UTC)', 'Heures avec relevés (UTC)', 'Ore con rilevazioni (UTC)', '観測記録のある時間数（UTC）'],
    gap: ['无记录', 'No observation', 'Sin observaciones', 'Aucun relevé', 'Nessuna rilevazione', '記録なし'],
    coverage: ['近期已查城市', 'Cities checked in 6 h', 'Ciudades consultadas en 6 h', 'Villes vérifiées en 6 h', 'Città verificate in 6 ore', '6時間以内に確認済みの都市'],
    quakes: ['地震', 'Earthquakes', 'Sismos', 'Séismes', 'Terremoti', '地震'],
    catalog: ['近期地震目录', 'Recent earthquake catalog', 'Catálogo sísmico reciente', 'Catalogue sismique récent', 'Catalogo sismico recente', '最近の地震カタログ'],
    browser: ['浏览器最近请求耗时', 'Last browser request', 'Última petición del navegador', 'Dernière requête du navigateur', 'Ultima richiesta del browser', 'ブラウザーの直近リクエスト時間'],
    note: ['每天最多记录 24 个小时。空档表示缺少观测，无法据此判断有无预警。耗时仅反映本设备加载数据的时间。', 'Each day shows up to 24 observed hours. Gaps mean missing observations. Request times measure loading on this device.', 'Cada día muestra hasta 24 horas observadas. Los huecos indican falta de datos. Los tiempos miden la carga en este dispositivo.', 'Chaque jour compte jusqu’à 24 heures observées. Les lacunes signalent des relevés manquants. Les durées mesurent le chargement sur cet appareil.', 'Ogni giorno mostra fino a 24 ore osservate. Gli intervalli vuoti indicano dati mancanti. I tempi misurano il caricamento su questo dispositivo.', '1日あたり最大24時間分の観測を記録します。空白は観測データがない時間帯を示します。所要時間はこの端末での読み込み時間です。'],
    retry: ['刷新状态', 'Refresh status', 'Actualizar estado', 'Actualiser l’état', 'Aggiorna stato', '状態を更新'],
    offline: ['无法读取发布状态，仅显示本机已有记录。', 'Published status unavailable. Showing checks saved on this device.', 'Estado publicado no disponible. Se muestran las consultas locales.', 'État publié indisponible. Seules les vérifications locales sont affichées.', 'Stato pubblicato non disponibile. Vengono mostrati i controlli locali.', '公開状態を取得できません。この端末に保存された確認記録を表示しています。'],
    loading: ['正在读取状态…', 'Loading status…', 'Cargando estado…', 'Chargement de l’état…', 'Caricamento dello stato…', '状態を読み込み中…'],
    summary: ['状态文件加载耗时', 'Status file loaded in', 'Tiempo de carga del estado', 'Chargement de l’état', 'Caricamento dello stato', '状態ファイルの読み込み時間']
  };
  const minute = 60000;
  const day = 86400000;
  let activePanel;
  let timer;
  let recent;
  let pending;

  // A branch-based Pages rebuild can serve the raw observations without
  // the generated health summary. Reconstruct only checks we can verify.
  async function observationStatus() {
    const until = Math.floor(Date.now()/day)*day;
    const data = {version:1,until,cities:{}};
    function summary(points) {
      const hours = Array.from({length:7},()=>new Set());
      let at = null;
      for (const row of Array.isArray(points) ? points : []) {
        if (!Number.isSafeInteger(row?.at) || row.at<=0 || row.at>Date.now()+300000 ||
            !Number.isSafeInteger(row.count) || row.count<0) continue;
        at = Math.max(at || 0,row.at);
        const index = 7+Math.floor((row.at-until)/day);
        if (hours[index]) hours[index].add(Math.floor(row.at/3600000));
      }
      return {at,hours:hours.map(h=>h.size)};
    }
    await Promise.allSettled([['china','WeatherCN'],['global','GDACS'],['us','NWS'],['global-earthquakes']].map(async ([key,source])=>{
      const name = source ? 'alert-observations/'+key : key;
      const response = await fetch('public-data/'+name+'.json',{cache:'no-cache',signal:AbortSignal.timeout(8000)});
      if (!response.ok) return;
      const archive = await response.json();
      if (!source) {
        const checked = root.GdacsStatus.quakeWindow(archive, Date.now());
        if (checked) data.quakes = {at:checked.checkedAt,source:archive.source};
      } else if (archive.version===1 && archive.source===source) {
        if (key==='china') {
          for (const [code,points] of Object.entries(archive.cities || {})) {
            if (/^\d{6}$/.test(code)) data.cities[code]=summary(points);
          }
        } else data[source] = summary(archive.observations);
      }
    }));
    if (!data.GDACS && !data.NWS && !data.quakes && !Object.keys(data.cities).length) throw Error('Missing observations');
    return data;
  }

  async function readStatus() {
    const start = performance.now();
    const response = await fetch('public-data/source-health.json', { cache: 'no-cache', signal: AbortSignal.timeout(9000) });
    if (!response.ok && response.status !== 404) throw Error('Missing status');
    const data = response.ok ? await response.json() : await observationStatus();
    if (data?.version !== 1 || !Number.isSafeInteger(data.until) || data.until <= 0 ||
        data.until > Date.now() + 300000 || !data.cities || typeof data.cities !== 'object') throw Error('Invalid status');
    return { data, elapsed: Math.round(performance.now() - start), loaded: Date.now() };
  }

  function requestTime(paths) {
    const entries = root.performance?.getEntriesByType?.('resource') || [];
    const match = entries.filter(entry => paths.some(path => entry.name.split('?')[0].endsWith(path)) &&
      entry.duration > 0 && (!entry.responseStatus || entry.responseStatus < 400)).at(-1);
    return match ? Math.round(match.duration) : null;
  }

  function render(panel, lang, region, result) {
    const i = Math.max(0, ['zh', 'en', 'es', 'fr', 'it', 'ja'].indexOf(lang));
    const t = key => labels[key][i];
    const { esc, formatLocalDate, dataChecks } = root.NDCore;
    const data = result?.data;
    const now = Date.now();
    const valid = at => Number.isSafeInteger(at) && at > 0 && at <= now + 300000 ? at : 0;
    const cityName = region.city || region.name;
    const city = data?.cities[region.adcode];
    const cityAt = root.__modules.api.getLastKnownCityWarnings({ ...region, city: cityName })?.checkedAt;
    const cityTimes = Object.values(data?.cities || {});
    const fresh = cityTimes.filter(item => now - valid(item?.at) < root.__modules.reliability.maxAge).length;
    const cityCoverage = cityTimes.length ? t('coverage') + ' · ' + fresh + ' / ' + cityTimes.length : '';
    const quakeSource = data?.quakes?.source;
    const quakeName = ['APIZERO', 'USGS'].includes(quakeSource) && valid(dataChecks.USGS) <= valid(data.quakes.at)
      ? quakeSource : 'USGS / APIZERO';
    const range = data?.quakeRange;
    const catalog = Array.isArray(range) && range.length === 2 && range.every(valid) && range[0] <= range[1]
      ? t('catalog') + ' · ' + range.map(at => formatLocalDate(at, lang, true)).join(' – ') : '';

    function series(hours) {
      if (!Array.isArray(hours) || hours.length !== 7 || hours.some(n => !Number.isInteger(n) || n < 0 || n > 24)) return '';
      return '<div class="health-week">' + hours.map((count, index) => {
        const date = new Date(data.until - (7 - index) * day).toISOString().slice(0, 10);
        const label = date + ' · ' + (count ? count + ' h' : t('gap'));
        return '<div title="' + label + '" aria-label="' + label + '" role="img">' +
          '<span>' + date.slice(5) + '</span><strong>' + (count || '—') + '</strong></div>';
      }).join('') + '</div>';
    }

    function row(name, info, local, limit, paths, detail = '') {
      const at = Math.max(valid(info?.at), valid(local));
      const phase = at ? (now - at < limit * minute ? 'current' : 'stale') : (name === 'Open-Meteo' ? 'demand' : 'unknown');
      const ms = requestTime(paths);
      return '<article class="health-item"><header><strong>' + esc(name) + '</strong>' +
        '<span data-health="' + phase + '">' + t(phase) + '</span></header>' +
        (at ? '<time datetime="' + new Date(at).toISOString() + '">' + esc(formatLocalDate(at, lang)) + '</time>' : '') +
        (detail ? '<p>' + esc(detail) + '</p>' : '') +
        (ms !== null ? '<p>' + t('browser') + ' · ' + ms + ' ms</p>' : '') +
        series(info?.hours) + '</article>';
    }

    panel.innerHTML = '<div class="health-summary"><strong>' + t('checks') + '</strong>' +
      '<button type="button" class="btn btn-outline" data-refresh-health>' + t('retry') + '</button></div>' +
      '<p class="health-note">' + (data ? t('note') : t('offline')) + '</p>' +
      row('WeatherCN · ' + root.__modules.i18n.placeName(cityName, lang), city, cityAt, 360, ['/public-data/warnings.json'], cityCoverage) +
      row('GDACS', data?.GDACS, dataChecks.GDACS, 30, ['/public-data/gdacs-events.json', '/xml/rss.xml']) +
      row('NWS', data?.NWS, dataChecks.NWS, 30, ['/public-data/nws-active-alerts.json', '/alerts/active']) +
      row(t('quakes') + ' · ' + quakeName, data?.quakes, dataChecks.USGS, 60, ['/public-data/global-earthquakes.json', '/all_day.geojson'], catalog) +
      row('Open-Meteo', null, dataChecks['Open-Meteo'], 60, ['/v1/forecast']) +
      (result ? '<p class="health-note">' + t('summary') + ' · ' + result.elapsed + ' ms</p>' : '');
  }

  async function mount(panel, lang, region, force = false) {
    clearTimeout(timer);
    activePanel = panel;
    panel.setAttribute('aria-busy', 'true');
    const button = panel.querySelector('[data-refresh-health]');
    if (button) button.disabled = true;
    else panel.textContent = labels.loading[Math.max(0, ['zh', 'en', 'es', 'fr', 'it', 'ja'].indexOf(lang))];
    if (force || !recent || Date.now() - recent.loaded > minute) {
      pending ??= readStatus().catch(() => null).finally(() => { pending = null; });
      recent = await pending;
    }
    if (panel !== activePanel || !panel.isConnected) return;
    panel.removeAttribute('aria-busy');
    const result = recent;
    function update() {
      if (!panel.isConnected || panel !== activePanel) return;
      const focused = panel.contains(document.activeElement) && document.activeElement.matches('[data-refresh-health]');
      render(panel, lang, region, result);
      const refresh = panel.querySelector('[data-refresh-health]');
      refresh.onclick = () => mount(panel, lang, region, true);
      if (focused || force) refresh.focus({ preventScroll: true });
      force = false;
      timer = setTimeout(update, minute);
    }
    update();
  }

  root.NDSourceHealth = { mount };
})(window);
