/* Optional, consent-based Cloudflare Web Analytics. */
(function (root) {
  'use strict';

  var siteId = String(root.__require('config').cloudflareWebAnalyticsToken || '').trim();
  var configured = /^[a-f0-9]{32}$/i.test(siteId);
  var consentKey = 'ndw-cloudflare-analytics-consent:' + siteId.toLowerCase();
  var script = null;
  var consent = configured && readConsent() === '1';

  function readConsent() {
    try { return root.localStorage.getItem(consentKey); }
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
    startAnalytics();
    root.addEventListener('storage', function (event) {
      if ((event.key === consentKey || event.key === null) && consent && readConsent() !== '1') withdraw();
    });
  }

  var copy = {
    zh: ['访问统计', '允许 Cloudflare 网站分析', '经你同意后，Cloudflare 收集页面加载和浏览器性能指标。你可以随时在设置中关闭。', 'Cloudflare 网站分析说明', '无法保存统计偏好。'],
    en: ['Visitor analytics', 'Allow Cloudflare Web Analytics', 'With your permission, Cloudflare measures page loads and browser performance. You can turn this off in Settings.', 'About Cloudflare Web Analytics', 'Could not save your analytics preference.'],
    es: ['Estadísticas de visitas', 'Permitir Cloudflare Web Analytics', 'Con tu permiso, Cloudflare mide las cargas de página y el rendimiento del navegador. Puedes desactivarlo en Configuración.', 'Acerca de Cloudflare Web Analytics', 'No se pudo guardar tu preferencia de estadísticas.'],
    fr: ['Statistiques de visite', 'Autoriser Cloudflare Web Analytics', 'Avec votre accord, Cloudflare mesure les chargements de page et les performances du navigateur. Vous pouvez désactiver cette option dans les paramètres.', 'À propos de Cloudflare Web Analytics', 'Impossible d’enregistrer votre préférence de statistiques.'],
    it: ['Statistiche sulle visite', 'Consenti Cloudflare Web Analytics', 'Con il tuo consenso, Cloudflare misura i caricamenti di pagina e le prestazioni del browser. Puoi disattivare l’opzione nelle Impostazioni.', 'Informazioni su Cloudflare Web Analytics', 'Impossibile salvare la preferenza sulle statistiche.']
  };
  var choices = {
    zh: ['接受', '拒绝'],
    en: ['Accept', 'Decline'],
    es: ['Aceptar', 'Rechazar'],
    fr: ['Accepter', 'Refuser'],
    it: ['Accetta', 'Rifiuta']
  };

  function text(language) {
    var [title, toggle, disclosure, privacy, failedToSave] = copy[language] || copy.en;
    var [accept, decline] = choices[language] || choices.en;
    return { title, toggle, disclosure, privacy, failedToSave, accept, decline };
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
