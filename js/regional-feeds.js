/* Additive official regional feeds viewer (Europe MeteoAlarm & Japan JMA) in 6 languages.
 * Never displays "No alerts" when checkedAt is missing or overdue. */
(function (root) {
  'use strict';

  const LANGS = ['zh', 'en', 'es', 'fr', 'it', 'ja'];
  const MAX_FRESH_MS = 2 * 3600000;
  const portals = { europe: 'https://meteoalarm.org/', japan: 'https://www.jma.go.jp/' };
  const COPY = {
    building: ['建设中', 'Under Construction', 'En construcción', 'En construction', 'In costruzione', '準備中'],
    guidance: ['请前往官方平台查看最新信息。', 'Check the official portal for the latest information.', 'Consulta el portal oficial para ver la información más reciente.', 'Consultez le portail officiel pour les dernières informations.', 'Consulta il portale ufficiale per gli ultimi aggiornamenti.', '最新情報は公式サイトでご確認ください。'],
    title: ['区域官方预警（欧洲 · 日本）', 'Regional official warnings (Europe · Japan)', 'Alertas oficiales regionales (Europa · Japón)', 'Alertes officielles régionales (Europe · Japon)', 'Allerte ufficiali regionali (Europa · Giappone)', '地域の公式警報（ヨーロッパ・日本）'],
    europe: ['欧洲 MeteoAlarm', 'Europe · MeteoAlarm', 'Europa · MeteoAlarm', 'Europe · MeteoAlarm', 'Europa · MeteoAlarm', 'ヨーロッパ · MeteoAlarm'],
    japan: ['日本气象厅 JMA', 'Japan · JMA', 'Japón · JMA', 'Japon · JMA', 'Giappone · JMA', '日本 · 気象庁（JMA）'],
    europeSub: ['30+ 欧洲国家官方气象预警', 'Official warnings across 30+ European agencies', 'Avisos oficiales de más de 30 países europeos', 'Alertes officielles de plus de 30 pays européens', 'Allerte ufficiali di oltre 30 paesi europei', 'ヨーロッパ30か国以上の公式気象警報'],
    japanSub: ['地震烈度与海啸官方信息', 'Official seismic & tsunami advisories', 'Avisos sísmicos y de tsunami oficiales', 'Bulletins sismiques et tsunamis officiels', 'Bollettini sismici e tsunami ufficiali', '地震情報・津波注意報などの公式情報'],
    awaiting: ['等待首次定时采集', 'Awaiting first scheduled check', 'Esperando la primera consulta', 'En attente du premier relevé', 'In attesa del primo controllo', '初回の定期取得待ち'],
    outdated: ['数据已延迟', 'Outdated', 'Desactualizado', 'Obsolète', 'Non aggiornato', '更新遅延'],
    current: ['已更新', 'Current', 'Actual', 'À jour', 'Aggiornato', '最新'],
    unavailable: ['暂不可用', 'Unavailable', 'No disponible', 'Indisponible', 'Non disponibile', '利用不可'],
    emptyFresh: ['上次核查时无有效预警', 'No active alerts at last check', 'Sin alertas activas en el último control', 'Aucune alerte active au dernier contrôle', 'Nessuna allerta attiva all’ultimo controllo', '最終確認時点では有効な警報なし'],
    openAll: ['查看区域详情', 'View regional feed', 'Ver fuente regional', 'Voir le flux régional', 'Apri feed regionale', '地域フィードを見る'],
    officialSite: ['官方入口', 'Official portal', 'Portal oficial', 'Portail officiel', 'Portale ufficiale', '公式ポータル'],
    lastCheck: ['最近核查', 'Last checked', 'Última consulta', 'Dernier contrôle', 'Ultimo controllo', '最終確認'],
    backHome: ['返回首页', 'Back to home', 'Volver al inicio', 'Retour à l’accueil', 'Torna alla home', 'ホームに戻る'],
    alertsCount: ['条记录', 'alerts', 'alertas', 'alertes', 'allerte', '件']
  };

  function t(key, lang = 'en') {
    const row = COPY[key];
    return row ? (row[Math.max(0, LANGS.indexOf(lang))] || row[1]) : key;
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }
  function feedState(data, now = Date.now()) {
    if (!data || typeof data !== 'object') return 'unavailable';
    if (!data.checkedAt) return 'awaiting';
    if (!Array.isArray(data.alerts) || data.alerts.some(a => !a || typeof a !== 'object')) return 'unavailable';
    const ms = Date.parse(data.checkedAt);
    if (!Number.isFinite(ms) || ms > now + 300000) return 'unavailable';
    return now - ms <= MAX_FRESH_MS ? 'current' : 'outdated';
  }
  function loadJson(path) {
    return fetch(path, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  }
  function fmt(val, lang) {
    const ms = Date.parse(val || '');
    if (!Number.isFinite(ms)) return '—';
    try {
      return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : lang, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(ms);
    } catch (_) { return new Date(ms).toISOString(); }
  }

  function constructionSign(lang) {
    return '<span class="regional-building"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><rect x="2" y="6" width="20" height="9" rx="1"/><path d="M5 15v6m14-6v6M3 12l6-6m-1 9 9-9m-1 9 6-6"/></svg>' +
      esc(t('building', lang)) + '</span>';
  }

  function homeRowHtml(lang = 'en') {
    return '<section class="regional-monitor-row" data-regional-home aria-label="' + esc(t('title', lang)) + '">' +
      '<a class="regional-feed-card" href="#/regional?region=europe" data-regional-card="europe">' +
        constructionSign(lang) +
        '<div class="regional-feed-card-top"><strong>' + esc(t('europe', lang)) + '</strong><span class="hm-status" data-reg-status="europe">' + esc(t('awaiting', lang)) + '</span></div>' +
        '<div class="regional-feed-card-meta">' + esc(t('europeSub', lang)) + ' · <span data-reg-count="europe">—</span></div>' +
      '</a>' +
      '<a class="regional-feed-card" href="#/regional?region=japan" data-regional-card="japan">' +
        constructionSign(lang) +
        '<div class="regional-feed-card-top"><strong>' + esc(t('japan', lang)) + '</strong><span class="hm-status" data-reg-status="japan">' + esc(t('awaiting', lang)) + '</span></div>' +
        '<div class="regional-feed-card-meta">' + esc(t('japanSub', lang)) + ' · <span data-reg-count="japan">—</span></div>' +
      '</a>' +
    '</section>';
  }

  function hydrateHome(lang = 'en') {
    const host = typeof document !== 'undefined' ? document.querySelector('[data-regional-home]') : null;
    if (!host) return;
    for (const key of Object.keys(portals)) {
      loadJson('public-data/' + key + '-alerts.json').then(data => {
        if (!host.isConnected) return;
        const st = feedState(data);
        host.querySelector('[data-reg-status="' + key + '"]').textContent = t(st, lang);
        host.querySelector('[data-reg-count="' + key + '"]').textContent =
          st === 'current' || (st === 'outdated' && data.alerts.length) ?
            data.alerts.length + ' ' + t('alertsCount', lang) : '—';
      });
    }
  }

  function render(el, query = {}, lang = 'en') {
    let activeRegion = query.region === 'japan' ? 'japan' : 'europe';
    el.innerHTML = '<section class="section"><div class="container">' +
      '<a class="back-link" href="#/home">← ' + esc(t('backHome', lang)) + '</a>' +
      '<div class="section-head"><h1>' + esc(t('title', lang)) + '</h1></div>' +
      '<div class="regional-tabs">' +
        '<button type="button" class="urgent-filter-chip" data-reg-tab="europe" aria-pressed="' + (activeRegion === 'europe') + '">' + esc(t('europe', lang)) + '</button>' +
        '<button type="button" class="urgent-filter-chip" data-reg-tab="japan" aria-pressed="' + (activeRegion === 'japan') + '">' + esc(t('japan', lang)) + '</button>' +
      '</div>' +
      '<aside class="regional-notice">' + constructionSign(lang) + '<span>' + esc(t('guidance', lang)) + '</span>' +
        '<a data-reg-portal target="_blank" rel="noopener noreferrer">' + esc(t('officialSite', lang)) + ' ↗</a></aside>' +
      '<p class="global-meta" data-reg-meta role="status">…</p>' +
      '<div class="regional-alert-list" data-reg-list></div>' +
    '</div></section>';

    const tabs = el.querySelector('.regional-tabs');
    const meta = el.querySelector('[data-reg-meta]');
    const listEl = el.querySelector('[data-reg-list]');
    const portal = el.querySelector('[data-reg-portal]');
    let sequence = 0;
    async function paint() {
      const request = ++sequence;
      const key = activeRegion;
      tabs.querySelectorAll('[data-reg-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.regTab === key)));
      portal.href = portals[key];
      portal.textContent = (key === 'japan' ? 'JMA' : 'MeteoAlarm') + ' · ' + t('officialSite', lang) + ' ↗';
      listEl.replaceChildren();
      meta.textContent = '…';
      const data = await loadJson('public-data/' + key + '-alerts.json');
      if (!tabs.isConnected || request !== sequence) return;
      const st = feedState(data);
      const checked = st === 'current' || st === 'outdated';
      const alerts = checked ? data.alerts : [];
      meta.innerHTML = '<strong>' + esc(t(st, lang)) + '</strong> · ' +
        esc(t('lastCheck', lang)) + ' · ' + esc(checked ? fmt(data.checkedAt, lang) : '—');
      if (!checked) return;
      if (!alerts.length) {
        listEl.innerHTML = '<div class="state-box">' + esc(st === 'current' ? t('emptyFresh', lang) : t(st, lang)) + '</div>';
        return;
      }
      const intel = root.NDAlertIntel;
      listEl.innerHTML = alerts.map(a =>
        '<article class="regional-alert-card">' +
          '<div class="regional-feed-card-top"><strong>' + esc(a.headline || a.event) + '</strong>' +
            '<span class="cap-chip" data-cap-tone="' + (a.severity === 'extreme' ? 'urgent' : a.severity === 'severe' ? 'warn' : 'info') + '">' + esc(a.severity || 'info') + '</span></div>' +
          '<div class="regional-feed-card-meta">' + esc([a.country, a.area, a.effective ? fmt(a.effective, lang) : ''].filter(Boolean).join(' · ')) + '</div>' +
          (intel ? intel.capBadgesHtml(a, lang) : '') +
          (intel && a.expires ? '<div>' + intel.countdownHtml(Date.parse(a.expires), lang) + '</div>' : '') +
          (a.description ? '<p style="margin:0;font-size:.86rem;color:var(--text-mid)">' + esc(a.description) + '</p>' : '') +
          (intel ? intel.actionBarHtml({
            source: data.source, title: a.headline || a.event, severity: a.severity,
            location: [a.country, a.area].filter(Boolean).join(', '), issued: a.effective, expires: a.expires,
            instruction: a.description, url: a.url
          }, lang) : '') +
          (intel ? intel.localRescuePlaceholder(activeRegion === 'japan' ? 'Japan' : (a.country || 'Europe'), lang, '#/guide') : '') +
          (a.url ? '<a href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t('officialSite', lang)) + ' ↗</a>' : '') +
        '</article>'
      ).join('');
    }
    tabs.addEventListener('click', event => {
      const btn = event.target.closest('[data-reg-tab]');
      if (btn && Object.hasOwn(portals, btn.dataset.regTab)) {
        activeRegion = btn.dataset.regTab;
        history.replaceState(history.state, '', '#/regional?region=' + activeRegion);
        paint();
      }
    });
    paint();
  }

  const api = { t, feedState, homeRowHtml, hydrateHome, render };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDRegionalFeeds = api;
})(typeof window === 'object' ? window : globalThis);
