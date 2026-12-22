/* Shared freshness policy and safety copy; no network requests. */
(function () {
  var alertLevels = ['red', 'orange', 'yellow', 'blue'];

  function highestAlertLevel(alerts) {
    return alertLevels.find(function (level) {
      return alerts.some(function (alert) { return alert.level === level; });
    }) || '';
  }

  var copy = {
    zh: {
      localNotices: "当地预警记录",
      priorityNotices: "红色及橙色预警",
      noPriority: "上次查询没有红色或橙色预警",
      issued: "通告时间",
      openNotice: "阅读通告",
      expired: "已过有效期",
      upcoming: "尚未到生效时间",
      unknown: "有效状态未确认",
      active: "在通告有效期内",
      cancelled: "通告已解除",
      modelWeather: "天气模型估计",
      trendScope: "已查询城市 · 本浏览器",
      refreshingWarnings: '正在下载已发布预警…', refreshWarningsFailed: '无法下载已发布的预警。',
      refreshPublished: '刷新已发布数据', noNewChecks: '没有更新的城市查询结果。', updatedCities: '已更新 {n} 个城市的查询结果。', lastNoAlerts: '上次查询无预警', lastAlerts: '上次查询有预警', lastRedAlert: '上次查询有红色预警',
      historical: '虚线环：历史查询', scanCount: '上次查询时的预警数：{n}', historyNotice: '仅为历史记录，当前状态未知。请勿将旧预警视为仍在生效，也勿将过去的零预警视为当前安全。',
      available: '在更新周期内', outdated: '数据已过期', unavailable: '数据不可用', lastChecked: '上次查询', neverChecked: '尚未查询',
      selectCity: '选择城市以查看数据时间', viewWarnings: '查看该城市预警',
      hazards: '潜在次生灾害', hazardNote: '根据预警类型和级别提示可能的危害，不是发生概率预报。请以官方指引为准。',
      original: '官方原文（中文）', originalLink: '查看官方来源', checked: '数据查询时间', noticeSummary: '预警正文',
      offline: '当前离线，预警更新不可用。', offlineReady: '安全指南已保存，可在此浏览器中离线查看。',
      offlinePreparing: '联网访问后可保存安全指南供离线使用。', offlineUnsupported: '此浏览器不支持离线保存。',
      notificationLimit: '提醒仅在页面保持打开时检查；后台标签页可能延迟，关闭页面即停止。不能替代官方应急通知。'
    },
    en: {
      localNotices: "Local warning notices",
      priorityNotices: "Red and orange notices",
      noPriority: "No red or orange notices at last check",
      issued: "Notice time",
      openNotice: "Read notice",
      expired: "Validity period ended",
      upcoming: "Validity period starts later",
      unknown: "Validity unconfirmed",
      active: "Within stated validity period",
      cancelled: "Cancellation notice",
      modelWeather: "Modelled weather",
      trendScope: "Cities checked in this browser",
      refreshingWarnings: 'Downloading published warnings…', refreshWarningsFailed: 'Could not download the published warnings.',
      refreshPublished: 'Refresh published data', noNewChecks: 'No newer city checks available.', updatedCities: 'Updated checks for {n} cities.', lastNoAlerts: 'No alerts at last check', lastAlerts: 'Alerts at last check', lastRedAlert: 'Red alert at last check',
      historical: 'Dashed ring: past scan', scanCount: 'Warnings at last scan: {n}', historyNotice: 'Historical record only; current status is unknown. Old warnings may have expired, and a past zero does not mean it is safe now.',
      available: 'Within update window', outdated: 'Outdated data', unavailable: 'Data unavailable', lastChecked: 'Last checked', neverChecked: 'Not checked yet',
      selectCity: 'Select a city to see when it was checked', viewWarnings: 'View city warnings',
      hazards: 'Potential secondary hazards', hazardNote: 'Possible hazards inferred from warning type and severity, not a probability forecast. Follow official guidance.',
      original: 'Original official notice (Chinese)', originalLink: 'Open official source', checked: 'Data checked', noticeSummary: 'Warning summary',
      offline: 'You are offline. Warning updates are unavailable.', offlineReady: 'Safety guides are saved for offline use in this browser.',
      offlinePreparing: 'Visit online to save safety guides for offline use.', offlineUnsupported: 'Offline saving is not supported in this browser.',
      notificationLimit: 'Checks only while this page stays open. Background tabs may be delayed; closing the page stops checks. This does not replace official emergency alerts.'
    },
    es: {
      localNotices: "Avisos locales",
      priorityNotices: "Avisos rojos y naranjas",
      noPriority: "Sin avisos rojos o naranjas en la última consulta",
      issued: "Hora del aviso",
      openNotice: "Leer aviso",
      expired: "Periodo de validez finalizado",
      upcoming: "El periodo de validez empieza más tarde",
      unknown: "Vigencia sin confirmar",
      active: "Dentro del periodo de validez indicado",
      cancelled: "Aviso de cancelación",
      modelWeather: "Tiempo estimado por modelo",
      trendScope: "Ciudades consultadas en este navegador",
      refreshingWarnings: 'Descargando las alertas publicadas…', refreshWarningsFailed: 'No se pudieron descargar las alertas publicadas.',
      refreshPublished: 'Actualizar datos publicados', noNewChecks: 'No hay consultas más recientes.', updatedCities: 'Consultas actualizadas para {n} ciudades.', lastNoAlerts: 'Sin alertas en última consulta', lastAlerts: 'Alertas en última consulta', lastRedAlert: 'Alerta roja en última consulta',
      historical: 'Anillo discontinuo: consulta anterior', scanCount: 'Alertas en la última consulta: {n}', historyNotice: 'Solo registro histórico; se desconoce el estado actual. Las alertas antiguas pueden haber caducado y un cero anterior no indica seguridad actual.',
      available: 'Dentro del plazo de actualización', outdated: 'Datos desactualizados', unavailable: 'Datos no disponibles', lastChecked: 'Última consulta', neverChecked: 'Aún sin consultar',
      selectCity: 'Seleccione una ciudad para ver cuándo se consultó', viewWarnings: 'Ver alertas de la ciudad',
      hazards: 'Posibles peligros secundarios', hazardNote: 'Peligros posibles según el tipo y nivel de alerta; no es un pronóstico de probabilidad. Siga las indicaciones oficiales.',
      original: 'Aviso oficial original (chino)', originalLink: 'Abrir fuente oficial', checked: 'Datos consultados', noticeSummary: 'Resumen del aviso',
      offline: 'Sin conexión. No se pueden actualizar las alertas.', offlineReady: 'Las guías de seguridad están guardadas para usarlas sin conexión en este navegador.',
      offlinePreparing: 'Visite la página con conexión para guardar las guías.', offlineUnsupported: 'Este navegador no permite guardar sin conexión.',
      notificationLimit: 'Solo se comprueba mientras la página permanece abierta. Las pestañas en segundo plano pueden retrasarse; al cerrar se detienen las comprobaciones. No sustituye las alertas oficiales de emergencia.'
    },
    fr: {
      localNotices: "Avis locaux",
      priorityNotices: "Avis rouges et orange",
      noPriority: "Aucun avis rouge ou orange au dernier relevé",
      issued: "Heure de l’avis",
      openNotice: "Lire l’avis",
      expired: "Période de validité terminée",
      upcoming: "La période de validité commence plus tard",
      unknown: "Validité non confirmée",
      active: "Dans la période de validité indiquée",
      cancelled: "Avis de levée",
      modelWeather: "Météo estimée par modèle",
      trendScope: "Villes consultées dans ce navigateur",
      refreshingWarnings: 'Téléchargement des alertes publiées…', refreshWarningsFailed: 'Impossible de télécharger les alertes publiées.',
      refreshPublished: 'Actualiser les données publiées', noNewChecks: 'Aucun contrôle plus récent.', updatedCities: 'Contrôles actualisés pour {n} villes.', lastNoAlerts: 'Aucune alerte au dernier contrôle', lastAlerts: 'Alertes au dernier contrôle', lastRedAlert: 'Alerte rouge au dernier contrôle',
      historical: 'Anneau pointillé : contrôle passé', scanCount: 'Alertes lors de la dernière vérification : {n}', historyNotice: 'Historique uniquement ; état actuel inconnu. Les anciennes alertes peuvent avoir expiré et un ancien zéro ne garantit pas la sécurité actuelle.',
      available: 'Dans le délai de mise à jour', outdated: 'Données obsolètes', unavailable: 'Données indisponibles', lastChecked: 'Dernière vérification', neverChecked: 'Pas encore vérifiée',
      selectCity: 'Sélectionnez une ville pour voir sa dernière vérification', viewWarnings: 'Voir les alertes de la ville',
      hazards: 'Dangers secondaires possibles', hazardNote: 'Dangers possibles selon le type et le niveau d’alerte, sans prévision de probabilité. Suivez les consignes officielles.',
      original: 'Avis officiel original (chinois)', originalLink: 'Ouvrir la source officielle', checked: 'Données vérifiées', noticeSummary: 'Résumé de l’alerte',
      offline: 'Vous êtes hors connexion. Les alertes ne peuvent pas être actualisées.', offlineReady: 'Les guides de sécurité sont enregistrés pour une consultation hors connexion dans ce navigateur.',
      offlinePreparing: 'Consultez la page en ligne pour enregistrer les guides.', offlineUnsupported: 'Ce navigateur ne permet pas l’enregistrement hors connexion.',
      notificationLimit: 'Vérification uniquement lorsque cette page reste ouverte. Les onglets en arrière-plan peuvent être retardés ; fermer la page arrête les vérifications. Cela ne remplace pas les alertes officielles d’urgence.'
    },
    it: {
      localNotices: "Avvisi locali",
      priorityNotices: "Avvisi rossi e arancioni",
      noPriority: "Nessun avviso rosso o arancione all’ultimo controllo",
      issued: "Ora dell’avviso",
      openNotice: "Leggi avviso",
      expired: "Periodo di validità concluso",
      upcoming: "Il periodo di validità inizia più tardi",
      unknown: "Validità non confermata",
      active: "Nel periodo di validità indicato",
      cancelled: "Avviso di revoca",
      modelWeather: "Meteo stimato dal modello",
      trendScope: "Città consultate in questo browser",
      refreshingWarnings: 'Download delle allerte pubblicate…', refreshWarningsFailed: 'Impossibile scaricare le allerte pubblicate.',
      refreshPublished: 'Aggiorna dati pubblicati', noNewChecks: 'Nessun controllo più recente.', updatedCities: 'Controlli aggiornati per {n} città.', lastNoAlerts: 'Nessuna allerta all’ultimo controllo', lastAlerts: 'Allerte all’ultimo controllo', lastRedAlert: 'Allerta rossa all’ultimo controllo',
      historical: 'Anello tratteggiato: controllo passato', scanCount: 'Allerte all’ultimo controllo: {n}', historyNotice: 'Solo dati storici; stato attuale sconosciuto. Le vecchie allerte potrebbero essere scadute e un precedente zero non indica sicurezza attuale.',
      available: 'Entro il periodo di aggiornamento', outdated: 'Dati obsoleti', unavailable: 'Dati non disponibili', lastChecked: 'Ultimo controllo', neverChecked: 'Non ancora controllata',
      selectCity: 'Seleziona una città per vedere quando è stata controllata', viewWarnings: 'Vedi le allerte della città',
      hazards: 'Possibili pericoli secondari', hazardNote: 'Possibili pericoli in base al tipo e al livello di allerta, non una previsione di probabilità. Segui le indicazioni ufficiali.',
      original: 'Avviso ufficiale originale (cinese)', originalLink: 'Apri la fonte ufficiale', checked: 'Dati controllati', noticeSummary: 'Riepilogo dell’allerta',
      offline: 'Sei offline. Non è possibile aggiornare le allerte.', offlineReady: 'Le guide di sicurezza sono salvate per l’uso offline in questo browser.',
      offlinePreparing: 'Visita la pagina online per salvare le guide.', offlineUnsupported: 'Questo browser non supporta il salvataggio offline.',
      notificationLimit: 'I controlli avvengono solo mentre la pagina resta aperta. Le schede in background possono subire ritardi; chiudendo la pagina i controlli si fermano. Non sostituisce le allerte ufficiali di emergenza.'
    },
    ja: {
      localNotices: "地域の警報記録",
      priorityNotices: "赤・オレンジの警報",
      noPriority: "前回確認時点で赤またはオレンジの警報はありません",
      issued: "発表時刻",
      openNotice: "通知を読む",
      expired: "有効期間終了",
      upcoming: "有効期間前",
      unknown: "有効状態未確認",
      active: "記載された有効期間内",
      cancelled: "解除通知",
      modelWeather: "気象モデル推定値",
      trendScope: "このブラウザーで確認済みの都市",
      refreshingWarnings: '公開済みの警報を取得しています…', refreshWarningsFailed: '公開済みの警報を取得できませんでした。',
      refreshPublished: '公開データを更新', noNewChecks: 'これより新しい都市の確認結果はありません。', updatedCities: '{n} 都市の確認結果を更新しました。', lastNoAlerts: '前回確認時は警報なし', lastAlerts: '前回確認時は警報あり', lastRedAlert: '前回確認時は赤色警報あり',
      historical: '破線リング：過去の確認', scanCount: '前回確認時の警報数：{n}', historyNotice: '履歴記録のみであり、現在の状況は不明です。過去の警報が現在も有効であると判断したり、過去に0件だったからといって現在安全であると判断したりしないでください。',
      available: '更新周期内', outdated: 'データが古い可能性', unavailable: 'データを利用できません', lastChecked: '最終確認', neverChecked: '未確認',
      selectCity: '都市を選択して確認時刻を表示', viewWarnings: 'この都市の警報を見る',
      hazards: '想定される二次災害', hazardNote: '警報の種類とレベルから推測した可能性のある災害です。発生確率の予報ではありません。公式の案内に従ってください。',
      original: '公式原文（中国語）', originalLink: '公式ソースを開く', checked: 'データ確認時刻', noticeSummary: '警報の概要',
      offline: 'オフラインです。警報の更新は利用できません。', offlineReady: '安全ガイドはこのブラウザーでオフライン閲覧できるよう保存されています。',
      offlinePreparing: 'オンラインでアクセスすると、安全ガイドをオフライン用に保存できます。', offlineUnsupported: 'このブラウザーはオフライン保存に対応していません。',
      notificationLimit: '通知の確認はこのページを開いている間のみ行われます。バックグラウンドタブでは遅延する場合があり、ページを閉じると停止します。公式の緊急警報の代わりにはなりません。'
    }
  };
  var maxAge = 6 * 60 * 60 * 1000;
  function freshness(time, now) {
    now = now === undefined ? Date.now() : now;
    if (!Number.isFinite(time) || time <= 0 || time > now + 300000) return 'unavailable';
    return now - time < maxAge ? 'available' : 'outdated';
  }
  // WeatherCN wall-clock strings without an offset refer to China Standard Time.
  function warningTime(value) {
    if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
    if (typeof value !== 'string' || !value) return null;
    var iso = value.trim().replace(' ', 'T');
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(iso)) iso += '+08:00';
    if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso)) return null;
    var timestamp = Date.parse(iso);
    return Number.isFinite(timestamp) ? timestamp : null;
  }
  function warningPeriod(alert) {
    // Earlier cached records retained a formatted duration only.
    var legacy = String(alert.duration || '').split(' 至 ');
    return {
      start: alert.startsAt || warningTime(legacy[0] || alert.time),
      end: alert.endsAt || warningTime(legacy[1])
    };
  }
  function warningValidity(alert, now) {
    now = now === undefined ? Date.now() : now;
    if (alert.cancelled || /解除|撤销|取消|终止/.test(alert.title || '')) return 'cancelled';
    var period = warningPeriod(alert);
    if (period.end && period.start && period.end <= period.start) return 'unknown';
    if (period.end && period.end <= now) return 'expired';
    if (period.start && period.start > now) return 'upcoming';
    if (period.start && period.end && freshness(alert.checkedAt, now) === 'available') return 'active';
    return 'unknown';
  }
  function text(key, language) { return (copy[language] || copy.en)[key] || copy.en[key] || key; }
  function beijingTime(time, language) {
    if (!Number.isFinite(time) || !Number.isFinite(new Date(time).getTime())) return '—';
    var date = new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : language, {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).format(time);
    return date + (language === 'zh' ? ' 北京时间 (UTC+08:00)' : ' UTC+08:00');
  }
  function checkedAt(time, language) {
    return time && Number.isFinite(time) ? text('lastChecked', language) + ': ' + new Date(time).toLocaleString(language || 'en') : text('neverChecked', language);
  }
  // Reserve all map markers first. Place labels in priority order, trying
  // alternative anchors before dropping a label in a crowded area.
  function labelPositions(candidates, markers) {
    var occupied = markers.slice();
    return candidates.map(function (choices) {
      var match = choices.find(function (rect) {
        return !occupied.some(function (other) {
          return rect.x < other.x + other.width + 5 && rect.x + rect.width + 5 > other.x &&
            rect.y < other.y + other.height + 5 && rect.y + rect.height + 5 > other.y;
        });
      });
      if (match) occupied.push(match);
      return match;
    });
  }
  function visibleLabels(rects) {
    return labelPositions(rects.map(function (rect) { return [rect]; }), []).map(Boolean);
  }
  window.__modules.reliability = { alertLevels: alertLevels, highestAlertLevel: highestAlertLevel, warningTime: warningTime, warningPeriod: warningPeriod, warningValidity: warningValidity, text: text, freshness: freshness, maxAge: maxAge, checkedAt: checkedAt, beijingTime: beijingTime, visibleLabels: visibleLabels, labelPositions: labelPositions, copy: copy };
})();
