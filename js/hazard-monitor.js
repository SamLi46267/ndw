/* Fullscreen monitoring uses the same filtered observations as the map. */
(function (root) {
  'use strict';
  const labels = {
    live: ['实时', 'Live', 'En vivo', 'Direct', 'In diretta'],
    stale: ['数据不完整或过期', 'Partial or delayed', 'Parcial o con retraso', 'Partiel ou retardé', 'Parziale o in ritardo'],
    history: ['回放', 'Archive', 'Archivo', 'Archives', 'Archivio'],
    local: ['当地', 'Local', 'Local', 'Locale', 'Locale'],
    regions: ['GDACS 涉及国家', 'GDACS reports by country', 'Informes GDACS por país', 'Rapports GDACS par pays', 'Rapporti GDACS per paese'],
    earthquakes: ['地震', 'Quakes', 'Sismos', 'Séismes', 'Sismi'],
    noData: ['没有可显示的报告', 'No reports to display', 'Sin informes para mostrar', 'Aucun rapport à afficher', 'Nessun rapporto da mostrare'],
    previous: ['上一条', 'Previous report', 'Informe anterior', 'Rapport précédent', 'Rapporto precedente'],
    next: ['下一条', 'Next report', 'Siguiente informe', 'Rapport suivant', 'Rapporto successivo'],
    pause: ['暂停轮播', 'Pause updates carousel', 'Pausar carrusel', 'Suspendre le défilement', 'Pausa scorrimento'],
    play: ['自动轮播', 'Rotate reports', 'Alternar informes', 'Faire défiler les rapports', 'Scorri rapporti'],
    sound: ['新报告提示音', 'Sound for new reports', 'Sonido para nuevos informes', 'Son des nouveaux rapports', 'Suono per nuovi rapporti'],
    unavailable: ['声音不可用', 'Audio unavailable', 'Audio no disponible', 'Audio indisponible', 'Audio non disponibile'],
    focus: ['重点', 'Priority', 'Prioridad', 'Priorité', 'Priorità'],
    timeline: ['报告时间线', 'Report timeline', 'Cronología', 'Chronologie', 'Cronologia'],
    occurred: ['发震时间', 'Origin time', 'Hora de origen', 'Heure du séisme', 'Ora del sisma'],
    start: ['报告期开始', 'Period start', 'Inicio del período', 'Début de la période', 'Inizio periodo'],
    end: ['报告期结束', 'Period end', 'Fin del período', 'Fin de la période', 'Fine periodo'],
    updated: ['报告更新', 'Report updated', 'Informe actualizado', 'Rapport actualisé', 'Rapporto aggiornato'],
    verified: ['核查数据源', 'Feed checked', 'Consulta de la fuente', 'Source vérifiée', 'Fonte verificata'],
    countries: ['报告涉及国家', 'Countries listed', 'Países indicados', 'Pays mentionnés', 'Paesi indicati'],
    sequence: ['附近地震', 'Nearby earthquakes', 'Sismos cercanos', 'Séismes voisins', 'Sismi vicini'],
    context: [
      '仅统计当前数据中震中附近 100 公里内、前后各 24 小时的其他地震。空间和时间接近不代表存在因果关系。',
      'Other earthquakes in the loaded data within 100 km and 24 hours either side of this event. Proximity alone cannot establish a connection.',
      'Otros sismos en los datos cargados a menos de 100 km y hasta 24 horas antes o después. La proximidad no implica relación.',
      'Autres séismes chargés dans un rayon de 100 km et dans les 24 h avant ou après. La proximité seule ne prouve pas de lien.',
      'Altri sismi nei dati caricati entro 100 km e 24 ore prima o dopo. La vicinanza non dimostra un legame.'
    ],
    before: ['之前', 'Before', 'Antes', 'Avant', 'Prima'],
    after: ['之后', 'After', 'Después', 'Après', 'Dopo']
  };
  function translator(lang) {
    const index = ['zh', 'en', 'es', 'fr', 'it'].indexOf(lang);
    return key => labels[key][index] || labels[key][1];
  }
  function escape(value) {
    return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }
  function countries(event) {
    const items = event.status?.affectedcountries;
    const names = Array.isArray(items) ? items.map(item => item?.countryname).filter(Boolean) : [];
    return new Set(names.length ? names : String(event.country || '').split(',').map(s => s.trim()).filter(Boolean));
  }
  function timestamp(event) {
    return event.kind === 'quake' ? event.time : root.GdacsStatus.reportTime(event.status);
  }
  function priority(event) {
    return event.kind === 'quake' ? event.mag >= 4.5 : ['orange', 'red'].includes(event.alert);
  }
  function id(event) {
    return event.kind + ':' + event.id;
  }
  function reportText(event, t) {
    const location = event.kind === 'quake' ? 'M' + event.mag.toFixed(1) + ' · ' + event.place :
      ['GDACS', event.type, event.alert, event.country || event.name].filter(Boolean).join(' · ');
    const time = timestamp(event);
    const date = time ? new Date(time).toISOString().slice(5, 16).replace('T', ' ') + ' UTC' : '';
    return [priority(event) && t('focus'), date, location].filter(Boolean).join('   ·   ');
  }

  // Keep the explicit audio choice across redraws, then release it on fullscreen exit.
  let audio;
  let mountedHost;
  let seen;
  let paused;
  function stopAudio() {
    audio?.close().catch(() => {});
    audio = null;
    seen = null;
  }
  function chime(context) {
    if (context.state !== 'running') return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(.08, now + .01);
    gain.gain.exponentialRampToValueAtTime(.0001, now + .32);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + .33);
  }

  function mount(host, { quakes, gdacs, lang, onSelect, live, stale, quakeAvailable, gdacsAvailable }) {
    if (!host) return () => {};
    mountedHost = host;
    const t = translator(lang);
    const reports = [...quakes, ...gdacs].sort((a, b) =>
      Number(priority(b)) - Number(priority(a)) || timestamp(b) - timestamp(a));
    const regionCounts = new Map();
    for (const event of gdacs) {
      for (const country of countries(event)) regionCounts.set(country, (regionCounts.get(country) || 0) + 1);
    }
    const regions = [...regionCounts].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const regionText = regions.map(([name, n]) => escape(name) + ' <b>' + n + '</b>').join(' · ');
    const status = live ? (stale ? 'stale' : 'live') : 'history';
    const button = (key, symbol) => '<button type="button" data-watch="' + key + '" aria-label="' + t(key) + '" title="' +
      t(key) + '">' + symbol + '</button>';
    host.innerHTML = '<div class="watch-head"><strong data-status="' + status + '">' + t(status) + '</strong>' +
      '<span class="watch-counts">' + t('earthquakes') + ' <b>' + (quakeAvailable ? quakes.length : '—') + '</b> · GDACS <b>' + (gdacsAvailable ? gdacs.length : '—') + '</b></span>' +
      (regionText ? '<span class="watch-regions" title="' + t('regions') + '">' + t('regions') + ' · ' + regionText + '</span>' : '') +
      '<span class="watch-clocks"></span></div>' +
      '<div class="watch-reports">' +
      (reports.length ? '<button type="button" class="watch-report"></button>' : '<span class="watch-report">' + t('noData') + '</span>') +
      (reports.length > 1 ? button('previous', '‹') + button('pause', 'Ⅱ') + button('next', '›') : '') +
      (live ? button('sound', '♪') : '') + '</div>';
    const clock = host.querySelector('.watch-clocks');
    const current = host.querySelector('.watch-report');
    const sound = host.querySelector('[data-watch=sound]');
    const toggle = host.querySelector('[data-watch=pause]');
    const localTime = new Intl.DateTimeFormat(lang, {hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'});
    let index = 0;
    let lastChange = Date.now();
    if (paused == null) paused = root.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.classList.contains('reduce-motion');

    function display() {
      if (!reports.length) return;
      current.textContent = reportText(reports[index], t);
      current.title = current.textContent;
      current.dataset.priority = String(priority(reports[index]));
      if (toggle) {
        toggle.textContent = paused ? '▷' : 'Ⅱ';
        toggle.title = t(paused ? 'play' : 'pause');
        toggle.setAttribute('aria-label', toggle.title);
      }
      lastChange = Date.now();
    }
    function updateClock() {
      if (document.hidden) return;
      const now = new Date();
      clock.textContent = 'UTC ' + now.toISOString().slice(11,19) + ' · ' + t('local') + ' ' + localTime.format(now);
      if (reports.length > 1 && !paused && Date.now() - lastChange >= 9000 &&
          !current.matches(':hover, :focus')) {
        index = (index + 1) % reports.length;
        display();
      }
    }

    if (audio && live && !stale) {
      const additions = reports.some(event => !seen.has(id(event)) && timestamp(event) > seen.since);
      if (additions && !document.hidden) chime(audio);
      reports.forEach(event => seen.add(id(event)));
    }
    if (sound) {
      sound.setAttribute('aria-pressed', String(Boolean(audio)));
      sound.disabled = Boolean(stale && !audio);
    }
    async function handleClick(event) {
      const action = event.target.closest('button');
      if (!action) return;
      if (action === current) {
        const selected = reports[index];
        onSelect(selected.kind, selected.id);
        return;
      }
      if (action === sound) {
        if (audio) stopAudio();
        else {
          try {
            audio = new (root.AudioContext || root.webkitAudioContext)();
            seen = new Set(reports.map(id));
            seen.since = Date.now();
            await audio.resume();
          } catch {
            stopAudio();
            sound.textContent = t('unavailable');
            sound.disabled = true;
          }
        }
        sound.setAttribute('aria-pressed', String(Boolean(audio)));
        return;
      }
      if (action === toggle) paused = !paused;
      else {
        paused = true;
        index = (index + (action.dataset.watch === 'next' ? 1 : -1) + reports.length) % reports.length;
      }
      display();
    }
    display();
    updateClock();
    const timer = root.setInterval(updateClock, 1000);
    host.addEventListener('click', handleClick);
    return function dispose() {
      root.clearInterval(timer);
      host.removeEventListener('click', handleClick);
      queueMicrotask(() => {
        if (mountedHost !== host) return;
        mountedHost = null;
        paused = undefined;
        stopAudio();
      });
    };
  }

  function detail(event, kind, {quakes, lang}) {
    const t = translator(lang);
    const date = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
    const times = kind === 'quake' ? [['occurred', event.time], ['updated', Number.isFinite(event.updated) ? event.updated : root.GdacsStatus.time(event.updated)]] :
      [['start', event.from], ['end', event.to], ['updated', event.modified], ['verified', event.status?._verifiedAt]]
        .map(([name, value]) => [name, root.GdacsStatus.time(value)]);
    const timeline = times.filter(([, time]) => Number.isFinite(time)).sort((a, b) => a[1] - b[1])
      .map(([label, time]) => '<li><span>' + t(label) + '</span><time datetime="' + new Date(time).toISOString() + '">' +
        escape(date.format(time)) + '</time></li>').join('');
    const areas = kind === 'gdacs' ? [...countries(event)] : [];
    const areaNames = areas.length ? '<p><b>' + t('countries') + '</b> · ' + escape(areas.join(', ')) + '</p>' : '';
    let html = timeline || areaNames ? '<details class="watch-details"><summary>' + t('timeline') +
      ' · UTC</summary><ol>' + timeline + '</ol>' + areaNames + '</details>' : '';
    if (kind !== 'quake') return html;
    const nearby = quakes.filter(row => row.id !== event.id && Math.abs(row.time - event.time) <= 86400000)
      .map(row => ({row, km: root.NDSavedPlaces.distanceKm(event.lat, event.lon, row.lat, row.lon)}))
      .filter(item => item.km <= 100).sort((a, b) => a.row.time - b.row.time);
    const before = nearby.filter(item => item.row.time < event.time).length;
    const after = nearby.filter(item => item.row.time > event.time).length;
    const rows = nearby.map(({row,km}) => '<li><button type="button" data-quake="' + escape(row.id) +
      '">' + escape(date.format(row.time)) + ' UTC · M' + row.mag.toFixed(1) + ' · ' + km.toFixed(1) + ' km</button></li>').join('');
    return html + '<details class="watch-details"><summary>' + t('sequence') + ' · ' + nearby.length + '</summary>' +
      '<p>' + t('context') + '</p>' + (rows ? '<b>' + t('before') + ' ' + before + ' · ' + t('after') + ' ' + after +
      '</b><ol>' + rows + '</ol>' : '') + '</details>';
  }
  root.NDHazardMonitor = { mount, detail };
})(window);
