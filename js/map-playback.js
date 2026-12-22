// A frame contains records dated to one UTC day. Missing days have no frame.
(function (root) {
  'use strict';
  const phrases = {
    en: ['Play', 'Pause', 'Back', 'All dates', 'Playback speed', 'Earthquake times and GDACS report dates · UTC · Gaps skipped'],
    zh: ['播放', '暂停', '后退', '全部日期', '播放速度', '地震发生时间和 GDACS 报告日期 · UTC · 跳过无记录日期'],
    es: ['Reproducir', 'Pausa', 'Atrás', 'Todas las fechas', 'Velocidad', 'Sismos e informes GDACS · UTC · Se omiten días sin registros'],
    fr: ['Lecture', 'Pause', 'Retour', 'Toutes les dates', 'Vitesse', 'Séismes et rapports GDACS · UTC · Jours sans données omis'],
    it: ['Riproduci', 'Pausa', 'Indietro', 'Tutte le date', 'Velocità', 'Terremoti e rapporti GDACS · UTC · Giorni senza dati saltati'],
    ja: ['再生', '一時停止', '戻る', '全期間', '再生速度', '地震発生時刻と GDACS 報告日 · UTC · 記録のない日はスキップ']
  };

  function frames(quakes, gdacs, start, end) {
    const groups = new Map();
    for (const row of [...quakes, ...gdacs]) {
      const time = row.kind === 'quake' ? row.time : root.GdacsStatus.reportTime(row.status);
      if (!Number.isFinite(time) || time < start || time > end) continue;
      const date = new Date(time).toISOString().slice(0, 10);
      if (!groups.has(date)) groups.set(date, { date, quakes: [], gdacs: [] });
      groups.get(date)[row.kind === 'quake' ? 'quakes' : 'gdacs'].push(row);
    }
    return Array.from(groups.values()).sort((a, b) => a.date.localeCompare(b.date));
  }

  function mount(host, days, date, lang, show) {
    const [play, pause, back, all, speed, title] = phrases[lang] || phrases.en;
    let index = days.findIndex(day => day.date === date);
    let timer;
    const peak = Math.max(...days.map(day => day.quakes.length + day.gdacs.length));
    host.innerHTML = '<div class="playback-header"><strong></strong><span>' + title + '</span></div>' +
      '<div class="playback-bars"></div><div class="playback-controls">' +
      '<button type="button" data-back>↤ ' + back + '</button><button type="button" data-play></button>' +
      '<select aria-label="' + speed + '"><option>0.5×</option><option selected>1×</option><option>2×</option><option>4×</option></select>' +
      '<button type="button" data-all>' + all + '</button></div>';
    const bars = host.querySelector('.playback-bars');
    const toggle = host.querySelector('[data-play]');
    const rate = host.querySelector('select');
    for (const [i, day] of days.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      day.caption = day.date + ' · USGS ' + (day.quakes.length || '—') + ' · GDACS ' + (day.gdacs.length || '—');
      button.title = day.caption;
      button.setAttribute('aria-label', day.caption);
      for (const series of [day.quakes, day.gdacs]) {
        const bar = document.createElement('span');
        bar.style.height = series.length / peak * 100 + '%';
        button.append(bar);
      }
      button.onclick = () => { stop(); seek(i); };
      bars.append(button);
    }
    function update() {
      host.querySelector('strong').textContent = days[index]?.caption || all;
      toggle.textContent = timer ? 'Ⅱ ' + pause : '▶ ' + play;
      host.querySelector('[data-back]').disabled = index === 0;
      Array.from(bars.children).forEach((element, i) => element.setAttribute('aria-pressed', String(i === index)));
    }
    function seek(i) {
      index = i;
      update();
      show(days[index] || null);
    }
    function stop() {
      clearTimeout(timer);
      timer = null;
      update();
    }
    function advance() {
      if (document.hidden || !host.isConnected) return stop();
      const next = (index + 1) % days.length;
      if (next === days.length - 1) stop();
      else timer = setTimeout(advance, 1400 / parseFloat(rate.value));
      seek(next);
    }
    toggle.onclick = () => timer ? stop() : advance();
    host.querySelector('[data-back]').onclick = () => { stop(); seek(index < 0 ? days.length - 1 : index - 1); };
    host.querySelector('[data-all]').onclick = () => { stop(); seek(-1); };
    update();
    return () => clearTimeout(timer);
  }
  root.NDMapPlayback = { frames, mount };
})(window);
