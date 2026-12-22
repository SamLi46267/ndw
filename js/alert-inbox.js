/* Persistent local Alert Inbox, In-App Escalation Banner, and Quiet Hours policy (5 languages). */
(function (root) {
  'use strict';

  const INBOX_KEY = 'ndw_alert_inbox_v1';
  const QUIET_KEY = 'ndw_quiet_hours_v1';
  const MAX_ITEMS = 100;
  const LANGS = ['zh', 'en', 'es', 'fr', 'it', 'ja'];
  const COPY = {
    inbox: ['预警收件箱', 'Alert inbox', 'Bandeja de alertas', 'Boîte d’alertes', 'Casella allerte', '警報受信箱'],
    unread: ['未读', 'Unread', 'No leídas', 'Non lues', 'Non lette', '未読'],
    all: ['全部', 'All', 'Todas', 'Toutes', 'Tutte', 'すべて'],
    markRead: ['标记已读', 'Acknowledge', 'Confirmar', 'Acquitter', 'Conferma', '既読にする'],
    markAllRead: ['全部已读', 'Mark all read', 'Marcar todo leído', 'Tout lire', 'Segna tutte lette', 'すべて既読'],
    clear: ['清空', 'Clear', 'Vaciar', 'Vider', 'Svuota', '消去'],
    empty: ['暂无保存地点的预警记录。', 'No alert notifications recorded for your saved places yet.', 'Aún no hay alertas registradas para tus lugares.', 'Aucune alerte enregistrée pour vos lieux.', 'Nessun avviso registrato per i tuoi luoghi.', '保存した地点の警報通知記録はまだありません。'],
    emptyUnread: ['没有未读预警。', 'No unread alerts.', 'No hay alertas sin leer.', 'Aucune alerte non lue.', 'Nessun avviso non letto.', '未読の警報はありません。'],
    view: ['查看预警', 'Open alert', 'Ver alerta', 'Voir l’alerte', 'Apri avviso', '警報を開く'],
    close: ['关闭', 'Close', 'Cerrar', 'Fermer', 'Chiudi', '閉じる'],
    newAlert: ['关注地点收到新预警', 'New alert for a saved place', 'Nueva alerta para un lugar guardado', 'Nouvelle alerte pour un lieu suivi', 'Nuova allerta per un luogo salvato', '登録地点に新しい警報が届きました'],
    quietHours: ['免打扰时段', 'Quiet hours', 'Horario silencioso', 'Heures calmes', 'Ore silenziose', 'おやすみ時間'],
    quietEnable: ['启用免打扰时段', 'Enable quiet hours', 'Activar horario silencioso', 'Activer les heures calmes', 'Attiva ore silenziose', 'おやすみ時間を有効化'],
    quietStart: ['开始', 'Start', 'Inicio', 'Début', 'Inizio', '開始'],
    quietEnd: ['结束', 'End', 'Fin', 'Fin', 'Fine', '終了'],
    quietExtreme: ['仍允许红色/极重预警提醒', 'Always allow Red / Extreme alerts', 'Permitir siempre alertas Rojas / Extremas', 'Toujours autoriser les alertes Rouges / Extrêmes', 'Consenti sempre allerte Rosse / Estreme', '赤色・極めて重大な警報は常に通知する'],
    acknowledged: ['已确认', 'Acknowledged', 'Confirmada', 'Acquittée', 'Confermata', '確認済み'],
    readAloud: ['朗读', 'Read', 'Leer', 'Lire', 'Leggi', '読み上げ']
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

  function readStorage(key, fallback) {
    try {
      const raw = root.localStorage?.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) { return fallback; }
  }
  function writeStorage(key, value) {
    if (!root.localStorage || typeof root.localStorage.setItem !== 'function') return false;
    try { root.localStorage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
  }

  function readQuietHours() {
    const data = readStorage(QUIET_KEY, null);
    return {
      enabled: Boolean(data?.enabled),
      start: /^\d{2}:\d{2}$/.test(data?.start || '') ? data.start : '22:00',
      end: /^\d{2}:\d{2}$/.test(data?.end || '') ? data.end : '07:00',
      allowExtreme: data?.allowExtreme !== false
    };
  }
  function saveQuietHours(next) {
    const clean = {
      enabled: Boolean(next?.enabled),
      start: /^\d{2}:\d{2}$/.test(next?.start || '') ? next.start : '22:00',
      end: /^\d{2}:\d{2}$/.test(next?.end || '') ? next.end : '07:00',
      allowExtreme: next?.allowExtreme !== false
    };
    writeStorage(QUIET_KEY, clean);
    return clean;
  }

  function parseMinutes(hhmm) {
    const m = /^(\d{2}):(\d{2})$/.exec(hhmm || '');
    if (!m) return null;
    const h = Number(m[1]), min = Number(m[2]);
    return h >= 0 && h < 24 && min >= 0 && min < 60 ? h * 60 + min : null;
  }

  function isQuietNow(settings = readQuietHours(), nowDate = new Date(), rank = 0) {
    if (!settings?.enabled) return false;
    if (settings.allowExtreme && Number(rank) >= 4) return false;
    const start = parseMinutes(settings.start);
    const end = parseMinutes(settings.end);
    if (start === null || end === null || start === end) return false;
    const cur = nowDate.getHours() * 60 + nowDate.getMinutes();
    return start < end ? (cur >= start && cur < end) : (cur >= start || cur < end);
  }

  let memoryList = null;
  function list() {
    if (memoryList) return memoryList.slice();
    const saved = readStorage(INBOX_KEY, []);
    return Array.isArray(saved) ? saved : [];
  }
  function persist(items) {
    const trimmed = items.slice(0, MAX_ITEMS);
    if (!writeStorage(INBOX_KEY, trimmed)) memoryList = trimmed;
    else memoryList = null;
    updateBadges();
  }
  function unreadCount() {
    return list().filter(item => !item.read).length;
  }
  function record(entry) {
    if (!entry || !entry.key || !entry.title) return null;
    const items = list();
    const rank = Number(entry.rank) || 0;
    const dedupeKey = String(entry.key) + '::' + rank;
    if (items.some(item => item.dedupeKey === dedupeKey)) return null;
    const item = {
      id: 'inb-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      dedupeKey,
      key: String(entry.key),
      placeId: String(entry.placeId || ''),
      placeName: String(entry.placeName || ''),
      title: String(entry.title),
      severity: String(entry.severity || ''),
      rank,
      kind: String(entry.kind || 'alert'),
      href: String(entry.href || '#/home'),
      at: Number(entry.at) || Date.now(),
      read: false
    };
    items.unshift(item);
    persist(items);
    return item;
  }
  function markRead(id) {
    persist(list().map(item => item.id === id ? { ...item, read: true } : item));
  }
  function markAllRead() {
    persist(list().map(item => ({ ...item, read: true })));
  }
  function clear() {
    persist([]);
  }

  function updateBadges() {
    if (typeof document === 'undefined') return;
    const count = unreadCount();
    document.querySelectorAll('[data-inbox-badge]').forEach(badge => {
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.hidden = count === 0;
    });
  }

  let dialogEl = null;
  let filterMode = 'all';

  function renderDrawer() {
    if (!dialogEl) return;
    const lang = currentLang();
    const items = list();
    const visible = filterMode === 'unread' ? items.filter(i => !i.read) : items;
    const fmt = ms => {
      try {
        return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : lang, { dateStyle: 'medium', timeStyle: 'short' }).format(ms);
      } catch (_) { return new Date(ms).toISOString(); }
    };
    dialogEl.innerHTML =
      '<div class="alert-inbox-head"><h2>' + esc(t('inbox', lang)) + ' (' + unreadCount() + ')</h2>' +
        '<button type="button" class="site-icon-button" data-inbox-close aria-label="' + esc(t('close', lang)) + '">×</button></div>' +
      '<div class="alert-inbox-controls">' +
        '<button type="button" class="urgent-filter-chip" data-inbox-filter="all" aria-pressed="' + (filterMode === 'all') + '">' + esc(t('all', lang)) + '</button>' +
        '<button type="button" class="urgent-filter-chip" data-inbox-filter="unread" aria-pressed="' + (filterMode === 'unread') + '">' + esc(t('unread', lang)) + '</button>' +
        '<button type="button" class="btn btn-outline" data-inbox-read-all>' + esc(t('markAllRead', lang)) + '</button>' +
        '<button type="button" class="btn btn-outline" data-inbox-clear>' + esc(t('clear', lang)) + '</button>' +
      '</div>' +
      '<div class="alert-inbox-list">' +
        (visible.length ? visible.map(item =>
          '<article class="inbox-item" data-read="' + Boolean(item.read) + '" data-rank="' + item.rank + '">' +
            '<div class="inbox-item-head"><strong>' + esc(item.title) + '</strong>' +
              (item.read ? '<small style="color:var(--text-dim)">' + esc(t('acknowledged', lang)) + '</small>' : '') +
            '</div>' +
            '<div class="inbox-item-meta">' +
              (item.placeName ? '<span>' + esc(item.placeName) + '</span>' : '') +
              (item.severity ? '<span>' + esc(item.severity) + '</span>' : '') +
              '<time datetime="' + new Date(item.at).toISOString() + '">' + esc(fmt(item.at)) + '</time>' +
            '</div>' +
            '<div class="inbox-item-actions">' +
              '<a href="' + esc(item.href) + '" data-inbox-jump="' + esc(item.id) + '">' + esc(t('view', lang)) + ' →</a>' +
              (!item.read ? '<button type="button" class="btn btn-outline" data-inbox-ack="' + esc(item.id) + '">' + esc(t('markRead', lang)) + '</button>' : '') +
              '<button type="button" class="btn btn-outline" data-inbox-speak="' + esc(item.id) + '">' + esc(t('readAloud', lang)) + '</button>' +
            '</div>' +
          '</article>'
        ).join('') : '<p class="inbox-empty">' + esc(t(filterMode === 'unread' ? 'emptyUnread' : 'empty', lang)) + '</p>') +
      '</div>';
  }

  function openDrawer() {
    if (typeof document === 'undefined') return;
    if (!dialogEl) {
      dialogEl = document.createElement('dialog');
      dialogEl.className = 'alert-inbox-dialog';
      dialogEl.setAttribute('aria-label', t('inbox', currentLang()));
      dialogEl.addEventListener('click', event => {
        if (event.target === dialogEl || event.target.closest('[data-inbox-close]')) { dialogEl.close(); return; }
        const f = event.target.closest('[data-inbox-filter]');
        if (f) { filterMode = f.dataset.inboxFilter; renderDrawer(); return; }
        if (event.target.closest('[data-inbox-read-all]')) { markAllRead(); renderDrawer(); return; }
        if (event.target.closest('[data-inbox-clear]')) { clear(); renderDrawer(); return; }
        const ack = event.target.closest('[data-inbox-ack]');
        if (ack) { markRead(ack.dataset.inboxAck); renderDrawer(); return; }
        const jump = event.target.closest('[data-inbox-jump]');
        if (jump) { markRead(jump.dataset.inboxJump); dialogEl.close(); return; }
        const spk = event.target.closest('[data-inbox-speak]');
        if (spk) {
          const item = list().find(i => i.id === spk.dataset.inboxSpeak);
          if (item && root.NDAlertAudio?.ttsSupported?.()) {
            root.NDAlertAudio.speak([item.placeName, item.title, item.severity].filter(Boolean).join('. '), currentLang(), spk);
          }
        }
      });
      document.body.appendChild(dialogEl);
    }
    renderDrawer();
    if (!dialogEl.open) dialogEl.showModal();
  }

  let bannerEl = null;
  let bannerTimer = null;
  function showEscalationBanner(entry, lang = currentLang()) {
    if (typeof document === 'undefined' || !entry) return;
    if (!bannerEl) {
      bannerEl = document.createElement('div');
      bannerEl.className = 'escalation-banner';
      bannerEl.setAttribute('role', 'status');
      bannerEl.setAttribute('aria-live', 'polite');
      bannerEl.hidden = true;
      bannerEl.addEventListener('click', event => {
        if (event.target.closest('[data-banner-close]')) { bannerEl.hidden = true; clearTimeout(bannerTimer); }
        if (event.target.closest('[data-banner-inbox]')) { bannerEl.hidden = true; openDrawer(); }
      });
      document.body.appendChild(bannerEl);
    }
    bannerEl.innerHTML =
      '<div class="escalation-banner-top"><strong>' + esc(t('newAlert', lang)) + '</strong>' +
        '<button type="button" class="site-icon-button" data-banner-close aria-label="' + esc(t('close', lang)) + '">×</button></div>' +
      '<div>' + esc(entry.placeName ? entry.placeName + ' · ' : '') + esc(entry.title) + '</div>' +
      '<div class="escalation-banner-actions">' +
        '<a class="btn btn-green" href="' + esc(entry.href || '#/home') + '">' + esc(t('view', lang)) + ' →</a>' +
        '<button type="button" class="btn btn-outline" data-banner-inbox>' + esc(t('inbox', lang)) + '</button>' +
      '</div>';
    bannerEl.hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { if (bannerEl) bannerEl.hidden = true; }, 12000);
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('click', event => {
      if (event.target.closest('[data-open-inbox]')) {
        openDrawer();
      }
    });
    if (typeof root.addEventListener === 'function') {
      root.addEventListener('storage', event => {
        if (event.key === INBOX_KEY) updateBadges();
      });
    }
  }

  const api = {
    INBOX_KEY, QUIET_KEY, t, readQuietHours, saveQuietHours, isQuietNow,
    list, unreadCount, record, markRead, markAllRead, clear, updateBadges, openDrawer, showEscalationBanner
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDAlertInbox = api;
})(typeof window === 'object' ? window : globalThis);
