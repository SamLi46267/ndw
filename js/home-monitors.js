// Read the same validated publications as the detail pages. No provider polling here.
(function (root) {
  'use strict';
  const labels = {
    quakes: ['地震 · 24 小时', 'Earthquakes · 24h', 'Sismos · 24 h', 'Séismes · 24 h', 'Sismi · 24 h', '地震 · 24時間'],
    events: ['GDACS 事件', 'GDACS events', 'Eventos GDACS', 'Événements GDACS', 'Eventi GDACS', 'GDACS イベント'],
    warned: ['有预警的城市', 'Cities with alerts', 'Ciudades con alertas', 'Villes en alerte', 'Città in allerta', '警報のある都市'],
    notices: ['未到期通告', 'Unexpired notices', 'Avisos sin caducar', 'Bulletins non expirés', 'Bollettini non scaduti', '有効な通知'],
    priority: ['严重或极重', 'Severe or extreme', 'Graves o extremos', 'Graves ou extrêmes', 'Gravi o estremi', '深刻・極めて重大'],
    partial: ['部分数据', 'Partial data', 'Datos parciales', 'Données partielles', 'Dati parziali', '一部データ'],
    previous: ['上次记录', 'Last reported', 'Último informe', 'Dernier relevé', 'Ultimo dato', '最終報告'],
    latest: ['最近查询', 'Latest check', 'Última consulta', 'Dernier contrôle', 'Ultimo controllo', '最終確認'],
    current: ['已更新', 'Current', 'Actual', 'À jour', 'Aggiornato', '最新']
  };
  const sources = Object.create(null);
  const due = Object.create(null);
  const pending = Object.create(null);

  function read(key, interval, load, paint) {
    if (!pending[key] && Date.now() >= (due[key] || 0)) {
      pending[key] = Promise.resolve().then(load).then(value => {
        sources[key] = value;
        due[key] = Date.now() + interval;
      }).catch(() => {
        sources[key] = null;
        due[key] = Date.now() + 60000;
      }).finally(() => { delete pending[key]; });
    }
    if (pending[key]) pending[key].then(paint);
  }

  function refresh(grid, context, force) {
    if (!grid?.isConnected) return;
    const { api, cities, lang, esc, web, t, safety, icons, i18n } = context;
    const feeds = root.NDGlobalFeeds;
    const nws = root.NDLiveBulletins;
    const published = { publishedOnly: true };
    const index = ['zh', 'en', 'es', 'fr', 'it', 'ja'].indexOf(lang);
    const label = key => labels[key]?.[index] || labels[key]?.[1] || root.NDAlertTools.t(key, lang);

    function metric(value, name) {
      return '<span class="hm-metric"><strong class="hm-value" data-home-kpi>' + esc(value ?? '—') +
        '</strong><span class="hm-metric-label">' + esc(label(name)) + '</span></span>';
    }
    function stamp(at) {
      if (!Number.isFinite(at) || !at) return '—';
      const iso = new Date(at).toISOString();
      const brief = (iso.slice(0, 10) === new Date().toISOString().slice(0, 10) ? '' : iso.slice(5, 10) + ' ') + iso.slice(11, 16);
      return '<time datetime="' + iso + '" title="' + iso + '">' + brief + ' UTC</time>';
    }
    function card(key, title, icon, state, metrics, metadata) {
      let link = grid.querySelector('[data-monitor="' + key + '"]');
      if (!link) {
        link = document.createElement('a');
        link.className = 'home-monitor-card';
        link.dataset.monitor = key;
        link.href = '#/' + key;
        grid.append(link);
      }
      const text = state === 'loading' ? t.loading : labels[state] ? label(state) : safety(state);
      const html = '<div class="hm-top"><span class="hm-kicker">' + icon + esc(title) + '</span>' +
        '<span class="hm-status">' + esc(text) + '</span></div>' +
        '<div class="hm-body">' + metrics + '</div><div class="hm-meta">' + icons.iClock + metadata + '</div>';
      if (link.savedHtml !== html) {
        link.dataset.state = state;
        link.innerHTML = html;
        link.savedHtml = html;
      }
    }
    function paint() {
      if (!grid.isConnected) return;
      const online = navigator.onLine !== false;
      const now = Date.now();
      // A visit to a detail page may have refreshed a feed since our last read.
      const earthquakeData = feeds.quakes.latest();
      const disasterData = feeds.gdacs.latest();
      const quakeSource = earthquakeData?.source || 'USGS';
      const q = root.GdacsStatus.quakeWindow(earthquakeData, now);
      const gdacs = feeds.gdacsWindow(disasterData, now);
      const events = gdacs?.events;
      const quakesCurrent = online && q?.fresh && (earthquakeData !== sources.quakes?.data || sources.quakes.fetched);
      const eventsCurrent = online && gdacs?.fresh && (disasterData !== sources.gdacs?.data || sources.gdacs.fetched);
      const city = online && api.cityOverview(sources.china, cities, now);
      const us = nws.status(undefined, now);
      const loading = key => online && sources[key] === undefined;
      const globalState = loading('quakes') || loading('gdacs') ? 'loading' :
        !q && !events ? 'unavailable' : quakesCurrent && eventsCurrent ? 'current' :
        !q || !events || quakesCurrent || eventsCurrent ? 'partial' : 'previous';
      const chinaState = loading('china') ? 'loading' : !city?.confirmed ? 'unavailable' :
        city.confirmed < city.total ? 'partial' : 'current';
      const usState = loading('us') ? 'loading' : !us ? 'unavailable' : online && us.fresh ? 'current' : 'previous';
      card('global', web('globalTab'), icons.iGlobe, globalState,
        metric(q?.quakes.length, 'quakes') + metric(events?.length, 'events'),
        '<span>' + esc(quakeSource) + ' ' + stamp(q?.checkedAt) + '</span><span>GDACS ' + stamp(gdacs?.checkedAt) + '</span>');
      card('china', web('chinaStatus'), icons.iPin, chinaState,
        metric(city?.warned, 'warned') + metric(city ? city.confirmed + ' / ' + city.total : null, 'confirmedCities'),
        '<span>WeatherCN · ' + esc(label('latest')) + ' ' + stamp(city?.latest) + '</span>');
      card('bulletins', web('bulletinsNav'), icons.iBell, usState,
        metric(us?.count, 'notices') + metric(us?.priority, 'priority'),
        '<span>NWS · ' + esc(label('latest')) + ' ' + stamp(us?.checkedAt) + '</span>');
      // Build markers and headline counts from the same read. A WeatherCN
      // position represents a monitored city, not an individual storm track.
      const markers = root.NDGlobal.liveMarkers(earthquakeData, q, gdacs, now);
      for (const row of markers) {
        if (row.kind === 'quake' ? !quakesCurrent : !eventsCurrent) row.overdue = true;
      }
      for (const { place, count, level, checkedAt } of city?.markers || []) {
        markers.push({
          kind: 'city', type: 'CN', key: 'city:' + place.adcode, lat: place.lat, lon: place.lng,
          level, typeLabel: web('chinaStatus'), source: 'WeatherCN · ' + label('latest'), at: checkedAt,
          label: [i18n.placeName(place.name, lang), level && i18n.levelName(level, lang), count].filter(Boolean).join(' · '),
          href: '#/china?city=' + encodeURIComponent(place.adcode) + '&section=alerts'
        });
      }
      context.setMarkers(markers);
      // Notice expiry can fall between polls. Repaint locally without a fetch.
      clearTimeout(grid.expiryTimer);
      if (us && us.nextChange > now && us.nextChange - now < 60000 && !document.hidden) {
        grid.expiryTimer = setTimeout(paint, us.nextChange - now + 1);
      }
      const fresh = { weathercn: chinaState === 'current', gdacs: eventsCurrent, usgs: quakesCurrent, nws: usState === 'current' };
      grid.parentElement.querySelectorAll('[data-feed]').forEach(badge => {
        if (badge.dataset.feed === 'usgs' && badge.textContent !== quakeSource) badge.textContent = quakeSource;
        badge.classList.toggle('is-live', !!fresh[badge.dataset.feed]);
      });
    }

    paint();
    if (!grid._watcher) {
      const onVisible = () => {
        if (!grid.isConnected) {
          clearInterval(timer);
          document.removeEventListener('visibilitychange', onVisible);
          delete grid._watcher;
          return;
        }
        if (!document.hidden && navigator.onLine !== false) refresh(grid, context, false);
      };
      const timer = setInterval(onVisible, feeds.interval);
      document.addEventListener('visibilitychange', onVisible);
      grid._watcher = { timer, onVisible };
    }
    if (document.hidden || navigator.onLine === false) return;
    if (force) for (const key of Object.keys(due)) due[key] = 0;
    read('china', 0, () => api.loadSnapshot(), paint);
    read('quakes', feeds.interval, () => feeds.quakes(), paint);
    read('gdacs', feeds.interval, () => feeds.gdacs(published), paint);
    read('us', feeds.interval, () => nws.loadCurrentBulletins(new AbortController().signal), paint);
  }

  root.NDHomeMonitors = { refresh };
})(window);
