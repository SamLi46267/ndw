/* Additive official regional feeds viewer (Europe MeteoAlarm & Japan JMA) in 6 languages.
 * Never displays "No alerts" when checkedAt is missing or overdue. */
(function (root) {
  'use strict';

  const jma = root.NDJma || (typeof require === 'function' && require('./jma.js'));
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
    japanSub: ['地震报告与海啸信息', 'Earthquake reports and tsunami information', 'Informes sísmicos e información sobre tsunamis', 'Bulletins sismiques et informations sur les tsunamis', 'Rapporti sismici e informazioni sugli tsunami', '地震・津波情報'],
    partial: ['数据不完整', 'Partial coverage', 'Cobertura parcial', 'Couverture partielle', 'Copertura parziale', '一部のデータのみ'],
    confirmed: ['已确认生效的警报和注意报', 'Confirmed active warnings and advisories', 'Alertas y avisos vigentes confirmados', 'Alertes et avis en vigueur confirmés', 'Allerte e avvisi attivi confermati', '発表中と確認できた警報・注意報'],
    scope: [
      '仅涵盖地震和海啸信息。破折号表示无法确认当前警报情况，请查看日本气象厅官网。',
      'Earthquakes and tsunamis only. A dash means we cannot confirm the current warning status. Check JMA for updates.',
      'Solo sismos y tsunamis. Un guion indica que no podemos confirmar el estado de las alertas. Consulta la JMA.',
      'Séismes et tsunamis uniquement. Un tiret indique que le statut des alertes reste à confirmer. Consultez la JMA.',
      'Solo terremoti e tsunami. Un trattino indica che lo stato delle allerte non è confermato. Consulta la JMA.',
      '地震・津波情報のみを掲載しています。「—」は警報・注意報の発表状況を確認できないことを示します。最新情報は気象庁でご確認ください。'
    ],
    observation: ['地震观测报告', 'Earthquake reports', 'Informes sísmicos', 'Bulletins sismiques', 'Rapporti sismici', '地震観測情報'],
    forecast: ['海啸预报', 'Tsunami forecasts', 'Pronósticos de tsunami', 'Prévisions de tsunami', 'Previsioni di tsunami', '津波予報'],
    unknown: ['状态未确认', 'Status unconfirmed', 'Estado sin confirmar', 'Statut à confirmer', 'Stato da confermare', '状況未確認'],
    cancelled: ['已解除或撤销', 'Lifted or cancelled', 'Retirados o cancelados', 'Levés ou annulés', 'Revocati o annullati', '解除・取消'],
    expired: ['已失效', 'Expired', 'Caducados', 'Expirés', 'Scaduti', '有効期限切れ'],
    major: ['大海啸警报', 'Major tsunami warning', 'Alerta de gran tsunami', 'Alerte au tsunami majeur', 'Allerta per grande tsunami', '大津波警報'],
    warning: ['海啸警报', 'Tsunami warning', 'Alerta de tsunami', 'Alerte au tsunami', 'Allerta tsunami', '津波警報'],
    advisory: ['海啸注意报', 'Tsunami advisory', 'Aviso de tsunami', 'Avis de tsunami', 'Avviso di tsunami', '津波注意報'],
    issued: ['发布', 'Issued', 'Emisión', 'Émission', 'Emissione', '発表'],
    eventTime: ['发生时间', 'Event time', 'Hora del evento', 'Heure du séisme', 'Ora del sisma', '発生時刻'],
    effective: ['生效', 'Effective', 'En vigor', 'En vigueur', 'In vigore', '発効'],
    expires: ['到期', 'Expires', 'Vencimiento', 'Échéance', 'Scadenza', '有効期限'],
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
        '<div class="regional-feed-card-meta" data-jma-check hidden></div>' +
      '</a>' +
    '</section>';
  }

  // Reclassify the loaded snapshot locally on expiry or staleness. Never poll JMA.
  function watchJapan(data, connected, update) {
    let timer, signature;
    function tick() {
      clearTimeout(timer);
      if (!connected()) {
        document.removeEventListener('visibilitychange', tick);
        return;
      }
      const now = Date.now();
      const state = feedState(data, now);
      const view = jma && (state === 'current' || state === 'outdated')
        ? jma.view(data, now)
        : { state: state === 'awaiting' ? state : 'unavailable', alerts: [], reports: [] };
      const next = JSON.stringify([view.state, view.alerts.map(a => a.id), view.reports.map(a => [a.id, a.category])]);
      if (signature !== next) {
        update(view);
        signature = next;
      }
      if (view.state === 'current' || view.state === 'partial') {
        const nextCheck = Math.min(now + 30000, Date.parse(data.checkedAt) + MAX_FRESH_MS + 1);
        const deadline = view.alerts.reduce((ms, alert) => Math.min(ms, Date.parse(alert.expires)), nextCheck);
        timer = setTimeout(tick, Math.max(1, deadline - now));
      } else {
        document.removeEventListener('visibilitychange', tick);
      }
    }
    document.addEventListener('visibilitychange', tick);
    tick();
  }

  function jmaCard(a, active, lang) {
    const intel = root.NDAlertIntel;
    const url = jma.links[a.kind] || portals.japan;
    const stamp = (label, value) => value ? '<span>' + esc(t(label, lang)) +
      ' <time datetime="' + esc(value) + '">' + esc(fmt(value, lang)) + '</time></span>' : '';
    return '<article class="regional-alert-card jma-card">' +
      '<div class="regional-feed-card-top"><strong>' + esc(a.headline || a.event || a.area) + '</strong>' +
        (active ? '<span class="cap-chip" data-cap-tone="' + (a.level === 'advisory' ? 'warn' : 'urgent') + '">' + esc(t(a.level, lang)) + '</span>' : '') +
      '</div>' +
      (a.area && !(a.headline || '').includes(a.area) ? '<span>' + esc(a.area) + '</span>' : '') +
      '<div class="regional-feed-card-meta">' +
        stamp('issued', a.issued) +
        (a.issued === a.effective ? '' : stamp(a.kind === 'earthquake' ? 'eventTime' : a.issued ? 'effective' : 'issued', a.effective)) +
        stamp('expires', a.expires) +
      '</div>' +
      (a.description ? '<p>' + esc(a.description) + '</p>' : '') +
      (active && intel ? intel.actionBarHtml({
        source:'JMA', title:a.headline || a.event, severity:t(a.level, lang), location:a.area,
        issued:a.issued || a.effective, expires:a.expires, instruction:a.description, url
      }, lang) + intel.localRescuePlaceholder('Japan', lang, '#/guide') : '') +
      '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">JMA · ' + esc(t('officialSite', lang)) + ' ↗</a>' +
    '</article>';
  }

  function renderJapan(data, view, meta, list, lang) {
    const { state, alerts, reports } = view;
    meta.textContent = t(state, lang) + ' · ' + t('lastCheck', lang) + ' · ' +
      (state === 'unavailable' ? '—' : fmt(data?.checkedAt, lang));
    if (state === 'awaiting') return;
    const expanded = new Set(Array.from(list.querySelectorAll('details[open]'), d => d.dataset.jmaGroup));
    list.innerHTML = '<section class="jma-active">' +
      '<h2>' + esc(t('confirmed', lang)) + ' · ' + (alerts.length || '—') + '</h2>' +
      '<p>' + esc(t('scope', lang)) + '</p>' +
      alerts.map(a => jmaCard(a, true, lang)).join('') + '</section>' +
      ['unknown', 'forecast', 'observation', 'cancelled', 'expired'].map(group => {
        const rows = reports.filter(a => a.category === group);
        if (!rows.length) return '';
        return '<details data-jma-group="' + group + '"' + (expanded.has(group) ? ' open' : '') + '>' +
          '<summary>' + esc(t(group, lang)) + ' · ' + rows.length + '</summary>' +
          rows.map(a => jmaCard(a, false, lang)).join('') + '</details>';
      }).join('');
  }

  function hydrateHome(lang = 'en') {
    const host = typeof document !== 'undefined' ? document.querySelector('[data-regional-home]') : null;
    if (!host) return;
    for (const key of Object.keys(portals)) {
      loadJson('public-data/' + key + '-alerts.json').then(data => {
        if (!host.isConnected) return;
        if (key === 'japan') {
          watchJapan(data, () => host.isConnected, ({state, alerts}) => {
            const checked = host.querySelector('[data-jma-check]');
            checked.hidden = state === 'unavailable' || state === 'awaiting';
            if (!checked.hidden) checked.textContent = t('lastCheck', lang) + ' · ' + fmt(data.checkedAt, lang);
            host.querySelector('[data-reg-status="japan"]').textContent = t(state, lang);
            host.querySelector('[data-reg-count="japan"]').textContent = alerts.length
              ? t('confirmed', lang) + ' · ' + alerts.length : '—';
          });
          return;
        }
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
      if (key === 'japan') {
        watchJapan(data, () => tabs.isConnected && request === sequence,
          view => renderJapan(data, view, meta, listEl, lang));
        return;
      }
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
