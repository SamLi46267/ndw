/* ================================================================
 * app.js —— 网页主控（全息预警系统 · NVIDIA 风深色科技主题）
 * hash 路由：#/home | #/map | #/detail?id= | #/guide | #/tools | #/products | #/settings
 * ================================================================ */
(function () {
  var api = __require('api');
  var i18n = __require('i18n');
  var cities = __require('cities');
  var config = __require('config');
  var risk = __require('risk');
  var data = __require('data');
  var districts = __require('districts');
  var reliability = __require('reliability');
  var savedPlaces = window.ndwPlaces = window.NDSavedPlaces.start({
    esc: function (value) { return esc(value); },
    lang: function () { return lang(); },
    api: api, reliability: reliability, i18n: i18n, districts: districts,
    enabled: function () { return wx.getStorageSync('notif_enabled') === '1'; },
    interval: function () {
      var minutes = Number(wx.getStorageSync('notif_interval'));
      return [15, 30, 60].includes(minutes) ? minutes : 30;
    },
    toast: function (message) { wx.showToast({ title: message, icon: 'none' }); }
  });
  function safetyText(key) { return reliability.text(key, lang()); }
  function refreshStatus() {
    return '<p class="warning-refresh-status" role="status">' + esc(warningRefreshText()) + '</p>';
  }

  var localLabels = {
    unknown: ['暂无法确认当前预警', 'Live warnings unavailable', 'Alertas en directo no disponibles', 'Alertes en direct indisponibles', 'Allerte in tempo reale non disponibili', '最新の警報を取得できません'],
    recentReport: ['最近一次预警记录', 'Latest warning records', 'Últimos avisos registrados', 'Derniers avis enregistrés', 'Ultimi avvisi registrati', '最新の警報記録'],
    latestResult: ['最近一次查询结果', 'Latest available result', 'Último resultado disponible', 'Dernier résultat disponible', 'Ultimo risultato disponibile', '最新の確認結果'],
    recentCheck: ['最近一次成功查询', 'Last successful check', 'Última consulta correcta', 'Dernière vérification réussie', 'Ultimo controllo riuscito', '最終確認成功'],
    pastNotice: ['历史记录', 'Past report', 'Aviso anterior', 'Avis antérieur', 'Avviso precedente', '過去の記録'],
    checkOfficial: ['查看当地官方预警', 'Check official warnings for your area', 'Consulta los avisos oficiales de tu zona', 'Consultez les alertes officielles de votre secteur', 'Consulta le allerte ufficiali della tua zona', 'お住まいの地域の公式警報を確認'],
    offline: ['当前离线', 'Offline', 'Sin conexión', 'Hors ligne', 'Offline', 'オフライン'],
    clear: ['暂无生效预警', 'No active warnings', 'Sin alertas vigentes', 'Aucune alerte en vigueur', 'Nessuna allerta in vigore', '現在有効な警報はありません'],
    active: ['有生效预警', 'Active warnings', 'Hay alertas vigentes', 'Alertes en vigueur', 'Allerte in vigore', '有効な警報があります'],
    official: ['中国气象局实时预警', 'CMA live warnings', 'Alertas en directo de la CMA', 'Alertes en direct de la CMA', 'Allerte in tempo reale della CMA', '中国気象局のリアルタイム警報'],
    guangzhouOfficial: ['广州市气象台预警信号', 'Guangzhou Meteorological Observatory warnings', 'Avisos del Observatorio Meteorológico de Cantón', 'Alertes de l’observatoire météorologique de Canton', 'Allerte dell’osservatorio meteorologico di Canton', '広州市気象台の警報シグナル'],
    cityFeed: ['预警数据来自所选城市的快照', 'Warning data comes from the selected city’s snapshot', 'Datos de la última consulta de la ciudad seleccionada', 'Données issues du dernier relevé de la ville sélectionnée', 'Dati dell’ultima rilevazione della città selezionata', '警報データは選択した都市のスナップショットに基づいています'],
    scopeUnknown: ['此通告是否覆盖所选区县尚未确认', 'Coverage of the selected district is unconfirmed', 'Cobertura del distrito seleccionado sin confirmar', 'Couverture du district sélectionné non confirmée', 'Copertura del distretto selezionato non confermata', '選択した区・県が対象か未確認です'],
    missing: ['未提供', 'Not provided', 'Sin datos', 'Non renseigné', 'Non indicato', '未提供']
  };
  function localText(key) {
    return localLabels[key][Math.max(0, ['zh', 'en', 'es', 'fr', 'it', 'ja'].indexOf(lang()))];
  }

  var explanations = __require('explanations');
  var openExplanations = new Set();

  function helpDisclosure(key, subject, paragraphs) {
    return explanations.disclosure(lang(), key, subject, paragraphs);
  }

  function explainView() {
    var path = (location.hash || '#/home').split('?')[0];
    viewEl.querySelectorAll('details[data-help]').forEach(function (help) {
      help.open = openExplanations.has(help.dataset.help);
    });
    var rules = {
      '#/china': [
        ['.local-panel .section-head', 'alerts'],
        ['.real-time-china-stats > :first-child .panel-card-title', 'distribution'],
        ['.hero-location', 'location']],
      '#/map': [],
      '#/detail': [
        ['.detail-overview', 'detail'], ['.priority-actions .dcard-title', 'actions'],
        ['.official-notice', 'original'], ['.dcard:has(.alert-body) .dcard-title', 'impact'], ['.dcard:has(.potential-hazard) .dcard-title', 'hazards'],
        ['.dcard:has(.rec-list) .dcard-title', 'materials'], ['.dcard:has(.quiz-block, .guide-note) .dcard-title', 'quiz'],
        ['.dcard:has(#countdownBox) .dcard-title', 'expiry'], ['.detail-actions', 'sharing']
      ],
      '#/guide': [
        ['.read-progress', 'guides'], ['.signal-list', 'signals', 'before'],
        ['.guide-action-list', 'actions', 'before'], ['.rec-list', 'materials', 'before'],
        ['.quiz-block, .guide-content .guide-note', 'quiz', 'before']
      ],
      '#/tools': [
        ['.aid-tabs', 'firstAid', 'before'], ['.container:has(#tool-contacts) > .phone-grid', 'phones', 'before'],
        ['.wizard-card', 'packing', 'before'], ['.material-list', 'materials', 'before'],
        ['.plan-card', 'plan', 'before'], ['.tip-list', 'tips', 'before']
      ],
      '#/products': [['.page-head, .game-title', 'products']],
      '#/settings': [
        ['.set-card:has([data-action="select-lang"]) .set-card-body', 'language', 'prepend'],
        ['.set-card:has([data-action="select-scale"]) .set-card-body', 'access', 'prepend'],
        ['.set-card:has([data-action="notif-interval"]) .set-card-body', 'notifications', 'prepend'],
        ['.set-card:has([data-action="select-source"]) .set-card-body', 'source', 'prepend'],
        ['.set-card:has([data-action="clear-cache"]) .set-card-body', 'cache', 'prepend'],
        ['.set-card:has([data-action="reset-all"]) .set-card-body', 'reset', 'prepend'],
        ['.set-card:has([data-action="show-disclaimer"]) .set-card-body', 'about', 'prepend']
      ]
    };
    (rules[path] || []).forEach(function (rule) {
      var target = viewEl.querySelector(rule[0]);
      if (!target || viewEl.querySelector('details[data-help="' + rule[1] + '"]')) return;
      var help = document.createElement('details');
      help.className = 'context-help' + (['#/china', '#/detail', '#/real-time-data'].includes(path) ? ' compact-help' : '');
      help.dataset.help = rule[1];
      help.open = openExplanations.has(rule[1]);
      var section = target.closest('section, .set-card');
      var heading = section && section.querySelector('h1, h2, h3, .set-card-title');
      var label = explanations.label(lang());
      help.innerHTML = '<summary aria-label="' + esc(label + (heading ? ': ' + heading.textContent.trim() : '')) + '">' + esc(label) + '</summary><p>' + esc(explanations.get(rule[1], lang())) + '</p>';
      if (rule[2] === 'before') target.before(help);
      else if (rule[2] === 'prepend') target.prepend(help);
      else target.after(help);
    });
  }
  __require('china-geo');

  var REGION_KEY = 'selected_region';
  var SOURCE_KEY = 'data_source_override';
  var APP_VERSION = '1.1.0';

  /* ---------- 共享工具（js/app-core.js） ---------- */
  var esc = window.NDCore.esc;
  var pad = window.NDCore.pad;
  var lang = window.NDCore.lang;
  var T = window.NDCore.T;
  var formatNow = window.NDCore.formatNow;

  /* ---------- 辅助功能 ---------- */
  var access = { textScale: '1', contrast: '0', reduceMotion: '0' };
  function loadAccess() {
    access.textScale = wx.getStorageSync('access_text_scale') || '1';
    access.contrast = wx.getStorageSync('access_contrast') || '0';
    access.reduceMotion = wx.getStorageSync('access_reduce_motion') || '0';
    applyAccess();
  }
  function applyAccess() {
    var r = document.documentElement;
    r.style.setProperty('--font-scale', access.textScale);
    r.classList.toggle('high-contrast', access.contrast === '1');
    r.classList.toggle('reduce-motion', access.reduceMotion === '1');
  }
  function setAccess(key, value) {
    var storageKey = key === 'textScale' ? 'access_text_scale'
      : key === 'contrast' ? 'access_contrast' : 'access_reduce_motion';
    wx.setStorageSync(storageKey, value);
    access[key] = value;
    applyAccess();
  }

  /* ---------- 网页版特有文案（5 语言，见 js/app-core.js） ---------- */
  var WEB = window.NDCore.WEB;
  var web = window.NDCore.web;


  /* ---------- 内联 SVG（见 js/icons.js） ---------- */
  var SVG = window.ND_ICONS;

  /* ---------- DOM 句柄 ---------- */
  var navEl = document.getElementById('navbar');
  var viewEl = document.getElementById('view');
  var footerEl = document.getElementById('siteFooter');
  var pickerEl = document.getElementById('picker');
  /* Modal / Toast 由 js/ui.js 注册到 window.__ui */

  /* ================================================================
   * 顶部导航（右上角目录）
   * ================================================================ */
  function navItems(l) {
    return [
      { group: 'monitorNav', path: '/home', label: web('mainTab'), icon: SVG.iHome },
      { group: 'monitorNav', path: '/china', label: web('mainChinaCta'), icon: SVG.iPin },
      { group: 'monitorNav', path: '/global', label: web('globalTab'), icon: SVG.iGlobe },
      { group: 'monitorNav', path: '/bulletins', label: web('bulletinsNav'), icon: SVG.iBell },
      { group: 'monitorNav', path: '/real-time-data', label: web('realTimeData'), icon: SVG.iChart },
      { group: 'referenceNav', path: '/database', label: web('database'), icon: SVG.iChart },
      { group: 'referenceNav', path: '/rescue', label: web('rescueNav'), icon: SVG.iPin },
      { group: 'prepareNav', path: '/guide', label: i18n.t('tabGuide', l), icon: SVG.iGuide },
      { group: 'prepareNav', path: '/tools', label: i18n.t('tabTools', l), icon: SVG.iTools },
      { group: 'prepareNav', path: '/products', label: i18n.t('navProducts', l), icon: SVG.iProducts },
      { path: '/settings', label: i18n.t('tabSettings', l), icon: SVG.iSettings }
    ].map(function (item) {
      item.hash = '#' + item.path;
      return item;
    });
  }

  function renderNav(activePath) {
    var l = lang(), t = T(l);
    var localized = {
      zh: ['地图', '预警', '紧急援助', '常用入口', '主要导航', '救援'],
      en: ['Map', 'Alerts', 'Emergency', 'More options', 'Primary navigation', 'Rescue'],
      es: ['Mapa', 'Alertas', 'Emergencias', 'Más opciones', 'Navegación principal', 'Rescate'],
      fr: ['Carte', 'Alertes', 'Urgence', 'Plus d’options', 'Navigation principale', 'Secours'],
      it: ['Mappa', 'Allerte', 'Emergenza', 'Altre opzioni', 'Navigazione principale', 'Soccorso'],
      ja: ['地図', '警報', '緊急支援', 'その他のメニュー', 'メインナビゲーション', '救助']
    };
    var labels = localized[l] || localized.en;
    var items = navItems(l);
    function link(url, label, icon, current, extraClass) {
      return '<a class="' + (extraClass || 'site-nav-link') + '" href="#' + url + '"' +
        (current ? ' aria-current="page"' : '') + '>' + (icon || '') + '<span>' + esc(label) + '</span></a>';
    }
    function panelButton(panel, label, icon, extraClass, current) {
      return '<button type="button" class="' + extraClass + '" data-action="toggle-drawer" data-panel="' + panel +
        '" aria-haspopup="dialog" aria-controls="navDrawer" aria-expanded="false" aria-label="' + esc(label) + '"' +
        (current ? ' aria-current="page"' : '') + '>' + icon + '<span>' + esc(label) + '</span></button>';
    }
    function dropdown(panel, label, icon, extraClass, current, content) {
      var id = 'site-dropdown-' + panel;
      return '<div class="site-dropdown">' +
        '<button type="button" class="' + extraClass + '" data-dropdown-trigger aria-controls="' + id +
        '" aria-expanded="false" aria-label="' + esc(label) + '"' +
        (current ? ' aria-current="page"' : '') + '>' + icon + '<span>' + esc(label) + '</span></button>' +
        '<div id="' + id + '" class="site-dropdown-panel" hidden>' + content + '</div></div>';
    }
    var alertsActive = ['/global','/map','/china','/detail','/bulletins','/bulletins/all','/disasters','/regional'].includes(activePath);
    var analysisActive = activePath === '/home' && parseQuery(location.hash.split('?')[1]).category === 'analytics';
    var core = link('/home', l === 'en' ? 'Home' : web('mainTab'), SVG.iHome, activePath === '/home' && !analysisActive);
    var analyticsLink = link('/home?category=analytics', window.NDDatabaseHistory.title(), SVG.iChart, analysisActive);
    function rescueLink(label) {
      return link('/rescue', label, SVG.iPin, activePath === '/rescue');
    }
    var secondary = items.filter(function (item) {
      return !['/home','/global','/rescue','/china','/bulletins'].includes(item.path);
    }).map(function (item) {
      return link(item.path, item.label, item.icon, item.path === activePath);
    }).join('');
    var utility = secondary +
      '<button type="button" class="site-nav-link" data-action="toggle-theme">' + themeButtonContent() + '</button>';
    var emergency = link('/rescue', web('rescueNav'), SVG.iPin, activePath === '/rescue') +
      link('/tools?section=first-aid', t.firstAid, SVG.iTools, false, 'site-nav-link emergency-action');
    var regionalLabel = window.NDRegionalFeeds ? window.NDRegionalFeeds.t('title', l) : 'Regional official warnings';
    var inboxLabel = window.NDAlertInbox ? window.NDAlertInbox.t('inbox', l) : 'Alert inbox';
    var alerts = link('/global', web('globalTab'), SVG.iGlobe, ['/global','/map','/disasters'].includes(activePath)) +
      link('/china?section=alerts', web('mainChinaCta'), SVG.iPin, ['/china','/detail'].includes(activePath)) +
      link('/bulletins', web('bulletinsNav'), SVG.iBell, activePath.startsWith('/bulletins')) +
      link('/regional', regionalLabel, SVG.iGlobe, activePath === '/regional');
    navEl.innerHTML =
      '<button type="button" class="skip-content" data-action="skip-content">' + esc(web('skipContent')) + '</button>' +
      '<div class="site-topbar"><a class="brand site-wordmark" href="#/home" aria-label="GeoWarning">' + SVG.brand +
      '<span>GeoWarning</span></a><nav class="nav-links site-desktop-nav" aria-label="' + esc(labels[4]) + '">' + core +
      dropdown('alerts', labels[1], SVG.iBell, 'site-nav-link', alertsActive, alerts) + analyticsLink + rescueLink(web('rescueNav')) + '</nav>' +
      '<div class="site-top-controls"><button type="button" class="nav-search-btn site-icon-button" data-action="open-search" aria-label="' +
      esc(web('searchTitle')) + '">' + SVG.iSearch + '<span>' + esc(web('searchTitle')) + '</span></button>' +
      '<button type="button" class="site-icon-button inbox-trigger" data-open-inbox aria-label="' + esc(inboxLabel) + '" title="' + esc(inboxLabel) + '">' + SVG.iBell + '<span class="inbox-badge" data-inbox-badge hidden></span></button>' +
      '<label class="site-language"><span aria-hidden="true">' + esc(l === 'zh' ? '中文' : l.toUpperCase()) + '</span>' +
      '<select class="nav-lang-select" data-action="select-lang-select" aria-label="' + esc(i18n.t('language', l)) + '">' +
      i18n.LANGUAGES.map(function (lg) {
        return '<option value="' + esc(lg.code) + '"' + (lg.code === l ? ' selected' : '') + '>' + esc(lg.name) + '</option>';
      }).join('') + '</select></label>' +
      dropdown('emergency', labels[2], SVG.iWarn, 'site-icon-button emergency-action', false, emergency) +
      dropdown('utility', labels[3], SVG.menu, 'site-icon-button nav-toggle', false, utility) +
      panelButton('emergency', labels[2], SVG.iWarn, 'site-icon-button emergency-action', false) +
      panelButton('utility', labels[3], SVG.menu, 'site-icon-button nav-toggle', false) + '</div></div>' +
      '<nav class="site-bottom-nav" aria-label="' + esc(labels[4]) + '">' + core +
      panelButton('alerts', labels[1], SVG.iBell, 'site-nav-link', alertsActive) + analyticsLink + rescueLink(labels[5]) + '</nav>' +
      '<dialog id="navDrawer" class="site-drawer" aria-labelledby="siteDrawerTitle">' +
      '<header><h2 id="siteDrawerTitle"></h2><button type="button" class="site-icon-button" autofocus data-action="close-drawer" aria-label="' +
      esc(t.close) + '">×</button></header>' +
      [['utility', labels[3], utility], ['alerts', labels[1], alerts], ['emergency', labels[2], emergency]].map(function (entry) {
        return '<div hidden data-nav-panel="' + entry[0] + '" data-title="' + esc(entry[1]) + '">' + entry[2] + '</div>';
      }).join('') + '</dialog>';
    navEl.querySelectorAll('.site-dropdown').forEach(function (menu) {
      var trigger = menu.querySelector('[data-dropdown-trigger]');
      var panel = menu.querySelector('.site-dropdown-panel');
      var closeTimer;
      function open(mode) {
        closeDropdown();
        panel.hidden = false;
        menu.dataset.open = mode;
        trigger.setAttribute('aria-expanded', 'true');
      }
      menu.addEventListener('pointerenter', function (event) {
        if (event.pointerType !== 'mouse') return;
        clearTimeout(closeTimer);
        if (!menu.dataset.open) open('hover');
      });
      menu.addEventListener('pointerleave', function (event) {
        if (event.pointerType !== 'mouse') return;
        closeTimer = setTimeout(function () {
          if (menu.dataset.open === 'hover' && !panel.contains(document.activeElement)) closeDropdown(menu);
        }, 150);
      });
      trigger.addEventListener('click', function (event) {
        clearTimeout(closeTimer);
        if (!menu.dataset.open || (menu.dataset.open === 'hover' && event.detail > 0)) {
          open('click');
        } else {
          closeDropdown(menu);
        }
      });
      menu.addEventListener('focusout', function (event) {
        if (!menu.contains(event.relatedTarget)) closeDropdown(menu);
      });
      panel.addEventListener('click', function (event) {
        if (event.target.closest('a[href]')) closeDropdown(menu);
      });
    });
    var drawer = document.getElementById('navDrawer');
    drawer.addEventListener('close', function () {
      navEl.querySelectorAll('[data-panel][aria-expanded="true"]').forEach(function (button) {
        button.setAttribute('aria-expanded', 'false');
      });
    });
    drawer.addEventListener('click', function (event) {
      if (event.target === drawer || event.target.closest('a[href]')) closeDrawer();
    });
  }

  function closeDropdown(menu = navEl.querySelector('.site-dropdown[data-open]')) {
    if (!menu) return;
    delete menu.dataset.open;
    menu.querySelector('.site-dropdown-panel').hidden = true;
    menu.querySelector('[data-dropdown-trigger]').setAttribute('aria-expanded', 'false');
  }

  document.addEventListener('pointerdown', function (event) {
    var menu = navEl.querySelector('.site-dropdown[data-open]');
    if (menu && !menu.contains(event.target)) closeDropdown(menu);
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    var menu = navEl.querySelector('.site-dropdown[data-open]');
    if (!menu) return;
    if (menu.contains(document.activeElement)) menu.querySelector('[data-dropdown-trigger]').focus();
    closeDropdown(menu);
    event.preventDefault();
    event.stopPropagation();
  }, true);

  matchMedia('(max-width: 980px)').addEventListener('change', function () {
    closeDropdown();
    closeDrawer();
  });

  function toggleDrawer(button) {
    var drawer = document.getElementById('navDrawer');
    if (!drawer || drawer.open) return;
    var panels = Array.from(drawer.querySelectorAll('[data-nav-panel]'));
    var panel = panels.find(function (node) { return node.dataset.navPanel === button.dataset.panel; });
    if (!panel) return;
    panels.forEach(function (node) { node.hidden = node !== panel; });
    drawer.querySelector('#siteDrawerTitle').textContent = panel.dataset.title;
    button.focus({ preventScroll: true });
    drawer.showModal();
    button.setAttribute('aria-expanded', 'true');
  }

  function closeDrawer() {
    var drawer = document.getElementById('navDrawer');
    if (drawer?.open) drawer.close();
  }

  /* ================================================================
   * 页脚
   * ================================================================ */
  document.getElementById('analyticsPrompt').addEventListener('cancel', function (event) {
    event.currentTarget.dataset.dismissed = 'true';
  });
  document.addEventListener('keydown', function (event) {
    var prompt = document.getElementById('analyticsPrompt');
    if (event.key === 'Escape' && !event.defaultPrevented && prompt && prompt.open && !document.querySelector('.search-overlay, #navDrawer[open]')) {
      prompt.dataset.dismissed = 'true';
      prompt.close();
    }
  });

  function renderAnalyticsPrompt() {
    var prompt = document.getElementById('analyticsPrompt');
    var analytics = window.NDAnalytics;
    if (!analytics?.needsChoice() || prompt.dataset.dismissed) {
      if (prompt.open) prompt.close();
      return;
    }
    if (prompt.open && prompt.dataset.language === lang()) return;

    var labels = analytics.text(lang());
    prompt.dataset.language = lang();
    prompt.innerHTML = '<h2 id="analyticsPromptTitle" tabindex="-1">' + esc(labels.title) + '</h2>' +
      '<p id="analyticsPromptDescription">' + esc(labels.disclosure) + '</p>' +
      '<a class="analytics-privacy" href="' + esc(analytics.privacyURL) + '" target="_blank" rel="noopener noreferrer">' +
      esc(labels.privacy) + ' ↗</a>' +
      '<div class="analytics-choices">' +
      '<button type="button" class="btn btn-outline analytics-manage" data-action="manage-analytics">' +
      esc(labels.manage) + '</button>' +
      '<button type="button" class="btn btn-outline" data-action="analytics-choice" data-value="decline">' +
      esc(labels.decline) + '</button>' +
      '<button type="button" class="btn analytics-accept" data-action="analytics-choice" data-value="accept">' +
      esc(labels.accept) + '</button></div><div id="analyticsPromptFeedback" role="status"></div>';
    if (!prompt.open) prompt.show();
  }

  window.addEventListener('storage', function () {
    renderAnalyticsPrompt();
    var setting = viewEl.querySelector('[data-action="toggle-analytics"]');
    if (setting && window.NDAnalytics) setting.checked = window.NDAnalytics.enabled();
  });

  function renderFooter(compactMonitor) {
    var l = lang();
    var t = T(l);
    var items = navItems(l);
    footerEl.innerHTML =
      '<div class="footer-grid">' +
        '<div class="footer-col">' +
          '<a class="brand" href="#/home">' + SVG.brand + '<span class="brand-name">' + esc(t.appName) + '</span></a>' +
          (compactMonitor ? '' : '<p class="footer-brand-desc">' + esc(web('overviewSubtitle')) + '</p>') +
        '</div>' +
        '<div class="footer-col"><h4>' + esc(t.tabIndex) + '</h4><ul>' +
          items.map(function (it) { return '<li><a href="' + it.hash + '">' + esc(it.label) + '</a></li>'; }).join('') +
        '</ul></div>' +
        '<div class="footer-col"><h4>' + esc(t.dataSource) + '</h4>' +
          '<ul><li><a href="#/settings?section=sources">' + esc(web('sourcesNav')) + '</a></li>' +
          '<li><a href="#/bulletins">' + esc(web('bulletinsNav')) + '</a></li></ul>' +
        '</div>' +
        '<div class="footer-col"><h4>' + esc(t.disclaimer) + '</h4>' +
          '<ul><li><button type="button" class="footer-disclaimer" data-action="show-disclaimer">' + esc(t.disclaimerTitle) + '</button></li></ul>' +
          (compactMonitor ? helpDisclosure('monitor-footer', t.disclaimer, [safetyText('hazardNote')]) :
            '<p>' + esc(safetyText('hazardNote')) + '</p>') +
        '</div>' +
      '</div>' +
      '<div class="footer-bottom"><span>' + esc(t.footerRights) + '</span><span>' + esc(t.version) + ' ' + APP_VERSION + '</span></div>';
  }

  /* ================================================================
   * 地区与区县逻辑
   * ================================================================ */
  var sessionStatus = {};   /* {adcode:{level:string,count:n}} 本会话已查询城市 */
  var chinaMap = null, search = null, chinaBase = 'holo';

  function setChinaBase(mode) {
    chinaBase = mode === 'nasa' ? 'nasa' : 'holo';
    if (chinaMap) { chinaMap.setBase(chinaBase); }
    var label = chinaBase === 'nasa' ? web('chinaHolo') : web('chinaSatellite');
    document.querySelectorAll('[data-action="toggle-china-base"]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(chinaBase === 'nasa'));
      btn.textContent = label;
    });
  }

  var homeState = {
    province: '', city: '', adcode: '', district: '',
    weather: null, rawWeather: null, rawSource: '', weatherSource: '',
    rawAlerts: [],
    loading: true, error: '', dataSource: '', hasData: false, checkedAt: null,
    pickerVisible: false, pickerView: 'province', pickerProvince: '',
    pickerCity: null, cities: [], districtList: []
  };

  function findCityAdcode(provinceName, cityName) {
    var p = cities.getProvinceByName(provinceName);
    if (!p) { return ''; }
    if (p.city === cityName) { return p.cityAdcode; }
    var ec = (p.extraCities || []).find(function (c) { return c.name === cityName; });
    return ec ? ec.adcode : '';
  }

  function currentRegion() {
    return {
      province: homeState.province,
      city: homeState.city || config.defaultCity.name,
      adcode: homeState.adcode || findCityAdcode(homeState.province, homeState.city),
      district: homeState.district || ''
    };
  }

  function calcStats(alerts) {
    var stats = { red: 0, orange: 0, yellow: 0, blue: 0 };
    alerts.forEach(function (a) {
      if (stats[a.level] !== undefined) { stats[a.level] += 1; }
    });
    return stats;
  }

  /* 从文本提取区县名 */
  function extractChips(s) {
    if (!s) { return []; }
    var out = [], m;
    var re = /([一-龥]{1,4}(?:区|县))/g;
    while ((m = re.exec(String(s)))) {
      var n = m[1];
      var si = n.lastIndexOf('市');
      if (si > -1) { n = n.slice(si + 1); }
      var lead = n.match(/^(重点关注|其中|包括|预计|位于|主要在|重点|关注|全市|及|和|点)/);
      if (lead) { n = n.slice(lead[0].length); }
      if (!n || n.length < 2 || /市区$|辖区$/.test(n)) { continue; }
      if (out.indexOf(n) < 0) { out.push(n); }
    }
    return out;
  }

  function districtScope(alert, name, city, knownDistricts) {
    var reported = alert.reportedAreas || [];
    function includes(area, district) { return area === district || area === city + district; }
    if (reported.some(function (area) { return includes(area, name) || includes(area, '全市'); })) return 'included';
    if (reported.length && reported.every(function (area) {
      return knownDistricts.some(function (district) { return includes(area, district); });
    })) return 'excluded';
    return 'unknown';
  }

  function localNoticeValidity(alert, city, district, knownDistricts, now) {
    if (!alert.areaPeriods?.length) {
      var period = alert.noticePeriod || reliability.warningPeriod(alert);
      return reliability.warningValidity({ title: alert.title, checkedAt: alert.checkedAt,
        startsAt: period.start, endsAt: period.end, cancelled: alert.cancelled }, now);
    }
    var states = alert.areaPeriods.map(function (area) {
      var scope = district ? districtScope({ reportedAreas: area.name.split('、').filter(Boolean) }, district, city, knownDistricts) : 'included';
      if (scope === 'excluded') return '';
      var state = reliability.warningValidity({ title: alert.title, checkedAt: alert.checkedAt,
        startsAt: area.start, endsAt: area.end, cancelled: area.cancelled }, now);
      return scope === 'unknown' && state === 'active' ? 'unknown' : state;
    });
    return ['active', 'unknown', 'upcoming', 'expired', 'cancelled'].find(function (state) { return states.includes(state); });
  }

  /* 城市下各区县的状态点 */
  function districtStatuses(cityAdcode, city, rawAlerts) {
    var knownDistricts = districts.getDistricts(cityAdcode).map(function (d) { return d.name; });
    return knownDistricts.map(function (name) {
      if (!rawAlerts) return { name: name, status: 'unknown', count: null };
      var hits = [];
      var uncertain = false;
      rawAlerts.forEach(function (alert) {
        var validity = localNoticeValidity(alert, city, name, knownDistricts);
        if (validity !== 'active' && validity !== 'unknown') return;
        var scope = districtScope(alert, name, city, knownDistricts);
        if (scope === 'excluded') return;
        if (scope === 'included' && validity === 'active') hits.push(alert);
        else uncertain = true;
      });
      var high = hits.some(function (a) { return a.level === 'red'; });
      return { name: name, status: hits.length ? (high ? 'high' : 'normal') : uncertain ? 'unknown' : 'none', count: uncertain ? null : hits.length };
    });
  }

  /* ---------- 全息地图/地球状态 ---------- */
  function refreshMaps() {
    updateChinaMapStatus();
    if (selectedMapCity && document.getElementById('cityInspection')) { inspectMapCity(selectedMapCity); }
    updateChinaMapSheet();
  }

  function updateChinaMapStatus() {
    var savedNav = viewEl.querySelector('[data-china-saved]');
    if (!savedNav || !chinaMap) return;
    var html = savedPlaces.mapNav('china');
    if (savedNav.savedHtml !== html) {
      savedNav.innerHTML = html;
      savedNav.savedHtml = html;
    }
    var codes = new Set(savedPlaces.mapPlaces('china').map(function (place) { return place.code; }));
    chinaMap.setStatus(sessionStatus, codes, savedPlaces.savedLabel());
  }

  window.addEventListener('ndw-saved-places-changed', function () {
    refreshMaps();
  });

  /* ---------- 全国态势扫描（打开网站即给所有城市上色） ---------- */
  var NATIONAL_STATUS_KEY = 'national_status';
  var lastMapSweep = 0;
  var nationalSweeping = false;

  /* 先读取上次扫描快照，让所有城市立即显示颜色 */
  function hydrateNationalStatus() {
    var snap = wx.getStorageSync(NATIONAL_STATUS_KEY);
    if (snap && snap.value && typeof snap.value === 'object') {
      Object.keys(snap.value).forEach(function (ad) {
        var entry = snap.value[ad];
        if (entry?.checkedAt && (!sessionStatus[ad] || entry.checkedAt > sessionStatus[ad].checkedAt)) {
          sessionStatus[ad] = Object.assign({}, entry, { unavailable: true });
        }
      });
      refreshMaps();
    }
  }

  function saveNationalStatus() {
    try {
      wx.setStorageSync(NATIONAL_STATUS_KEY, { time: Date.now(), value: sessionStatus });
    } catch (e) { /* 存储失败不影响主流程 */ }
  }

  function retainCityStatus(region) {
    var saved = api.getLastKnownCityStatus(region);
    var previous = sessionStatus[region.adcode];
    if (previous && Number.isInteger(previous.count) && previous.count >= 0 &&
        reliability.freshness(previous.checkedAt) !== 'unavailable' && (!saved || previous.checkedAt > saved.checkedAt)) saved = previous;
    sessionStatus[region.adcode] = Object.assign({}, saved || { count: null, checkedAt: null }, { unavailable: true });
  }

  var nationalSweep = null;
  var warningRefreshPending = false;
  var warningRefreshResult = null;

  function warningVersions(alerts) {
    return alerts.map(function (alert) {
      return { id: alert.id, revision: [alert.level, alert.startsAt, alert.endsAt, alert.cancelled, alert.content].join('|') };
    });
  }

  function warningRefreshText() {
    if (warningRefreshPending) return safetyText('refreshingWarnings');
    if (!warningRefreshResult) return '';
    var result = warningRefreshResult;
    var parts = [safetyText(result.key).replace('{n}', result.count)];
    if (result.after) parts.push(window.NDAlertTools.feedback(lang(), result.before, result.after));
    return parts.join(' · ');
  }

  function sweepNationalStatus(force) {
    if (nationalSweep) return nationalSweep;
    var all = districts.allCityGeo();
    // A cached summary from a previous visit is historical until verified.
    // The published snapshot is shared for one minute across all city reads.
    if (!force && Date.now() - lastMapSweep < 60000) return;
    nationalSweeping = true;
    setScanButtonState(true);
    nationalSweep = (async function () {
      for (var c of all) {
        var list = await api.fetchAlertsOnly({ province: c.province, city: c.name, adcode: c.adcode }, { requirePublished: true });
        if (list) {
          sessionStatus[c.adcode] = api.cityMapStatus(list, list.fetchedAt);
        } else {
          retainCityStatus({ city: c.name, adcode: c.adcode });
        }
      }
    })().finally(function () {
      lastMapSweep = Date.now();
      nationalSweeping = false;
      nationalSweep = null;
      saveNationalStatus();
      refreshMaps();
      setScanButtonState(false);
    });
    return nationalSweep;
  }

  async function refreshPublishedWarnings() {
    if (warningRefreshPending) return;
    var adcode = currentRegion().adcode;
    var before = homeState.hasData ? warningVersions(homeState.rawAlerts) : null;
    var previousChecks = {};
    var all = districts.allCityGeo();
    all.forEach(function (city) {
      previousChecks[city.adcode] = (sessionStatus[city.adcode] || {}).checkedAt || 0;
    });
    warningRefreshPending = true;
    setScanButtonState(nationalSweeping);
    try {
      // Finish any background read before forcing a fresh network request.
      await nationalSweep;
      api.refreshSnapshot();
      var downloaded = await api.loadSnapshot().then(function () { return !api.getSnapshotInfo().fromCache; }, function () { return false; });
      await Promise.all([sweepNationalStatus(true), loadHomeData()]);
      var updated = all.filter(function (city) {
        return (sessionStatus[city.adcode] || {}).checkedAt > previousChecks[city.adcode];
      }).length;
      warningRefreshResult = {
        key: !downloaded ? 'refreshWarningsFailed' : updated ? 'updatedCities' : 'noNewChecks',
        count: updated, before: before,
        after: downloaded && homeState.hasData && currentRegion().adcode === adcode ? warningVersions(homeState.rawAlerts) : null
      };
    } catch (_) {
      warningRefreshResult = { key: 'refreshWarningsFailed', count: 0 };
    } finally {
      warningRefreshPending = false;
      setScanButtonState(nationalSweeping);
      savedPlaces.check();
    }
  }

  function setScanButtonState(loading) {
    var coverage = document.getElementById('mapCoverage');
    var info = api.getSnapshotInfo();
    if (coverage) {
      var checked = navigator.onLine === false ? '—' : info.checked;
      var summary = web('coverage') + ': ' + checked + ' / ' + info.total;
      if (!loading && checked > 0 && !info.fromCache) {
        var now = Date.now();
        var confirmed = districts.allCityGeo().filter(function (city) {
          var entry = sessionStatus[city.adcode];
          return entry && !entry.unavailable && Number.isInteger(entry.count) &&
            reliability.freshness(entry.checkedAt, now) === 'available';
        }).length;
        if (confirmed < checked) {
          summary += ' · ' + window.NDAlertTools.t('confirmedCities', lang()) + ' ' + confirmed + ' / ' + info.total;
        }
      }
      coverage.textContent = summary;
    }
    viewEl.querySelectorAll('.warning-refresh-status').forEach(function (node) {
      node.textContent = warningRefreshText();
    });
    viewEl.querySelectorAll('[data-action="refresh"], [data-action="refresh-map"]').forEach(function (btn) {
      var map = btn.dataset.action === 'refresh-map';
      var busy = warningRefreshPending || (map && loading);
      btn.disabled = busy;
      btn.classList.toggle('is-loading', busy);
      btn.innerHTML = (busy ? '<span class="map-scan-spin"></span>' : map ? SVG.refresh : '') +
        esc(busy ? safetyText('refreshingWarnings') : safetyText('refreshPublished'));
    });
  }

  // A suspended mobile tab may return after the warnings have expired.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    var path = (location.hash || '').split('?')[0];
    if (path === '#/home') renderMainGlobe();
    if (path === '#/map' || path === '#/china') {
      refreshMaps();
      sweepNationalStatus(true);
    }
  });

  // Read shared snapshots periodically; these reads never call the provider.
  setInterval(function () {
    if (document.hidden) return;
    var path = (location.hash || '#/home').split('?')[0];
    if (path === '#/map' || path === '#/china') sweepNationalStatus(true);
    if (['#/home', '#/china'].includes(path)) loadHomeData();
  }, 60000);

  /* ---------- 数据加载 ---------- */
  function localizeList(raw, l) {
    return raw.map(function (a) {
      return Object.assign({}, a, {
        levelName: i18n.levelName(a.level, l),
        status: reliability.text(reliability.warningValidity(a), l),
        title: i18n.alertTitle(a.title, a.type, a.level, l),
        area: i18n.areaName(a.area, a.cityName, l),
        focusArea: i18n.areaName(a.focusArea, a.cityName, l),
        source: a.source === '气象部门' ? i18n.t('defaultSource', l) : i18n.orgName(a.source, l)
      });
    });
  }

  /* 按当前语言从原始数据派生首页展示数据（切语言时零请求重算） */
  function localizeWeather(rawW, l) {
    return rawW
      ? Object.assign({}, rawW, {
        weather: i18n.weatherName(rawW.weather, l),
        wind: i18n.windName(rawW.wind, l)
      })
      : null;
  }
  function fallbackWeatherText(code) {
    if (!Number.isInteger(code)) return '';
    var names = { 0: '晴', 1: '大部晴朗', 2: '晴间多云', 3: '阴', 45: '雾', 48: '雾',
      51: '毛毛雨', 53: '毛毛雨', 55: '毛毛雨', 56: '冻毛毛雨', 57: '冻毛毛雨',
      61: '小雨', 63: '中雨', 65: '大雨', 66: '冻雨', 67: '冻雨', 71: '小雪', 73: '中雪', 75: '大雪',
      77: '米雪', 80: '阵雨', 81: '阵雨', 82: '阵雨', 85: '阵雪', 86: '阵雪', 95: '雷暴', 96: '雷暴伴冰雹', 99: '雷暴伴冰雹' };
    return names[code] || '';
  }
  function weatherIllustration(weather) {
    var condition = String(weather.weather || '').trim();
    var scene;
    if (/雷|冰雹/.test(condition)) scene = 'storm';
    else if (/雪/.test(condition)) scene = 'snow';
    else if (/雨/.test(condition)) scene = 'rain';
    else if (/雾|霾/.test(condition)) scene = 'mist';
    else if (/晴间多云|局部多云|少云|大部晴朗/.test(condition)) scene = 'partly-cloudy';
    else if (/云|^阴/.test(condition)) scene = 'cloudy';
    else if (/^(晴|晴朗|碧空)$/.test(condition)) scene = 'clear';
    else return '';

    var markup = '<span class="weather-art-glow"></span>';
    if (scene === 'clear' || scene === 'partly-cloudy') {
      markup += '<span class="weather-art-sky-light"></span>';
    }
    if (scene !== 'clear') markup += '<span class="weather-art-cloud"></span>';
    if (scene === 'mist') markup += '<span class="weather-art-mist"></span>';
    if (scene === 'rain' || scene === 'snow' || scene === 'storm') {
      markup += '<span class="weather-art-fall"><i></i><i></i><i></i><i></i></span>';
    }
    if (scene === 'storm') markup += '<span class="weather-art-bolt"></span>';
    return '<div class="weather-art weather-art-' + scene + (weather.isDay === false ? ' weather-art-night' : '') +
      '" aria-hidden="true" data-weather-scene="' + scene + '">' + markup + '</div>';
  }

  var weatherRequestedFor = 0;
  function loadFallbackWeather(region, requestId) {
    var geo = region && region.adcode ? districts.getCityGeo(region.adcode) : null;
    if (!geo || !Number.isFinite(geo.lat) || !Number.isFinite(geo.lng) || weatherRequestedFor === requestId) return;
    if ((location.hash || '#/home').split('?')[0] !== '#/china') return;
    weatherRequestedFor = requestId;
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + geo.lat + '&longitude=' + geo.lng +
      '&current=temperature_2m,weather_code,wind_speed_10m,is_day&timezone=Asia%2FShanghai', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (requestId !== homeRequest || !j || !j.current || homeState.rawWeather) { return; }
        var c = j.current;
        var weatherAt = reliability.warningTime(c.time);
        if (!weatherAt || Date.now() - weatherAt >= 3600000 || weatherAt > Date.now() + 300000) return;
        var temp = Number.isFinite(c.temperature_2m) ? Math.round(c.temperature_2m) + '°C' : '';
        var wind = Number.isFinite(c.wind_speed_10m) ? Math.round(c.wind_speed_10m) + ' km/h' : '';
        var description = fallbackWeatherText(c.weather_code);
        if (!temp && !wind && !description) return;
        homeState.rawWeather = { temp: temp, weather: description, wind: wind, observedAt: weatherAt, isDay: c.is_day !== 0 };
        homeState.weatherSource = 'Open-Meteo';
        window.NDCore.recordDataCheck('Open-Meteo', Date.now());
        deriveHome(lang());
        var path = (location.hash || '#/home').split('?')[0];
        if (path === '#/home' || path === '#/china') { renderHomeRoute(); }
      })
      .catch(function () {});
  }

  function deriveHome(l) {
    var s = homeState;
    s.weather = localizeWeather(s.rawWeather, l);
    s.dataSource = i18n.dataSourceName(s.rawSource, l);
  }

  var homeRequest = 0;
  var localStatusTimer;
  function loadHomeData() {
    var requestId = ++homeRequest;
    var region = currentRegion();
    var l = lang();
    homeState.rawAlerts = [];
    homeState.rawWeather = null;
    homeState.weatherSource = '';
    homeState.hasData = false;
    setTimeout(function () {
      if (requestId === homeRequest && !homeState.rawWeather) { loadFallbackWeather(region, requestId); }
    }, 1200);
    deriveHome(l);
    homeState.adcode = region.adcode;
    return api.fetchAll(region, { requirePublished: true }).catch(function () {
      return { ok: false, alerts: [], weather: null, error: web('dataUnavailable'), source: '' };
    }).then(function (res) {
      if (requestId !== homeRequest) { return; }
      var raw = res.alerts || [];

      if (res.weather) {
        homeState.rawWeather = res.weather;
        homeState.weatherSource = res.source || '';
      }
      homeState.rawSource = res.source || '';
      homeState.rawAlerts = raw;
      if (!homeState.rawWeather) { loadFallbackWeather(region, requestId); }
      deriveHome(lang());

      homeState.loading = false;
      homeState.hasData = !!res.ok && !res.mock && Boolean(res.fetchedAt);
      homeState.error = res.ok ? '' : (res.error || web('dataUnavailable'));
      homeState.checkedAt = res.fetchedAt || api.getCityFreshness(region).checkedAt;
      scheduleLocalStatus();

      if (res.ok) {
        sessionStatus[region.adcode] = api.cityMapStatus(raw, res.fetchedAt || api.getCityFreshness(region).checkedAt);
      } else {
        retainCityStatus(region);
      }
      refreshMaps();

      var homePath = (location.hash || '#/home').split('?')[0];
      if (['#/home', '#/china'].includes(homePath)) {
        renderHomeRoute();
      }
    });
  }

  function initRegion() {
    var saved = wx.getStorageSync(REGION_KEY) || null;
    if (saved && saved.city) {
      homeState.province = saved.province || '';
      homeState.city = saved.city;
      homeState.adcode = saved.adcode || findCityAdcode(saved.province, saved.city);
      homeState.district = saved.district || '';
    } else {
      var defaultCity = config.defaultCity.name;
      var matched = cities.PROVINCES.find(function (p) {
        return p.city === defaultCity || p.name === defaultCity;
      });
      homeState.province = matched ? matched.name : '';
      homeState.city = defaultCity;
      homeState.adcode = matched ? matched.cityAdcode : '';
      homeState.district = '';
    }
    migrateSavedNotifications(homeState.adcode);
    loadHomeData();
  }

  function migrateSavedNotifications(adcode) {
    if (!adcode || wx.getStorageSync('saved_notif_migrated')) return;
    if (wx.getStorageSync('notif_enabled') === '1' && !savedPlaces.places().length) {
      savedPlaces.add({ id: 'cn-' + adcode });
    }
    wx.setStorageSync('saved_notif_migrated', '1');
  }

  function applyRegion(r) {
    if (r.city !== homeState.city || r.province !== homeState.province) homeState.checkedAt = null;
    if (r.district || String(r.adcode) !== selectedMapCity) selectedMapCity = '';
    wx.setStorageSync(REGION_KEY, r);
    homeState.province = r.province;
    homeState.city = r.city;
    homeState.adcode = r.adcode || findCityAdcode(r.province, r.city);
    homeState.district = r.district || '';
    homeState.loading = true;
    homeState.error = '';
    loadHomeData();
    renderHomeRoute();
  }

  /* ================================================================
   * 首页（预警中心）
   * ================================================================ */
  var PALETTE = ['#e3e7df', '#a4aea0', '#8fa8b5', '#f7c948', '#ff9433', '#ff5252',
    '#b388ff', '#46c263', '#ff7eb0', '#80deea', '#dce775', '#ffab91'];

  var homeFilter = { level: 'all', type: 'all', time: 'all' };

  function alertMs(a) {
    return a ? reliability.warningPeriod(a).start : null;
  }

  function scheduleLocalStatus() {
    clearTimeout(localStatusTimer);
    if (!homeState.hasData) return;
    var now = Date.now();
    var periodChanges = homeState.rawAlerts.flatMap(function (alert) {
      var periods = alert.areaPeriods?.length ? alert.areaPeriods : [alert.noticePeriod || reliability.warningPeriod(alert)];
      return periods.flatMap(function (period) { return [period.start, period.end]; });
    });
    var next = Math.min(...[homeState.checkedAt + reliability.maxAge, ...periodChanges].filter(function (time) { return time > now; }));
    if (Number.isFinite(next)) localStatusTimer = setTimeout(function () {
      renderHomeRoute();
      if (reliability.freshness(homeState.checkedAt) === 'available') scheduleLocalStatus();
    }, next - now);
  }

  function localWarningState() {
    var s = homeState;
    var knownDistricts = s.district ? districts.getDistricts(s.adcode).map(function (district) { return district.name; }) : [];
    var ready = s.hasData && !s.loading && !s.error && navigator.onLine !== false &&
      reliability.freshness(s.checkedAt) === 'available' && (!s.district || knownDistricts.includes(s.district));
    var active = [];
    var uncertain = false;
    var now = Date.now();
    if (ready) localizeList(s.rawAlerts, lang()).forEach(function (alert) {
      var scope = s.district ? districtScope(alert, s.district, s.city, knownDistricts) : 'included';
      if (scope === 'excluded') return;
      var validity = localNoticeValidity(alert, s.city, s.district, knownDistricts, now);
      alert.scopeUnconfirmed = scope === 'unknown';
      if (validity === 'active' && scope === 'included') {
        alert.status = safetyText(validity);
        active.push(alert);
      }
      else uncertain = true;
    });
    var status = active.length ? 'active' : ready && !uncertain ? 'clear' : 'unknown';
    var report = status === 'unknown' || uncertain ? api.getLastKnownCityWarnings(currentRegion()) : null;
    var activeIds = new Set(active.map(function (alert) { return alert.id; }));
    var past = report ? localizeList(report.alerts, lang()).filter(function (alert) {
      if (activeIds.has(alert.id)) return false;
      var scope = s.district ? districtScope(alert, s.district, s.city, knownDistricts) : 'included';
      alert.scopeUnconfirmed = scope === 'unknown';
      return scope !== 'excluded';
    }).sort(function (a, b) {
      return (b.issuedAt || alertMs(b) || 0) - (a.issuedAt || alertMs(a) || 0);
    }) : [];
    var label = status !== 'unknown' ? status : navigator.onLine === false ? 'offline' :
      past.length ? 'recentReport' : report ? 'latestResult' : 'checkOfficial';
    return { ready: ready, active: active, certain: ready && !uncertain,
      status: status, label: label, past: past, checkedAt: report?.checkedAt || s.checkedAt };
  }

  function officialWarningsLink(adcode) {
    var local = adcode === '440100' ? '<a href="https://www.tqyb.com.cn/weatherAlarm/" target="_blank" rel="noopener noreferrer">' +
      esc(localText('guangzhouOfficial')) + ' ↗</a>' : '';
    return local + '<a href="https://app.gjzwfw.gov.cn/jmopen/webapp/html5/zhyjssxx/index.html" target="_blank" rel="noopener noreferrer">' +
      esc(localText('official')) + ' ↗</a>';
  }

  function localStatusSummary(state) {
    var s = homeState;
    var localState = s.loading ? 'loading' :
      state.status === 'active' ? 'active' :
      state.status === 'clear' && state.certain ? 'clear' :
      state.checkedAt && reliability.freshness(state.checkedAt) === 'outdated' ? 'outdated' : 'unavailable';
    return '<p class="local-status" data-local-state="' + localState + '" role="status"><strong>' + esc(localText(state.label)) + '</strong>' +
      (s.loading ? '<span>' + esc(T().loading) + '</span>' : '') + '</p>' +
      (s.district && state.checkedAt ? '<p class="local-scope-note">' + esc(localText('cityFeed')) + '</p>' : '') +
      (!state.certain ? '<p class="local-official">' + officialWarningsLink(s.adcode) + '</p>' : '');
  }

  function localWarningCard(alert, historical) {
    var l = lang();
    var t = T(l);
    var urgent = !historical && navigator.onLine !== false && ['red', 'orange'].includes(alert.level) && reliability.warningValidity(alert) === 'active';
    var revisions = window.NDAlertRevisions;
    var periods = alert.areaPeriods?.length ? alert.areaPeriods : [alert.noticePeriod || reliability.warningPeriod(alert)];
    var guide = data.getGuides().find(function (entry) { return entry.name === alert.type; });
    var detail = '#/detail?id=' + encodeURIComponent(alert.id) + (historical ? '&history=1' : '');
    var scope = (alert.reportedAreas || []).join('、');
    var notice = [alert.noticeUrl, alert.sourceUrl].find(function (url) {
      return url && !/\/weather-warnings(?:\/|\?|$)/i.test(url);
    });
    var freshnessKey = historical ? 'outdated' : reliability.freshness(alert.checkedAt || homeState.checkedAt);
    var fields = [[t.affectedArea, scope ? i18n.areaName(scope, alert.cityName, l) || scope : localText('missing')],
      [t.issueBy, alert.issuingAgency ? i18n.orgName(alert.issuingAgency, l) : localText('missing')]];
    if (alert.issuedAt) fields.push([t.issueTime, reliability.beijingTime(alert.issuedAt, l)]);
    periods.forEach(function (period) {
      var location = period.name ? ' · ' + (i18n.areaName(period.name, alert.cityName, l) || period.name) : '';
      if (period.start) fields.push([revisions.text('starts', l) + location, reliability.beijingTime(period.start, l)]);
      if (period.end) fields.push([revisions.text('expires', l) + location, reliability.beijingTime(period.end, l)]);
    });
    return '<article class="alert-card local-warning-card ' + (historical ? 'local-warning-history' : 'lv-' + esc(alert.level)) + '"' + (urgent ? ' data-urgency="' + alert.level + '"' : '') + '><div class="alert-card-top">' +
      '<span class="level-badge">' + esc(alert.levelName) + '</span><span class="alert-card-type">' +
      esc(i18n.disasterName(alert.type, l)) + '</span><span class="alert-card-freshness" data-freshness="' + esc(freshnessKey) + '">' + esc(safetyText(freshnessKey)) + '</span></div><h3><a href="' + detail + '">' + esc(alert.title) + '</a></h3>' +
      '<p>' + esc(historical ? localText('pastNotice') : alert.status) + '</p>' +
      (alert.scopeUnconfirmed ? '<p>' + esc(localText('scopeUnknown')) + '</p>' : '') + '<dl>' + fields.map(function (field) {
        return '<div><dt>' + esc(field[0]) + '</dt><dd>' + esc(field[1]) + '</dd></div>';
      }).join('') + '</dl>' +
      (!historical && alert.instructions ? '<div class="local-agency-instructions"><strong>' + esc(revisions.text('instructions', l)) +
        '</strong><p lang="zh-CN">' + esc(alert.instructions) + '</p></div>' : '') +
      '<div class="local-warning-links">' + (notice ? '<a href="' + esc(notice) + '" target="_blank" rel="noopener noreferrer">' +
        esc(safetyText('originalLink')) + ' ↗</a>' : '<a href="' + detail + '&section=original">' + esc(safetyText('original')) + ' →</a>') +
      (guide ? '<a href="#/guide?topic=' + encodeURIComponent(guide.id) + '">' + esc(t.tabGuide) + ' →</a>' : '') + '</div></article>';
  }

  function applyHomeFilter(alerts) {
    var now = Date.now();
    return (alerts || []).filter(function (a) {
      if (homeFilter.level === 'critical' ? !['red', 'orange'].includes(a.level) : homeFilter.level !== 'all' && a.level !== homeFilter.level) { return false; }
      if (homeFilter.type !== 'all' && a.type !== homeFilter.type) { return false; }
      if (homeFilter.time !== 'all') {
        var ms = alertMs(a);
        if (!ms || ms > now || now - ms > (homeFilter.time === '24h' ? 86400000 : 604800000)) { return false; }
      }
      return true;
    });
  }
  function alertFilterBar(alerts, t) {
    var levels = [['all', web('all')], ['critical', safetyText('priorityNotices')], ['red', t.redAlert], ['orange', t.orangeAlert], ['yellow', t.yellowAlert], ['blue', t.blueAlert]];
    var types = [];
    alerts.forEach(function (a) { if (types.indexOf(a.type) < 0) { types.push(a.type); } });
    var typeOpts = '<option value="all">' + esc(web('all')) + '</option>' + types.map(function (ty) {
      return '<option value="' + esc(ty) + '"' + (homeFilter.type === ty ? ' selected' : '') + '>' + esc(i18n.disasterName(ty, lang())) + '</option>';
    }).join('');
    return '<div class="alert-filters" role="group">' +
      levels.map(function (lv) {
        return '<button type="button" class="gchip' + (homeFilter.level === lv[0] ? ' active' : '') + '" data-action="alert-filter" data-value="' + lv[0] + '">' + esc(lv[1]) + '</button>';
      }).join('') +
      '<select data-filter="type" aria-label="' + esc(web('disasterType')) + '">' + typeOpts + '</select>' +
      '<select data-filter="time" aria-label="' + esc(web('dataTime')) + '">' +
        '<option value="all"' + (homeFilter.time === 'all' ? ' selected' : '') + '>' + esc(web('all')) + '</option>' +
        '<option value="24h"' + (homeFilter.time === '24h' ? ' selected' : '') + '>' + esc(web('last24h')) + '</option>' +
        '<option value="7d"' + (homeFilter.time === '7d' ? ' selected' : '') + '>' + esc(web('last7d')) + '</option>' +
      '</select></div>';
  }
  function renderGlobalInto(el, embedded) {
    if (!el) { return; }
    if (!window.NDGlobal) {
      el.innerHTML = '<section class="section"><div class="container"><div class="state-box error">Global module unavailable</div></div></section>';
      return;
    }
    window.NDGlobal.render(el, {
      esc: esc, web: web, lang: lang, i18n: i18n, SVG: SVG, explainView: explainView, embedded: !!embedded
    });
  }

  function renderGlobal() {
    renderGlobalInto(viewEl, false);
  }

  var globe;
  function renderMainGlobe(force) {
    var scene = viewEl.querySelector('.orbit-scene');
    if (!scene) return;
    if (!globe) globe = __require('holo-globe').create(scene, lang());
    // Data must stay available when WebGL or Canvas is disabled.
    window.NDHomeMonitors.refresh(viewEl.querySelector('.home-monitors'), {
      api: api, cities: districts.allCityGeo(), lang: lang(), esc: esc,
      t: T(), web: web, safety: safetyText, icons: SVG, i18n,
      setMarkers: rows => globe?.setMarkers(rows)
    }, force);
  }

  function themeButtonContent() {
    var light = document.documentElement.dataset.theme === 'light';
    return '<span class="theme-toggle-icon" aria-hidden="true">' + (light ? '☾' : '☀') + '</span>' +
      '<span>' + esc(web(light ? 'darkTheme' : 'lightTheme')) + '</span>';
  }

  function toggleTheme() {
    var root = document.documentElement;
    var theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#f2f7fa' : '#071320';
    try { localStorage.setItem('ndw-theme', theme); } catch (error) { /* The active theme still works. */ }
    var content = themeButtonContent();
    document.querySelectorAll('[data-action="toggle-theme"]').forEach(function (button) {
      button.innerHTML = content;
    });
    document.querySelectorAll('input[data-action="toggle-theme-switch"]').forEach(function (input) {
      input.checked = theme === 'light';
    });
    if (globe) { globe.resize(); }
  }

  function mainSourceLabel() {
    return i18n.dataSourceName(homeState.rawSource || '华风爱科天气API', lang());
  }

  function clearMainHistoryWatchers() {}
  function setupMainHistory() {
    var panel = document.getElementById('mainHistory');
    if (!panel || !panel.isConnected || panel.dataset.started) return;
    if (window.NDCrisisMode?.enabled?.() && panel.dataset.crisisOverride !== '1') {
      panel.dataset.crisisDeferred = 'true';
      panel.innerHTML = '<div class="crisis-history-placeholder"><span>' +
        esc(window.NDCrisisMode.t('crisisBanner', lang())) + '</span>' +
        '<button type="button" class="btn btn-outline" data-action="load-crisis-history">' +
        esc(window.NDCrisisMode.t('loadCharts', lang())) + '</button></div>';
      return;
    }
    delete panel.dataset.crisisDeferred;
    function mountNow() {
      if (!panel.isConnected || panel.dataset.started) return;
      panel.dataset.started = 'true';
      window.NDDatabaseHistory.mount(panel);
      if (parseQuery(location.hash.split('?')[1]).category === 'analytics') {
        focusDetails('#mainHistory');
      }
    }
    if (parseQuery(location.hash.split('?')[1]).category === 'analytics') {
      mountNow();
    } else {
      window.requestAnimationFrame(function () { setTimeout(mountNow, 0); });
    }
  }

  function renderMainPage() {
    var l = lang();
    var title = web('mainTitle');
    var accent = { en: 'it arrives.', zh: '提前一步。', es: 'de que llegue.', fr: 'avant qu’il n’arrive.', it: 'prima che arrivi.', ja: 'いち早く把握。' }[l];
    var split = title.endsWith(accent) ? title.length - accent.length : title.length;
    var overview = ({
      en: ['Scroll to explore', 'Latest reports'],
      zh: ['向下滚动查看更多', '最新通报'],
      es: ['Desplázate para explorar', 'Últimos informes'],
      fr: ['Défiler pour explorer', 'Derniers rapports'],
      it: ['Scorri per esplorare', 'Ultimi rapporti'],
      ja: ['スクロールして見る', '最新の情報']
    })[l] || ['Scroll to explore', 'Latest reports'];
    var html = '<div class="main-landing">' +
      '<section class="main-hero">' +
        '<div class="orbit-scene"><canvas id="bgGlobe" class="bg-globe" aria-hidden="true"></canvas>' +
          '<button type="button" class="orbit-toggle" hidden></button></div>' +
        '<div class="main-landing-inner"><div class="main-copy">' +
          '<div class="monitor-kicker"><svg viewBox="0 0 36 18" aria-hidden="true"><path d="M1 10h8l4-7 6 13 4-9 3 3h9"/></svg>' + esc(web('mainKicker')) + '</div>' +
          '<h1>' + esc(title.slice(0, split)) + '<span>' + esc(title.slice(split)) + '</span></h1>' +
          '<p>' + esc(web('mainIntro')) + '</p>' +
          '<div class="main-actions">' +
            '<a class="btn btn-outline" href="#/china">' + SVG.iPin + esc(web('mainChinaCta')) + '&nbsp;→</a>' +
            '<a class="btn btn-green" href="#/global">' + SVG.iGlobe + esc(web('mainGlobalCta')) + '&nbsp;→</a>' +
            '<a class="btn btn-outline" href="#/bulletins">' + SVG.iBell + esc(web('bulletinsNav')) + '&nbsp;→</a>' +
            '<a class="btn btn-outline" href="#/home?category=analytics">' + SVG.iChart + esc(window.NDDatabaseHistory.title()) + '&nbsp;↓</a>' +
          '</div>' +
        '</div></div>' +
        '<button class="hero-scroll" type="button" aria-controls="homeOverview">' +
          esc(overview[0]) + '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 5l6 6 6-6M4 10l6 6 6-6"/></svg>' +
        '</button>' +
      '</section>' +
      '<div class="main-landing-inner">' +
        '<div class="home-intro"><h2 tabindex="-1" id="homeOverview">' + esc(overview[1]) + '</h2>' +
        '<nav class="hero-jumps" aria-label="' + esc(web('mainTab')) + '">' +
          '<button type="button" data-jump=".home-monitors">' + SVG.iGlobe + esc(web('monitorNav')) + '</button>' +
          '<button type="button" data-jump="#homeForecast">' + SVG.iWind + esc(window.NDHeroOverlay.forecast(l)) + '</button>' +
          '<button type="button" data-jump="#mainHistory">' + SVG.iChart + esc(window.NDDatabaseHistory.title()) + '</button>' +
        '</nav></div>' +
        '<section class="home-monitors" aria-label="' + esc(web('monitorNav')) + '"></section>' +
        (window.NDRegionalFeeds ? window.NDRegionalFeeds.homeRowHtml(l) : '') +
        '<div class="main-source-badges"><span class="eyebrow" data-main-source data-feed="weathercn">' + esc(mainSourceLabel()) + '</span>' +
          [['GDACS', 'gdacs'], ['USGS', 'usgs'], ['NWS', 'nws']].map(function (source) {
            return '<span class="eyebrow" data-feed="' + source[1] + '">' + esc(source[0]) + '</span>';
          }).join('') +
          '<a href="#/settings?section=sources">' + esc(web('sourcesNav')) + ' →</a></div>' +
        savedPlaces.panel() +
        '<section id="homeForecast"></section>' +
        '<div class="home-section-divider" aria-hidden="true"></div>' +
        '<section id="mainHistory" class="db-body" aria-label="' + esc(window.NDDatabaseHistory.title()) + '"></section><section id="forecastSkill"></section>' +
      '</div>' +
    '</div>';
    viewEl.innerHTML = html;
    window.NDCore.setTitle(web('mainTab'));
    document.body.classList.add('main-page');
    renderMainGlobe();
    savedPlaces.render();
    if (!window.NDCrisisMode?.enabled?.()) {
      window.NDForecast?.mount(document.getElementById('homeForecast'), l);
      window.NDForecast?.performancePanel(document.getElementById('forecastSkill'), l);
    }
    setupMainHistory();
    viewEl.querySelector('.hero-scroll').onclick = function () {
      var still = matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.matches('.reduce-motion,.crisis-mode');
      viewEl.querySelector('#homeOverview').focus({ preventScroll: true });
      viewEl.querySelector('.home-intro').scrollIntoView({ block: 'start', behavior: still ? 'instant' : 'smooth' });
    };
    var jumps = viewEl.querySelector('.hero-jumps');
    function highlightSection(e) {
      var item = e.target.closest('[data-jump]');
      if (!item) return;
      jumps.style.setProperty('--dock-left',item.offsetLeft+'px');
      jumps.style.setProperty('--dock-width',item.offsetWidth+'px');
    }
    jumps.addEventListener('pointerover', highlightSection);
    jumps.addEventListener('focusin', highlightSection);
    jumps.addEventListener('click', function (e) {
      var item = e.target.closest('[data-jump]');
      if (item) focusDetails(item.dataset.jump);
    });
    window.NDRegionalFeeds?.hydrateHome?.(l);
    window.NDAlertInbox?.updateBadges?.();
    explainView();
  }

  function renderHomeRoute() {
    var path = (location.hash || '#/home').split('?')[0];
    if (path === '#/china') { renderHome(); }
    else if (path === '#/home') {
      var source = viewEl.querySelector('[data-main-source]');
      if (!source) { renderMainPage(); return; }
      source.textContent = mainSourceLabel();
      renderMainGlobe();
    }
  }

  var dbState = {
    category: 'earthquake', page: 1, minMag: 0, q: '', usMonth: '', usSev: 'all',
    eq: null, gdacs: null, china: null, usIndex: null, usByMonth: Object.create(null),
    loading: false, error: '', eqRows: null, gdacsRows: null, usRows: null
  };
  var DB_PAGE_SIZE = 50;
  var dbRequest = 0;

  var dbLabels = {
    seismic: { zh: '地震及其他地震动事件', en: 'Seismic events', es: 'Eventos sísmicos', fr: 'Événements sismiques', it: 'Eventi sismici', ja: '地震および関連事象' },
    archiveSource: { zh: '档案来源', en: 'Archive source', es: 'Fuente del archivo', fr: 'Source des archives', it: 'Fonte dell’archivio', ja: 'アーカイブ出典' },
    eventId: { zh: '事件编号', en: 'Event ID', es: 'ID del evento', fr: 'Identifiant', it: 'ID evento', ja: 'イベントID' },
    gdacsStart: { zh: '开始日期', en: 'Start date', es: 'Fecha de inicio', fr: 'Date de début', it: 'Data di inizio', ja: '開始日' },
    usMonth: { zh: '月份', en: 'Month', es: 'Mes', fr: 'Mois', it: 'Mese', ja: '月' },
    usEvent: { zh: '预警事件', en: 'Alert event', es: 'Evento de alerta', fr: 'Événement d’alerte', it: 'Evento di allerta', ja: '警報種別' },
    usStates: { zh: '州/属地', en: 'States / areas', es: 'Estados / áreas', fr: 'États / zones', it: 'Stati / aree', ja: '州・地域' },
    usMsgType: { zh: '消息类型', en: 'Message type', es: 'Tipo de mensaje', fr: 'Type de message', it: 'Tipo di messaggio', ja: 'メッセージ種別' },
    usMonthsIndexed: { zh: '已索引月份', en: 'Indexed months', es: 'Meses indexados', fr: 'Mois indexés', it: 'Mesi indicizzati', ja: 'インデックス済み月数' },
    usNote: {
      zh: '保留按发布时间采集到的 NWS 天气警报及更新；可按月份与严重级别筛选。',
      en: 'Retained NWS alert messages and updates sorted newest first. Filter by month or severity below.',
      es: 'Mensajes e historial del NWS ordenados del más reciente al más antiguo; filtra por mes o gravedad.',
      fr: 'Messages et mises à jour NWS archivés du plus récent au plus ancien ; filtrez par mois ou gravité.',
      it: 'Messaggi e aggiornamenti NWS archiviati dal più recente al meno recente; filtra per mese o gravità.',
      ja: '発表時刻順に保存された NWS 警報と更新履歴です。月や深刻度で絞り込めます。'
    }
  };
  function dbLabel(key) { return dbLabels[key][lang()] || dbLabels[key].en; }
  function usAreaLabel(code) {
    var areas = window.NDLiveBulletins && window.NDLiveBulletins.areas;
    return (areas && areas[code]) ? areas[code] + ' (' + code + ')' : code;
  }
  function usSeverityText(sev) {
    var key = String(sev || '').toLowerCase();
    if (window.NDLiveBulletins && window.NDLiveBulletins.severityLabel) {
      return window.NDLiveBulletins.severityLabel(key, lang());
    }
    return sev || '—';
  }
  function dbFormat(value, dateOnly) {
    return window.NDCore.formatLocalDate(value, lang(), dateOnly);
  }
  function dbDepth(depth) {
    return Number.isFinite(depth) ? depth.toFixed(1) + ' km' : '—';
  }
  function dbCoordinates(lon, lat) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return '—';
    return Math.abs(lat).toFixed(2) + '°' + (lat < 0 ? 'S' : 'N') + ', ' + Math.abs(lon).toFixed(2) + '°' + (lon < 0 ? 'W' : 'E');
  }
  function dbWarningIssue(warning) {
    return reliability.warningTime(warning.IssueTime || warning.issueTime);
  }
  function dbAlertTitle(a) {
    var desc = a.Description || {};
    if (lang() === 'en' && desc.English) return desc.English;
    return i18n.alertTitle(desc.Localized || desc.English || a.HeadlineText || a.title || a.Type || '—', a.Type, String(a.AlarmLevel || '').toLowerCase(), lang());
  }
  function dbAlertLevel(value) {
    var key = { green: 'gdacsGreen', orange: 'gdacsOrange', red: 'gdacsRed' }[String(value).toLowerCase()];
    return key ? web(key) : value || '—';
  }
  function dbCategories() {
    return [
      ['china', web('chinaStatus')],
      ['us', web('bulletinsNav')],
      ['earthquake', dbLabel('seismic')],
      ['WF', web('gdacsWildfire')],
      ['FL', web('gdacsFlood')],
      ['TC', web('gdacsCyclone')],
      ['DR', web('gdacsDrought')],
      ['VO', web('gdacsVolcano')],
      ['TS', web('gdacsTsunami')]
    ];
  }
  function dbCategoryLabel(cat) {
    if (cat === 'china') return web('chinaStatus');
    if (cat === 'us') return web('bulletinsNav');
    if (cat === 'earthquake') { return web('earthquakeType'); }
    if (cat === 'WF') { return web('gdacsWildfire'); }
    if (cat === 'FL') { return web('gdacsFlood'); }
    if (cat === 'TC') { return web('gdacsCyclone'); }
    if (cat === 'VO') { return web('gdacsVolcano'); }
    if (cat === 'TS') { return web('gdacsTsunami'); }
    return web('gdacsDrought');
  }
  function dbPager(pages) {
    return '<div class="db-pager">' +
      '<button type="button" class="db-page-btn" data-action="db-page" aria-label="' + esc(T().prevStep) + '" data-v="prev"' + (dbState.page <= 1 ? ' disabled' : '') + '>‹</button>' +
      '<span>' + dbState.page + ' / ' + pages + '</span>' +
      '<button type="button" class="db-page-btn" data-action="db-page" aria-label="' + esc(T().nextStep) + '" data-v="next"' + (dbState.page >= pages ? ' disabled' : '') + '>›</button>' +
    '</div>';
  }

  function renderDatabase() {
    window.NDDatabaseHistory.unmount();
    var cats = dbCategories();
    if (!cats.some(function (c) { return c[0] === dbState.category; })) dbState.category = 'earthquake';
    viewEl.innerHTML = '<section class="database-page"><div class="container">' +
      '<div class="db-head"><h1>' + esc(web('databaseTitle')) + '</h1><p>' + esc(web('databaseSub')) + '</p><p class="db-note">' + esc(web('databaseDailyNote')) + '</p></div>' +
      '<div class="db-tabs">' + cats.map(function (c) {
        return '<button type="button" class="db-tab' + (dbState.category === c[0] ? ' active' : '') + '" data-action="db-cat" aria-pressed="' + (dbState.category === c[0]) + '" data-v="' + c[0] + '">' + esc(c[1]) + '</button>';
      }).join('') + '</div>' +
      '<div id="dbBody" class="db-body"></div>' +
      '<div id="dbModal" class="db-modal" hidden></div>' +
      '<p class="global-foot global-credits">' + esc(web('credits')) + ': ' +
        '<a href="https://earthquake.usgs.gov" target="_blank" rel="noopener noreferrer">USGS</a> · ' +
        '<a href="https://www.gdacs.org" target="_blank" rel="noopener noreferrer">GDACS</a> · ' +
        '<a href="https://www.weather.gov" target="_blank" rel="noopener noreferrer">NWS</a>' +
      '</p>' +
    '</div></section>';
    window.NDCore.setTitle(web('database'));
    loadDatabase();
  }

  function normalizeGdacsCatalog(data) {
    if (data && Array.isArray(data.features)) return data;
    if (!data || !Array.isArray(data.rows)) throw new Error(web('dataUnavailable'));
    return {
      version: data.version || 1,
      features: data.rows.map(function (r) {
        var eventtype = r[0] || '';
        var eventid = r[1];
        var places = Array.isArray(r[6]) ? r[6] : [];
        var country = places.map(function (c) { return (c && (c.countryname || c.iso2)) || ''; }).filter(Boolean).join(', ');
        var iso3 = places.map(function (c) { return (c && c.iso2) || ''; }).filter(Boolean).join(' ');
        return {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: Array.isArray(r[5]) ? r[5] : [] },
          properties: {
            eventtype: eventtype,
            eventid: eventid,
            alertlevel: r[2] || '',
            name: r[3] || '',
            fromdate: r[4] || '',
            datemodified: typeof r[9] === 'string' && r[9] ? r[9] : '',
            country: country,
            iso3: iso3,
            url: { report: eventtype && eventid != null ? 'https://www.gdacs.org/report.aspx?eventtype=' + encodeURIComponent(eventtype) + '&eventid=' + encodeURIComponent(eventid) : '' }
          }
        };
      })
    };
  }

  function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  function validateUsIndex(idx) {
    if (!isPlainObject(idx) || !isPlainObject(idx.months)) return false;
    return Object.keys(idx.months).every(function (month) {
      var count = idx.months[month];
      return /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && Number.isInteger(count) && count >= 0;
    });
  }

  function validateUsMonth(monthData, month, expectedCount) {
    if (!isPlainObject(monthData)) return false;
    var days = Object.keys(monthData);
    var total = 0;
    for (var i = 0; i < days.length; i++) {
      var day = days[i];
      if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(day) || day.slice(0, 7) !== month) return false;
      var list = monthData[day];
      if (!Array.isArray(list)) return false;
      for (var j = 0; j < list.length; j++) {
        var r = list[j];
        if (!Array.isArray(r) || r.length < 6) return false;
        if (typeof r[0] !== 'string' || !r[0]) return false;
        if (typeof r[1] !== 'string' || !Number.isFinite(Date.parse(r[1]))) return false;
        if (r[2] != null && typeof r[2] !== 'string') return false;
        if (r[3] != null && typeof r[3] !== 'string') return false;
        if (!Array.isArray(r[4]) || !r[4].every(function (c) { return typeof c === 'string'; })) return false;
        if (typeof r[5] !== 'string') return false;
      }
      total += list.length;
    }
    if (typeof expectedCount === 'number' && expectedCount > 0 && total === 0) return false;
    return true;
  }

  function loadDatabase() {
    if (!document.getElementById('dbBody')) { return; }
    var category = dbState.category;
    var request = ++dbRequest;
    dbState.error = '';

    if (category === 'us') {
      var needIndex = !dbState.usIndex;
      var targetMonth = dbState.usMonth;
      var hasCachedMonth = Boolean(targetMonth && Object.prototype.hasOwnProperty.call(dbState.usByMonth, targetMonth));
      var needMonth = !targetMonth || !hasCachedMonth;
      dbState.loading = needIndex || needMonth;
      renderDbBody();
      if (!dbState.loading) return;
      (dbState.usIndex
        ? Promise.resolve(dbState.usIndex)
        : fetch('public-data/nws-history/index.json', { cache: 'no-cache' }).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
          })
      ).then(function (idx) {
        if (request !== dbRequest) return null;
        if (!validateUsIndex(idx)) throw new Error(web('dataUnavailable'));
        dbState.usIndex = idx;
        var months = Object.keys(idx.months).sort();
        if (!dbState.usMonth || !Object.prototype.hasOwnProperty.call(idx.months, dbState.usMonth)) {
          dbState.usMonth = months[months.length - 1] || '';
        }
        var m = dbState.usMonth;
        if (!m) return {};
        if (Object.prototype.hasOwnProperty.call(dbState.usByMonth, m)) return dbState.usByMonth[m];
        return fetch('public-data/nws-history/' + encodeURIComponent(m) + '.json', { cache: 'no-cache' }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        }).then(function (monthData) {
          if (request !== dbRequest) return null;
          if (!validateUsMonth(monthData, m, idx.months[m])) throw new Error(web('dataUnavailable'));
          dbState.usByMonth[m] = monthData;
          return monthData;
        });
      }).then(function (result) {
        if (request !== dbRequest || result === null) return;
        dbState.loading = false;
        renderDbBody();
      }).catch(function (err) {
        if (request !== dbRequest) return;
        dbState.loading = false;
        dbState.error = String(err && err.message ? err.message : err);
        renderDbBody();
      });
      return;
    }

    var key = category === 'earthquake' ? 'eq' : category === 'china' ? 'china' : 'gdacs';
    dbState.loading = !dbState[key];
    renderDbBody();
    if (!dbState.loading) return;
    var req = key === 'gdacs'
      ? fetch('public-data/history-catalog/gdacs.json', { cache: 'no-cache' }).then(function (r) {
          if (r.ok) return r.json();
          return fetch('public-data/gdacs-disaster-history.json', { cache: 'no-cache' }).then(function (fb) {
            if (!fb.ok) throw new Error('HTTP ' + fb.status);
            return fb.json();
          });
        }).then(normalizeGdacsCatalog)
      : fetch(category === 'china' ? 'public-data/china-warning-history.json' : 'public-data/global-quakes-history.json', { cache: 'no-cache' }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        });
    req.then(function (data) {
      if (request !== dbRequest) { return; }
      var field = key === 'china' ? 'records' : key === 'eq' ? 'rows' : 'features';
      if (!data || !Array.isArray(data[field])) throw new Error(web('dataUnavailable'));
      if (key === 'eq') data.rows = GdacsStatus.uniqueCatalogRows(data.rows);
      dbState[key] = data;
      dbState.loading = false;
      renderDbBody();
    }).catch(function (err) {
      if (request !== dbRequest) { return; }
      dbState.loading = false;
      dbState.error = String(err && err.message ? err.message : err);
      renderDbBody();
    });
  }

  function renderDbBody() {
    var body = document.getElementById('dbBody');
    if (!body) { return; }
    body.setAttribute('aria-busy', String(dbState.loading));
    if (dbState.loading) { body.innerHTML = '<div class="state-box"><div class="spinner"></div>' + esc(T().loading) + '</div>'; return; }
    if (dbState.error) { body.innerHTML = '<div class="state-box error">' + esc(web('dataUnavailable')) + ' · ' + esc(dbState.error) + ' <button type="button" class="btn btn-outline" data-action="db-retry">' + esc(web('retryFetch')) + '</button></div>'; return; }
    if (dbState.category === 'china') { renderDbChina(body); }
    else if (dbState.category === 'us') { renderDbUs(body); }
    else if (dbState.category === 'earthquake') { renderDbEarthquake(body); }
    else { renderDbGdacs(body); }
  }

  function dbStat(label, value, recordIndex, magnitude) {
    var action = recordIndex >= 0 ? ' data-kind="earthquake" data-idx="' + recordIndex + '"' : '';
    return '<button type="button" class="detail-card-link" data-action="' + (action ? 'db-row' : 'db-show-records') + '"' + action +
      '><span>' + esc(label) + '</span><b style="color:' + window.NDCore.magnitudeColor(magnitude, true) + '">' + esc(value) + '</b></button>';
  }

  function renderDbEarthquake(body) {
    var q = dbState.q.toLowerCase();
    var rows = ((dbState.eq && dbState.eq.rows) || []).filter(function (r) {
      return (dbState.minMag === 0 || Number(r[4]) >= dbState.minMag) && (!q || [r[5], r[6], r[7]].join(' ').toLowerCase().includes(q));
    });
    rows.sort(function (a, b) { return b[0] - a[0]; });
    dbState.eqRows = rows;
    var pages = Math.max(1, Math.ceil(rows.length / DB_PAGE_SIZE));
    dbState.page = Math.min(dbState.page, pages);
    var start = (dbState.page - 1) * DB_PAGE_SIZE;
    var slice = rows.slice(start, start + DB_PAGE_SIZE);
    var max = rows.reduce(function (m, r) { return Math.max(m, Number(r[4])); }, -Infinity);
    var minOpts = [0, 2.5, 4.5, 6, 7].map(function (v) {
      var label = v === 0 ? web('all') : 'M' + v + '+';
      return '<option value="' + v + '"' + (dbState.minMag === v ? ' selected' : '') + '>' + esc(label) + '</option>';
    }).join('');
    var html = '<div class="db-stats">' +
      dbStat(web('totalRecords'), rows.length) +
      dbStat(web('maxMagnitude'), rows.length ? 'M' + max.toFixed(1) : '—', rows.findIndex(function (r) { return Number(r[4]) === max; }), rows.length ? max : null) +
      dbStat(web('historyRange'), rows.length ? dbFormat(rows[rows.length - 1][0], true) + ' → ' + dbFormat(rows[0][0], true) : '—') +
      '</div>' +
      '<div class="db-toolbar">' +
      '<input id="dbSearch" class="db-search" data-db-q type="search" value="' + esc(dbState.q) + '" placeholder="' + esc(web('dbSearchHint')) + '" aria-label="' + esc(web('dbSearchHint')) + '">' +
      '<button type="button" class="db-search-btn" data-action="db-search">' + esc(web('searchTitle')) + '</button>' +
      '<label class="gfl" for="dbMinMag">' + esc(web('magnitude')) + '</label>' +
      '<select id="dbMinMag" data-db-minmag>' + minOpts + '</select>' +
      '<span class="db-count">' + rows.length + ' ' + esc(web('records')) + '</span></div>' +
      '<div class="db-table-wrap"><table class="db-table"><thead><tr>' +
        '<th>' + esc(web('dataTime')) + '</th><th>' + esc(web('magnitude')) + '</th><th>' + esc(web('locationLabel')) + '</th><th>' + esc(web('depth')) + '</th><th>' + esc(web('coordinates')) + '</th>' +
      '</tr></thead><tbody>' +
      (slice.length ? slice.map(function (r, i) {
        var mag = Number(r[4]);
        return '<tr class="db-row" data-action="db-row" data-kind="earthquake" data-idx="' + (start + i) + '" tabindex="0"><td>' + esc(dbFormat(r[0])) + '</td><td><span class="db-mag" style="color:' + window.NDCore.magnitudeColor(mag, true) + '">M' + mag.toFixed(1) + '</span></td>' +
          '<td>' + esc(r[5]) + '</td><td>' + dbDepth(r[3]) + '</td><td>' + dbCoordinates(r[1], r[2]) + '</td></tr>';
      }).join('') : '<tr><td colspan="5" class="db-empty">' + esc(web('noMatch')) + '</td></tr>') +
      '</tbody></table></div>' + dbPager(pages);
    body.innerHTML = html;
  }

  function renderDbChina(body) {
    var records = ((dbState.china && dbState.china.records) || []).filter(function (r) {
      return JSON.stringify(r.alert).toLowerCase().includes(dbState.q.toLowerCase());
    }).sort(function (a, b) { return b.lastSeen - a.lastSeen; });
    dbState.chinaRows = records;
    var pages = Math.max(1, Math.ceil(records.length / DB_PAGE_SIZE));
    dbState.page = Math.min(dbState.page, pages);
    var start = (dbState.page - 1) * DB_PAGE_SIZE;
    body.innerHTML = '<p>' + (window.NDLocale.phrase('保留实际采集到的预警及更新版本；不能保证包含采集开始前或两次查询之间的全部预警。','Retains observed alerts and revisions. Alerts before collection began or between queries may be missing.',lang())) + '</p>' +
      '<div class="db-toolbar"><input id="dbSearch" class="db-search" data-db-q aria-label="' + esc(web('dbSearchHint')) + '" type="search" value="' + esc(dbState.q) + '" placeholder="' + esc(web('dbSearchHint')) + '"><button class="btn btn-outline" data-action="db-search">' + (window.NDLocale.phrase('搜索','Search',lang())) + '</button></div>' +
      '<div class="db-table-wrap"><table class="db-table"><thead><tr><th>' + esc(T().issueTime) + '</th><th>' + esc(web('chinaStatus')) + '</th></tr></thead><tbody>' +
      (records.length ? records.slice(start, start + DB_PAGE_SIZE).map(function (r, i) {
        var a = r.alert;
        return '<tr class="db-row" data-action="db-row" data-kind="china" data-idx="' + (start + i) + '" tabindex="0"><td>' + esc(dbFormat(dbWarningIssue(a))) + '</td><td>' + esc(dbAlertTitle(a)) + '</td></tr>';
      }).join('') : '<tr><td colspan="2" class="db-empty">' + esc(web('noMatch')) + '</td></tr>') + '</tbody></table></div>' + dbPager(pages);
  }

  function renderDbUs(body) {
    var idx = dbState.usIndex || {};
    var monthCounts = idx.months || {};
    var months = Object.keys(monthCounts).sort().reverse();
    var monthData = (dbState.usMonth && dbState.usByMonth[dbState.usMonth]) || {};
    var q = dbState.q.toLowerCase();
    var allRows = [];
    Object.keys(monthData).forEach(function (day) {
      if (Array.isArray(monthData[day])) {
        monthData[day].forEach(function (item) { allRows.push(item); });
      }
    });
    var rows = allRows.filter(function (r) {
      var sev = String(r[3] || '').toLowerCase();
      if (dbState.usSev !== 'all' && sev !== dbState.usSev) return false;
      if (!q) return true;
      var states = Array.isArray(r[4]) ? r[4] : [];
      return [r[2], r[3], states.join(' '), states.map(usAreaLabel).join(' '), r[5], r[0]].join(' ').toLowerCase().includes(q);
    });
    rows.sort(function (a, b) { return (Date.parse(b[1]) || 0) - (Date.parse(a[1]) || 0); });
    dbState.usRows = rows;
    var pages = Math.max(1, Math.ceil(rows.length / DB_PAGE_SIZE));
    dbState.page = Math.min(dbState.page, pages);
    var start = (dbState.page - 1) * DB_PAGE_SIZE;
    var slice = rows.slice(start, start + DB_PAGE_SIZE);
    var monthOpts = months.map(function (m) {
      return '<option value="' + esc(m) + '"' + (dbState.usMonth === m ? ' selected' : '') + '>' + esc(m + ' (' + monthCounts[m] + ')') + '</option>';
    }).join('');
    var sevOpts = [['all', web('all')], ['extreme', usSeverityText('extreme')], ['severe', usSeverityText('severe')], ['moderate', usSeverityText('moderate')], ['minor', usSeverityText('minor')]].map(function (opt) {
      return '<option value="' + esc(opt[0]) + '"' + (dbState.usSev === opt[0] ? ' selected' : '') + '>' + esc(opt[1]) + '</option>';
    }).join('');
    body.innerHTML = '<p>' + esc(dbLabel('usNote')) + '</p>' +
      '<div class="db-stats">' +
        dbStat(web('totalRecords'), rows.length) +
        dbStat(dbLabel('usMonthsIndexed'), months.length) +
        dbStat(web('historyRange'), rows.length ? dbFormat(rows[rows.length - 1][1], true) + ' → ' + dbFormat(rows[0][1], true) : '—') +
      '</div>' +
      '<div class="db-toolbar">' +
        '<input id="dbSearch" class="db-search" data-db-q type="search" value="' + esc(dbState.q) + '" placeholder="' + esc(web('dbSearchHint')) + '" aria-label="' + esc(web('dbSearchHint')) + '">' +
        '<button type="button" class="db-search-btn" data-action="db-search">' + esc(web('searchTitle')) + '</button>' +
        '<label class="gfl" for="dbUsMonth">' + esc(dbLabel('usMonth')) + '</label>' +
        '<select id="dbUsMonth" data-db-usmonth>' + monthOpts + '</select>' +
        '<label class="gfl" for="dbUsSev">' + esc(web('severity')) + '</label>' +
        '<select id="dbUsSev" data-db-ussev>' + sevOpts + '</select>' +
        '<span class="db-count">' + rows.length + ' ' + esc(web('records')) + '</span>' +
      '</div>' +
      '<div class="db-table-wrap"><table class="db-table"><thead><tr>' +
        '<th>' + esc(web('dataTime')) + '</th><th>' + esc(dbLabel('usEvent')) + '</th><th>' + esc(web('severity')) + '</th><th>' + esc(dbLabel('usStates')) + '</th><th>' + esc(dbLabel('usMsgType')) + '</th>' +
      '</tr></thead><tbody>' +
      (slice.length ? slice.map(function (r, i) {
        var sevKey = String(r[3] || '').toLowerCase();
        var states = (Array.isArray(r[4]) ? r[4] : []).map(usAreaLabel).join(', ') || '—';
        return '<tr class="db-row" data-action="db-row" data-kind="us" data-idx="' + (start + i) + '" tabindex="0"><td>' + esc(dbFormat(r[1])) + '</td>' +
          '<td>' + esc(r[2] || '—') + '</td>' +
          '<td><span class="db-alert ' + esc(sevKey) + '">' + esc(usSeverityText(r[3])) + '</span></td>' +
          '<td>' + esc(states) + '</td><td>' + esc(r[5] || '—') + '</td></tr>';
      }).join('') : '<tr><td colspan="5" class="db-empty">' + esc(web('noMatch')) + '</td></tr>') +
      '</tbody></table></div>' + dbPager(pages);
  }

  function renderDbGdacs(body) {
    var q = dbState.q.toLowerCase();
    var features = ((dbState.gdacs && dbState.gdacs.features) || []).filter(function (f) {
      if (!f || !f.properties || f.properties.eventtype !== dbState.category) { return false; }
      if (!q) { return true; }
      var p = f.properties;
      return [p.name, p.country, p.eventtype, p.iso3, p.eventid].join(' ').toLowerCase().includes(q);
    });
    var hasModified = features.some(function (f) {
      return Number.isFinite(GdacsStatus.time((f.properties || {}).datemodified));
    });
    function gdacsSortKey(p) {
      var mod = GdacsStatus.time(p.datemodified);
      if (Number.isFinite(mod)) return { hasMod: 1, time: mod };
      var start = GdacsStatus.time(p.fromdate);
      return { hasMod: 0, time: Number.isFinite(start) ? start : -Infinity };
    }
    features.sort(function (a, b) {
      var ak = gdacsSortKey(a.properties || {}), bk = gdacsSortKey(b.properties || {});
      return (bk.hasMod - ak.hasMod) || (bk.time - ak.time);
    });
    dbState.gdacsRows = features;
    var pages = Math.max(1, Math.ceil(features.length / DB_PAGE_SIZE));
    dbState.page = Math.min(dbState.page, pages);
    var start = (dbState.page - 1) * DB_PAGE_SIZE;
    var slice = features.slice(start, start + DB_PAGE_SIZE);
    var counts = { green: 0, orange: 0, red: 0 };
    var minRange = Infinity, maxRange = -Infinity;
    features.forEach(function (f) {
      var p = f.properties || {};
      var a = String(p.alertlevel || '').toLowerCase();
      if (counts[a] != null) { counts[a] += 1; }
      var ts = GdacsStatus.time(hasModified ? p.datemodified : p.fromdate);
      if (Number.isFinite(ts)) {
        if (ts < minRange) minRange = ts;
        if (ts > maxRange) maxRange = ts;
      }
    });
    var rangeText = minRange <= maxRange ? dbFormat(minRange, true) + ' → ' + dbFormat(maxRange, true) : '—';
    var dateHeading = hasModified ? web('gdacsUpdated') : dbLabel('gdacsStart');
    var html = '<div class="db-stats">' +
      dbStat(web('gdacsEvents'), features.length) +
      dbStat(web('gdacsAlert'), ['green', 'orange', 'red'].map(function (level) { return dbAlertLevel(level) + ' ' + counts[level]; }).join(' · ')) +
      dbStat(web('historyRange'), rangeText) +
      '</div>' +
      '<div class="db-toolbar">' +
      '<input id="dbSearch" class="db-search" data-db-q type="search" value="' + esc(dbState.q) + '" placeholder="' + esc(web('dbSearchHint')) + '" aria-label="' + esc(web('dbSearchHint')) + '">' +
      '<button type="button" class="db-search-btn" data-action="db-search">' + esc(web('searchTitle')) + '</button>' +
      '<span class="db-count">' + features.length + ' ' + esc(web('records')) + '</span></div>' +
      '<div class="db-table-wrap"><table class="db-table"><thead><tr>' +
        '<th>' + esc(dateHeading) + '</th><th>' + esc(web('hazardType')) + '</th><th>' + esc(web('locationLabel')) + '</th><th>' + esc(web('countryLabel')) + '</th><th>' + esc(web('gdacsAlert')) + '</th><th>' + esc(web('coordinates')) + '</th>' +
      '</tr></thead><tbody>' +
      (slice.length ? slice.map(function (f, i) {
        var p = f.properties || {};
        var c = (f.geometry && f.geometry.coordinates) || [];
        var url = GdacsStatus.reportUrl(p.url && p.url.report);
        var name = esc(p.name || '—');
        var cellDate;
        if (hasModified) {
          if (Number.isFinite(GdacsStatus.time(p.datemodified))) cellDate = dbFormat(p.datemodified);
          else if (Number.isFinite(GdacsStatus.time(p.fromdate))) cellDate = dbLabel('gdacsStart') + ': ' + dbFormat(p.fromdate);
          else cellDate = '—';
        } else {
          cellDate = dbFormat(p.fromdate);
        }
        return '<tr class="db-row" data-action="db-row" data-kind="gdacs" data-idx="' + (start + i) + '" tabindex="0"><td>' + esc(cellDate) + '</td>' +
          '<td>' + esc(dbCategoryLabel(p.eventtype)) + '</td>' +
          '<td>' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" data-action="noop">' + name + '</a>' : name) + '</td>' +
          '<td>' + esc(p.country || '—') + '</td>' +
          '<td><span class="db-alert ' + esc(String(p.alertlevel || '').toLowerCase()) + '">' + esc(dbAlertLevel(p.alertlevel)) + '</span></td>' +
          '<td>' + dbCoordinates(c[0], c[1]) + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="db-empty">' + esc(web('noMatch')) + '</td></tr>') +
      '</tbody></table></div>' + dbPager(pages);
    body.innerHTML = html;
  }

  function dbField(label, value, magnitude) {
    return '<div><span>' + esc(label) + '</span><b style="color:' + (magnitude == null ? 'var(--text)' : window.NDCore.magnitudeColor(magnitude, true)) + '">' + esc(value == null || value === '' ? '—' : String(value)) + '</b></div>';
  }
  function showDbDetail(kind, idx) {
    var modal = document.getElementById('dbModal');
    if (!modal || !isFinite(idx)) { return; }
    var html = '';
    if (kind === 'china') {
      var record = (dbState.chinaRows || [])[idx];
      if (!record) return;
      var warning = record.alert;
      html = '<h2 id="dbRecordTitle">' + esc(dbAlertTitle(warning)) + '</h2><div class="db-detail-grid">' +
        dbField(T().issueTime, dbFormat(dbWarningIssue(warning))) +
        dbField(web('sourceLabel'), i18n.orgName(warning.Source, lang())) + '</div>' +
        (warning.Area || []).map(function (area) {
          return '<h3>' + esc(i18n.placeName(area.Name, lang()) || '—') + '</h3><p>' + esc(dbFormat(reliability.warningTime(area.StartTime))) + ' → ' + esc(dbFormat(reliability.warningTime(area.EndTime))) + '</p><p>' + esc(area.Text || area.Summary || '') + '</p>';
        }).join('');
    } else if (kind === 'us') {
      var u = (dbState.usRows || [])[idx];
      if (!u) return;
      html = '<div class="gkicker">' + esc(web('bulletinsNav')) + '</div>' +
        '<h2 id="dbRecordTitle">' + esc(u[2] || '—') + '</h2>' +
        '<div class="db-detail-grid">' +
          dbField(web('dataTime'), dbFormat(u[1])) +
          dbField(web('severity'), usSeverityText(u[3])) +
          dbField(dbLabel('usStates'), (Array.isArray(u[4]) ? u[4] : []).map(usAreaLabel).join(', ') || '—') +
          dbField(dbLabel('usMsgType'), u[5]) +
          dbField(dbLabel('eventId'), u[0]) +
          dbField(dbLabel('archiveSource'), 'National Weather Service (NWS)') +
        '</div>';
    } else if (kind === 'earthquake') {
      var r = (dbState.eqRows || [])[idx];
      if (!r) { return; }
      var mag = Number(r[4]);
      html = '<div class="gkicker">' + esc(r[6] === 'earthquake' || r[6] === '地震' ? web('earthquakeType') : r[6] || dbLabel('seismic')) + '</div>' +
        '<h2 id="dbRecordTitle"><span style="color:' + window.NDCore.magnitudeColor(mag, true) + '">M' + mag.toFixed(1) + '</span> · ' + esc(r[5]) + '</h2>' +
        '<div class="db-detail-grid">' +
          dbField(web('dataTime'), dbFormat(r[0])) +
          dbField(web('magnitude'), 'M' + mag.toFixed(1), mag) +
          dbField(web('depth'), dbDepth(r[3])) +
          dbField(web('coordinates'), dbCoordinates(r[1], r[2])) +
          dbField(web('locationLabel'), r[5]) +
          dbField(dbLabel('eventId'), r[7]) +
          dbField(dbLabel('archiveSource'), dbState.eq.source) +
        '</div>';
    } else {
      var f = (dbState.gdacsRows || [])[idx];
      if (!f) { return; }
      var p = f.properties || {};
      var c = (f.geometry && f.geometry.coordinates) || [];
      var desc = p.htmldescription || p.description || '';
      var report = GdacsStatus.reportUrl(p.url && p.url.report);
      html = '<div class="gkicker">' + esc(dbCategoryLabel(p.eventtype)) + '</div>' +
        '<h2 id="dbRecordTitle">' + esc(p.name || '—') + '</h2>' +
        '<div class="db-detail-grid">' +
          dbField(web('gdacsFrom'), dbFormat(p.fromdate)) +
          dbField(web('gdacsTo'), dbFormat(p.todate)) +
          dbField(web('countryLabel'), p.country) +
          dbField(web('gdacsAlert'), dbAlertLevel(p.alertlevel)) +
          dbField(web('coordinates'), dbCoordinates(c[0], c[1])) +
          dbField(web('gdacsUpdated'), dbFormat(p.datemodified)) +
        '</div>' +
        (desc ? '<p class="db-detail-desc">' + esc(desc) + '</p>' : '') +
        (report ? '<a class="btn btn-outline" href="' + esc(report) + '" target="_blank" rel="noopener noreferrer">' + esc(web('gdacsReport')) + ' ↗</a>' : '');
    }
    modal.innerHTML = '<dialog class="db-modal-card" aria-labelledby="dbRecordTitle"><button type="button" class="db-modal-close" data-action="db-close" aria-label="' + esc(T().close) + '">×</button>' + html + '</dialog>';
    modal.hidden = false;
    var dialog = modal.querySelector('dialog');
    var opener = document.activeElement;
    dialog.addEventListener('close', function () {
      modal.hidden = true;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    });
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else {
      dialog.setAttribute('open', '');
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.addEventListener('keydown', function (event) {
        if (event.key !== 'Tab') return;
        var controls = dialog.querySelectorAll('button, a[href]');
        var first = controls[0], last = controls[controls.length - 1];
        if ((event.shiftKey && event.target === first) || (!event.shiftKey && event.target === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      });
      dialog.querySelector('button').focus();
    }
  }
  function closeDbDetail() {
    var modal = document.getElementById('dbModal');
    var dialog = modal && modal.querySelector('dialog[open]');
    if (!dialog) return;
    if (typeof dialog.close === 'function') dialog.close();
    else {
      dialog.removeAttribute('open');
      dialog.dispatchEvent(new Event('close'));
    }
  }

  function renderHome() {
    var l = lang();
    var t = T(l);
    var s = homeState;
    var local = localWarningState();
    var dataState = localText(local.label);
    var levelStats = calcStats(local.active);
    if (!s.loading && (s.rawAlerts.length || s.rawWeather)) { deriveHome(l); }
    var lastIssued = Math.max(0, ...local.active.map(function (alert) { return alertMs(alert) || 0; }));
    if (s.city && !s.loading && !s.rawWeather) loadFallbackWeather(currentRegion(), homeRequest);
    var displayCity = i18n.placeName(s.city, l);
    var displayProvince = s.province ? i18n.placeName(s.province, l) : '';
    var districtLabel = s.district ? i18n.districtName(s.district, l) : t.allDistricts;

    /* ---- Hero ---- */
    var tempNum = s.weather && s.weather.temp ? parseFloat(s.weather.temp) : '';
    var tempUnit = s.weather && s.weather.temp ? String(s.weather.temp).replace(/^-?[0-9.]*/, '') : '';

    var weatherArt = s.rawWeather ? weatherIllustration(s.rawWeather) : '';
    var weatherCard = s.weather
      ? '<div class="weather-card' + (weatherArt ? ' weather-card-illustrated' : '') + '">' +
          '<div class="weather-card-reading">' +
          '<div class="wc-label">' + esc(s.weatherSource === 'Open-Meteo' ? safetyText('modelWeather') : t.realtimeWeather) + '</div>' +
          '<div class="weather-main">' +
            '<div class="weather-temp"><span class="h2-ic wc-ic">' + SVG.iTemp + '</span>' + esc(Number.isFinite(tempNum) ? tempNum : '—') + '<small>' + esc(tempUnit) + '</small></div>' +
            '<div class="weather-text">' + esc(s.weather.weather) + '</div>' +
          '</div>' +
          '<div class="weather-rows">' +
            '<div class="wr-item"><span class="h2-ic wc-ic">' + SVG.iWind + '</span><b>' + esc(t.wind) + '</b>' + esc(s.weather.wind || '—') + '</div>' +
          '</div>' +
          (s.weather.observedAt ? '<div class="wc-source">' + esc(formatNow(s.weather.observedAt)) + '</div>' : '') +
          helpDisclosure('china-weather', t.realtimeWeather, [t.cityWeatherNote]) +
          '<div class="wc-source">' + esc(i18n.tpl('providedBy', { source: s.weatherSource || s.dataSource }, l)) + '</div>' +
          '</div>' + weatherArt + '</div>'
      : '';

    var loadingClass = s.loading ? ' is-loading' : '';
    var html =
      '<div class="home-dashboard' + loadingClass + '">' +
      '<section class="hero"><div class="container">' +
        '<div class="hero-inner">' +
          '<div class="hero-left">' +
            '<div class="home-intro">' +
            '<div class="feed-kicker">' + SVG.iWind + esc(s.dataSource || (s.loading ? t.loading : web('chinaTab'))) + '</div>' +
            '<h1 class="hero-title">' + esc(web('overviewTitle')) + '</h1>' +
            helpDisclosure('china-overview', web('overviewTitle'), [web('overviewSubtitle'), explanations.get('levels', l)]) + '</div>' +
            '<div class="city-controls"><div class="hero-location">' +
              '<div class="hero-city">' + esc(displayCity) +
                '<small>' + esc(displayProvince) + '</small></div>' +
              '<button class="district-pill" data-action="open-district"><span class="status-dot status-' +
                (levelStats.red ? 'high' : local.active.length ? 'normal' : local.certain ? 'none' : 'unknown') + '" title="' + esc(dataState) + '"></span>' +
                esc(districtLabel) + ' <b>›</b></button>' +
              '<button class="btn btn-green btn-lg" data-action="open-picker"><span class="h2-ic btn-ic">' + SVG.iPin + '</span>' + esc(t.ctaChooseCity) + '</button>' +
              savedPlaces.markButton('cn-' + s.adcode) +
              '<button class="btn btn-outline btn-lg" data-action="refresh">' + esc(safetyText('refreshPublished')) + '</button>' +
            '</div></div>' +
          '</div>' +
        '</div>' +
        '<div class="city-status-line">' + localStatusSummary(local) +
          (lastIssued ? '<p class="home-freshness">' + esc(window.NDAlertTools.t('reported', l) + ' · ' + reliability.beijingTime(lastIssued, l)) + '</p>' : '') +
          '<a class="notice-jump" href="#/china?section=alerts">' + esc(safetyText('localNotices')) + ' →</a>' +
        '</div>' +
        '<div class="stat-row">' +
          statBox('lv-red', local.certain ? levelStats.red : null, t.redAlert) +
          statBox('lv-orange', local.certain ? levelStats.orange : null, t.orangeAlert) +
          statBox('lv-yellow', local.certain ? levelStats.yellow : null, t.yellowAlert) +
          statBox('lv-blue', local.certain ? levelStats.blue : null, t.blueAlert) +
        '</div>' +
        refreshStatus() +
      '</div></section>';

    /* ---- 全国全息态势图 ---- */
    var nationalPanel = '<section class="overview-panel national-panel" aria-labelledby="nationalHeading">' +
      '<div class="china-map-main"><div class="section-head"><h2 id="nationalHeading"><span class="h2-ic">' + SVG.iGlobe + '</span>' + esc(t.nationalSituation) + '</h2>' +
        '<button class="map-scan-btn" data-action="toggle-china-base" aria-pressed="false">' + esc(web('chinaSatellite')) + '</button>' +
        '<button class="map-scan-btn' + (nationalSweeping ? ' is-loading' : '') + '" data-action="refresh-map"' +
        (nationalSweeping ? ' disabled' : '') + '>' +
        (nationalSweeping ? '<span class="map-scan-spin"></span>' + esc(t.scanning)
                          : SVG.refresh + esc(safetyText('refreshPublished'))) +
        '</button></div>' +
      '<div class="map-meta"><a class="map-hint" href="#/map">' + esc(web('expandMap')) + ' →</a>' +
      '<p class="map-hint" id="mapCoverage" role="status">' + esc(web('coverage')) + ': ' + api.getSnapshotInfo().checked + ' / ' + api.getSnapshotInfo().total + '</p>' +
      '</div>' +
      '<div data-china-saved></div>' +
      '<div class="map-preview"><div class="china-map-wrap" id="chinaMapWrap"></div></div>' +
      chinaMapLegend(t) +
      helpDisclosure('china-map-preview', t.nationalSituation, [explanations.get('map', l), explanations.get('freshness', l)]) + '</div>' +
      '<aside class="china-rail"><div id="cityInspection" class="city-inspection" role="status"></div>' +
        weatherCard + window.NDAlertTools.mapList(l, web('citiesWithAlerts')) +
      '</aside></section>';

    html += '<div class="container china-map-panel">' + nationalPanel +
      '<section id="cnForecast"></section><div data-city-statistics></div></div></div>';
    var focusedRefresh = document.activeElement.closest('#view [data-action="refresh"], #view [data-action="refresh-map"]');
    var refreshParent = focusedRefresh?.closest('.hero, .national-panel, .local-panel');
    updateChinaMapSheet.dispose?.();
    var previousSheet = viewEl.querySelector('.national-panel .map-alert-sheet');
    var focusedMapRow = previousSheet?.contains(document.activeElement) && document.activeElement.dataset.mapRow;
    var focusedMarker = document.activeElement.closest('#chinaMapWrap .ch-city')?.dataset.city;
    var sheetWasFocused = document.activeElement === previousSheet?.querySelector('summary');
    var focusedHelp = viewEl.contains(document.activeElement) && document.activeElement.closest('details[data-help]');
    var focusedSavedCity = viewEl.contains(document.activeElement) &&
      document.activeElement.matches('[data-action="focus-saved-city"]') && document.activeElement.dataset.city;
    viewEl.innerHTML = html;
    window.NDForecast?.mount(document.getElementById('cnForecast'), l, 'cn', 'cn:' + s.adcode);
    window.NDCore.setTitle(web('chinaTab'));
    explainView();
    if (focusedHelp) viewEl.querySelector('details[data-help="' + CSS.escape(focusedHelp.dataset.help) + '"] summary')?.focus({ preventScroll: true });
    if (refreshParent) {
      var scope = refreshParent.matches('.national-panel') ? '.national-panel' : '.hero';
      viewEl.querySelector(scope + ' [data-action="' + focusedRefresh.dataset.action + '"]')?.focus({ preventScroll: true });
    }

    /* 中国态势图 */
    var wrap = document.getElementById('chinaMapWrap');
    if (wrap && __require('china-geo') && __require('china-holo')) {
      chinaMap = __require('china-holo').create(wrap, selectMapCity);
      wrap.addEventListener('click', function (event) {
        if (!event.defaultPrevented && !event.target.closest('.ch-city')) location.hash = '#/map';
      });
      updateChinaMapStatus();
      setChinaBase(chinaBase);
      hydrateNationalStatus();   /* 立即显示上次扫描结果 */
      sweepNationalStatus();
      mountChinaMapSheet(wrap, wrap);
      if (focusedSavedCity) {
        viewEl.querySelector('[data-action="focus-saved-city"][data-city="' + CSS.escape(focusedSavedCity) + '"]')?.focus({ preventScroll: true });
      }
      if (focusedMarker) {
        wrap.querySelector('.ch-city[data-city="' + CSS.escape(focusedMarker) + '"]')?.focus({ preventScroll: true });
      }
      if (focusedMapRow || sheetWasFocused) requestAnimationFrame(function () {
        if (!wrap.isConnected) return;
        var sheet = viewEl.querySelector('.national-panel .map-alert-sheet');
        var row = focusedMapRow && sheet.querySelector('[data-map-row="' + CSS.escape(focusedMapRow) + '"]');
        (row || sheet.querySelector('summary')).focus({ preventScroll: true });
      });
    }
    window.NDRealTimeData.mountChina(viewEl);
    renderChinaData();
    setScanButtonState(nationalSweeping);
  }

  function renderChinaData() {
    var panel = document.getElementById('realTimeChinaContent');
    if (!panel) return;
    var l = lang(), t = T(l), s = homeState;
    var local = localWarningState();
    var dataReady = local.ready;
    var dataState = localText(local.label);
    var availableAlerts = local.active.concat(local.past);
    var filteredAlerts = applyHomeFilter(local.active);
    var filteredPast = applyHomeFilter(local.past);
    var focused = panel.contains(document.activeElement) ? document.activeElement : null;
    var focusSelector = focused?.id ? '#' + CSS.escape(focused.id) :
      focused?.dataset.filter ? '[data-filter="' + CSS.escape(focused.dataset.filter) + '"]' :
      focused?.dataset.action ? '[data-action="' + CSS.escape(focused.dataset.action) + '"]' +
        (focused.dataset.value ? '[data-value="' + CSS.escape(focused.dataset.value) + '"]' : '') :
      focused?.closest?.('details[data-help]') ? 'details[data-help="' + CSS.escape(focused.closest('details').dataset.help) + '"] summary' : '';
    var html = '<div class="real-time-china-location">' +
      '<strong>' + esc([i18n.placeName(s.city, l), s.district && i18n.districtName(s.district, l)].filter(Boolean).join(' · ')) + '</strong>' +
      '<button type="button" class="btn btn-outline" data-action="open-picker">' + esc(t.ctaChooseCity) + '</button>' +
      '<button type="button" class="btn btn-outline" data-action="open-district">' + esc(s.district ? i18n.districtName(s.district, l) : t.allDistricts) + '</button></div>' +
      (parseQuery(location.hash.split('?')[1]).section === 'alerts' ? '' :
        '<a class="back-link" href="#/china?section=alerts">' + esc(safetyText('localNotices')) + ' →</a>');
    if (parseQuery(location.hash.split('?')[1]).section === 'alerts') {
      html +=
      '<section class="overview-panel local-panel" aria-labelledby="localHeading">' +
      '<div class="section-head"><h3 id="localHeading"><span class="h2-ic">' + SVG.iBell + '</span>' + esc(safetyText('localNotices')) + '</h3>' +
      '<span class="head-hint">' + esc(local.certain ? i18n.tpl('total', { n: filteredAlerts.length }, l) : dataState) +
      '</span></div>';
      html += alertFilterBar(availableAlerts, t);
      if (!local.certain) html += '<p class="local-official">' + officialWarningsLink(s.adcode) + '</p>';

      if (!availableAlerts.length && s.loading) {
        html += '<div class="state-box"><div class="spinner"></div>' + esc(t.loading) + '</div>';
      } else if (!availableAlerts.length && !dataReady) {
        html += '<div class="state-box">' + esc(dataState) +
          '<button class="btn btn-green" data-action="refresh">' + esc(safetyText('refreshPublished')) + '</button>' +
          '<a href="#/database?category=china">' + esc(web('database')) + '</a></div>' + refreshStatus() +
          helpDisclosure('china-warning-status', safetyText('localNotices'), [web('snapshotHint')]);
      } else if (!filteredAlerts.length && !filteredPast.length) {
        html += '<div class="state-box">' + esc(availableAlerts.length ? web('noMatch') : dataState) + '</div>';
      }
      if (filteredAlerts.length || filteredPast.length) {
        html += '<div class="alert-grid">' + filteredAlerts.map(function (a) {
          return localWarningCard(a, false);
        }).join('') + filteredPast.map(function (a) { return localWarningCard(a, true); }).join('') + '</div>';
      }
      html += '</section>';

    }

    var typeCount = {}, typeOrder = [];
    var shownRaw = local.active;
    shownRaw.forEach(function (a) {
      if (!typeCount[a.type]) { typeCount[a.type] = 0; typeOrder.push(a.type); }
      typeCount[a.type] += 1;
    });
    var distributionData = typeOrder.map(function (ty, i) {
      return {
        label: i18n.disasterName(ty, l),
        value: typeCount[ty],
        color: PALETTE[i % PALETTE.length]
      };
    });

    html += '<div class="real-time-china-stats">' +
      '<section class="panel-card real-time-chart"><h3 class="panel-card-title"><span class="h2-ic">' + SVG.iChart + '</span>' + esc(t.typeDist) + '</h3>' +
        (local.certain && distributionData.length ? window.NDRealTimeData.chart('china-types', t.typeDist, distributionData) :
          '<div class="state-box" role="status">' + esc(dataState) + '</div>') +
        (!local.certain && !s.loading ? '<p class="local-official">' + officialWarningsLink(s.adcode) + '</p>' : '') + '</section>' +
      '<section class="panel-card real-time-chart real-time-trend"></section></div>';
    panel.innerHTML = html;
    explainView();
    if (focusSelector) {
      var target = panel.querySelector(focusSelector);
      if (target?.id === 'localHeading') target.tabIndex = -1;
      target?.focus({ preventScroll: true });
    }
    window.NDRealTimeData.renderChinaTrend(panel.querySelector('.real-time-trend'), String(s.adcode), i18n.placeName(s.city, l));
    window.NDRealTimeData.observeCharts(panel);
    setScanButtonState(nationalSweeping);
  }

  function chinaMapLegend(t) {
    var items = reliability.alertLevels.map(function (level) { return [level, t[level + 'Alert']]; });
    items.push(['none', safetyText('lastNoAlerts')], ['history', safetyText('historical')], ['unknown', web('unknown')]);
    return '<div class="map-legend">' + items.map(function (item) {
      return '<span><i class="status-dot status-' + item[0] + '"></i>' + esc(item[1]) + '</span>';
    }).join('') + '</div>';
  }

  function renderExpandedMap() {
    var l = lang();
    var t = T(l);
    var info = api.getSnapshotInfo();
    viewEl.innerHTML = '<section class="expanded-map-page"><div class="container">' +
      '<a class="back-link" href="#/china">← ' + esc(web('backToWarnings')) + '</a>' +
      '<div class="expanded-map-heading"><div><h1 id="expandedMapHeading">' + esc(t.nationalSituation) + '</h1>' +
        helpDisclosure('china-map-expanded', t.nationalSituation, [
          window.NDAlertTools.t('activateHint', l), web('expandedMapHint'), safetyText('selectCity'), explanations.get('freshness', lang()), explanations.get('refresh', lang())
        ]) + '</div>' +
        '<div class="expanded-map-actions">' +
          '<button class="map-scan-btn" data-action="toggle-china-base" aria-pressed="false">' + esc(web('chinaSatellite')) + '</button>' +
          '<button class="map-scan-btn" data-action="toggle-map-fit" aria-pressed="false">' + esc(web('fitMap')) + '</button>' +
          '<button class="map-scan-btn" data-action="refresh-map"' + (nationalSweeping ? ' disabled' : '') + '>' + SVG.refresh + esc(safetyText('refreshPublished')) + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="expanded-map-meta"><span id="mapCoverage" role="status">' + esc(web('coverage')) + ': ' + info.checked + ' / ' + info.total + '</span>' +
        chinaMapLegend(t) +
      '</div>' +
      refreshStatus() + '<div data-china-saved></div>' + '<div id="cityInspection" class="city-inspection" role="status"></div>' + window.NDAlertTools.mapControlButton('expandedMapViewport', l) +
      '<div class="expanded-map-viewport" id="expandedMapViewport" data-map-control data-map-surface role="region" tabindex="0" aria-labelledby="expandedMapHeading">' +
        '<div id="expandedMap"></div>' +
      '</div>' + window.NDAlertTools.mapList(l) +
    '</div></section>';
    window.NDCore.setTitle(t.nationalSituation);
    explainView();
    var map = document.getElementById('expandedMap');
    chinaMap = __require('china-holo').create(map, selectMapCity);
    updateChinaMapStatus();
    setChinaBase(chinaBase);
    hydrateNationalStatus();
    sweepNationalStatus();
    setScanButtonState(nationalSweeping);
    var viewport = document.getElementById('expandedMapViewport');
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) / 2;
    mountChinaMapSheet(map, viewport);
  }

  var selectedMapCity = '';
  var updateChinaMapSheet = function () {};
  function mountChinaMapSheet(map, viewport) {
    var sheet = viewEl.querySelector('.map-alert-sheet');
    var preview = map.id === 'chinaMapWrap';
    sheet.open = preview ? chinaPreviewOpen : chinaSheetOpen;
    sheet.addEventListener('toggle', function () {
      if (preview) chinaPreviewOpen = sheet.open;
      else chinaSheetOpen = sheet.open;
    });
    var markers = Array.from(map.querySelectorAll('.ch-city'));
    updateChinaMapSheet = window.NDAlertTools.mountMapList(sheet, viewport, function (bounds) {
      if (navigator.onLine === false || !markers.some(marker => marker.matches('.st-red,.st-orange,.st-yellow,.st-blue,.st-safe'))) return null;
      return markers.filter(function (marker) {
        return marker.matches('.st-red,.st-orange,.st-yellow,.st-blue') &&
          window.NDAlertTools.inView(marker.querySelector('.ch-dot'), bounds);
      }).sort(function (a, b) {
        return Number(b.classList.contains('is-saved')) - Number(a.classList.contains('is-saved')) ||
          reliability.alertLevels.indexOf(sessionStatus[a.dataset.city].level) -
          reliability.alertLevels.indexOf(sessionStatus[b.dataset.city].level);
      }).map(function (marker) {
        var adcode = marker.dataset.city;
        var city = districts.getCityGeo(adcode);
        var status = sessionStatus[adcode];
        return { html: '<button type="button" data-map-row="' + esc(adcode) + '" aria-pressed="' +
          (adcode === selectedMapCity) + '"><strong>' + esc(i18n.placeName(city.name, lang())) +
          '</strong><span><i class="status-dot status-' + status.level + '"></i>' + esc(T()[status.level + 'Alert']) +
          ' · ' + esc(i18n.tpl('alertCount', { n: status.count }, lang())) + '</span></button>' };
      });
    }, lang());
    sheet.addEventListener('click', function (event) {
      var row = event.target.closest('[data-map-row]');
      if (!row) return;
      var marker = markers.find(function (item) { return item.dataset.city === row.dataset.mapRow; });
      window.NDAlertTools.centerInScroll(marker?.querySelector('.ch-dot'), viewport);
      selectMapCity(row.dataset.mapRow);
    });
    if (selectedMapCity) inspectMapCity(selectedMapCity);
  }
  var chinaSheetOpen = false;
  var chinaPreviewOpen = window.matchMedia('(min-width: 901px)').matches;

  function selectMapCity(adcode) {
    var city = districts.getCityGeo(adcode);
    if (!city) return;
    inspectMapCity(adcode);
    if (String(homeState.adcode) !== adcode || homeState.district) {
      applyRegion({ province: city.province, city: city.name, adcode: adcode, district: '' });
    }
  }

  function inspectMapCity(adcode) {
    var city = districts.getCityGeo(adcode);
    var box = document.getElementById('cityInspection');
    if (!city || !box) return;
    selectedMapCity = adcode;
    var state = sessionStatus[adcode] || {};
    var freshness = reliability.freshness(state.checkedAt);
    if (freshness === 'available' && (state.unavailable || navigator.onLine === false)) freshness = 'unavailable';
    var signature = [adcode, state.checkedAt, state.count, state.level, freshness, lang()].join('|');
    if (box.dataset.signature !== signature) {
      var known = freshness === 'available';
      var level = known && state.count > 0 && reliability.alertLevels.includes(state.level) ? state.level : '';
      if (level) box.dataset.alertLevel = level;
      else delete box.dataset.alertLevel;
      var warning = known && api.getLastKnownCityWarnings({ city: city.name, province: city.province, adcode: adcode });
      var notices = warning ? localizeList(api.activeCityWarnings(warning.alerts, warning.checkedAt), lang()) : [];
      var cityLink = '#/china?city=' + encodeURIComponent(adcode) + '&section=alerts';
      box.innerHTML = '<div class="city-inspection-details"><div class="city-inspection-heading">' +
        '<strong class="city-inspection-name">' + esc(i18n.placeName(city.name, lang())) + '</strong>' +
        '<span class="freshness-tag freshness-' + freshness + '">' + esc(known ? safetyText('available') : localText('unknown')) + '</span></div>' +
        (known && Number.isInteger(state.count) ? '<p class="city-inspection-count">' + esc(i18n.tpl('alertCount', { n: state.count }, lang())) + '</p>' : '') +
        (level ? '<span class="city-inspection-level">' + esc(T()[level + 'Alert']) + '</span>' : '') +
        (!known ? '<p class="local-official">' + officialWarningsLink(adcode) + '</p>' : '') +
        (notices.length ? '<ul class="city-inspection-notices">' + notices.slice(0, 3).map(function (alert) {
          var itemLevel = reliability.alertLevels.includes(alert.level) ? alert.level : '';
          return '<li data-alert-level="' + itemLevel + '"><a href="#/detail?id=' + encodeURIComponent(alert.id) +
            '">' + esc(alert.title) + '</a></li>';
        }).join('') + '</ul>' : '') +
        '<a class="city-inspection-link" href="' + cityLink + '">' + esc(safetyText('localNotices')) + ' →</a></div>' +
        '<div class="city-inspection-actions">' + savedPlaces.markButton('cn-' + adcode) + '</div>';
      box.dataset.signature = signature;
    }
    viewEl.querySelectorAll('.ch-city').forEach(function (node) { node.classList.toggle('is-selected', node.getAttribute('data-city') === adcode); });
    updateChinaMapSheet();
  }

  function statBox(cls, num, label) {
    return '<a class="stat-box detail-card-link ' + cls + '" href="#/china?section=alerts&level=' + cls.slice(3) + '">' +
      '<span class="stat-num">' + (num === null ? '—' : num) + '</span>' +
      '<span class="stat-label">' + esc(label) + '</span></a>';
  }

  /* ================================================================
   * 省份/城市/区县 三级选择弹层
   * ================================================================ */
  function isNarrow() {
    return window.matchMedia && window.matchMedia('(max-width: 760px)').matches;
  }

  function renderPicker() {
    if (!homeState.pickerVisible) { pickerEl.innerHTML = ''; return; }
    var l = lang();
    var t = T(l);
    var sheetCls = isNarrow() ? 'overlay bottom-sheet' : 'overlay';

    var head, body, back = '';

    if (homeState.pickerView === 'province') {
      head = t.selectProvince;
      body = cities.getProvinceNames().map(function (name) {
        var label = i18n.placeName(name, l);
        return '<button class="picker-province" data-action="select-province" data-name="' + esc(name) + '">' +
          '<span class="pc-left">' + (name === homeState.province ? '<b>' + esc(label) + '</b>' : esc(label)) + '</span>' +
          '<span class="pp-arrow">›</span></button>';
      }).join('');
    } else if (homeState.pickerView === 'city') {
      head = i18n.placeName(homeState.pickerProvince, l);
      back = '<button class="picker-back" data-action="back-province">‹ ' + esc(t.selectProvince) + '</button>';
      var rows = homeState.cities.map(function (c) {
          return '<button class="picker-city" data-action="select-city" data-name="' + esc(c.name) + '">' +
            '<span class="pc-left"><span class="status-dot status-' + esc(c.status) + '"></span>' +
            esc(c.label) + '</span>' +
            '<span class="pc-count">' + (c.countText ? esc(c.countText) : '') + ' ›</span></button>';
        }).join('');
      body = back + rows + helpDisclosure('china-picker-province', head, [t.provinceHint]);
    } else {
      /* 区县视图 */
      var pc = homeState.pickerCity || { name: '', adcode: '' };
      head = i18n.placeName(pc.name, l);
      back = '<button class="picker-back" data-action="back-city">‹ ' + esc(i18n.placeName(pc.name, l)) + '</button>';
      var allStatus = sessionStatus[pc.adcode];
      var allCls = allStatus && !allStatus.unavailable && reliability.freshness(allStatus.checkedAt) === 'available' ? ((allStatus.level === 'red' || allStatus.high) ? 'high' : allStatus.count ? 'normal' : 'none') : 'unknown';
      var allRow = '<button class="picker-city" data-action="select-district" data-name="__ALL__">' +
        '<span class="pc-left"><span class="status-dot status-' + allCls + '"></span><b>' + esc(t.allDistricts) + '</b></span>' +
        '<span class="pp-arrow">›</span></button>';

      var dRows = homeState.districtList.map(function (d) {
          return '<button class="picker-city" data-action="select-district" data-name="' + esc(d.name) + '">' +
            '<span class="pc-left"><span class="status-dot status-' + esc(d.status) + '"></span>' + esc(i18n.districtName(d.name, l)) +
            (homeState.district === d.name ? ' <b>✓</b>' : '') + '</span>' +
            '<span class="pc-count">' + (d.count ? d.count + '' : '') + ' ›</span></button>';
        }).join('');

      body = back + allRow + dRows +
        helpDisclosure('china-picker-district', head, [localText('cityFeed')]);
    }

    pickerEl.innerHTML =
      '<div class="' + sheetCls + '" data-action="close-picker">' +
        '<div class="sheet" data-action="noop">' +
          '<div class="sheet-head"><h3>' + esc(head) + '</h3>' +
            '<button class="sheet-close" data-action="close-picker">' + SVG.close + '</button></div>' +
          '<div class="sheet-body">' + body + '</div>' +
        '</div>' +
      '</div>';
  }

  function openPicker() {
    homeState.pickerVisible = true;
    homeState.pickerView = 'province';
    renderPicker();
  }
  function closePicker() {
    homeState.pickerVisible = false;
    renderPicker();
  }

  function openDistrictPicker() {
    if (!homeState.adcode) { openPicker(); return; }
    homeState.pickerVisible = true;
    homeState.pickerView = 'district';
    homeState.pickerProvince = homeState.province;
    loadPickerDistricts({ name: homeState.city, adcode: homeState.adcode });
  }

  function loadPickerDistricts(city) {
    homeState.pickerCity = city;
    homeState.districtList = districtStatuses(city.adcode, city.name, null);
    renderPicker();
    var region = { province: homeState.pickerProvince, city: city.name, adcode: city.adcode };
    api.fetchAll(region, { requirePublished: true }).then(function (res) {
      if (homeState.pickerView !== 'district' || homeState.pickerCity !== city || !homeState.pickerVisible) return;
      if (!res.ok) retainCityStatus(region);
      homeState.districtList = districtStatuses(city.adcode, city.name, res.ok && !res.mock ? res.alerts : null);
      renderPicker();
    });
  }

  function selectProvince(name) {
    var p = cities.getProvinceByName(name);
    if (!p) { return; }
    var l = lang();
    homeState.pickerView = 'city';
    homeState.pickerProvince = p.name;
    homeState.cities = cities.getCitiesOfProvince(name).map(function (c) {
      return { name: c.name, adcode: c.adcode, label: i18n.placeName(c.name, l), status: 'unknown', countText: '' };
    });
    renderPicker();
    var pendingCities = homeState.cities;
    var cityList = homeState.cities.map(function (c) { return { name: c.name, adcode: c.adcode }; });
    api.fetchCitiesStatus(cityList, { requirePublished: true }).then(function (statuses) {
      if (homeState.pickerView !== 'city' || homeState.cities !== pendingCities || !homeState.pickerVisible) return;
      var map = {};
      statuses.forEach(function (st) { map[st.name] = st; });
      homeState.cities = cityList.map(function (c) {
        var st = map[c.name];
        if (!st) { return c; }
        if (st.adcode && st.status !== 'unknown') {
          sessionStatus[st.adcode] = { level: st.level, count: st.count, checkedAt: api.getCityFreshness({ city: c.name, adcode: st.adcode }).checkedAt };
        } else if (st.adcode) {
          retainCityStatus({ city: c.name, adcode: st.adcode });
        }
        return {
          name: c.name, adcode: c.adcode, label: i18n.placeName(c.name, l),
          status: st.status, count: st.count,
          countText: st.count > 0 ? i18n.tpl('alertCount', { n: st.count }, l) : ''
        };
      });
      renderPicker();
      refreshMaps();
    });
  }

  function selectCity(name) {
    var item = homeState.cities.find(function (c) { return c.name === name; });
    if (!item) { return; }
    homeState.pickerView = 'district';
    loadPickerDistricts({ name: name, adcode: item.adcode });
  }

  function selectDistrict(name) {
    var pc = homeState.pickerCity;
    var region = {
      province: homeState.pickerProvince,
      city: pc.name,
      adcode: pc.adcode || '',
      district: name === '__ALL__' ? '' : name
    };
    closePicker();
    applyRegion(region);
  }

  /* ================================================================
   * 预警详情
   * ================================================================ */
  var countdownTimer = null;

  function startCountdown(end, checkInstructions) {
    clearInterval(countdownTimer);
    function tick() {
      var el = document.getElementById('countdownBox');
      if (!el) return false;
      var instructionsVisible = checkInstructions();
      if (!end) return instructionsVisible;
      var ms = end.getTime() - Date.now();
      if (ms <= 0) {
        el.innerHTML = '<b>' + esc(T().countdownEnded) + '</b>';
        return instructionsVisible;
      }
      var d = Math.floor(ms / 86400000);
      var h = Math.floor(ms % 86400000 / 3600000);
      var mi = Math.floor(ms % 3600000 / 60000);
      var ss = Math.floor(ms % 60000 / 1000);
      el.innerHTML = (d ? d + ' ' + T().dayShort + ' ' : '') +
        pad(h) + ':' + pad(mi) + ':' + pad(ss);
      return true;
    }
    if (tick()) countdownTimer = setInterval(function () {
      if (!tick()) clearInterval(countdownTimer);
    }, 1000);
  }

  function radarSvg(alert, chips, focusChips, l) {
    var t = T(l);
    var places = districts.allCityGeo();
    var reference = places.find(function (city) { return city.name === alert.cityName; });
    var names = Array.from(new Set((alert.reportedAreas || []).concat(chips)));
    if (!reference || !names.length) return '<p>' + esc(t.diagramUnavailable) + '</p>';

    var radians = Math.PI / 180;
    var directions = t.diagramDirections.split(' ');
    var points = names.map(function (name) {
      var place = places.find(function (city) { return city.name === name; });
      if (!place) return { name: name };
      var latA = reference.lat * radians, latB = place.lat * radians;
      var longitudeDelta = (place.lng - reference.lng) * radians;
      var h = Math.sin((latB - latA) / 2) ** 2 +
        Math.cos(latA) * Math.cos(latB) * Math.sin(longitudeDelta / 2) ** 2;
      var km = 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
      var bearing = Math.atan2(Math.sin(longitudeDelta) * Math.cos(latB),
        Math.cos(latA) * Math.sin(latB) - Math.sin(latA) * Math.cos(latB) * Math.cos(longitudeDelta));
      return { name: name, km: km, bearing: bearing,
        direction: directions[(Math.round(bearing / radians / 45) + 8) % 8] };
    });
    var referenceLabel = i18n.areaName(reference.name, reference.name, l);
    var number = new Intl.NumberFormat(l, { maximumFractionDigits: 1 });
    function distance(km) { return number.format(km) + ' km'; }
    var max = Math.max(0, ...points.map(function (point) { return point.km || 0; }));
    var s = '<p>' + esc(t.diagramReference + ' ' + referenceLabel) + '</p>';
    if (max > 0) {
      var cx = 210, cy = 158, radius = 116;
      s += '<svg viewBox="0 0 420 316" class="radar-svg" aria-hidden="true">';
      [1 / 3, 2 / 3, 1].forEach(function (fraction) {
        s += '<circle cx="210" cy="158" r="' + (radius * fraction) + '" class="radar-ring"/>';
      });
      s += '<path d="M94 158h232 M210 42v232" class="radar-cross"/>' +
        '<circle cx="210" cy="158" r="4.5" class="radar-center-dot"/>';
      [[210, 29, 0], [344, 162, 2], [210, 292, 4], [76, 162, 6]].forEach(function (axis) {
        s += '<text x="' + axis[0] + '" y="' + axis[1] + '" class="radar-center-label">' + esc(directions[axis[2]]) + '</text>';
      });
      points.forEach(function (point, index) {
        if (!(point.km > 0)) return;
        var r = radius * point.km / max;
        var x = cx + Math.sin(point.bearing) * r, y = cy - Math.cos(point.bearing) * r;
        var cls = focusChips.includes(point.name) ? 'rp-focus' : 'rp-other';
        s += '<circle cx="' + x + '" cy="' + y + '" r="4.2" class="radar-p ' + cls + '"/>' +
          '<text x="' + (x + 8) + '" y="' + (y + 4) + '" class="radar-pl">' + (index + 1) + '</text>';
      });
      s += '</svg>';
    }
    return s + '<ol>' + points.map(function (point) {
      var name = i18n.areaName(point.name, alert.cityName, l);
      var offset = point.km === undefined ? t.diagramUnavailable :
        point.km === 0 ? distance(0) + ' · ' + t.diagramSame : distance(point.km) + ' · ' + point.direction;
      return '<li><b>' + esc(name) + '</b> · ' + esc(offset) + '</li>';
    }).join('') + '</ol>';
  }

  function localizeAlert(alert) {
    var l = lang();
    var risks = risk.getRisks(alert).map(function (r) {
      var item = i18n.riskItem(r.key, l);
      return Object.assign({}, r, { name: item.name || r.name, note: item.note || r.note });
    });
    var period = reliability.warningPeriod(alert);
    var dateOptions = { dateStyle: 'medium', timeStyle: 'long' };
    var displayTime = function (ms) { return ms ? new Date(ms).toLocaleString(l, dateOptions) : '—'; };
    var localized = Object.assign({}, alert, {
      time: displayTime(period.start),
      risks: risks,
      title: i18n.alertTitle(alert.title, alert.type, alert.level, l),
      area: i18n.areaName(alert.area, alert.cityName, l),
      focusArea: i18n.areaName(alert.focusArea || '', alert.cityName, l),
      levelName: i18n.levelName(alert.level, l),
      status: reliability.text(reliability.warningValidity(alert), l),
      duration: period.start || period.end ? displayTime(period.start) + ' → ' + displayTime(period.end) : '—',
      source: alert.source === '气象部门' ? i18n.t('defaultSource', l) : i18n.orgName(alert.source, l)
    });
    if (l !== 'zh') {
      localized.content = i18n.alertSummary(Object.assign({}, alert, { risks: risks, duration: localized.duration }), l);
      localized.defense = i18n.defenseByType(alert.type, l);
    }
    if (!localized.defense || !localized.defense.length) localized.defense = i18n.defenseByType(alert.type, l);
    return localized;
  }

  /* 灾害类型 → 推荐物资 index */
  var RECOMMEND_MAT = {
    typhoon: [0, 1, 2, 3, 4, 6, 7, 10],
    rainstorm: [0, 2, 3, 4, 6, 7, 10],
    flood: [0, 2, 4, 6, 7, 8],
    earthquake: [0, 1, 2, 4, 6, 7, 8],
    heat: [0, 4],
    coldwave: [0, 1, 4, 7],
    thunder: [2, 3, 6],
    gale: [2, 3, 6, 7],
    hail: [2, 4, 6],
    fog: [9],
    forestfire: [0, 4, 9],
    drought: [0, 4]
  };

  function renderDetail(id) {
    pickerEl.innerHTML = '';
    var historical = parseQuery(location.hash.split('?')[1]).history === '1';
    var lastReport = historical ? api.getLastKnownCityWarnings(currentRegion()) : null;
    var lastAlert = lastReport && lastReport.alerts.find(function (entry) { return entry.id === id; });
    var alert = lastAlert ? Object.assign({}, lastAlert, { checkedAt: lastReport.checkedAt }) : api.getAlertById(id);
    var l = lang();
    var t = T(l);
    if (!alert) {
      var requestedHash = location.hash;
      viewEl.innerHTML = '<section class="section"><div class="container state-box" role="status">' + esc(t.loading) + '</div></section>';
      var placeholder = viewEl.firstElementChild;
      api.loadAlertById(id).then(function (found) {
        if (!placeholder.isConnected || location.hash !== requestedHash) return;
        if (found) {
          renderDetail(id);
          if (parseQuery(requestedHash.split('?')[1]).section === 'hazards') focusDetails('#warningHazards');
        } else showMissing(i18n.t('notFound', lang()));
      }).catch(function () {
        if (placeholder.isConnected) showMissing(safetyText('unavailable'));
      });
      function showMissing(message) {
        placeholder.firstElementChild.innerHTML = '<p>' + esc(message) + '</p><a class="btn btn-outline" href="#/database?category=china">' +
          esc(web('database')) + '</a>';
      }
      return;
    }
    var a = localizeAlert(alert);
    var urgent = !historical && navigator.onLine !== false && ['red', 'orange'].includes(alert.level) && reliability.warningValidity(alert) === 'active';
    var revisions = window.NDAlertRevisions;
    var period = reliability.warningPeriod(alert);
    var instructions = alert.instructions || api.officialInstructions(alert.content);
    var outdated = historical || reliability.freshness(alert.checkedAt) === 'outdated';
    function canShowInstructions() {
      return !historical && navigator.onLine !== false && reliability.freshness(alert.checkedAt) === 'available' &&
        ['active', 'upcoming', 'unknown'].includes(reliability.warningValidity(alert));
    }

    var allChips = extractChips(alert.area);
    var focusChips = extractChips(alert.focusArea);
    var chipsHtml = allChips.length
      ? '<div class="district-chips">' + allChips.map(function (d) {
        return '<span class="district-chip ' + (focusChips.indexOf(d) > -1 ? 'focus' : '') + '">' + esc(i18n.districtName(d, l)) +
          (focusChips.indexOf(d) > -1 ? ' ●' : '') + '</span>';
      }).join('') + '</div>'
      : '';

    var html =
      '<section class="detail-hero' + (historical ? '' : ' lv-' + a.level) + '"' + (urgent ? ' data-urgency="' + a.level + '"' : '') + '><div class="container">' +
        '<a class="back-link" href="#/china">‹ ' + esc(web('chinaTab')) + '</a>' +
        '<div><span class="level-badge">' + esc(a.levelName) + '</span></div>' +
        '<h1>' + esc(a.title) + '</h1>' +
        (outdated ? helpDisclosure('china-detail-history', a.title, [safetyText('historyNotice')]) : '') +
        '<div class="detail-meta"><span>' + esc(i18n.disasterName(a.type, l)) + '</span>' +
        '<span class="dot-sep">•</span><span>' + esc(a.source) + '</span><span class="dot-sep">•</span><span data-warning-validity>' + esc(outdated ? localText('pastNotice') : a.status) + '</span></div>' +
        '<div class="detail-summary">' +
          '<div><span>' + esc(t.affectedArea) + '</span><b>' + esc(a.area) + '</b></div>' +
          '<div><span>' + esc(web('severity')) + '</span><b>' + esc(a.levelName) + '</b></div>' +
          '<div><span>' + revisions.text('starts', l) + '</span><b>' + esc(reliability.beijingTime(period.start, l)) + '</b></div>' +
          '<div><span>' + revisions.text('expires', l) + '</span><b>' + esc(reliability.beijingTime(period.end, l)) + '</b></div>' +
        '</div>' +
        '<div data-warning-changes>' + revisions.html(alert.cancelled ? ['cancelled'] : [], l) + '</div>' +
        (instructions && canShowInstructions() ? '<div class="agency-instructions"><h2>' + revisions.text('instructions', l) +
          '</h2><p lang="zh-CN">' + esc(instructions) + '</p></div>' : '') +
        (alert.sourceUrl ? '<a class="btn btn-outline official-link" href="' + esc(alert.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(safetyText('originalLink')) + ' ↗</a>' : '') +
      '</div></section>';

    html += '<section class="section"><div class="container detail-grid">' +
      '<div class="detail-main">' +
        '<div class="dcard priority-actions"><h2 class="dcard-title">' + revisions.text('guidance', l) + '</h2><ul class="defense-list">' +
          i18n.defenseByType(alert.type, l).map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul></div>' +

        /* 正文 */
        '<div class="dcard"><div class="dcard-title"><span class="title-bar"></span>' + esc(safetyText('noticeSummary')) + '</div>' +
          chipsHtml +
          '<div class="alert-body">' + esc(a.content) + '</div>' +
          '<div class="source-line"><span>' + esc(t.affectedArea) + '：</span><span class="source-tag">' + esc(a.area) + '</span></div>' +
          (a.focusArea ? '<div class="source-line"><span>' + esc(t.focusArea) + '：</span><span class="source-tag">' + esc(a.focusArea) + '</span></div>' : '') +
          '<details class="official-notice"' + (parseQuery(location.hash.split('?')[1]).section === 'original' ? ' open' : '') + '><summary>' + esc(safetyText('original')) + '</summary><div lang="zh-CN"><h3>' + esc(alert.title) + '</h3><p class="alert-body">' + esc(alert.content) + '</p></div></details>' +
        '</div>';

    /* 影响范围图 */
    if (allChips.length || (alert.reportedAreas || []).length) {
      html += '<div class="dcard"><div class="dcard-title"><span class="title-bar"></span>' + esc(t.impactDiagram) + '</div>' +
        radarSvg(alert, allChips, focusChips, l) + '</div>';
    }

    /* 次生风险 */
    if (a.risks && a.risks.length) {
      html += '<div class="dcard" id="warningHazards"><div class="dcard-title"><span class="title-bar"></span>' + esc(safetyText('hazards')) + '</div>' +
        a.risks.map(function (r) {
          return '<div class="potential-hazard"><b>' + esc(r.name) + '</b><p>' + esc(r.note) + '</p></div>';
        }).join('') +
        '</div>';
    }

    /* 推荐物资 */
    var recIdx = RECOMMEND_MAT[alert.type] || [0, 2, 4, 6];
    var matIdx = getMaterialIndexes();
    var matNames = i18n.materials(l);
    html += '<div class="dcard"><div class="dcard-title"><span class="title-bar"></span>' + esc(t.recommended) + '</div>' +
      '<div class="rec-list">' + recIdx.map(function (ix) {
        var checked = matIdx.indexOf(ix) >= 0;
        return '<button class="rec-item ' + (checked ? 'checked' : '') + '" data-action="rec-toggle" data-index="' + ix + '">' +
          '<span class="material-check">' + SVG.checkBox + '</span>' + esc(matNames[ix]) + '</button>';
      }).join('') + '</div></div>';

    /* 测验 */
    html += '<div class="dcard"><div class="dcard-title"><span class="title-bar"></span>' + esc(t.quizEntry) + '</div>' +
      renderQuizBlock(alert.type) + '</div>';

    html += '</div><aside class="detail-side">';

    /* 倒计时 */
    var scheduledEnd = reliability.warningPeriod(alert).end;
    var end = !outdated && scheduledEnd && reliability.warningValidity(alert) !== 'cancelled' ? new Date(scheduledEnd) : null;
    html += '<div class="dcard"><div class="dcard-title"><span class="title-bar"></span>' + esc(t.countdown) + '</div>' +
      '<div class="countdown-box" id="countdownBox">' + (end ? '' : '—') + '</div></div>';

    /* 发布信息 */
    html += '<div class="dcard"><div class="dcard-title"><span class="title-bar"></span>' + esc(t.publishInfo) + '</div>' +
      '<div class="info-rows">' +
        infoRow(t.issueBy, a.source) +
        infoRow(t.issueTime, a.time) +
        infoRow(t.validPeriod, a.duration) +
      '</div></div>';

    var guide = data.getGuides().find(function (entry) { return entry.name === alert.type; });
    var intel = window.NDAlertIntel;
    var intelActions = intel ? intel.actionBarHtml({
      source: a.source || 'WeatherCN',
      title: a.title,
      severity: a.levelName,
      location: a.area,
      issued: alert.issuedAt || period.start,
      expires: end ? end.getTime() : null,
      instruction: instructions || '',
      url: alert.sourceUrl || location.href
    }, l) : '';
    var intelCountdown = intel && end ? '<div style="margin-top:6px">' + intel.countdownHtml(end.getTime(), l) + '</div>' : '';
    var intelRescue = intel ? intel.localRescuePlaceholder(alert.city || 'China', l, guide ? '#/guide?topic=' + encodeURIComponent(guide.id) : '#/guide') : '';
    html += intelActions + intelRescue + '<div class="detail-actions">' +
      (guide ? '<a class="btn btn-outline" href="#/guide?topic=' + encodeURIComponent(guide.id) + '">' + esc(t.tabGuide) + ' →</a>' : '') +
      '<a class="btn btn-green" href="tel:12121">' + esc(t.callHotline) + '</a>' +
      '<button class="btn btn-outline" data-action="share">' + esc(t.share) + '</button>' +
    '</div>' + intelCountdown + '</aside></div></section>';

    viewEl.innerHTML = html;
    var changes = viewEl.querySelector('[data-warning-changes]');
    api.loadWarningChanges(alert).then(function (items) {
      if (changes.isConnected) changes.innerHTML = revisions.html(items, l);
    }).catch(function () {});

    window.NDCore.setTitle(l === 'zh' ? (a.type + '预警') : i18n.disasterName(a.type, l));
    explainView();
    if (parseQuery(location.hash.split('?')[1]).section === 'original') focusDetails('.official-notice summary');
    var agencyInstructions = viewEl.querySelector('.detail-hero .agency-instructions');
    startCountdown(end, function () {
      if (!agencyInstructions?.isConnected) return false;
      if (canShowInstructions()) return true;
      agencyInstructions.remove();
      var state = navigator.onLine === false ? 'unavailable' :
        reliability.freshness(alert.checkedAt) !== 'available' ? 'outdated' : reliability.warningValidity(alert);
      viewEl.querySelector('[data-warning-validity]').textContent = safetyText(state);
      return false;
    });
  }

  function infoRow(label, value) {
    return '<div class="info-row"><span class="info-label">' + esc(label) + '</span>' +
      '<span class="info-value">' + esc(value || '—') + '</span></div>';
  }

  function shareAlert() {
    var l = lang();
    var shareUrl = location.href;
    if (navigator.share) {
      navigator.share({ title: i18n.t('appName', l), url: shareUrl }).catch(function () { });
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).then(function () {
        wx.showToast({ title: web('linkCopied'), icon: 'none' });
      }).catch(function () { });
    } else {
      wx.showToast({ title: shareUrl, icon: 'none' });
    }
  }

  /* ================================================================
   * 知识测验（共享）
   * ================================================================ */
  var quizState = {};

  function renderQuizBlock(type) {
    var qs = i18n.quizByType(type, lang());
    var t = T();
    if (!qs.length) { return '<p class="guide-note">' + esc(t.moreQuizSoon) + '</p>'; }
    return '<div class="quiz-block">' + qs.map(function (q) {
      var st = quizState[q.id] || { picked: -1 };
      var h = '<div class="quiz-q"><span class="quiz-q-key">Q</span> ' + esc(q.q) + '</div><div class="quiz-opts">';
      q.o.forEach(function (op, i) {
        var cls = 'quiz-opt';
        if (st.picked >= 0) {
          if (i === q.a) { cls += ' correct'; }
          else if (i === st.picked) { cls += ' wrong'; }
        }
        h += '<button class="' + cls + '" data-action="quiz-answer" data-qid="' + q.id + '" data-pick="' + i + '">' +
          '<span class="opt-key">' + String.fromCharCode(65 + i) + '</span>' + esc(op) + '</button>';
      });
      h += '</div>';
      if (st.picked >= 0) {
        var ok = st.picked === q.a;
        h += '<div class="quiz-feedback ' + (ok ? 'ok' : 'bad') + '"><b>' +
          (ok ? t.quizCorrect : t.quizWrong) + '</b> ' + esc(q.why) + '</div>';
      }
      return '<div class="quiz-item">' + h + '</div>';
    }).join('') + '</div>';
  }

  /* ================================================================
   * 物资清单（共享，index 维度）
   * ================================================================ */
  function getMaterialIndexes() {
    var v = wx.getStorageSync('emergency_materials');
    if (Array.isArray(v)) {
      if (v.length && typeof v[0] === 'string') {
        var zh = i18n.materials('zh');
        var idx = v.map(function (s) { return zh.indexOf(s); }).filter(function (x) { return x >= 0; });
        wx.setStorageSync('emergency_materials', idx);
        return idx;
      }
      return v.slice();
    }
    return [];
  }
  function toggleMaterialIndex(idx) {
    var saved = getMaterialIndexes();
    var i = saved.indexOf(idx);
    if (i >= 0) { saved.splice(i, 1); } else { saved.push(idx); }
    wx.setStorageSync('emergency_materials', saved);
    softRerender();
  }

  /* ================================================================
   * 防御指南
   * ================================================================ */
  var guideIndex = 0;
  function getReadGuides() {
    var v = wx.getStorageSync('guide_read');
    return Array.isArray(v) ? data.getGuides().map(function (g) { return g.id; }).filter(function (id) { return v.includes(id); }) : [];
  }

  var GUIDE_MAT = {
    typhoon: [0, 1, 2, 3, 4, 6, 7, 10],
    rainstorm: [0, 2, 3, 4, 6, 7, 10],
    flood: [0, 2, 4, 6, 7, 8],
    earthquake: [0, 1, 2, 4, 6, 7, 8],
    heat: [0, 4],
    coldwave: [0, 1, 4, 7],
    thunder: [2, 3, 6],
    gale: [2, 3, 6, 7],
    hail: [2, 4, 6],
    fog: [9],
    forestfire: [0, 4, 9],
    drought: [0, 4]
  };

  function renderGuide() {
    var l = lang();
    var t = T(l);
    var categories = data.getGuides().map(function (c) {
      c = __require('guide-locales').getGuide(c, l);
      return Object.assign({}, c, {
        name: i18n.disasterName(c.name, l),
        signals: (c.signals || []).map(function (s) {
          return Object.assign({}, s, { level: i18n.levelWord(s.level, l) });
        })
      });
    });
    var idx = guideIndex < categories.length ? guideIndex : 0;
    guideIndex = idx;
    var active = categories[idx];
    var read = getReadGuides();
    var isRead = read.indexOf(active.id) >= 0;
    var matIdx = getMaterialIndexes();
    var matNames = i18n.materials(l);
    var prepIdx = GUIDE_MAT[active.id] || [0, 2, 4];

    var html =
      '<section class="page-top"><div class="container"><h1>' + esc(t.tabGuide) + '</h1>' +
      '<p>' + esc(t.guideNote) + '</p>' +
      '<div id="offlineGuideStatus"></div>' +
      '<div class="read-progress"><span>' + esc(t.readProgress) + ' ' + read.length + '/' + categories.length + '</span>' +
        '<span class="read-progress-bar"><i style="width:' + Math.round(read.length / categories.length * 100) + '%"></i></span>' +
      '</div></div></section>' +

      '<section class="section"><div class="container guide-layout">' +
        '<aside class="guide-side">' +
          categories.map(function (c, i) {
            var rd = read.indexOf(c.id) >= 0;
            return '<a class="guide-side-item ' + (i === idx ? 'active' : '') + '" href="#/guide?topic=' + encodeURIComponent(c.id) + '"' +
              (i === idx ? ' aria-current="true"' : '') + '>' + esc(c.name) + (rd ? ' <span class="side-read">✓</span>' : '') + '</a>';
          }).join('') +
        '</aside>' +

        '<div class="guide-content">' +
          '<h2>' + esc(active.name) + '</h2>' +
          '<p class="guide-desc">' + esc(active.desc) + '</p>' +

          '<h3>' + esc(t.causes) + '</h3>' +
          '<p class="guide-cause">' + esc(i18n.causes(active.id, l)) + '</p>' +

          '<h3>' + esc(t.signals) + '</h3>' +
          '<ul class="signal-list">' +
            active.signals.map(function (s) {
              return '<li><span class="lv-' + levelCls(s.level) + '"><span class="level-badge">' + esc(s.level) + '</span></span> ' + esc(s.desc) + '</li>';
            }).join('') +
          '</ul>' +

          '<h3>' + esc(t.defensePoints) + '</h3>' +
          '<ol class="guide-action-list">' +
            active.actions.map(function (act) { return '<li>' + esc(act) + '</li>'; }).join('') +
          '</ol>' +

          '<h3>' + esc(t.preparation) + '</h3>' +
          '<div class="rec-list">' + prepIdx.map(function (ix) {
            var checked = matIdx.indexOf(ix) >= 0;
            return '<button class="rec-item ' + (checked ? 'checked' : '') + '" data-action="rec-toggle" data-index="' + ix + '">' +
              '<span class="material-check">' + SVG.checkBox + '</span>' + esc(matNames[ix]) + '</button>';
          }).join('') + '</div>' +

          '<h3>' + esc(t.quiz) + '</h3>' +
          renderQuizBlock(active.id) +

          '<div class="guide-mark">' +
            '<button class="btn ' + (isRead ? 'btn-outline' : 'btn-green') + '" data-action="mark-read">' +
              (isRead ? '✓ ' + esc(t.markRead) : esc(t.markRead)) + '</button>' +
          '</div>' +
        '</div>' +
      '</div></section>';

    viewEl.innerHTML = html;
    window.NDOffline.render(l);
    window.NDCore.setTitle(t.tabGuide);
    explainView();
  }

  function levelCls(w) {
    w = String(w);
    if (/红|Red|Rouge|Rojo|Rosso/i.test(w)) { return 'red'; }
    if (/橙|Orange|Naranja|Arancio/i.test(w)) { return 'orange'; }
    if (/黄|Yellow|Jaune|Amarillo|Giallo/i.test(w)) { return 'yellow'; }
    return 'blue';
  }

  /* ================================================================
   * 应急工具
   * ================================================================ */
  function buildMaterials() {
    var l = lang();
    var saved = getMaterialIndexes();
    var names = i18n.materials(l);
    return names.map(function (name, idx) {
      return { name: name, index: idx, checked: saved.indexOf(idx) >= 0 };
    });
  }

  var aidState = { tab: 0, step: 0 };
  var wizard = { stage: 0, scene: 'home' };
  var SCENE_MAT = {
    home: [0, 1, 2, 3, 4, 6, 7, 10],
    car: [0, 1, 2, 4, 6, 7, 8],
    outdoor: [0, 1, 2, 6, 8]
  };

  var toolSections = {
    'first-aid': 'firstAid',
    contacts: 'emergencyPhone',
    'us-contacts': 'usEmergencyPhone',
    kit: 'packWizard',
    checklist: 'materialList',
    plan: 'familyPlan',
    evacuation: 'evacuationTips'
  };

  function phoneCards(phones) {
    return '<div class="phone-grid">' + phones.map(function (phone) {
      return '<a class="phone-card" href="tel:' + esc(phone.number.replace(/-/g, '')) + '">' +
        '<span class="phone-number">' + esc(phone.number) + '</span>' +
        '<span class="phone-name">' + esc(phone.name) + '</span>' +
        '<span class="phone-desc">' + esc(phone.desc) + '</span></a>';
    }).join('') + '</div>';
  }

  function renderTools() {
    var l = lang();
    var t = T(l);
    var tips = i18n.tips(l);
    var materialsList = buildMaterials();
    var done = materialsList.filter(function (m) { return m.checked; }).length;
    var progress = materialsList.length ? Math.round(done / materialsList.length * 100) : 0;
    var matIdx = getMaterialIndexes();
    var matNames = i18n.materials(l);

    var html =
      '<section class="page-top"><div class="container"><h1>' + esc(t.tabTools) + '</h1>' +
      '<p>' + esc(t.footerTools) + '</p>' +
      '<nav class="tool-sections" aria-label="' + esc(t.tabTools) + '">' +
        Object.keys(toolSections).map(function (id) {
          return '<a href="#/tools?section=' + id + '">' + esc(t[toolSections[id]]) + '</a>';
        }).join('') +
      '</nav></div></section>';

    /* ---- 急救步骤 ---- */
    var aidList = i18n.firstaid(l);
    var aidCur = aidList[aidState.tab];
    html += '<section class="section"><div class="container">' +
      '<div class="section-head"><h2 id="tool-first-aid">' + esc(t.firstAid) + '</h2></div>' +
      '<p class="aid-reference"><a href="https://www.nhs.uk/conditions/first-aid/" target="_blank" rel="noopener noreferrer">NHS · ' + esc(t.firstAid) + ' ↗</a></p>' +
      '<div class="aid-tabs">' + aidList.map(function (a, i) {
        return '<button class="aid-tab ' + (i === aidState.tab ? 'active' : '') + '" data-action="aid-tab" data-index="' + i + '">' + esc(a.name) + '</button>';
      }).join('') + '</div>' +
      '<div class="aid-card">' +
        '<div class="aid-step-head"><span class="aid-step-num">' + (aidState.step + 1) + '/' + aidCur.steps.length + '</span>' +
        '<span class="aid-dots">' + aidCur.steps.map(function (s, i) {
          return '<i class="' + (i <= aidState.step ? 'on' : '') + '"></i>';
        }).join('') + '</span></div>' +
        '<p class="aid-step-text">' + esc(aidCur.steps[aidState.step]) + '</p>' +
        '<div class="aid-nav">' +
          '<button class="btn btn-outline" data-action="aid-prev" ' + (aidState.step === 0 ? 'disabled' : '') + '>' + esc(t.prevStep) + '</button>' +
          (aidState.step < aidCur.steps.length - 1
            ? '<button class="btn btn-green emergency-action" data-action="aid-next">' + esc(t.nextStep) + '</button>'
            : '<button class="btn btn-green" disabled>' + esc(t.finish) + '</button>') +
        '</div>' +
      '</div></div></section>';

    /* ---- 紧急电话 ---- */
    html += '<section class="section section-alt"><div class="container">' +
      '<div class="section-head"><h2 id="tool-contacts">' + esc(t.emergencyPhone) + '</h2></div>' +
      '<p><a href="#/rescue">' + esc(web('rescueNav')) + ' →</a></p>' +
      phoneCards(i18n.phones(l)) + '</div></section>' +
      '<section class="section section-alt" aria-labelledby="tool-us-contacts"><div class="container">' +
      '<div class="section-head"><h2 id="tool-us-contacts">' + esc(t.usEmergencyPhone) + '</h2></div>' +
      phoneCards(i18n.usPhones(l)) + '</div></section>';

    /* ---- 应急包向导 ---- */
    html += '<section class="section"><div class="container">' +
      '<div class="section-head"><h2 id="tool-kit">' + esc(t.packWizard) + '</h2></div>' +
      '<div class="wizard-card">';

    if (wizard.stage === 0) {
      html += '<p class="wizard-prompt">' + esc(t.wizardScene) + '</p>' +
        '<div class="wizard-scenes">' +
          [['home', t.sceneHome], ['car', t.sceneCar], ['outdoor', t.sceneOutdoor]].map(function (s) {
            return '<button class="wizard-scene ' + (wizard.scene === s[0] ? 'active' : '') + '" data-action="wizard-scene" data-scene="' + s[0] + '">' + esc(s[1]) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="aid-nav"><span></span><button class="btn btn-green" data-action="wizard-next">' + esc(t.nextStep) + '</button></div>';
    } else if (wizard.stage === 1) {
      var wItems = SCENE_MAT[wizard.scene];
      html += '<p class="wizard-prompt">' + esc(t.wizardItems) + '</p>' +
        '<div class="rec-list">' + wItems.map(function (ix) {
          var checked = matIdx.indexOf(ix) >= 0;
          return '<button class="rec-item ' + (checked ? 'checked' : '') + '" data-action="rec-toggle" data-index="' + ix + '">' +
            '<span class="material-check">' + SVG.checkBox + '</span>' + esc(matNames[ix]) + '</button>';
        }).join('') + '</div>' +
        '<div class="aid-nav"><button class="btn btn-outline" data-action="wizard-back">' + esc(t.prevStep) + '</button>' +
          '<button class="btn btn-green" data-action="wizard-next">' + esc(t.finish) + '</button></div>';
    } else {
      html += '<div class="wizard-done">✓</div><p class="wizard-prompt">' + esc(t.wizardDone) + '</p>' +
        '<div class="aid-nav"><span></span><button class="btn btn-green" data-action="wizard-restart">' + esc(t.quizRetry) + '</button></div>';
    }
    html += '</div></div></section>';

    /* ---- 物资清单 ---- */
    html += '<section class="section section-alt"><div class="container">' +
      '<div class="section-head"><h2 id="tool-checklist">' + esc(t.materialList) + '</h2>' +
      '<span class="head-hint">' + esc(i18n.tpl('prepared', { progress: progress }, l)) + '</span></div>' +
      '<div class="progress-card">' +
        '<div class="progress-bar"><div class="progress-inner" style="width:' + progress + '%"></div></div>' +
        '<div class="progress-label">' + esc(i18n.tpl('total', { n: materialsList.length }, l)) + '</div>' +
        '<div class="material-list">' +
          materialsList.map(function (m) {
            return '<div class="material-purchase"><button class="material-item ' + (m.checked ? 'checked' : '') + '" data-action="toggle-material" data-index="' + m.index + '">' +
              '<span class="material-check">' + SVG.checkBox + '</span><span>' + esc(m.name) + '</span></button>' +
              '<a target="_blank" rel="noopener noreferrer" href="' + (l === 'zh' ? 'https://search.jd.com/Search?keyword=' : 'https://www.amazon.com/s?k=') + encodeURIComponent(m.name) + '">' + window.NDLocale.phrase('查找购买','Find to buy',l) + ' ↗</a></div>';
          }).join('') +
        '</div>' +
      '</div></div></section>';

    /* ---- 家庭应急计划 ---- */
    var plan = wx.getStorageSync('family_plan') || { members: '', meeting: '', contact: '', needs: '' };
    html += '<section class="section"><div class="container">' +
      '<div class="section-head"><h2 id="tool-plan">' + esc(t.familyPlan) + '</h2></div>' +
      '<div class="plan-card">' +
        planField(t.planMembers, 'members', plan.members) +
        planField(t.planMeeting, 'meeting', plan.meeting) +
        planField(t.planContact, 'contact', plan.contact) +
        planField(t.planNeeds, 'needs', plan.needs) +
        '<div class="aid-nav"><button class="btn btn-outline" data-action="plan-export">' + esc(t.planExport) + '</button>' +
          '<button class="btn btn-green" data-action="plan-save">' + esc(t.planSave) + '</button></div>' +
      '</div></div></section>';

    /* ---- 避险要点 ---- */
    html += '<section class="section section-alt"><div class="container">' +
      '<div class="section-head"><h2 id="tool-evacuation">' + esc(t.evacuationTips) + '</h2></div>' +
      '<div class="tip-list">' +
        tips.map(function (tip) {
          return '<div class="tip-card">' + esc(tip) + '</div>';
        }).join('') +
      '</div>' +
      '<div class="disclaimer-row"><button class="btn btn-outline" data-action="show-disclaimer">' + esc(t.disclaimer) + '</button></div>' +
      '</div></section>';

    if (window.NDCrisisMode) html += window.NDCrisisMode.checkinCardHtml(l);

    viewEl.innerHTML = html;
    window.NDCrisisMode?.syncCheckin?.(viewEl.querySelector('[data-checkin-card]'));
    window.NDCore.setTitle(t.tabTools);
    explainView();
  }

  function planField(label, field, value) {
    return '<label class="plan-field"><span>' + esc(label) + '</span>' +
      '<textarea rows="2" data-input="plan-field" data-field="' + field + '" placeholder="' + esc(label) + '">' + esc(value) + '</textarea></label>';
  }

  function toggleMaterial(index) {
    var materialsList = buildMaterials();
    materialsList[index].checked = !materialsList[index].checked;
    var checkedIndexes = materialsList.filter(function (m) { return m.checked; }).map(function (m) { return m.index; });
    wx.setStorageSync('emergency_materials', checkedIndexes);
    softRerender();
  }

  function savePlan() {
    wx.showToast({ title: T().planSaved, icon: 'none' });
  }
  function exportPlan() {
    var p = wx.getStorageSync('family_plan') || {};
    var t = T();
    var text = t.familyPlan + '\n' +
      t.planMembers + ': ' + (p.members || '') + '\n' +
      t.planMeeting + ': ' + (p.meeting || '') + '\n' +
      t.planContact + ': ' + (p.contact || '') + '\n' +
      t.planNeeds + ': ' + (p.needs || '');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(function () {
        wx.showToast({ title: T().planCopied, icon: 'none' });
      }).catch(function () { wx.showToast({ title: text, icon: 'none' }); });
    } else {
      wx.showToast({ title: text, icon: 'none' });
    }
  }

  /* ================================================================
   * 产品目录（互动游戏原型）—— 视图实现见 js/views/products.js
   * ================================================================ */
  var productsState = { game: null };
  var productsView = null;

  function renderProducts() {
    if (!productsView) {
      productsView = window.NDViews.products({
        state: productsState,
        esc: esc,
        T: T,
        viewEl: viewEl,
        setTitle: function (title) { window.NDCore.setTitle(title); },
        explainView: explainView
      });
    }
    productsView.render();
  }

  /* ================================================================
   * 设置
   * ================================================================ */
  var settingsUI = {
    langExpanded: false, accessExpanded: false,
    notifExpanded: false
  };

  function renderDataChecks() {
    var panel = document.getElementById('settingsDataChecks');
    var region = wx.getStorageSync(REGION_KEY) || { city: config.defaultCity.name, adcode: config.defaultCity.adcode };
    window.NDSourceHealth.mount(panel, lang(), region);
  }

  function renderSettings() {
    var l = lang();
    var t = T(l);
    var sources = [
      { value: 'weathercn', label: i18n.dataSourceName('华风爱科天气API', l), hint: web('srcWeathercn') }
    ];
    var currentSource = api.getEffectiveDataSource();
    var cacheInfo = i18n.tpl('cacheInfo', { n: api.getCacheInfo().count }, l);
    var textScales = [
      { value: '1', label: t.textStandard },
      { value: '1.15', label: t.textLarge },
      { value: '1.3', label: t.textExtraLarge }
    ];
    var notifEnabled = wx.getStorageSync('notif_enabled') === '1';
    var notifInterval = wx.getStorageSync('notif_interval') || '30';
    var reqCount = Number(wx.getStorageSync('shared_snapshot_reads')) || 0;

    var html =
      '<section class="page-top"><div class="container"><h1>' + esc(t.settingsTitle) + '</h1></div></section>' +
      '<section class="section"><div class="container settings-wrap">';

    /* 语言 */
    var langCardTitle = l === 'zh' ? '语言 / Language' : t.language;
    html += foldCard('lang', settingsUI.langExpanded,
      langCardTitle,
      '<div class="option-list">' +
        i18n.LANGUAGES.map(function (lg) {
          return '<button class="option-item ' + (lg.code === l ? 'selected' : '') + '" data-action="select-lang" data-code="' + lg.code + '"><span>' + esc(lg.name) + '</span>' +
            (lg.code === l ? '<span class="option-check">' + SVG.check + '</span>' : '') + '</button>';
        }).join('') +
      '</div>');

    /* 辅助功能 */
    html += foldCard('access', settingsUI.accessExpanded, t.accessibility,
      '<div class="option-list">' +
        textScales.map(function (sc) {
          return '<button class="option-item ' + (sc.value === access.textScale ? 'selected' : '') + '" data-action="select-scale" data-value="' + sc.value + '"><span>' + esc(sc.label) + '</span>' +
            (sc.value === access.textScale ? '<span class="option-check">' + SVG.check + '</span>' : '') + '</button>';
        }).join('') +
      '</div>' +
      switchRow(t.highContrast, access.contrast === '1', 'toggle-contrast') +
      switchRow(t.reduceMotion, access.reduceMotion === '1', 'toggle-motion') +
      switchRow(web('lightTheme'), document.documentElement.dataset.theme === 'light', 'toggle-theme-switch') +
      (window.NDCrisisMode ? switchRow(window.NDCrisisMode.t('crisisTitle', l), window.NDCrisisMode.enabled(), 'toggle-crisis-mode') : ''));

    /* 通知 */
    var every5Label = { zh: '每 5 分钟', en: 'Every 5 min', es: 'Cada 5 min', fr: 'Toutes les 5 min', it: 'Ogni 5 min', ja: '5分ごと' }[l] || 'Every 5 min';
    var soundLabel = { zh: '预警提示音（可选）', en: 'Alert sound chime (opt-in)', es: 'Sonido de alerta (opcional)', fr: 'Sonnerie d’alerte (facultative)', it: 'Avviso sonoro (opzionale)', ja: '警報通知音（任意）' }[l] || 'Alert sound chime';
    var qh = window.NDAlertInbox ? window.NDAlertInbox.readQuietHours() : { enabled: false, start: '22:00', end: '07:00', allowExtreme: true };
    var quietHtml = window.NDAlertInbox
      ? switchRow(window.NDAlertInbox.t('quietEnable', l), qh.enabled, 'toggle-quiet-hours') +
        '<div class="quiet-hours-grid">' +
          '<label>' + esc(window.NDAlertInbox.t('quietStart', l)) + ' <input type="time" data-quiet-start value="' + esc(qh.start) + '"></label>' +
          '<label>' + esc(window.NDAlertInbox.t('quietEnd', l)) + ' <input type="time" data-quiet-end value="' + esc(qh.end) + '"></label>' +
        '</div>' +
        switchRow(window.NDAlertInbox.t('quietExtreme', l), qh.allowExtreme, 'toggle-quiet-extreme')
      : '';
    html += foldCard('notif', settingsUI.notifExpanded, t.notifications,
      switchRow(t.notifEnable, notifEnabled, 'toggle-notif-switch') +
      (window.NDAlertAudio ? switchRow(soundLabel, window.NDAlertAudio.soundEnabled(), 'toggle-alert-sound') : '') +
      '<div class="option-list">' +
        [['5', every5Label], ['15', t.every15], ['30', t.every30], ['60', t.every60]].map(function (op) {
          return '<button class="option-item ' + (notifInterval === op[0] ? 'selected' : '') + '" data-action="notif-interval" data-value="' + op[0] + '"><span>' + esc(op[1]) + '</span>' +
            (notifInterval === op[0] ? '<span class="option-check">' + SVG.check + '</span>' : '') + '</button>';
        }).join('') +
      '</div>' +
      quietHtml +
      '<div class="set-row"><span class="set-row-label">' + esc(t.notifLimit) + '</span>' +
        '<button class="btn btn-outline" data-action="notif-test">' + esc(t.notifTest) + '</button></div>' + savedPlaces.panel(true));

    /* 数据源 */
    html += '<p class="notification-limit">' + esc(safetyText('notificationLimit')) + '</p>';
    html += staticCard(t.dataSource,
      '<div class="option-list">' +
        sources.map(function (sc) {
          return '<button class="option-item ' + (sc.value === currentSource ? 'selected' : '') + '" data-action="select-source" data-value="' + sc.value + '"><span>' + esc(sc.label) +
            '<span class="set-row-hint">' + esc(sc.hint) + '</span></span>' +
            (sc.value === currentSource ? '<span class="option-check">' + SVG.check + '</span>' : '') + '</button>';
        }).join('') +
      '</div>');

    html += window.NDSourceGuide.render(l);
    html += staticCard(localText('recentCheck'), '<div id="settingsDataChecks" tabindex="-1"></div>');

    if (window.NDCrisisMode) {
      html += staticCard(window.NDCrisisMode.t('offlineTitle', l) + ' & ' + window.NDCrisisMode.t('backupTitle', l),
        window.NDCrisisMode.offlineCardHtml(l));
      var li = Math.max(0, ['zh', 'en', 'es', 'fr', 'it', 'ja'].indexOf(l));
      var regTitle = { zh: '区域官方预警', en: 'Regional official feeds', es: 'Fuentes regionales', fr: 'Flux régionaux', it: 'Feed regionali', ja: '地域の公式フィード' }[l] || 'Regional official feeds';
      var coverageRows = [
        ['WeatherCN', ['中国 77 座城市', '77 cities (China)', '77 ciudades (China)', '77 villes (Chine)', '77 città (Cina)', '中国77都市'][li], '#/china'],
        ['USGS', ['全球地震监测', 'Global seismic', 'Sismos globales', 'Séismes mondiaux', 'Sismi globali', '世界の地震情報'][li], '#/global'],
        ['GDACS', ['全球多灾种预警', 'Global multi-hazard', 'Multiamenaza global', 'Multirisques mondiaux', 'Multirischio globale', '世界の複合災害'][li], '#/global'],
        ['NWS (CAP 1.2)', ['美国官方通告', 'United States', 'Estados Unidos', 'États-Unis', 'Stati Uniti', '米国公式警報'][li], '#/bulletins'],
        ['MeteoAlarm', ['欧洲 30+ 气象机构', 'Europe (30+ agencies)', 'Europa (30+ agencias)', 'Europe (30+ agences)', 'Europa (30+ agenzie)', '欧州30か国以上'][li], '#/regional?region=europe'],
        ['JMA', ['日本地震与海啸', 'Japan seismic & tsunami', 'Japón sismos y tsunami', 'Japon séismes et tsunami', 'Giappone sismi e tsunami', '日本 地震・津波'][li], '#/regional?region=japan']
      ];
      var statusTable = '<div class="wc-table-wrap"><table class="wc-table"><thead><tr><th>' +
        esc(web('sourceLabel')) + '</th><th>' + esc(regTitle) + '</th></tr></thead><tbody>' +
        coverageRows.map(function (r) {
          return '<tr><td><strong>' + esc(r[0]) + '</strong></td><td><a href="' + r[2] + '">' + esc(r[1]) + ' →</a></td></tr>';
        }).join('') + '</tbody></table></div>';
      html += staticCard(window.NDCrisisMode.t('feedsTitle', l), statusTable + window.NDCrisisMode.feedsCardHtml(l));
    }

    var analytics = window.NDAnalytics;
    if (analytics?.configured) {
      var analyticsText = analytics.text(l);
      html += staticCard(analyticsText.title,
        '<p>' + esc(analyticsText.disclosure) + '</p>' +
        '<p><a href="' + esc(analytics.privacyURL) + '" target="_blank" rel="noopener noreferrer">' +
        esc(analyticsText.privacy) + ' ↗</a></p>' +
        '<div id="settingsAnalytics">' + switchRow(analyticsText.toggle, analytics.enabled(), 'toggle-analytics') + '</div>');
    }

    /* 缓存 + 请求统计 */
    html += staticCard(t.cache,
      '<div class="set-row"><span class="set-row-label">' + esc(cacheInfo) + '</span>' +
        '<button class="btn btn-outline" data-action="clear-cache">' + esc(t.clearCache) + '</button></div>' +
      '<div class="set-row"><span class="set-row-label">' + esc(explanations.reads(l)) + '</span>' +
        '<span class="set-value"><b>' + reqCount + '</b></span></div>');

    /* 数据管理 */
    html += staticCard(t.resetAll,
      '<div class="set-row"><span class="set-row-label">' + esc(t.resetAll) + '</span>' +
        '<button class="btn btn-outline btn-danger" data-action="reset-all">' + esc(t.resetAll) + '</button></div>');

    /* 关于 */
    var installLabel = { zh: '安装为桌面/手机应用', en: 'Install GeoWarning app', es: 'Instalar aplicación', fr: 'Installer l’application', it: 'Installa app', ja: 'アプリをインストール' }[l] || 'Install app';
    var installRow = window.__ndwInstallPrompt
      ? '<div class="set-row"><span class="set-row-label">' + esc(installLabel) + '</span>' +
          '<button class="btn btn-green" data-action="install-pwa">' + esc(installLabel) + '</button></div>'
      : '';
    html += staticCard(t.about,
      installRow +
      '<div class="set-row"><span class="set-row-label">' + esc(t.disclaimer) + '</span>' +
        '<button class="btn btn-outline" data-action="show-disclaimer">' + esc(t.disclaimerTitle) + '</button></div>' +
      '<div class="set-row"><span class="set-row-label">' + esc(t.version) + '</span>' +
        '<span class="set-value">' + APP_VERSION + '</span></div>');

    html += '</div></section>';
    viewEl.innerHTML = html;
    window.NDCore.setTitle(t.settingsTitle);
    renderDataChecks();
    savedPlaces.render();
    window.NDCrisisMode?.hydrateOfflineCard?.(viewEl);
    explainView();
  }

  function foldCard(key, expanded, title, bodyHtml) {
    return '<div class="set-card ' + (expanded ? 'expanded' : '') + '">' +
      '<button class="set-card-title" aria-expanded="' + expanded + '" data-action="toggle-' + key + '"><span>' + esc(title) + '</span><span class="set-arrow">›</span></button>' +
      (expanded ? '<div class="set-card-body">' + bodyHtml + '</div>' : '') +
    '</div>';
  }
  function staticCard(title, bodyHtml) {
    return '<div class="set-card expanded"><div class="set-card-title static-title"><span>' + esc(title) + '</span></div>' +
      '<div class="set-card-body">' + bodyHtml + '</div></div>';
  }

  function switchRow(label, checked, action) {
    return '<div class="set-row"><span class="set-row-label">' + esc(label) + '</span>' +
      '<label class="switch"><input type="checkbox" aria-label="' + esc(label) + '" data-action="' + action + '" ' + (checked ? 'checked' : '') + '>' +
      '<span class="switch-track"></span></label></div>';
  }

  /* ---------- 通知逻辑 ---------- */
  async function toggleNotif() {
    if (wx.getStorageSync('notif_enabled') === '1') {
      wx.setStorageSync('notif_enabled', '0');
      renderSettings();
      return;
    }
    var permission;
    try { permission = await window.Notification?.requestPermission(); } catch (_) { /* Permission can be unavailable. */ }
    if (permission === 'granted') {
      await savedPlaces.resetSeen();
      wx.setStorageSync('notif_enabled', '1');
      savedPlaces.check('*');
    } else {
      wx.showToast({ title: T().notifBlocked, icon: 'none' });
    }
    if (location.hash.split('?')[0] === '#/settings') renderSettings();
  }

  async function testNotification() {
    window.NDAlertInbox?.record?.({
      key: 'test:' + Date.now(), placeId: 'test', placeName: T().appName,
      title: T().notifTest, severity: 'test', rank: 2, kind: 'test', href: '#/settings?notifications=1'
    });
    window.NDAlertAudio?.playChime?.(2);
    try {
      await window.NDSavedPlaces.deliver(T().notifTest, { body: T().appName, data: { href: '#/settings?notifications=1' } });
      wx.showToast({ title: T().notifSent, icon: 'none' });
    } catch (_) {
      wx.showToast({ title: T().notifBlocked, icon: 'none' });
    }
  }

  function showDisclaimer() {
    var l = lang();
    wx.showModal({
      title: i18n.t('disclaimerTitle', l),
      content: i18n.t('disclaimerContent', l),
      showCancel: false,
      confirmText: i18n.t('iKnow', l)
    });
  }

  function clearCacheConfirm() {
    var l = lang();
    wx.showModal({
      title: i18n.t('cache', l),
      content: i18n.t('clearCache', l) + '?',
      confirmText: i18n.t('clearCache', l),
      success: function (res) {
        if (res.confirm) {
          var n = api.clearCaches();
          try { wx.removeStorageSync(NATIONAL_STATUS_KEY); } catch (e) {}
          Object.keys(sessionStatus).forEach(function (k) { delete sessionStatus[k]; });
          lastMapSweep = 0;
          nationalSweeping = false;
          refreshMaps();
          sweepNationalStatus();
          wx.showToast({ title: i18n.t('cacheCleared', l) + ' (' + n + ')', icon: 'none' });
          renderSettings();
        }
      }
    });
  }

  function resetAllConfirm() {
    var l = lang();
    wx.showModal({
      title: i18n.t('resetAll', l),
      content: i18n.t('resetAll', l) + '?',
      confirmText: i18n.t('iKnow', l),
      success: function (res) {
        if (res.confirm) {
          try { Object.keys(localStorage).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { }
          location.reload();
        }
      }
    });
  }

  function markGuideRead() {
    var active = data.getGuides()[guideIndex];
    var read = getReadGuides();
    if (read.indexOf(active.id) < 0) {
      read.push(active.id);
      wx.setStorageSync('guide_read', read);
    }
    softRerender();
  }

  /* ================================================================
   * 路由
   * ================================================================ */
  function parseQuery(qs) {
    return Object.fromEntries(new URLSearchParams(qs || ''));
  }

  function focusDetails(selector) {
    var target = viewEl.querySelector(selector);
    if (!target) { return; }
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
  }

  var previousRoute;
  var routeAnimation;
  function animateRoute() {
    if (!viewEl.animate || document.documentElement.classList.contains('reduce-motion') ||
        !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    var timing = { duration: 220, easing: 'cubic-bezier(.22, 1, .36, 1)' };
    routeAnimation?.cancel();
    routeAnimation = viewEl.animate([{ opacity: .87 }, { opacity: 1 }], timing);
    viewEl.querySelector('h1')?.animate([
      { transform: 'translateY(4px)' },
      { transform: 'translateY(0)' }
    ], timing);
  }

  function route(preservePosition) {
    preservePosition = preservePosition === true;
    var raw = location.hash || '#/home';
    var entering = raw !== previousRoute;
    // Keep alerts and controls steady while changing filters on the current page.
    var changedPage = previousRoute && raw.split('?')[0] !== previousRoute.split('?')[0];
    if (entering) window.NDAlertTools.releaseMapControls();
    previousRoute = raw;
    var parts = raw.replace(/^#/, '').split('?');
    var path = parts[0] || '/home';
    var query = parseQuery(parts[1]);
    if (path === '/database' && query.category === 'analytics') {
      location.replace('#/home?' + parts[1]);
      return;
    }
    if (path === '/real-time-data' && (query.section === 'alerts' || query.city || query.choose)) {
      location.replace('#/china?' + parts[1]);
      return;
    }
    if (path === '/sources') {
      location.replace('#/settings?section=sources' + (query.source ? '&source=' + encodeURIComponent(query.source) : ''));
      return;
    }
    clearMainHistoryWatchers();
    if (globe) { globe.destroy(); globe = null; }
    window.NDRealTimeData.unmount();
    window.NDDatabaseHistory.unmount();
    if (window.NDLiveBulletins) { window.NDLiveBulletins.unmount(); }
    updateChinaMapSheet.dispose?.();
    updateChinaMapSheet = function () {};
    window.scrollTo(0, 0);
    document.body.classList.toggle('playing-game', path === '/products' && ['aqua', 'pyro'].includes(query.game));
    renderNav(path);
    document.body.classList.toggle('main-page', path === '/home');
    closeDrawer();
    clearInterval(countdownTimer);
    if (path !== '/products') {
      if (window.NDGames) { window.NDGames.stop(); }
      productsState.game = null;
    }
    if (['/china', '/map', '/detail', '/database'].includes(path)) {
      ensurePinyin();
    }
    switch (path) {
      case '/home':
        if (!homeState.city) { initRegion(); }
        renderMainPage();
        break;
      case '/real-time-data':
        window.NDRealTimeData.mount(viewEl);
        window.NDCore.setTitle(web('realTimeData'));
        break;
      case '/china': {
        var requestedCity = entering && query.city && districts.getCityGeo(query.city);
        if (requestedCity && (query.city !== String(homeState.adcode) || homeState.district)) {
          applyRegion({ province: requestedCity.province, city: requestedCity.name, adcode: query.city, district: '' });
        } else if (!homeState.city) { initRegion(); }
        if (!preservePosition) {
          homeFilter.level = ['critical', 'red', 'orange', 'yellow', 'blue'].includes(query.level) ? query.level : 'all';
          homeFilter.type = 'all';
          homeFilter.time = 'all';
        }
        renderHome();
        if (!preservePosition && query.section === 'alerts') focusDetails('#localHeading');
        if (entering && query.choose === '1') openPicker();
        break;
      }
      case '/bulletins':
      case '/bulletins/all':
        var allBulletins = path === '/bulletins/all';
        viewEl.innerHTML = '<div class="bulletins-page">' + window.NDLiveBulletins.render(lang(), allBulletins) + '</div>';
        explainView();
        window.NDLiveBulletins.mount(viewEl, lang(), query);
        window.NDCore.setTitle(allBulletins ? viewEl.querySelector('h1').textContent : web('bulletinsNav'));
        if (allBulletins && !preservePosition) focusDetails('.bulletin-head h1');
        break;
      case '/rescue': window.NDRescue.render(viewEl, query); break;
      case '/disasters':
        window.NDDisasterList.render(viewEl, query);
        explainView();
        break;
      case '/global': renderGlobal(); break;
      case '/database':
        if (query.category) { dbState.category = query.category; dbState.q = query.q || ''; dbState.page = 1; }
        renderDatabase(); break;
      case '/map': renderExpandedMap(); break;
      case '/detail':
        renderDetail(query.id);
        if (!preservePosition && query.section === 'hazards') { focusDetails('#warningHazards'); }
        break;
      case '/guide':
        if (!preservePosition && query.topic) {
          var topicIndex = data.getGuides().findIndex(function (entry) { return entry.id === query.topic; });
          if (topicIndex >= 0) { guideIndex = topicIndex; }
        }
        renderGuide();
        if (!preservePosition && query.topic && topicIndex >= 0) { focusDetails('.guide-content h2'); }
        break;
      case '/tools':
        if (!preservePosition && query.section === 'first-aid' && query.topic) {
          var aidIndex = i18n.firstaid(lang()).findIndex(function (card) { return card.id === query.topic; });
          if (aidIndex >= 0) { aidState = { tab: aidIndex, step: 0 }; }
        }
        renderTools();
        if (!preservePosition && Object.hasOwn(toolSections, query.section)) { focusDetails('#tool-' + query.section); }
        break;
      case '/products':
        if (window.NDGames) { window.NDGames.stop(); }
        productsState.game = ['aqua', 'pyro'].includes(query.game) ? query.game : null;
        renderProducts();
        break;
      case '/regional':
        window.NDRegionalFeeds?.render(viewEl, query, lang());
        window.NDCore.setTitle(window.NDRegionalFeeds?.t('title', lang()) || 'Regional');
        explainView();
        break;
      case '/settings':
        if (entering && query.notifications === '1') settingsUI.notifExpanded = true;
        renderSettings();
        if (query.section === 'sources') {
          var source = query.source && document.getElementById('source-' + query.source);
          if (source && source.matches('.source-guide details')) source.open = true;
          if (!preservePosition) {
            focusDetails(source?.open ? '#' + CSS.escape(source.id) + ' summary' : '#source-guide-title');
          }
        }
        if (entering && query.section === 'data-checks') focusDetails('#settingsDataChecks');
        if (query.section === 'analytics') focusDetails('#settingsAnalytics');
        break;
      default:
        if (!homeState.city) { initRegion(); }
        renderMainPage();
        break;
    }
    renderFooter(['/china', '/map', '/detail', '/global', '/disasters', '/real-time-data', '/bulletins', '/bulletins/all'].includes(path));
    updateConnectionNotice();
    renderAnalyticsPrompt();
    if (changedPage && !preservePosition) animateRoute();
  }

  /* 保持滚动位置的重绘（答题/勾选时） */
  function softRerender() {
    var y = window.scrollY;
    route(true);
    window.scrollTo(0, y);
  }

  /* ================================================================
   * 全局事件委托
   * ================================================================ */
  document.getElementById('app').addEventListener('click', function (e) {
    var card = e.target.closest('a.stat-box');
    if (card && location.hash === card.hash && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      route();
      return;
    }
    var el = e.target.closest('[data-action]');
    if (!el) { return; }
    var action = el.dataset.action;
    var d = el.dataset;
    switch (action) {
      case 'skip-content': viewEl.focus(); break;
      case 'toggle-drawer': toggleDrawer(el); break;
      case 'close-drawer': closeDrawer(); break;
      case 'alert-filter': homeFilter.level = d.value || 'all'; renderChinaData(); break;
      case 'open-search': ensurePinyin(); if (search) { search.open(); } break;
      case 'db-cat':
        dbState.category = d.v || 'earthquake';
        dbState.page = 1;
        dbState.q = '';
        dbState.usSev = 'all';
        renderDatabase();
        break;
      case 'load-main-history': {
        var histPanel = document.getElementById('mainHistory');
        if (histPanel && !histPanel.dataset.started) {
          histPanel.dataset.started = 'true';
          clearMainHistoryWatchers();
          window.NDDatabaseHistory.mount(histPanel);
        }
        break;
      }
      case 'db-retry': loadDatabase(); break;
      case 'db-search': {
        var dbSearch = document.getElementById('dbSearch');
        dbState.q = dbSearch ? dbSearch.value.trim() : '';
        dbState.page = 1;
        renderDbBody();
        break;
      }
      case 'db-show-records': focusDetails('.db-table-wrap'); break;
      case 'db-row': showDbDetail(d.kind, parseInt(d.idx, 10)); break;
      case 'db-close': closeDbDetail(); break;
      case 'db-page':
        if (d.v === 'prev') { dbState.page = Math.max(1, dbState.page - 1); } else { dbState.page += 1; }
        renderDbBody();
        break;
      case 'open-picker': openPicker(); break;
      case 'open-district': openDistrictPicker(); break;
      case 'close-picker': closePicker(); break;
      case 'noop': break;
      case 'refresh':
      case 'refresh-map':
        refreshPublishedWarnings();
        break;
      case 'focus-saved-city': {
        var marker = viewEl.querySelector('.ch-city[data-city="' + CSS.escape(d.city) + '"] .ch-dot');
        var viewport = document.getElementById('expandedMapViewport');
        if (marker && viewport) window.NDAlertTools.centerInScroll(marker, viewport);
        selectMapCity(d.city);
        break;
      }
      case 'toggle-map-fit': {
        var fitViewport = document.getElementById('expandedMapViewport');
        if (fitViewport) {
          var fitted = fitViewport.classList.toggle('map-fit');
          el.setAttribute('aria-pressed', String(fitted));
          el.classList.toggle('is-active', fitted);
          updateChinaMapSheet();
        }
        break;
      }
      case 'toggle-china-base': setChinaBase(chinaBase === 'nasa' ? 'holo' : 'nasa'); break;
      case 'select-province': selectProvince(d.name); break;
      case 'select-city': selectCity(d.name); break;
      case 'select-district': selectDistrict(d.name); break;
      case 'back-province':
        homeState.pickerView = 'province';
        homeState.pickerProvince = '';
        homeState.cities = [];
        renderPicker();
        break;
      case 'back-city':
        homeState.pickerView = 'city';
        renderPicker();
        break;
      case 'share': shareAlert(); break;
      case 'quiz-answer':
        if (quizState[d.qid] && quizState[d.qid].picked >= 0) { break; }
        quizState[d.qid] = { picked: parseInt(d.pick, 10) };
        softRerender();
        break;
      case 'rec-toggle': toggleMaterialIndex(parseInt(d.index, 10)); break;
      case 'mark-read': markGuideRead(); break;
      case 'aid-tab':
        aidState.tab = parseInt(d.index, 10) || 0;
        aidState.step = 0;
        renderTools();
        break;
      case 'aid-prev':
        aidState.step = Math.max(0, aidState.step - 1);
        renderTools();
        break;
      case 'aid-next':
        aidState.step += 1;
        renderTools();
        break;
      case 'wizard-scene':
        wizard.scene = d.scene || 'home';
        renderTools();
        break;
      case 'wizard-next':
        wizard.stage = Math.min(2, wizard.stage + 1);
        renderTools();
        break;
      case 'wizard-back':
        wizard.stage = 0;
        renderTools();
        break;
      case 'wizard-restart':
        wizard.stage = 0;
        renderTools();
        break;
      case 'plan-save': savePlan(); break;
      case 'plan-export': exportPlan(); break;
      case 'toggle-material': toggleMaterial(parseInt(d.index, 10)); break;
      case 'toggle-lang': settingsUI.langExpanded = !settingsUI.langExpanded; renderSettings(); break;
      case 'toggle-theme':
      case 'toggle-theme-switch':
        toggleTheme();
        break;
      case 'select-lang':
        if (d.code && d.code !== lang()) {
          i18n.setLang(d.code);
          window.NDCrisisMode?.apply?.(window.NDCrisisMode.enabled());
          settingsUI.langExpanded = false;
          ensurePinyin();
          route();
        }
        break;
      case 'toggle-access': settingsUI.accessExpanded = !settingsUI.accessExpanded; renderSettings(); break;
      case 'select-scale':
        if (d.value && d.value !== access.textScale) { setAccess('textScale', d.value); renderSettings(); }
        break;
      case 'toggle-contrast':
        setAccess('contrast', access.contrast === '1' ? '0' : '1');
        renderSettings();
        break;
      case 'toggle-motion':
        setAccess('reduceMotion', access.reduceMotion === '1' ? '0' : '1');
        renderSettings();
        break;
      case 'toggle-notif': settingsUI.notifExpanded = !settingsUI.notifExpanded; renderSettings(); break;
      case 'toggle-notif-switch': toggleNotif(); break;
      case 'manage-analytics': {
        var prompt = document.getElementById('analyticsPrompt');
        prompt.dataset.dismissed = 'true';
        prompt.close();
        if (location.hash === '#/settings?section=analytics') focusDetails('#settingsAnalytics');
        else location.hash = '#/settings?section=analytics';
        break;
      }
      case 'analytics-choice': {
        var analytics = window.NDAnalytics;
        if (analytics.setConsent(d.value === 'accept')) {
          renderAnalyticsPrompt();
          var setting = viewEl.querySelector('[data-action="toggle-analytics"]');
          if (setting) setting.checked = analytics.enabled();
          viewEl.focus({ preventScroll: true });
        } else {
          document.getElementById('analyticsPromptFeedback').textContent = analytics.text(lang()).failedToSave;
        }
        break;
      }
      case 'toggle-analytics': {
        var analytics = window.NDAnalytics;
        if (!analytics.setConsent(el.checked)) {
          el.checked = analytics.enabled();
          wx.showToast({ title: analytics.text(lang()).failedToSave, icon: 'none' });
        }
        renderAnalyticsPrompt();
        break;
      }
      case 'notif-interval':
        wx.setStorageSync('notif_interval', d.value || '30');
        renderSettings();
        break;
      case 'notif-test': testNotification(); break;
      case 'load-crisis-history': {
        var histPanel = document.getElementById('mainHistory');
        if (histPanel) { histPanel.dataset.crisisOverride = '1'; setupMainHistory(); }
        break;
      }
      case 'toggle-alert-sound':
        if (window.NDAlertAudio) {
          window.NDAlertAudio.setSoundEnabled(el.checked);
          if (el.checked) window.NDAlertAudio.playChime(2, true);
        }
        break;
      case 'toggle-quiet-hours':
        if (window.NDAlertInbox) {
          var q1 = window.NDAlertInbox.readQuietHours();
          window.NDAlertInbox.saveQuietHours({ ...q1, enabled: el.checked });
        }
        break;
      case 'toggle-quiet-extreme':
        if (window.NDAlertInbox) {
          var q2 = window.NDAlertInbox.readQuietHours();
          window.NDAlertInbox.saveQuietHours({ ...q2, allowExtreme: el.checked });
        }
        break;
      case 'toggle-crisis-mode':
        if (window.NDCrisisMode) {
          window.NDCrisisMode.setEnabled(el.checked);
          renderSettings();
        }
        break;
      case 'install-pwa':
        if (window.__ndwInstallPrompt) {
          window.__ndwInstallPrompt.prompt();
          window.__ndwInstallPrompt = null;
          renderSettings();
        }
        break;
      case 'select-source':
        if (d.value && d.value !== api.getEffectiveDataSource()) {
          wx.setStorageSync(SOURCE_KEY, d.value);
          wx.showToast({ title: i18n.t('sourceSwitched', lang()), icon: 'none' });
          renderSettings();
        }
        break;
      case 'clear-cache': clearCacheConfirm(); break;
      case 'reset-all': resetAllConfirm(); break;
      case 'show-disclaimer': showDisclaimer(); break;
      default: break;
    }
  });

  /* 家庭计划输入（事件委托 input） */
  document.addEventListener('input', function (e) {
    var el = e.target.closest('[data-input]');
    if (!el) { return; }
    if (el.dataset.input === 'plan-field') {
      var p = wx.getStorageSync('family_plan') || { members: '', meeting: '', contact: '', needs: '' };
      p[el.dataset.field] = el.value;
      wx.setStorageSync('family_plan', p);
    }
  });

  /* ---------- 启动 ---------- */
  document.getElementById('app').addEventListener('toggle', function (event) {
    var topic = event.target.dataset && event.target.dataset.help;
    if (!topic) return;
    if (event.target.open) openExplanations.add(topic);
    else openExplanations.delete(topic);
  }, true);
  /* navigator.onLine can stay false (VPN, sandbox) while feeds respond; trust recent successful fetches. */
  var lastFetchOkAt = 0;
  if (typeof window.fetch === 'function' && !window.fetch.__ndwTracked) {
    var nativeFetch = window.fetch;
    window.fetch = function () {
      return nativeFetch.apply(this, arguments).then(function (response) {
        if (response && response.ok) {
          lastFetchOkAt = Date.now();
          if (navigator.onLine === false) updateConnectionNotice();
        }
        return response;
      });
    };
    window.fetch.__ndwTracked = true;
  }
  function updateConnectionNotice() {
    var notice = document.getElementById('connectionNotice');
    var reachable = lastFetchOkAt && Date.now() - lastFetchOkAt < 60000;
    if (notice) {
      var showOffline = navigator.onLine !== false || reachable;
      notice.hidden = showOffline;
      if (!showOffline) {
        notice.textContent = safetyText('offline');
        if (window.NDCrisisMode && !window.NDCrisisMode.enabled()) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-outline';
          btn.style.marginLeft = '10px';
          btn.textContent = window.NDCrisisMode.t('crisisTitle', lang());
          btn.addEventListener('click', function () {
            window.NDCrisisMode.setEnabled(true);
            updateConnectionNotice();
          });
          notice.appendChild(btn);
        }
      }
    }
  }
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    window.__ndwInstallPrompt = event;
  });
  document.addEventListener('change', function (e) {
    if (!window.NDAlertInbox) return;
    if (e.target.matches('[data-quiet-start]')) {
      var qs = window.NDAlertInbox.readQuietHours();
      window.NDAlertInbox.saveQuietHours({ ...qs, start: e.target.value });
    } else if (e.target.matches('[data-quiet-end]')) {
      var qe = window.NDAlertInbox.readQuietHours();
      window.NDAlertInbox.saveQuietHours({ ...qe, end: e.target.value });
    }
  });
  var shortcutsDialog = null;
  function openShortcutsHelp() {
    var l = lang();
    var idx = Math.max(0, ['zh', 'en', 'es', 'fr', 'it', 'ja'].indexOf(l));
    var labels = {
      title: ['键盘快捷键', 'Keyboard shortcuts', 'Atajos de teclado', 'Raccourcis clavier', 'Scorciatoie da tastiera', 'キーボードショートカット'][idx],
      search: ['打开全站搜索', 'Open site search', 'Abrir búsqueda', 'Ouvrir la recherche', 'Apri ricerca', 'サイト内検索を開く'][idx],
      close: ['关闭对话框或抽屉', 'Close dialog or drawer', 'Cerrar ventana', 'Fermer la fenêtre', 'Chiudi finestra', 'ダイアログ・メニューを閉じる'][idx],
      help: ['显示此快捷键说明', 'Show this help dialog', 'Mostrar esta ayuda', 'Afficher cette aide', 'Mostra questa guida', 'このヘルプを表示'][idx]
    };
    if (!shortcutsDialog) {
      shortcutsDialog = document.createElement('dialog');
      shortcutsDialog.className = 'shortcut-dialog';
      shortcutsDialog.addEventListener('click', function (ev) {
        if (ev.target === shortcutsDialog || ev.target.closest('[data-shortcuts-close]')) shortcutsDialog.close();
      });
      document.body.appendChild(shortcutsDialog);
    }
    shortcutsDialog.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center">' +
      '<h2 style="margin:0;font-size:1.05rem">' + esc(labels.title) + '</h2>' +
      '<button type="button" class="site-icon-button" data-shortcuts-close aria-label="' + esc(T(l).close) + '">×</button></div>' +
      '<ul class="shortcut-list">' +
        '<li><span>' + esc(labels.search) + '</span><span><kbd>/</kbd> · <kbd>Ctrl+K</kbd></span></li>' +
        '<li><span>' + esc(labels.close) + '</span><kbd>Esc</kbd></li>' +
        '<li><span>' + esc(labels.help) + '</span><kbd>?</kbd></li>' +
      '</ul>';
    if (!shortcutsDialog.open) shortcutsDialog.showModal();
  }
  document.addEventListener('keydown', function (e) {
    var tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      document.querySelector('[data-action="open-search"]')?.click();
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === '/') {
      e.preventDefault();
      document.querySelector('[data-action="open-search"]')?.click();
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === '?') {
      e.preventDefault();
      openShortcutsHelp();
    }
  });
  window.addEventListener('ndw-offline-ready', updateConnectionNotice);
  window.addEventListener('ndw-crisis-mode-changed', function () {
    var crisisPath = (location.hash || '#/home').split('?')[0];
    if (crisisPath === '#/settings') {
      renderSettings();
    } else if (crisisPath === '#/home' && !window.NDCrisisMode?.enabled?.()) {
      var hp = document.getElementById('mainHistory');
      if (hp) { delete hp.dataset.crisisDeferred; setupMainHistory(); }
    }
  });
  window.addEventListener('offline', function () {
    lastFetchOkAt = 0;
    Object.keys(sessionStatus).forEach(function (key) { sessionStatus[key].unavailable = true; });
    refreshMaps();
    setScanButtonState(nationalSweeping);
    var offlinePath = (location.hash || '#/home').split('?')[0];
    if (['#/home', '#/china'].includes(offlinePath)) { homeState.hasData = false; homeState.loading = false; homeState.error = safetyText('offline'); renderHomeRoute(); }
    updateConnectionNotice();
  });
  window.addEventListener('online', function () {
    api.refreshSnapshot();
    var onlinePath = (location.hash || '#/home').split('?')[0];
    if (['#/home', '#/china'].includes(onlinePath)) loadHomeData();
    if (onlinePath === '#/home') renderMainGlobe(true);
    if (onlinePath === '#/map' || onlinePath === '#/china') sweepNationalStatus(true);
    updateConnectionNotice();
  });
  loadAccess();

  if (window.NDSearch) {
    search = window.NDSearch.create({
      esc: esc,
      T: T,
      web: web,
      lang: lang,
      i18n: i18n,
      data: data,
      districts: districts,
      navItems: navItems,
      SVG: SVG,
      navigate: function (hash) {
        if ((location.hash || '#/home') === hash) { route(); }
        else { location.hash = hash; }
      },

      selectCity: function (city) {
        homeState.province = city.province || '';
        homeState.city = city.name;
        homeState.adcode = city.adcode;
        homeState.district = '';
        homeState.loading = true;
        homeState.error = '';
        var cityPath = (location.hash || '#/home').split('?')[0];
        if (cityPath !== '#/china') { location.hash = '#/china'; }
        else { renderHome(); loadHomeData(); }
      }
    });
  }

  document.getElementById('app').addEventListener('change', function (e) {
    var langSel = e.target.closest('[data-action="select-lang-select"]');
    if (langSel) {
      if (langSel.value && langSel.value !== lang()) {
        i18n.setLang(langSel.value);
        window.NDCrisisMode?.apply?.(window.NDCrisisMode.enabled());
        settingsUI.langExpanded = false;
        ensurePinyin();
        route();
        navEl.querySelector('.nav-lang-select')?.focus({ preventScroll: true });
      }
      return;
    }
    var dbm = e.target.closest('[data-db-minmag]');
    if (dbm) {
      dbState.minMag = parseFloat(dbm.value) || 0;
      dbState.page = 1;
      renderDbBody();
      return;
    }
    var dbUsMonth = e.target.closest('[data-db-usmonth]');
    if (dbUsMonth) {
      dbState.usMonth = dbUsMonth.value;
      dbState.page = 1;
      loadDatabase();
      return;
    }
    var dbUsSev = e.target.closest('[data-db-ussev]');
    if (dbUsSev) {
      dbState.usSev = dbUsSev.value || 'all';
      dbState.page = 1;
      renderDbBody();
      return;
    }
    var el = e.target.closest('#realTimeChinaContent [data-filter]');
    if (!el) { return; }
    homeFilter[el.getAttribute('data-filter')] = el.value;
    renderChinaData();
  });

  document.getElementById('app').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.closest('[data-db-q]')) {
      e.preventDefault();
      dbState.q = e.target.value.trim();
      dbState.page = 1;
      renderDbBody();
    } else if (e.key === 'Escape') {
      var analyticsDlg = document.getElementById('analyticsPrompt');
      var drawer = document.getElementById('navDrawer');
      if (drawer?.open) {
        e.preventDefault();
        closeDrawer();
      } else if (analyticsDlg?.open) {
        analyticsDlg.dataset.dismissed = 'true';
        analyticsDlg.close();
      } else {
        closeDbDetail();
      }
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.db-row')) {
      e.preventDefault();
      showDbDetail(e.target.getAttribute('data-kind'), parseInt(e.target.getAttribute('data-idx'), 10));
    }
  });

  var pinyinLoading = false;
  function ensurePinyin() {
    if (lang() === 'zh' || window.pinyinPro || pinyinLoading) return;
    var loader = window.NDCore && window.NDCore.loadScript;
    if (!loader) return;
    pinyinLoading = true;
    loader('js/pinyin-pro.js?v=20261114n').then(function () {
      pinyinLoading = false;
      var curPath = (location.hash || '#/home').split('?')[0];
      if (lang() !== 'zh' && !document.querySelector('dialog[open], .picker-overlay.open, .search-overlay') &&
          ['/home', '/china', '/map', '/detail', '/database'].includes(curPath)) {
        softRerender();
      }
    }).catch(function () { pinyinLoading = false; });
  }

  window.addEventListener('hashchange', route);
  if (!location.hash) { location.hash = '#/home'; }
  route();
  var bootPath = (location.hash || '#/home').replace(/^#/, '').split('?')[0] || '/home';
  if (['/china', '/map', '/detail', '/database'].includes(bootPath)) {
    ensurePinyin();
  } else {
    var schedulePinyin = function () {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(ensurePinyin, { timeout: 3000 });
      } else {
        setTimeout(ensurePinyin, 1500);
      }
    };
    if (document.readyState === 'complete') schedulePinyin();
    else window.addEventListener('load', schedulePinyin, { once: true });
  }
  migrateSavedNotifications(homeState.adcode || wx.getStorageSync(REGION_KEY)?.adcode);
  savedPlaces.check();
})();
