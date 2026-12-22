(function () {
  'use strict';

  const labels = {
    en: {
      checking: 'Preparing your offline guides…',
      ready: 'Guides, emergency tools and the rescue directory are saved on this device.',
      failed: 'Offline files are incomplete. Reconnect to finish saving them.',
      unavailable: 'Offline storage is unavailable in this browser.',
      retry: 'Save offline',
      verify: 'Check saved files',
      limits: 'Live alerts and external links need an internet connection.'
    },
    zh: {
      checking: '正在准备离线指南…',
      ready: '安全指南、应急工具和救援目录已保存在此设备上。',
      failed: '离线文件不完整，请联网后重新保存。',
      unavailable: '当前浏览器无法离线保存。',
      retry: '离线保存',
      verify: '检查已保存的文件',
      limits: '实时预警和外部链接需要联网。'
    },
    es: {
      checking: 'Preparando las guías sin conexión…',
      ready: 'Guías, herramientas de emergencia y directorio de rescate guardados en este dispositivo.',
      failed: 'Faltan archivos. Vuelve a conectarte para completar la descarga.',
      unavailable: 'Este navegador no permite guardar archivos sin conexión.',
      retry: 'Guardar sin conexión',
      verify: 'Comprobar archivos',
      limits: 'Las alertas en directo y los enlaces externos requieren conexión.'
    },
    fr: {
      checking: 'Préparation des guides hors ligne…',
      ready: 'Les guides, les outils d’urgence et le répertoire des secours sont enregistrés sur cet appareil.',
      failed: 'Des fichiers manquent. Reconnectez-vous pour terminer le téléchargement.',
      unavailable: 'Le stockage hors ligne est indisponible dans ce navigateur.',
      retry: 'Enregistrer hors ligne',
      verify: 'Vérifier les fichiers',
      limits: 'Les alertes en direct et les liens externes nécessitent une connexion.'
    },
    it: {
      checking: 'Preparazione delle guide offline…',
      ready: 'Guide, strumenti di emergenza ed elenco dei soccorsi salvati su questo dispositivo.',
      failed: 'Mancano alcuni file. Riconnettiti per completare il download.',
      unavailable: 'Questo browser non consente il salvataggio offline.',
      retry: 'Salva offline',
      verify: 'Verifica i file',
      limits: 'Gli avvisi in tempo reale e i link esterni richiedono una connessione.'
    },
    ja: {
      checking: 'オフライン用ガイドを準備しています…',
      ready: '安全ガイド、緊急ツール、救援ディレクトリをこの端末に保存しました。',
      failed: 'オフライン用ファイルが不完全です。再接続して保存を完了してください。',
      unavailable: 'このブラウザーではオフライン保存を利用できません。',
      retry: 'オフライン保存',
      verify: '保存済みファイルを確認',
      limits: 'リアルタイム警報や外部リンクの利用にはインターネット接続が必要です。'
    }
  };
  const supported = 'serviceWorker' in navigator && 'caches' in window;
  let status = supported ? 'checking' : 'unavailable';
  let attempt = 0;

  function showStatus() {
    const container = document.getElementById('offlineGuideStatus');
    if (!container || !container.dataset.lang) return;
    const copy = labels[container.dataset.lang] || labels.en;
    container.dataset.status = status;
    container.querySelector('[role="status"]').textContent = copy[status];
    const button = container.querySelector('button');
    button.hidden = status === 'unavailable';
    button.disabled = status === 'checking' || (status === 'failed' && !navigator.onLine);
    button.textContent = status === 'failed' ? copy.retry : copy.verify;
  }

  function render(lang) {
    const container = document.getElementById('offlineGuideStatus');
    if (!container) return;
    const copy = labels[lang] || labels.en;
    const t = window.NDCore.T(lang);
    const esc = window.NDCore.esc;
    container.dataset.lang = lang;
    container.innerHTML = '<div class="offline-guide-head"><strong role="status"></strong>' +
      '<button type="button" class="btn btn-outline"></button></div>' +
      '<div class="offline-guide-links">' +
        '<a href="#/tools?section=first-aid">' + esc(t.firstAid) + '</a>' +
        '<a href="#/tools?section=contacts">' + esc(t.emergencyPhone) + '</a>' +
        '<a href="#/tools?section=kit">' + esc(t.packWizard) + '</a>' +
        '<a href="#/rescue">' + esc(window.NDCore.web('rescueNav')) + '</a>' +
      '</div><small>' + copy.limits + '</small>';
    container.querySelector('button').addEventListener('click', () => check(status === 'failed'));
    showStatus();
  }
  window.NDOffline = { render };
  if (!supported) return;

  // Ask the active worker so an obsolete or half-installed cache cannot report success.
  async function check(repair = false) {
    const id = ++attempt;
    status = 'checking';
    showStatus();
    const channel = new MessageChannel();
    let timeout;
    function finish(ready) {
      clearTimeout(timeout);
      channel.port1.close();
      if (id !== attempt) return;
      status = ready ? 'ready' : 'failed';
      window.NDWOfflineReady = ready;
      showStatus();
    }
    timeout = setTimeout(() => finish(false), 45000);
    channel.port1.onmessage = event => finish(event.data?.ready === true);
    try {
      const workers = navigator.serviceWorker;
      if (navigator.onLine && (!workers.controller || repair || !window.NDWOfflineReady)) {
        try {
          await workers.register('./sw.js', { updateViaCache: 'none' });
        } catch (error) {
          if (!workers.controller) throw error;
        }
      }
      if (!navigator.onLine && !workers.controller) return finish(false);
      const registration = await workers.ready;
      if (id !== attempt || status !== 'checking') return;
      registration.active.postMessage({ type: 'ndw-offline-status', repair }, [channel.port2]);
    } catch (_) {
      finish(false);
    }
  }

  window.addEventListener('load', () => check());
  navigator.serviceWorker.addEventListener('controllerchange', () => check());
  window.addEventListener('offline', () => check());
  window.addEventListener('online', () => {
    if (status === 'failed') check(true);
    else showStatus();
  });
})();
