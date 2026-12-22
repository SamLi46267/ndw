/* Optional, consent-based Cloudflare Web Analytics. */
(function (root) {
  'use strict';

  var siteId = String(root.__require('config').cloudflareWebAnalyticsToken || '').trim();
  var configured = /^[a-f0-9]{32}$/i.test(siteId);
  var consentKey = 'ndw-cloudflare-analytics-consent:' + siteId.toLowerCase();
  var script = null;
  var loadAttempted = false;

  function hasConsent() {
    return configured && readConsent() === '1';
  }

  var consent = hasConsent();

  function readConsent() {
    try { return root.localStorage.getItem(consentKey); }
    catch (_) { return undefined; }
  }

  function startAnalytics() {
    consent = hasConsent();
    if (!consent || loadAttempted || root.navigator.onLine === false) return;
    loadAttempted = true;
    var el = root.document.createElement('script');
    el.type = 'module';
    el.async = true;
    el.referrerPolicy = 'no-referrer';
    el.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    el.setAttribute('data-cf-beacon', JSON.stringify({ token: siteId, spa: false }));
    el.onerror = function () {
      el.remove();
      if (script === el) script = null;
    };
    script = el;
    root.document.head.appendChild(el);
  }

  function withdraw() {
    consent = false;
    // Remove any active beacon script and reload without it so provider listeners stop.
    var running = script;
    script = null;
    if (running) {
      running.remove();
      try { delete root.__cfBeacon; } catch (_) {}
      root.location.reload();
    }
  }

  function onStorage(event) {
    if (event && event.storageArea && event.storageArea !== root.localStorage) return;
    if (event && event.key !== null && event.key !== consentKey) return;
    if (hasConsent()) {
      consent = true;
      startAnalytics();
    } else {
      withdraw();
    }
  }

  function setConsent(allow) {
    if (!configured) return false;
    try { root.localStorage.setItem(consentKey, allow ? '1' : '0'); }
    catch (_) { return false; }
    if (allow) {
      consent = true;
      startAnalytics();
    } else {
      withdraw();
    }
    return true;
  }

  if (configured) {
    root.addEventListener('online', startAnalytics);
    root.addEventListener('storage', onStorage);
    startAnalytics();
  }

  var copy = {
    zh: ['访问统计', '允许访问统计', '经你同意后，本站使用访问统计来了解页面加载和浏览器性能。访问统计不会收集你的个人信息或已保存的偏好设置。你可以随时在设置中关闭。', '访问统计隐私说明', '无法保存统计偏好。'],
    en: ['Visitor analytics', 'Allow visitor analytics', 'With your permission, we collect page load and browser performance data. Visitor analytics does not collect your personal information or saved preferences. You can turn it off in Settings.', 'Analytics privacy information', 'Could not save your analytics preference.'],
    es: ['Estadísticas de visitas', 'Permitir estadísticas de visitas', 'Con tu permiso, medimos las cargas de página y el rendimiento del navegador. Las estadísticas de visitas no recopilan tus datos personales ni tus preferencias guardadas. Puedes desactivarlas en Configuración.', 'Privacidad de las estadísticas', 'No se pudo guardar tu preferencia de estadísticas.'],
    fr: ['Statistiques de visite', 'Autoriser les statistiques de visite', 'Avec votre accord, nous mesurons les chargements de page et les performances du navigateur. Les statistiques de visite ne collectent ni vos données personnelles ni vos préférences enregistrées. Vous pouvez désactiver cette option dans les paramètres.', 'Confidentialité des statistiques', 'Impossible d’enregistrer votre préférence de statistiques.'],
    it: ['Statistiche sulle visite', 'Consenti le statistiche sulle visite', 'Con il tuo consenso, misuriamo i caricamenti di pagina e le prestazioni del browser. Le statistiche sulle visite non raccolgono i tuoi dati personali né le preferenze salvate. Puoi disattivarle nelle Impostazioni.', 'Privacy delle statistiche', 'Impossibile salvare la preferenza sulle statistiche.'],
    ja: ['アクセス解析', 'アクセス解析を許可する', '同意いただいた場合のみ、ページの読み込みやブラウザー性能のデータを収集します。個人情報や保存された設定は収集しません。設定画面からいつでもオフにできます。', 'アクセス解析のプライバシー情報', 'アクセス解析の設定を保存できませんでした。']
  };
  var choices = {
    zh: ['允许', '拒绝', '管理设置'],
    en: ['Allow', 'Decline', 'Manage settings'],
    es: ['Permitir', 'Rechazar', 'Gestionar preferencias'],
    fr: ['Autoriser', 'Refuser', 'Gérer les préférences'],
    it: ['Consenti', 'Rifiuta', 'Gestisci le preferenze'],
    ja: ['許可', '拒否', '設定を管理']
  };

  function text(language) {
    var [title, toggle, disclosure, privacy, failedToSave] = copy[language] || copy.en;
    var [accept, decline, manage] = choices[language] || choices.en;
    return { title, toggle, disclosure, privacy, failedToSave, accept, decline, manage };
  }

  root.NDAnalytics = {
    configured: configured,
    enabled: function () {
      var stored = readConsent();
      if (stored !== undefined) consent = configured && stored === '1';
      return consent;
    },
    needsChoice: function () { return configured && readConsent() === null; },
    setConsent: setConsent,
    text: text,
    privacyURL: 'https://developers.cloudflare.com/web-analytics/about/'
  };
})(window);
