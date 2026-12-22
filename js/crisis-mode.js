/* Emergency Crisis / Low-Bandwidth Mode, Offline Readiness check, JSON Backup/Restore,
 * and Quick Safety Check-In message generator (100% client-side, 5 languages). */
(function (root) {
  'use strict';

  const CRISIS_KEY = 'ndw_crisis_mode_v1';
  const LANGS = ['zh', 'en', 'es', 'fr', 'it', 'ja'];
  const COPY = {
    crisisTitle: ['低带宽应急模式', 'Low-bandwidth crisis mode', 'Modo emergencia (bajo consumo)', 'Mode urgence (bas débit)', 'Modalità emergenza (basso consumo)', '低帯域緊急モード'],
    crisisDesc: ['暂停三维地球与重型图表，提高对比度并置顶关注地点与离线指南。', 'Pauses 3D globes and heavy charts, raises readability, and keeps alerts and offline guides accessible.', 'Pausa globos 3D y gráficos pesados para ahorrar batería y datos.', 'Met en pause les globes 3D et graphiques lourds pour économiser batterie et données.', 'Mette in pausa i globi 3D e i grafici pesanti per risparmiare batteria e dati.', '3D地球儀や重いグラフを一時停止し、視認性を高めて警報とオフラインガイドを優先表示します。'],
    crisisBanner: ['应急低带宽模式已开启', 'Crisis low-bandwidth mode active', 'Modo emergencia activo', 'Mode urgence actif', 'Modalità emergenza attiva', '低帯域緊急モードが有効です'],
    exitCrisis: ['退出应急模式', 'Exit crisis mode', 'Salir', 'Quitter', 'Esci', '緊急モードを終了'],
    loadCharts: ['按需加载历史数据分析', 'Load historical analytics on demand', 'Cargar análisis histórico', 'Charger l’analyse historique', 'Carica analisi storica', '過去の統計分析を読み込む'],
    offlineTitle: ['离线应急包状态', 'Offline readiness', 'Estado sin conexión', 'Préparation hors ligne', 'Prontezza offline', 'オフライン準備状況'],
    cachedAssets: ['已缓存核心文件', 'Cached core files', 'Archivos en caché', 'Fichiers en cache', 'File in cache', 'キャッシュ済みコアファイル'],
    rescueReady: ['救援名录可用', 'Rescue directory ready', 'Directorio listo', 'Annuaire prêt', 'Elenco pronto', '救助ディレクトリ利用可能'],
    savedPlaces: ['已保存地点', 'Saved places', 'Lugares guardados', 'Lieux suivis', 'Luoghi salvati', '保存した地点'],
    refreshKit: ['校验/刷新离线包', 'Verify / refresh offline kit', 'Verificar / actualizar', 'Vérifier / actualiser', 'Verifica / aggiorna', 'オフラインパックを確認・更新'],
    refreshed: ['离线缓存已校验', 'Offline cache verified', 'Caché verificado', 'Cache vérifié', 'Cache verificata', 'オフラインキャッシュを確認しました'],
    backupTitle: ['应急配置备份与恢复', 'Backup & restore (JSON)', 'Copia y restauración (JSON)', 'Sauvegarde et restauration', 'Backup e ripristino (JSON)', 'バックアップと復元（JSON）'],
    exportBtn: ['导出备份 JSON', 'Export backup JSON', 'Exportar copia JSON', 'Exporter JSON', 'Esporta backup JSON', 'バックアップ JSON を書き出し'],
    importBtn: ['导入备份 JSON', 'Import backup JSON', 'Importar copia JSON', 'Importer JSON', 'Importa backup JSON', 'バックアップ JSON を読み込み'],
    printPlan: ['打印家庭应急计划', 'Print family plan', 'Imprimir plan familiar', 'Imprimer le plan familial', 'Stampa piano familiare', '家族の防災計画を印刷'],
    backupDone: ['备份已导出', 'Backup downloaded', 'Copia descargada', 'Sauvegarde téléchargée', 'Backup scaricato', 'バックアップを保存しました'],
    restoreDone: ['备份已恢复，请刷新页面', 'Backup restored', 'Copia restaurada', 'Sauvegarde restaurée', 'Backup ripristinato', 'バックアップを復元しました'],
    restoreInvalid: ['备份文件格式无效，未更改现有数据', 'Invalid backup file; existing data unchanged', 'Archivo inválido; datos sin cambios', 'Fichier invalide ; données inchangées', 'File non valido; dati invariati', '無効なバックアップファイルです。既存データは変更されていません'],
    checkinTitle: ['快速报平安 / 求助消息', 'Quick safety check-in message', 'Mensaje rápido de estado', 'Message rapide de sécurité', 'Messaggio rapido di sicurezza', '安否確認・救助要請メッセージ作成'],
    safeStatus: ['我目前安全', 'I am safe', 'Estoy a salvo', 'Je suis en sécurité', 'Sono al sicuro', '私は無事です'],
    helpStatus: ['我需要协助', 'I need assistance', 'Necesito ayuda', 'J’ai besoin d’aide', 'Ho bisogno di aiuto', '助けが必要です'],
    placePlaceholder: ['当前位置或城市（可选）', 'Current location or city (optional)', 'Ubicación o ciudad (opcional)', 'Lieu ou ville (facultatif)', 'Luogo o città (facultativo)', '現在地または都市名（任意）'],
    includeTime: ['附加当前时间', 'Include timestamp', 'Incluir hora', 'Inclure l’heure', 'Includi data e ora', '現在時刻を含める'],
    copyMsg: ['复制消息', 'Copy message', 'Copiar mensaje', 'Copier le message', 'Copia messaggio', 'メッセージをコピー'],
    copyLink: ['复制链接', 'Copy link', 'Copiar enlace', 'Copier le lien', 'Copia link', 'リンクをコピー'],
    linkCopied: ['链接已复制', 'Link copied', 'Enlace copiado', 'Lien copié', 'Link copiato', 'リンクをコピーしました'],
    shareMsg: ['分享', 'Share', 'Compartir', 'Partager', 'Condividi', '共有'],
    copied: ['消息已复制', 'Message copied', 'Mensaje copiado', 'Message copié', 'Messaggio copiato', 'メッセージをコピーしました'],
    feedsTitle: ['系统状态与开放订阅源 (Atom / GeoJSON)', 'System status & open feeds (Atom / GeoJSON)', 'Estado y canales abiertos (Atom / GeoJSON)', 'État du système et flux ouverts', 'Stato sistema e feed aperti', 'システム状況と公開フィード（Atom / GeoJSON）'],
    yes: ['就绪', 'Ready', 'Listo', 'Prêt', 'Pronto', '利用可'],
    no: ['待缓存', 'Not cached', 'Sin caché', 'Non en cache', 'Non in cache', '未キャッシュ']
  };

  function t(key, lang = 'en') {
    const row = COPY[key];
    return row ? (row[Math.max(0, LANGS.indexOf(lang))] || row[1]) : key;
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }
  function currentLang() {
    try { return root.__modules?.i18n?.getLang?.() || root.document?.documentElement?.lang || 'en'; } catch (_) { return 'en'; }
  }
  function toast(msg) {
    if (root.wx?.showToast) root.wx.showToast({ title: msg, icon: 'none' });
  }

  function enabled() {
    try { return root.localStorage?.getItem(CRISIS_KEY) === '1'; } catch (_) { return false; }
  }

  function apply(on) {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('crisis-mode', Boolean(on));
    let strip = document.getElementById('crisisStrip');
    if (on) {
      if (!strip) {
        strip = document.createElement('div');
        strip.id = 'crisisStrip';
        strip.className = 'crisis-strip';
        strip.setAttribute('role', 'region');
        strip.setAttribute('aria-label', t('crisisTitle', currentLang()));
        const host = document.getElementById('navbar') || document.body;
        host.after(strip);
      }
      const l = currentLang();
      strip.innerHTML = '<strong>⚠ ' + esc(t('crisisBanner', l)) + '</strong>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">' +
          '<a href="#/rescue">' + esc(root.NDCore?.web?.('rescueNav') || 'Rescue') + '</a>' +
          '<a href="#/guide">' + esc(root.NDAlertIntel?.t('openGuide', l) || 'Guide') + '</a>' +
          '<a href="#/tools#tool-contacts">' + esc(root.__modules?.i18n?.t?.('emergencyPhone', l) || '12121 / 911') + '</a>' +
          '<button type="button" class="btn btn-outline" data-crisis-exit>' + esc(t('exitCrisis', l)) + '</button>' +
        '</div>';
    } else if (strip) {
      strip.remove();
    }
  }

  function setEnabled(on) {
    try { root.localStorage?.setItem(CRISIS_KEY, on ? '1' : '0'); } catch (_) {}
    apply(Boolean(on));
    root.dispatchEvent?.(new Event('ndw-crisis-mode-changed'));
  }

  /* ---------- Backup Export / Import (strictly validated) ---------- */
  const BACKUP_KEYS = [
    'ndw_saved_places_v1', 'family_plan', 'emergency_materials',
    'ndw_quiet_hours_v1', 'ndw_alert_sound', 'notif_interval', 'ndw_crisis_mode_v1'
  ];

  function buildBackupObject(storage = root.localStorage) {
    const data = {};
    for (const k of BACKUP_KEYS) {
      const val = storage?.getItem?.(k);
      if (val !== null && val !== undefined) data[k] = val;
    }
    return { app: 'GeoWarning', version: 1, exportedAt: new Date().toISOString(), data };
  }

  function validateBackupObject(parsed) {
    if (!parsed || typeof parsed !== 'object' || parsed.app !== 'GeoWarning' || parsed.version !== 1) return null;
    if (!parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) return null;
    const allowed = new Set(BACKUP_KEYS);
    const clean = {};
    for (const [k, v] of Object.entries(parsed.data)) {
      if (!allowed.has(k) || typeof v !== 'string' || v.length > 65536) continue;
      if (['ndw_saved_places_v1', 'family_plan', 'emergency_materials', 'ndw_quiet_hours_v1'].includes(k)) {
        try { JSON.parse(v); } catch (_) { return null; }
      }
      clean[k] = v;
    }
    return clean;
  }

  function exportBackup() {
    const payload = JSON.stringify(buildBackupObject(), null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'geowarning-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(t('backupDone', currentLang()));
  }

  function importBackupFile(file) {
    if (!file) return;
    file.text().then(text => {
      let parsed;
      try { parsed = JSON.parse(text); } catch (_) { toast(t('restoreInvalid', currentLang())); return; }
      const clean = validateBackupObject(parsed);
      if (!clean) { toast(t('restoreInvalid', currentLang())); return; }
      Object.entries(clean).forEach(([k, v]) => {
        try { root.localStorage?.setItem(k, v); } catch (_) {}
      });
      if (Object.hasOwn(clean, CRISIS_KEY)) apply(clean[CRISIS_KEY] === '1');
      root.dispatchEvent?.(new Event('ndw-saved-places-changed'));
      toast(t('restoreDone', currentLang()));
    }).catch(() => toast(t('restoreInvalid', currentLang())));
  }

  /* ---------- Quick Safety Check-In ---------- */
  function formatCheckinMessage(status, location, includeTime, lang = 'en') {
    const head = status === 'help' ? t('helpStatus', lang) : t('safeStatus', lang);
    const parts = ['[GeoWarning] ' + head];
    if (location && String(location).trim()) parts.push(String(location).trim());
    if (includeTime) {
      try {
        parts.push(new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date()));
      } catch (_) { parts.push(new Date().toISOString()); }
    }
    return parts.join(' · ');
  }

  function checkinCardHtml(lang = 'en') {
    return '<section class="section"><div class="container">' +
      '<div class="section-head"><h2 id="tool-checkin">' + esc(t('checkinTitle', lang)) + '</h2></div>' +
      '<div class="checkin-card" data-checkin-card>' +
        '<div class="checkin-statuses">' +
          '<button type="button" class="urgent-filter-chip" data-checkin-status="safe" aria-pressed="true">' + esc(t('safeStatus', lang)) + '</button>' +
          '<button type="button" class="urgent-filter-chip" data-checkin-status="help" aria-pressed="false">' + esc(t('helpStatus', lang)) + '</button>' +
        '</div>' +
        '<input type="text" class="db-search" data-checkin-location placeholder="' + esc(t('placePlaceholder', lang)) + '">' +
        '<label style="display:inline-flex;gap:8px;align-items:center;font-size:.84rem"><input type="checkbox" data-checkin-time checked> ' + esc(t('includeTime', lang)) + '</label>' +
        '<textarea class="checkin-output" data-checkin-output readonly></textarea>' +
        '<div class="backup-actions">' +
          '<button type="button" class="btn btn-green" data-checkin-copy>' + esc(t('copyMsg', lang)) + '</button>' +
          '<button type="button" class="btn btn-outline" data-checkin-share>' + esc(t('shareMsg', lang)) + '</button>' +
          '<button type="button" class="btn btn-outline" data-action="print-plan">' + esc(t('printPlan', lang)) + '</button>' +
        '</div>' +
      '</div></div></section>';
  }

  function offlineCardHtml(lang = 'en') {
    return '<div class="wc-card-grid" data-offline-readiness>' +
      '<div class="wc-stat"><span>' + esc(t('cachedAssets', lang)) + '</span><strong data-or-assets>—</strong></div>' +
      '<div class="wc-stat"><span>' + esc(t('rescueReady', lang)) + '</span><strong data-or-rescue>—</strong></div>' +
      '<div class="wc-stat"><span>' + esc(t('savedPlaces', lang)) + '</span><strong data-or-places>—</strong></div>' +
    '</div>' +
    '<div class="backup-actions">' +
      '<button type="button" class="btn btn-outline" data-or-refresh>' + esc(t('refreshKit', lang)) + '</button>' +
      '<button type="button" class="btn btn-outline" data-backup-export>' + esc(t('exportBtn', lang)) + '</button>' +
      '<label class="btn btn-outline" style="cursor:pointer">' + esc(t('importBtn', lang)) + '<input type="file" accept="application/json" data-backup-import hidden></label>' +
    '</div>';
  }

  function hydrateOfflineCard(host = typeof document !== 'undefined' ? document : null) {
    if (!host) return;
    const lang = currentLang();
    const placesEl = host.querySelector('[data-or-places]');
    if (placesEl) {
      try {
        const raw = JSON.parse(root.localStorage?.getItem('ndw_saved_places_v1') || '[]');
        placesEl.textContent = String(Array.isArray(raw) ? raw.length : 0);
      } catch (_) { placesEl.textContent = '0'; }
    }
    const assetsEl = host.querySelector('[data-or-assets]');
    const rescueEl = host.querySelector('[data-or-rescue]');
    if (typeof root.caches !== 'undefined' && assetsEl) {
      root.caches.keys().then(async keys => {
        const shell = keys.find(k => k.startsWith('ndw-shell-'));
        if (!shell) {
          assetsEl.textContent = '0';
          if (rescueEl) rescueEl.textContent = t('no', lang);
          return;
        }
        const cache = await root.caches.open(shell);
        const reqs = await cache.keys();
        assetsEl.textContent = String(reqs.length);
        if (rescueEl) {
          const hasRescue = reqs.some(r => r.url.includes('rescue-contacts.json'));
          rescueEl.textContent = t(hasRescue ? 'yes' : 'no', lang);
        }
      }).catch(() => {});
    }
  }

  function feedsCardHtml(lang = 'en') {
    const i = Math.max(0, LANGS.indexOf(lang));
    const feeds = [
      [['全球重大灾害（红/橙 GDACS + M5.5+）', 'Global Major (Red/Orange GDACS + M5.5+)', 'Globales graves (GDACS rojo/naranja + M5.5+)', 'Majeurs mondiaux (GDACS rouge/orange + M5.5+)', 'Gravi globali (GDACS rosso/arancione + M5.5+)', '世界の重大災害（GDACS 赤・橙 + M5.5+）'][i], 'public-data/feeds/global-major.xml', 'Atom'],
      [['美国严重与极重预警（NWS）', 'U.S. Severe & Extreme (NWS)', 'EE. UU. graves y extremos (NWS)', 'États-Unis graves et extrêmes (NWS)', 'USA gravi ed estremi (NWS)', '米国の深刻・極めて重大な警報（NWS）'][i], 'public-data/feeds/us-severe.xml', 'Atom'],
      [['中国当前有效预警（WeatherCN）', 'China Active Warnings (WeatherCN)', 'Alertas activas de China (WeatherCN)', 'Alertes actives Chine (WeatherCN)', 'Allerte attive Cina (WeatherCN)', '中国の現在有効な警報（WeatherCN）'][i], 'public-data/feeds/china-active.xml', 'Atom'],
      [['全球有效预警统一汇总', 'All Active Alerts (Unified)', 'Todas las alertas activas (unificado)', 'Toutes les alertes actives (unifié)', 'Tutte le allerte attive (unificato)', '世界の有効警報統合フィード'][i], 'public-data/feeds/all-active.geojson', 'GeoJSON']
    ];
    return '<div class="feed-sub-list">' + feeds.map(([label, path, kind]) =>
      '<div class="feed-sub-item"><div><strong>' + esc(label) + '</strong> <small>(' + kind + ')</small><br><code>' + esc(path) + '</code></div>' +
      '<div style="display:flex;gap:6px"><a class="btn btn-outline" href="' + esc(path) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(label + ' (' + kind + ')') + '">↗</a>' +
      '<button type="button" class="btn btn-outline" data-copy-feed="' + esc(path) + '">' + esc(t('copyLink', lang)) + '</button></div></div>'
    ).join('') + '</div>';
  }

  function syncCheckin(card) {
    if (!card) return;
    const status = card.querySelector('[data-checkin-status][aria-pressed="true"]')?.dataset.checkinStatus || 'safe';
    const loc = card.querySelector('[data-checkin-location]')?.value || '';
    const incTime = Boolean(card.querySelector('[data-checkin-time]')?.checked);
    const out = card.querySelector('[data-checkin-output]');
    if (out) out.value = formatCheckinMessage(status, loc, incTime, currentLang());
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    apply(enabled());
    document.addEventListener('click', event => {
      if (event.target.closest('[data-crisis-exit]')) { setEnabled(false); return; }
      if (event.target.closest('[data-backup-export]')) { exportBackup(); return; }
      if (event.target.closest('[data-or-refresh]')) {
        if (navigator.serviceWorker?.controller && typeof MessageChannel === 'function') {
          const ch = new MessageChannel();
          ch.port1.onmessage = () => {
            hydrateOfflineCard();
            toast(t('refreshed', currentLang()));
          };
          navigator.serviceWorker.controller.postMessage({ type: 'ndw-offline-status', repair: true }, [ch.port2]);
        } else {
          hydrateOfflineCard();
          toast(t('refreshed', currentLang()));
        }
        return;
      }
      if (event.target.closest('[data-action="print-plan"]')) { root.print?.(); return; }
      const feedBtn = event.target.closest('[data-copy-feed]');
      if (feedBtn) {
        const url = new URL(feedBtn.dataset.copyFeed, root.location.href).href;
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast(t('linkCopied', currentLang()))).catch(() => toast(url));
        return;
      }
      const stBtn = event.target.closest('[data-checkin-status]');
      if (stBtn) {
        const card = stBtn.closest('[data-checkin-card]');
        card?.querySelectorAll('[data-checkin-status]').forEach(b => b.setAttribute('aria-pressed', String(b === stBtn)));
        syncCheckin(card);
        return;
      }
      if (event.target.closest('[data-checkin-copy]')) {
        const card = event.target.closest('[data-checkin-card]');
        syncCheckin(card);
        const text = card?.querySelector('[data-checkin-output]')?.value || '';
        if (navigator.clipboard && text) navigator.clipboard.writeText(text).then(() => toast(t('copied', currentLang()))).catch(() => {});
        return;
      }
      if (event.target.closest('[data-checkin-share]')) {
        const card = event.target.closest('[data-checkin-card]');
        syncCheckin(card);
        const text = card?.querySelector('[data-checkin-output]')?.value || '';
        if (navigator.share && text) navigator.share({ text }).catch(() => {});
        else if (navigator.clipboard && text) navigator.clipboard.writeText(text).then(() => toast(t('copied', currentLang()))).catch(() => {});
      }
    });
    document.addEventListener('input', event => {
      if (event.target.matches('[data-checkin-location]')) syncCheckin(event.target.closest('[data-checkin-card]'));
    });
    document.addEventListener('change', event => {
      if (event.target.matches('[data-checkin-time]')) syncCheckin(event.target.closest('[data-checkin-card]'));
      if (event.target.matches('[data-backup-import]') && event.target.files?.[0]) {
        importBackupFile(event.target.files[0]);
        event.target.value = '';
      }
    });
  }

  const api = {
    CRISIS_KEY, BACKUP_KEYS, t, enabled, setEnabled, apply,
    buildBackupObject, validateBackupObject, exportBackup, importBackupFile,
    formatCheckinMessage, checkinCardHtml, offlineCardHtml, hydrateOfflineCard, feedsCardHtml, syncCheckin
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDCrisisMode = api;
})(typeof window === 'object' ? window : globalThis);
