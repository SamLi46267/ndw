/* Pure 5-language alert intelligence helpers: CAP 1.2 badges, live expiry countdowns,
 * earthquake MMI/tsunami impact banners, formatted share briefs, contextual rescue lookup,
 * and chronological revision timelines. */
(function (root) {
  'use strict';

  const LANGS = ['zh', 'en', 'es', 'fr', 'it', 'ja'];
  const COPY = {
    urgency: ['紧迫度', 'Urgency', 'Urgencia', 'Urgence', 'Urgenza', '緊急度'],
    certainty: ['确定性', 'Certainty', 'Certeza', 'Certitude', 'Certezza', '確実性'],
    response: ['建议行动', 'Action', 'Acción', 'Action', 'Azione', '推奨行動'],
    immediate: ['立即', 'Immediate', 'Inmediata', 'Immédiate', 'Immediata', '直ちに'],
    expected: ['预计', 'Expected', 'Prevista', 'Attendue', 'Prevista', '予想'],
    future: ['未来', 'Future', 'Futura', 'Future', 'Futura', '今後'],
    past: ['已过', 'Past', 'Pasada', 'Passée', 'Passata', '経過'],
    observed: ['已观测', 'Observed', 'Observada', 'Observée', 'Osservata', '観測済み'],
    likely: ['很可能', 'Likely', 'Probable', 'Probable', 'Probabile', '可能性高'],
    possible: ['可能', 'Possible', 'Posible', 'Possible', 'Possibile', '可能性あり'],
    evacuate: ['疏散撤离', 'Evacuate', 'Evacuar', 'Évacuer', 'Evacuare', '避難'],
    shelter: ['就地避险', 'Shelter', 'Refugiarse', 'Se mettre à l’abri', 'Ripararsi', '屋内退避'],
    prepare: ['提前准备', 'Prepare', 'Prepararse', 'Se préparer', 'Prepararsi', '準備'],
    avoid: ['远离区域', 'Avoid area', 'Evitar la zona', 'Éviter la zone', 'Evitare la zona', '区域回避'],
    monitor: ['持续关注', 'Monitor', 'Vigilar', 'Surveiller', 'Monitorare', '注視'],
    execute: ['执行应急措施', 'Take action', 'Actuar', 'Agir', 'Agire', '行動'],
    expiresIn: ['距失效还有 {t}', 'Expires in {t}', 'Vence en {t}', 'Expire dans {t}', 'Scade tra {t}', '失効まで {t}'],
    expired: ['已失效', 'Expired', 'Vencido', 'Expiré', 'Scaduto', '失効済み'],
    days: ['天', 'd', 'd', 'j', 'g', '日'],
    hours: ['小时', 'h', 'h', 'h', 'h', '時間'],
    mins: ['分钟', 'm', 'm', 'min', 'm', '分'],
    copyBrief: ['复制预警摘要', 'Copy alert brief', 'Copiar resumen', 'Copier le résumé', 'Copia riepilogo', '警報要約をコピー'],
    briefCopied: ['已复制预警摘要', 'Alert brief copied', 'Resumen copiado', 'Résumé copié', 'Riepilogo copiato', '警報要約をコピーしました'],
    readAloud: ['朗读预警', 'Read aloud', 'Leer en voz alta', 'Lire à voix haute', 'Leggi ad alta voce', '音声で読み上げ'],
    stopReading: ['停止朗读', 'Stop reading', 'Detener lectura', 'Arrêter la lecture', 'Interrompi lettura', '読み上げ停止'],
    audioUnavailable: ['当前浏览器不支持朗读', 'Read aloud is unavailable in this browser', 'La lectura no está disponible', 'Lecture vocale indisponible', 'Lettura vocale non disponibile', 'このブラウザでは音声読み上げを利用できません'],
    majorOnly: ['仅看严重/紧急', 'Major / Urgent only', 'Solo graves/urgentes', 'Graves/urgents seuls', 'Solo gravi/urgenti', '重大・緊急のみ'],
    localRescue: ['当地核验救援与应急入口', 'Local verified rescue & safety links', 'Rescate local verificado y seguridad', 'Secours locaux vérifiés et sécurité', 'Soccorso locale verificato e sicurezza', '地域の確認済み救助・防災リンク'],
    openDirectory: ['查看完整救援名录', 'Open full rescue directory', 'Ver directorio completo', 'Voir tout l’annuaire', 'Apri elenco completo', '救助ディレクトリ全体を見る'],
    openGuide: ['查看离线防御指南', 'Open offline safety guide', 'Ver guía sin conexión', 'Guide hors ligne', 'Guida offline', 'オフライン防災ガイドを見る'],
    noLocalMatch: ['当前名录暂未收录该地区直属队伍，请使用官方应急电话或查看完整名录。', 'No direct regional team listed yet; use official emergency numbers or open the full directory.', 'No hay equipo directo registrado aún; usa emergencias oficiales o el directorio.', 'Aucune équipe locale enregistrée ; appelez les urgences ou consultez l’annuaire.', 'Nessuna squadra locale in elenco; usa i numeri di emergenza o l’elenco completo.', '該当地域の直接登録団体は未掲載です。公式の緊急電話番号または全体ディレクトリをご利用ください。'],
    feltReports: ['有感报告', 'Felt reports', 'Informes percibidos', 'Ressentis signalés', 'Segnalazioni avvertite', '体感報告'],
    intensityLabel: ['烈度参考', 'Shaking', 'Intensidad', 'Intensité', 'Intensità', '揺れの参考'],
    tsunamiTitle: ['海啸关注提示：地震数据已标记海啸标志', 'Tsunami flag set on this earthquake report', 'Indicador de tsunami activado en este sismo', 'Indicateur de tsunami activé pour ce séisme', 'Indicatore tsunami attivo per questo sisma', '津波フラグあり：この地震報告に津波指標が設定されています'],
    tsunamiNote: ['请立即核查官方海啸预警中心发布，切勿仅凭此标记判断是否安全。', 'Check official tsunami warning centers immediately. Do not treat this flag alone as an all-clear or confirmed warning.', 'Consulta de inmediato los centros oficiales de alerta de tsunami.', 'Vérifiez immédiatement les centres officiels d’alerte aux tsunamis.', 'Verifica subito i centri ufficiali di allerta tsunami.', '直ちに公式の津波警報センターを確認してください。この表示だけで安全や確定警報を判断しないでください。'],
    severity: ['级别', 'Severity', 'Gravedad', 'Gravité', 'Gravità', '深刻度'],
    location: ['位置', 'Location', 'Ubicación', 'Lieu', 'Posizione', '場所'],
    issued: ['发布时间', 'Issued', 'Emisión', 'Émission', 'Emissione', '発表時刻'],
    expires: ['失效时间', 'Expires', 'Vence', 'Expire', 'Scade', '失効時刻'],
    source: ['来源', 'Source', 'Fuente', 'Source', 'Fonte', '出典'],
    action: ['官方建议', 'Official action', 'Indicación oficial', 'Consigne officielle', 'Istruzione ufficiale', '公式の推奨行動'],
    details: ['详情', 'Details', 'Detalles', 'Détails', 'Dettagli', '詳細'],
    updateTimeline: ['变更时间线', 'Update timeline', 'Cronología de cambios', 'Chronologie des mises à jour', 'Cronologia aggiornamenti', '更新履歴']
  };

  const MMI_NAMES = {
    zh: ['', '无感', '弱', '弱', '轻度', '中度', '强烈', '很强', '严重', '猛烈', '极端', '极端', '极端'],
    en: ['', 'Not felt', 'Weak', 'Weak', 'Light', 'Moderate', 'Strong', 'Very strong', 'Severe', 'Violent', 'Extreme', 'Extreme', 'Extreme'],
    es: ['', 'Imperceptible', 'Débil', 'Débil', 'Leve', 'Moderado', 'Fuerte', 'Muy fuerte', 'Severo', 'Violento', 'Extremo', 'Extremo', 'Extremo'],
    fr: ['', 'Imperceptible', 'Faible', 'Faible', 'Léger', 'Modéré', 'Fort', 'Très fort', 'Sévère', 'Violent', 'Extrême', 'Extrême', 'Extrême'],
    it: ['', 'Impercettibile', 'Debole', 'Debole', 'Leggero', 'Moderato', 'Forte', 'Molto forte', 'Severo', 'Violento', 'Estremo', 'Estremo', 'Estremo'],
    ja: ['', '無感', '弱い', '弱い', '軽度', '中程度', '強い', '非常に強い', '深刻', '猛烈', '極端', '極端', '極端']
  };
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

  const URGENCY_TONE = { immediate: 'urgent', expected: 'warn', future: 'info', past: '' };
  const RESPONSE_TONE = { evacuate: 'urgent', shelter: 'urgent', execute: 'warn', prepare: 'warn', avoid: 'warn', monitor: 'info' };

  function idx(lang) { return Math.max(0, LANGS.indexOf(lang)); }
  function t(key, lang = 'en') {
    const row = COPY[key];
    return row ? (row[idx(lang)] || row[1]) : key;
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  function capBadgesHtml(row, lang = 'en') {
    if (!row) return '';
    const chips = [];
    const urgency = String(row.urgency || '').toLowerCase();
    const certainty = String(row.certainty || '').toLowerCase();
    const response = String(row.response || '').toLowerCase();
    if (urgency && urgency !== 'unknown' && COPY[urgency]) {
      chips.push('<span class="cap-chip" data-cap-tone="' + (URGENCY_TONE[urgency] || '') + '">' + esc(t('urgency', lang)) + ': ' + esc(t(urgency, lang)) + '</span>');
    }
    if (certainty && certainty !== 'unknown' && COPY[certainty]) {
      chips.push('<span class="cap-chip" data-cap-tone="info">' + esc(t('certainty', lang)) + ': ' + esc(t(certainty, lang)) + '</span>');
    }
    if (response && response !== 'none' && COPY[response]) {
      chips.push('<span class="cap-chip" data-cap-tone="' + (RESPONSE_TONE[response] || 'info') + '">' + esc(t('response', lang)) + ': ' + esc(t(response, lang)) + '</span>');
    }
    return chips.length ? '<div class="cap-badges">' + chips.join('') + '</div>' : '';
  }

  function countdownText(expiresMs, lang = 'en', now = Date.now()) {
    const target = Number(expiresMs);
    if (!Number.isFinite(target) || target <= 0) return '';
    const diff = target - now;
    if (diff <= 0) return t('expired', lang);
    const totalMins = Math.ceil(diff / 60000);
    const d = Math.floor(totalMins / 1440);
    const h = Math.floor((totalMins % 1440) / 60);
    const m = totalMins % 60;
    const parts = [];
    if (d) parts.push(d + t('days', lang));
    if (h) parts.push(h + t('hours', lang));
    if (!d && (m || !h)) parts.push(m + t('mins', lang));
    return t('expiresIn', lang).replace('{t}', parts.join(' '));
  }

  function countdownHtml(expiresMs, lang = 'en', now = Date.now()) {
    const target = Number(expiresMs);
    if (!Number.isFinite(target) || target <= 0) return '';
    const diff = target - now;
    return '<span class="alert-countdown" data-countdown-until="' + Math.round(target) +
      '" data-countdown-lang="' + esc(LANGS.includes(lang) ? lang : 'en') + '"' +
      (diff <= 0 ? ' data-expired="true"' : diff <= 3600000 ? ' data-urgent="true"' : '') + '>' +
      esc(countdownText(target, lang, now)) + '</span>';
  }

  function mmiScaleLabel(mmi, lang = 'en') {
    const val = Number(mmi);
    if (!Number.isFinite(val) || val <= 0) return '';
    const level = Math.max(1, Math.min(12, Math.round(val)));
    const words = MMI_NAMES[lang] || MMI_NAMES.en;
    return 'MMI ' + ROMAN[level] + ' (' + val.toFixed(1) + ') · ' + words[level];
  }

  function quakeImpactHtml(q, lang = 'en') {
    if (!q) return '';
    const parts = [];
    if (q.tsunami === true) {
      parts.push('<div class="tsunami-banner" role="alert"><strong>⚠ ' + esc(t('tsunamiTitle', lang)) + '</strong>' +
        '<span>' + esc(t('tsunamiNote', lang)) + '</span>' +
        '<div class="tsunami-banner-links">' +
          '<a href="https://www.tsunami.gov/" target="_blank" rel="noopener noreferrer">NOAA / PTWC / NTWC ↗</a>' +
          '<a href="https://www.data.jma.go.jp/multi/tsunami/index.html" target="_blank" rel="noopener noreferrer">JMA Tsunami ↗</a>' +
        '</div></div>');
    }
    const facts = [];
    const mmiText = mmiScaleLabel(q.mmi, lang);
    if (mmiText) facts.push('<span>' + esc(t('intensityLabel', lang)) + ': <b>' + esc(mmiText) + '</b></span>');
    if (Number.isFinite(Number(q.felt)) && Number(q.felt) > 0) {
      facts.push('<span>' + esc(t('feltReports', lang)) + ': <b>' + Math.round(Number(q.felt)) + '</b></span>');
    }
    if (facts.length) parts.push('<div class="quake-impact-strip">' + facts.join('') + '</div>');
    return parts.join('');
  }

  function formatAlertBrief(alert, lang = 'en') {
    if (!alert) return '';
    const fmtTime = value => {
      const ms = typeof value === 'number' ? value : Date.parse(value);
      if (!Number.isFinite(ms)) return value ? String(value) : '';
      try {
        return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : lang, {
          dateStyle: 'medium', timeStyle: 'short', timeZoneName: 'short'
        }).format(ms);
      } catch (_) {
        return new Date(ms).toISOString();
      }
    };
    const lines = [];
    lines.push('[' + (alert.source || 'GeoWarning') + '] ' + (alert.title || 'Alert'));
    if (alert.severity) lines.push(t('severity', lang) + ': ' + alert.severity);
    if (alert.location) lines.push(t('location', lang) + ': ' + alert.location);
    if (alert.issued) lines.push(t('issued', lang) + ': ' + fmtTime(alert.issued));
    if (alert.expires) lines.push(t('expires', lang) + ': ' + fmtTime(alert.expires));
    if (alert.instruction) lines.push(t('action', lang) + ': ' + String(alert.instruction).replace(/\s+/g, ' ').trim().slice(0, 400));
    if (alert.url) lines.push(t('details', lang) + ': ' + alert.url);
    return lines.join('\n');
  }

  const briefStore = new Map();
  let briefSeq = 0;
  function registerBrief(alert, lang) {
    const key = 'b' + (++briefSeq);
    if (briefStore.size > 400) briefStore.delete(briefStore.keys().next().value);
    briefStore.set(key, formatAlertBrief(alert, lang));
    return key;
  }

  function actionBarHtml(alert, lang = 'en') {
    const key = registerBrief(alert, lang);
    return '<div class="alert-intel-actions">' +
      '<button type="button" class="btn btn-outline" data-intel-copy="' + key + '">' + esc(t('copyBrief', lang)) + '</button>' +
      '<button type="button" class="btn btn-outline" data-intel-speak="' + key + '" aria-pressed="false">' + esc(t('readAloud', lang)) + '</button>' +
    '</div>';
  }

  let rescueCache = null;
  let rescuePromise = null;
  function loadRescue() {
    if (rescueCache) return Promise.resolve(rescueCache);
    if (!rescuePromise && typeof fetch === 'function') {
      rescuePromise = fetch('public-data/rescue-contacts.json', { cache: 'no-cache' })
        .then(r => r.ok ? r.json() : null)
        .then(data => { rescueCache = Array.isArray(data?.records) ? data.records : []; return rescueCache; })
        .catch(() => { rescuePromise = null; return []; });
    }
    return rescuePromise || Promise.resolve([]);
  }

  function localRescuePlaceholder(query, lang = 'en', guideHref = '#/guide') {
    const needle = String(query || '').trim();
    return '<details class="local-rescue-box" data-local-rescue="' + esc(needle) +
      '" data-rescue-guide="' + esc(guideHref) + '" data-rescue-lang="' + esc(lang) + '">' +
      '<summary>' + esc(t('localRescue', lang)) + (needle ? ' · ' + esc(needle) : '') + '</summary>' +
      '<div class="local-rescue-content"></div></details>';
  }

  function matchRescueRecords(records, needle) {
    const q = String(needle || '').trim().toLowerCase();
    if (!q || !Array.isArray(records)) return [];
    return records.filter(r => {
      const hay = [r.country, r.iso, r.state, r.region, r.city, r.organization, ...(r.aliases || [])]
        .filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    }).slice(0, 5);
  }

  function hydrateRescueBox(box) {
    const content = box.querySelector('.local-rescue-content');
    if (!content || content.dataset.loaded) return;
    const lang = box.dataset.rescueLang || 'en';
    const guideHref = box.dataset.rescueGuide || '#/guide';
    const needle = box.dataset.localRescue || '';
    content.dataset.loaded = '1';
    loadRescue().then(records => {
      const matches = matchRescueRecords(records, needle);
      const listHtml = matches.length
        ? '<ul class="local-rescue-list">' + matches.map(r => {
          const contact = r.phone ? '<a href="tel:' + esc(String(r.phone).replace(/[^+\d]/g, '')) + '">' + esc(r.phone) + '</a>' :
            (r.website && /^https?:\/\//i.test(r.website) ? '<a href="' + esc(r.website) + '" target="_blank" rel="noopener noreferrer">' + esc(r.city || r.region || r.iso || '↗') + ' ↗</a>' : '');
          return '<li><span><strong>' + esc(r.organization) + '</strong>' + (r.city ? ' · ' + esc(r.city) : '') + '</span>' + contact + '</li>';
        }).join('') + '</ul>'
        : '<p style="font-size:.82rem;color:var(--text-dim);margin:8px 0">' + esc(t('noLocalMatch', lang)) + '</p>';
      content.innerHTML = listHtml + '<div class="local-rescue-footer">' +
        '<a href="#/rescue' + (needle ? '?q=' + encodeURIComponent(needle) : '') + '">' + esc(t('openDirectory', lang)) + ' →</a>' +
        '<a href="' + esc(guideHref) + '">' + esc(t('openGuide', lang)) + ' →</a></div>';
    });
  }

  function revisionTimelineHtml(items, lang = 'en') {
    if (!Array.isArray(items) || !items.length) return '';
    return '<ol class="revision-timeline" aria-label="' + esc(t('updateTimeline', lang)) + '">' +
      items.map(item => '<li>' + esc(item) + '</li>').join('') + '</ol>';
  }

  function updateCountdowns() {
    if (typeof document === 'undefined') return;
    const now = Date.now();
    document.querySelectorAll('[data-countdown-until]').forEach(el => {
      const ms = Number(el.dataset.countdownUntil);
      const lang = el.dataset.countdownLang || 'en';
      el.textContent = countdownText(ms, lang, now);
      if (ms <= now) el.setAttribute('data-expired', 'true');
      else el.removeAttribute('data-expired');
      if (ms > now && ms - now <= 3600000) el.setAttribute('data-urgent', 'true');
      else el.removeAttribute('data-urgent');
    });
  }

  function toast(msg) {
    if (root.wx?.showToast) root.wx.showToast({ title: msg, icon: 'none' });
  }

  function currentLang() {
    try { return root.__modules?.i18n?.getLang?.() || document.documentElement?.lang || 'en'; } catch (_) { return 'en'; }
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('click', event => {
      const copyBtn = event.target.closest('[data-intel-copy]');
      if (copyBtn) {
        const text = briefStore.get(copyBtn.dataset.intelCopy) || '';
        const l = currentLang();
        if (navigator.clipboard && text) {
          navigator.clipboard.writeText(text).then(() => toast(t('briefCopied', l))).catch(() => toast(text.slice(0, 120)));
        } else if (text) {
          toast(text.slice(0, 120));
        }
        return;
      }
      const speakBtn = event.target.closest('[data-intel-speak]');
      if (speakBtn) {
        const text = briefStore.get(speakBtn.dataset.intelSpeak) || '';
        const l = currentLang();
        if (!root.NDAlertAudio?.ttsSupported?.()) {
          toast(t('audioUnavailable', l));
          return;
        }
        const started = root.NDAlertAudio.speak(text, l, speakBtn);
        speakBtn.textContent = t(started ? 'stopReading' : 'readAloud', l);
      }
    });
    document.addEventListener('toggle', event => {
      if (event.target?.matches?.('.local-rescue-box') && event.target.open) {
        hydrateRescueBox(event.target);
      }
    }, true);
    setInterval(updateCountdowns, 30000);
  }

  const api = {
    t, capBadgesHtml, countdownText, countdownHtml, mmiScaleLabel,
    quakeImpactHtml, formatAlertBrief, actionBarHtml, localRescuePlaceholder,
    matchRescueRecords, revisionTimelineHtml, updateCountdowns
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDAlertIntel = api;
})(typeof window === 'object' ? window : globalThis);
