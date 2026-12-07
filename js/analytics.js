/* Optional, consent-based Cloudflare Web Analytics. */
(function (root) {
  'use strict';

  var siteId = String(root.__require('config').cloudflareWebAnalyticsToken || '').trim();
  var configured = /^[a-f0-9]{32}$/i.test(siteId);
  var consentKey = 'ndw-cloudflare-analytics-consent:' + siteId.toLowerCase();
  var script = null;
  var consent = configured && readConsent() === '1';

  function readConsent() {
    try { return root.sessionStorage.getItem(consentKey); }
    catch (_) { return undefined; }
  }

  function startAnalytics() {
    if (!consent || script || root.navigator.onLine === false) return;
    script = root.document.createElement('script');
    script.type = 'module';
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    script.setAttribute('data-cf-beacon', JSON.stringify({ token: siteId, spa: false }));
    script.onerror = function () { script.remove(); };
    root.document.head.appendChild(script);
  }

  function withdraw() {
    consent = false;
    // Reload without the provider script so its own listeners stop as well.
    if (script) root.location.reload();
  }

  function setConsent(allow) {
    if (!configured) return false;
    try { root.sessionStorage.setItem(consentKey, allow ? '1' : '0'); }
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
    startAnalytics();
  }

  var copy = {
    zh: ['访问统计', '允许访问统计', '经你同意后，本站使用访问统计来了解页面加载和浏览器性能。访问统计不会收集你的个人信息或已保存的偏好设置。你可以随时在设置中关闭。', '访问统计隐私说明', '无法保存统计偏好。'],
    en: ['Visitor analytics', 'Allow visitor analytics', 'With your permission, we collect page load and browser performance data. Visitor analytics does not collect your personal information or saved preferences. You can turn it off in Settings.', 'Analytics privacy information', 'Could not save your analytics preference.'],
    es: ['Estadísticas de visitas', 'Permitir estadísticas de visitas', 'Con tu permiso, medimos las cargas de página y el rendimiento del navegador. Las estadísticas de visitas no recopilan tus datos personales ni tus preferencias guardadas. Puedes desactivarlas en Configuración.', 'Privacidad de las estadísticas', 'No se pudo guardar tu preferencia de estadísticas.'],
    fr: ['Statistiques de visite', 'Autoriser les statistiques de visite', 'Avec votre accord, nous mesurons les chargements de page et les performances du navigateur. Les statistiques de visite ne collectent ni vos données personnelles ni vos préférences enregistrées. Vous pouvez désactiver cette option dans les paramètres.', 'Confidentialité des statistiques', 'Impossible d’enregistrer votre préférence de statistiques.'],
    it: ['Statistiche sulle visite', 'Consenti le statistiche sulle visite', 'Con il tuo consenso, misuriamo i caricamenti di pagina e le prestazioni del browser. Le statistiche sulle visite non raccolgono i tuoi dati personali né le preferenze salvate. Puoi disattivarle nelle Impostazioni.', 'Privacy delle statistiche', 'Impossibile salvare la preferenza sulle statistiche.']
  };
  var choices = {
    zh: ['允许', '拒绝', '管理设置'],
    en: ['Allow', 'Decline', 'Manage settings'],
    es: ['Permitir', 'Rechazar', 'Gestionar preferencias'],
    fr: ['Autoriser', 'Refuser', 'Gérer les préférences'],
    it: ['Consenti', 'Rifiuta', 'Gestisci le preferenze']
  };

  function text(language) {
    var [title, toggle, disclosure, privacy, failedToSave] = copy[language] || copy.en;
    var [accept, decline, manage] = choices[language] || choices.en;
    return { title, toggle, disclosure, privacy, failedToSave, accept, decline, manage };
  }

  root.NDAnalytics = {
    configured: configured,
    enabled: function () { return consent; },
    needsChoice: function () { return configured && readConsent() === null; },
    setConsent: setConsent,
    text: text,
    privacyURL: 'https://developers.cloudflare.com/web-analytics/about/'
  };
})(window);
