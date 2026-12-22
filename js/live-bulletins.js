// National Weather Service CAP messages from the API or a published snapshot.
(function (root) {
  'use strict';
  const explanations = typeof module === 'object' && module.exports ? require('./explanations.js') : root.__modules.explanations;
  const tools = typeof module === 'object' && module.exports ? require('./alert-tools.js') : root.NDAlertTools;
  const revisions = typeof module === 'object' && module.exports ? require('./alert-revisions.js') : root.NDAlertRevisions;
  const endpoint = 'https://api.weather.gov/alerts/active';
  const pollInterval = 10 * 60000;
  const mapPath = 'assets/us-states-map.json?v=5ba72d7f1080';
  const pageSize = 40;
  const snapshotPath = 'public-data/nws-active-alerts.json';
  const maxSnapshotAge = 6 * 3600000;
  const freshAge = 30 * 60000;
  const severityLevels = ['extreme', 'severe', 'moderate', 'minor'];
  const territoryCodes = new Set(['AS', 'GU', 'PR', 'VI']);
  const externalIcon = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13 13 3M4 3h9v9"/></svg>';
  // The compact northeastern states use callouts in the open Atlantic.
  const calloutPositions = { VT: 145, NH: 176, MA: 207, RI: 238, CT: 269, NJ: 300, DE: 331, MD: 362, DC: 393 };
  const areas = {
    AL: 'Alabama', AK: 'Alaska', AS: 'American Samoa', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
    CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida',
    GA: 'Georgia', GU: 'Guam', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
    KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts',
    MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska',
    NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
    NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon',
    PA: 'Pennsylvania', PR: 'Puerto Rico', RI: 'Rhode Island', SC: 'South Carolina',
    SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', VI: 'U.S. Virgin Islands', UT: 'Utah',
    VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming'
  };
  const messages = {
    en: {
      title: 'U.S. weather alerts', lead: 'Read original National Weather Service bulletins for covered land and marine areas. Messages are sorted newest first. Filter by state or territory for local coverage.',
      viewAll: 'View all U.S. alerts', allTitle: 'All U.S. weather alerts', backToMap: 'U.S. alert map',
      filter: 'State or territory', all: 'All covered areas', refresh: 'Refresh', map: 'Official NWS map',
      loading: 'Checking the NWS feed…', failed: 'The NWS feed is unavailable. Check the official map for current warnings.',
      empty: 'No qualifying unexpired messages in this response.', issued: 'Issued', expires: 'Message expires', issuer: 'Issued by',
      lastTitle: 'Unexpired bulletins', noMatches: 'No matching bulletins',
      updated: 'Feed last changed', agency: 'Official message', instructions: 'Issuer instructions',
      published: 'Published NWS snapshot', overdue: 'Snapshot update overdue',
      mapTitle: "Alerts by state", mapHelp: "Choose a state to filter the list. Color shows the highest severity reported by the NWS for that state.", mapCount: "Alert count", bulletinsTitle: "Active bulletins", mapFailed: "Map unavailable",
      mapHighest: 'Highest reported severity', mapClear: 'No active alerts', mapSeverityUnknown: 'Severity unknown',
      mapPan: 'On a small screen, scroll the map sideways to see every state.', mapUnknown: 'Alert data unavailable',
      severity: { extreme: 'Extreme', severe: 'Severe', moderate: 'Moderate', minor: 'Minor' },
      cadence: 'Checks every 10 minutes while this page is visible.'
    },
    zh: {
      title: '美国天气预警', lead: '查阅美国国家气象局（NWS）针对其覆盖的陆地和海域发布的原始通报。通报按发布时间从新到旧排列。可按州或属地查看当地通报。',
      viewAll: '查看全美预警', allTitle: '全美天气预警', backToMap: '美国预警地图',
      filter: '州或属地', all: '全部覆盖地区', refresh: '刷新', map: 'NWS 官方地图',
      loading: '正在查询 NWS 通报…', failed: '暂时无法获取 NWS 数据。请查看官方地图了解当前预警。',
      empty: '此次响应中没有符合条件且尚未过期的通报。', issued: '发布', expires: '通报到期', issuer: '发布机构',
      lastTitle: '未到期通告', noMatches: '无匹配通告',
      updated: '数据源最后变更', agency: '官方通报原文', instructions: '发布机构建议',
      published: '已发布的 NWS 快照', overdue: '快照更新已延迟',
      mapTitle: "按州查看预警", mapHelp: "选择州以筛选列表。颜色表示 NWS 在该州报告的最高预警等级。", mapCount: "通告数量", bulletinsTitle: "有效通告", mapFailed: "地图不可用",
      mapHighest: '最高预警等级', mapClear: '无有效预警', mapSeverityUnknown: '等级未知',
      mapPan: '在小屏幕上可横向滑动地图查看所有州。', mapUnknown: '预警数据不可用',
      severity: { extreme: '极重', severe: '严重', moderate: '中等', minor: '轻微' },
      cadence: '页面可见时每 10 分钟查询一次。'
    },
    es: {
      title: 'Alertas meteorológicas de EE. UU.', lead: 'Consulta los boletines originales del Servicio Meteorológico Nacional (NWS) para las zonas terrestres y marítimas cubiertas. Los mensajes se ordenan del más reciente al más antiguo. Filtra por estado o territorio para consultar tu zona.',
      viewAll: 'Ver todas las alertas de EE. UU.', allTitle: 'Todas las alertas meteorológicas de EE. UU.', backToMap: 'Mapa de alertas de EE. UU.',
      filter: 'Estado o territorio', all: 'Todas las zonas cubiertas', refresh: 'Actualizar', map: 'Mapa oficial del NWS',
      loading: 'Consultando el NWS…', failed: 'El servicio del NWS no está disponible. Consulta el mapa oficial para ver los avisos actuales.',
      empty: 'Esta respuesta no contiene mensajes vigentes que cumplan los criterios.', issued: 'Emisión', expires: 'Caducidad del mensaje', issuer: 'Emisor',
      lastTitle: 'Avisos sin caducar', noMatches: 'Sin avisos coincidentes',
      updated: 'Último cambio en la fuente', agency: 'Mensaje oficial', instructions: 'Instrucciones del emisor',
      published: 'Instantánea publicada del NWS', overdue: 'Actualización de la instantánea retrasada',
      mapTitle: "Alertas por estado", mapHelp: "Elige un estado para filtrar la lista. El color indica la gravedad más alta comunicada por el NWS para ese estado.", mapCount: "Número de alertas", bulletinsTitle: "Boletines vigentes", mapFailed: "Mapa no disponible",
      mapHighest: 'Gravedad máxima comunicada', mapClear: 'Sin alertas vigentes', mapSeverityUnknown: 'Gravedad desconocida',
      mapPan: 'En una pantalla pequeña, desplaza el mapa horizontalmente para ver todos los estados.', mapUnknown: 'Datos de alertas no disponibles',
      severity: { extreme: 'Extrema', severe: 'Grave', moderate: 'Moderada', minor: 'Leve' },
      cadence: 'Se consulta cada 10 minutos mientras esta página está visible.'
    },
    fr: {
      title: 'Alertes météo aux États-Unis', lead: 'Consultez les bulletins originaux du National Weather Service (NWS) pour les zones terrestres et maritimes couvertes. Les messages sont classés du plus récent au plus ancien. Filtrez par État ou territoire pour consulter les bulletins locaux.',
      viewAll: 'Voir toutes les alertes des États-Unis', allTitle: 'Toutes les alertes météo aux États-Unis', backToMap: 'Carte des alertes aux États-Unis',
      filter: 'État ou territoire', all: 'Toutes les zones couvertes', refresh: 'Actualiser', map: 'Carte officielle du NWS',
      loading: 'Consultation du NWS…', failed: 'Le flux du NWS est indisponible. Consultez la carte officielle pour les alertes en cours.',
      empty: 'Cette réponse ne contient aucun message en cours de validité répondant aux critères.', issued: 'Émission', expires: 'Expiration du message', issuer: 'Émetteur',
      lastTitle: 'Bulletins non expirés', noMatches: 'Aucun bulletin correspondant',
      updated: 'Dernière modification du flux', agency: 'Message officiel', instructions: 'Consignes de l’émetteur',
      published: 'Instantané publié du NWS', overdue: 'Actualisation de l’instantané en retard',
      mapTitle: "Alertes par État", mapHelp: "Choisissez un État pour filtrer la liste. La couleur indique la gravité maximale signalée par le NWS pour cet État.", mapCount: "Nombre d’alertes", bulletinsTitle: "Bulletins en vigueur", mapFailed: "Carte indisponible",
      mapHighest: 'Gravité maximale signalée', mapClear: 'Aucune alerte en vigueur', mapSeverityUnknown: 'Gravité inconnue',
      mapPan: 'Sur un petit écran, faites défiler la carte horizontalement pour voir tous les États.', mapUnknown: 'Données d’alerte indisponibles',
      severity: { extreme: 'Extrême', severe: 'Sévère', moderate: 'Modérée', minor: 'Mineure' },
      cadence: 'Consultation toutes les 10 minutes lorsque cette page est visible.'
    },
    it: {
      title: 'Allerte meteo degli Stati Uniti', lead: 'Consulta i bollettini originali del National Weather Service (NWS) per le aree terrestri e marine coperte. I messaggi sono ordinati dal più recente al meno recente. Filtra per stato o territorio per consultare i bollettini locali.',
      viewAll: 'Vedi tutte le allerte USA', allTitle: 'Tutte le allerte meteo degli Stati Uniti', backToMap: 'Mappa delle allerte USA',
      filter: 'Stato o territorio', all: 'Tutte le aree coperte', refresh: 'Aggiorna', map: 'Mappa ufficiale del NWS',
      loading: 'Consultazione del NWS…', failed: 'Il servizio NWS non è disponibile. Consulta la mappa ufficiale per le allerte in corso.',
      empty: 'Questa risposta non contiene messaggi validi che soddisfino i criteri.', issued: 'Emissione', expires: 'Scadenza del messaggio', issuer: 'Ente emittente',
      lastTitle: 'Bollettini non scaduti', noMatches: 'Nessun bollettino corrispondente',
      updated: 'Ultima modifica alla fonte', agency: 'Messaggio ufficiale', instructions: 'Istruzioni dell’ente emittente',
      published: 'Dati NWS pubblicati', overdue: 'Aggiornamento dei dati in ritardo',
      mapTitle: "Allerte per Stato", mapHelp: "Scegli uno Stato per filtrare l’elenco. Il colore indica il livello più alto segnalato dal NWS per quello Stato.", mapCount: "Numero di allerte", bulletinsTitle: "Bollettini in vigore", mapFailed: "Mappa non disponibile",
      mapHighest: 'Gravità massima segnalata', mapClear: 'Nessuna allerta in vigore', mapSeverityUnknown: 'Gravità sconosciuta',
      mapPan: 'Su uno schermo piccolo, scorri la mappa in orizzontale per vedere tutti gli stati.', mapUnknown: 'Dati sulle allerte non disponibili',
      severity: { extreme: 'Estrema', severe: 'Grave', moderate: 'Moderata', minor: 'Lieve' },
      cadence: 'Aggiornamento ogni 10 minuti mentre la pagina è visibile.'
    },
    ja: {
      title: '米国の気象警報', lead: '米国国立気象局（NWS）の対象陸上・海域向け公式情報を原文で表示します。新しい順に表示され、州または準州で絞り込めます。',
      viewAll: '米国の全警報を見る', allTitle: '米国の全気象警報', backToMap: '米国警報マップ',
      filter: '州・準州', all: '対象地域すべて', refresh: '更新', map: 'NWS 公式マップ',
      loading: 'NWS を確認中…', failed: 'NWS に接続できません。最新の警報は公式マップで確認してください。',
      empty: 'この応答には条件に一致する有効なメッセージがありません。', issued: '発表', expires: '有効期限', issuer: '発表機関',
      lastTitle: '期限内の警報一覧', noMatches: '一致する警報はありません',
      updated: 'データ元の最終更新', agency: '公式メッセージ', instructions: '発表機関からの指示',
      published: 'NWS 公開スナップショット', overdue: 'スナップショットの更新が遅延しています',
      mapTitle: "州別の警報", mapHelp: "州を選択すると一覧を絞り込みます。色は NWS がその州について報告している最高重大度を示します。", mapCount: "警報件数", bulletinsTitle: "有効な警報一覧", mapFailed: "地図を利用できません",
      mapHighest: '報告されている最高重大度', mapClear: '有効な警報なし', mapSeverityUnknown: '重大度不明',
      mapPan: '小さな画面では地図を横にスクロールして全州を確認できます。', mapUnknown: '警報データを利用できません',
      severity: { extreme: '極めて重大', severe: '重大', moderate: '中程度', minor: '軽微' },
      cadence: 'ページ表示中は10分ごとに確認します。'
    }
  };

  function esc(value) {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }
  function stamp(value) {
    return typeof value === 'string' && /(?:Z|[+-]\d\d:\d\d)$/i.test(value) ? Date.parse(value) : NaN;
  }
  function upcomingRows(feed, now) {
    const earliest = new Map();
    for (const {at, references} of feed.replacements) {
      for (const id of references) earliest.set(id, Math.min(earliest.get(id) ?? Infinity, at));
    }
    return Array.from(feed.reports.values()).filter(row =>
      row.effective > now && row.effective < row.expires && (earliest.get(row.id) ?? Infinity) > row.effective
    ).sort((a,b) => a.effective - b.effective);
  }
  function activeRows(feed, now) {
    const replaced = new Set();
    for (const replacement of feed.replacements) {
      if (replacement.at <= now) replacement.references.forEach(id => replaced.add(id));
    }
    return Array.from(feed.reports.values()).filter(row =>
      row.effective <= now && row.expires > now && !replaced.has(row.id)
    ).sort((a, b) => b.sent - a.sent);
  }

  function readFeed(payload, now, area) {
    if (!payload || payload.type !== 'FeatureCollection' || !Array.isArray(payload.features)) throw Error('Invalid NWS response');
    if (payload.pagination?.next || [payload.numberMatched, payload.numberReturned, payload.count]
        .some(count => count != null && count !== payload.features.length)) throw Error('Incomplete NWS response');
    const replacements = [];
    const entries = new Map();
    const cancellations = new Map();
    for (const feature of payload.features) {
      const p = feature && feature.properties;
      if (!p || typeof p.status !== 'string' || typeof p.messageType !== 'string') throw Error('Malformed NWS feature');
      if (p.status !== 'Actual') continue;
      const sent = stamp(p.sent);
      if (!Number.isFinite(sent)) throw Error('Invalid NWS issue time');
      if (sent > now) continue;
      const cancelled = p.messageType === 'Cancel';
      const revised = p.messageType === 'Update';
      if (!cancelled && !revised && p.messageType !== 'Alert') continue;
      const expires = stamp(p.expires);
      const effective = stamp(p.effective);
      if (!cancelled && (!Number.isFinite(expires) || !Number.isFinite(effective))) throw Error('Invalid NWS validity period');
      const references = Array.isArray(p.references) ? p.references.map(ref => ref?.identifier).filter(id => typeof id === 'string' && id) : [];
      const at = Number.isFinite(effective) ? Math.max(sent, effective) : sent;
      if ((cancelled || revised) && references.length) replacements.push({ at, references });
      if (typeof p.id !== 'string' || !p.id || typeof p.event !== 'string' || !p.event ||
          typeof p.areaDesc !== 'string' || !p.areaDesc) {
        if (cancelled || expires <= now || effective > now) continue;
        throw Error('Incomplete NWS bulletin');
      }
      const zones = Array.isArray(p.geocode?.UGC) ? p.geocode.UGC.filter(code => typeof code === 'string' && /^[A-Z]{2}[CZ]\d{3}$/.test(code)) : [];
      const states = [...new Set(zones.map(code => code.slice(0, 2)).filter(code => Object.hasOwn(areas, code)))];
      const severity = typeof p.severity === 'string' ? p.severity.trim().toLowerCase() : '';
      const vtec = Array.isArray(p.parameters?.VTEC) && p.parameters.VTEC[0];
      const incidentId = typeof vtec === 'string' && /\.[A-Z]{4}\.[A-Z]{2}\.[A-Z]\.[0-9]{4}\./.exec(vtec)?.[0];
      const row = { severity: severityLevels.includes(severity) ? severity : '', id: p.id, incidentId: incidentId || p.id,
        urgency: typeof p.urgency === 'string' ? p.urgency : '',
        certainty: typeof p.certainty === 'string' ? p.certainty : '',
        response: typeof p.response === 'string' ? p.response : '',
        category: typeof p.category === 'string' ? p.category : '',
        geometry: feature?.geometry || null,
        sent, effective: cancelled ? at : effective, expires, states, zones, references, cancelled, revised,
        event: p.event, area: p.areaDesc, issuer: p.senderName, headline: p.headline, description: p.description, instruction: p.instruction };
      const collection = cancelled ? cancellations : entries;
      if (!collection.has(row.id) || collection.get(row.id).sent < sent) collection.set(row.id, row);
    }
    const updated = stamp(payload.updated);
    const result = { updated: updated <= now ? updated : null, reports: entries, replacements,
      cancellations: Array.from(cancellations.values()).filter(row => now - row.sent < maxSnapshotAge) };
    result.allRows = activeRows(result, now);
    result.rows = (area ? result.allRows.filter(row => row.states.includes(area)) : result.allRows).slice(0, pageSize);
    return withRevisions(result);
  }

  function bulletinAreas(area) {
    return area.split(';').flatMap(revisions.reportedArea);
  }

  function withRevisions(result, previous) {
    const fields = row => {
      const index = severityLevels.indexOf(row.severity);
      return { rank: index < 0 ? 0 : severityLevels.length - index, end: row.expires,
        areas: row.zones.length ? row.zones : bulletinAreas(row.area) };
    };
    for (const row of result.cancellations) {
      if (row.states.length) continue;
      row.states = [...new Set(row.references.flatMap(id => (result.reports.get(id) || previous?.reports.get(id))?.states || []))];
    }
    for (const row of result.reports.values()) {
      if (!row.revised) continue;
      const earlier = row.references.map(id => result.reports.get(id) || previous?.reports.get(id))
        .filter(report => report && report.sent <= row.sent)
        .reduce((latest, report) => !latest || report.sent > latest.sent ? report : latest, null);
      if (!earlier) {
        row.changes = previous?.reports.get(row.id)?.changes || ['revised'];
        continue;
      }
      const zoned = earlier.zones.length && row.zones.length;
      const before = fields(earlier), after = fields(row);
      if (!zoned) {
        before.areas = bulletinAreas(earlier.area);
        after.areas = bulletinAreas(row.area);
      }
      row.changes = revisions.compare(before, after, { expansion: zoned });
      if (zoned && !row.changes.some(change => change === 'expanded' || change === 'areaChanged') &&
          revisions.compare({ areas: bulletinAreas(earlier.area) }, { areas: bulletinAreas(row.area) }).length) {
        row.changes.push('areaChanged');
      }
      if (!row.changes.length) row.changes.push('revised');
    }
    return result;
  }

  async function loadBulletins(area, signal, fetcher = fetch, now = Date.now, publishedOnly = false) {
    async function get(url, timeout, options) {
      const response = await fetcher(url, {
        ...options, cache: 'no-cache', signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)])
      });
      if (!response.ok) throw Error('NWS data HTTP ' + response.status);
      return response.json();
    }

    if (!publishedOnly) {
      try {
        const payload = await get(endpoint, 4500, {
          headers: { Accept: 'application/geo+json' }, credentials: 'omit'
        });
        if (payload?.pagination?.next) throw Error('Use the complete published NWS snapshot');
        const checkedAt = now();
        const result = { ...readFeed(payload, checkedAt, area), checkedAt, published: false };
        root.NDCore?.recordDataCheck?.('NWS', checkedAt);
        return result;
      } catch (error) {
        if (signal.aborted) throw error;
      }
    }
    const payload = await get(snapshotPath, 8000);
    const checkedAt = stamp(payload?.checkedAt);
    const readAt = now();
    if (payload?.pagination?.next || !Number.isFinite(checkedAt) ||
        checkedAt > readAt + 300000 || readAt - checkedAt >= maxSnapshotAge) {
      throw Error('NWS snapshot unavailable, partial or too old');
    }
    const result = {
      ...readFeed(payload, readAt, Object.hasOwn(areas, area) ? area : ''),
      checkedAt, published: true
    };
    root.NDCore?.recordDataCheck?.('NWS', checkedAt);
    return result;
  }

  function newestBulletins(previous, received, now) {
    if (!previous || now - previous.checkedAt >= maxSnapshotAge) return received;
    if (!received || received.checkedAt < previous.checkedAt ||
        (received.checkedAt === previous.checkedAt && received.published && !previous.published)) {
      return { ...previous, retained: true };
    }
    return received;
  }

  let lastBulletins;
  async function loadCurrentBulletins(signal, { publishedOnly = false } = {}) {
    let received;
    try {
      received = await loadBulletins('', signal, fetch, Date.now, publishedOnly);
    } catch (error) {
      if (signal.aborted) throw error;
      const retained = newestBulletins(lastBulletins, null, Date.now());
      if (retained) {
        if (!publishedOnly || lastBulletins.published) lastBulletins = retained;
        return retained;
      }
      throw error;
    }
    const result = newestBulletins(lastBulletins, received, Date.now());
    if (!result.retained) {
      const now = Date.now();
      const scheduled = new Set(result.replacements.filter(change => change.at > now).flatMap(change => change.references));
      if (scheduled.size && lastBulletins && now - lastBulletins.checkedAt < maxSnapshotAge) {
        for (const row of activeRows(lastBulletins, now)) {
          if (scheduled.has(row.id) && !result.reports.has(row.id)) result.reports.set(row.id, row);
        }
        result.allRows = activeRows(result, now);
        result.rows = result.allRows.slice(0, pageSize);
      }
      lastBulletins = withRevisions(result, lastBulletins);
    } else if (!publishedOnly) {
      lastBulletins = result;
    }
    return result;
  }

  // Classify once per CAP message, even when it spans several states.
  function mapBreakdown(rows, lang) {
    let states = 0, territories = 0;
    for (const row of rows) {
      if (row.states.some(code => !territoryCodes.has(code))) states++;
      else if (row.states.length) territories++;
    }
    return tools.t('mapBreakdown', lang).replace('{states}', states)
      .replace('{territories}', territories).replace('{other}', rows.length - states - territories);
  }

  function summaryHtml(rows, t) {
    const total = rows ? rows.length : null;
    const counts = { extreme: 0, severe: 0, moderate: 0, minor: 0, unspecified: 0 };
    for (const row of rows || []) counts[row.severity || 'unspecified']++;
    const item = (key, label, value) => '<div class="us-metric" data-level="' + key + '">' +
      '<dt>' + esc(label) + '</dt><dd>' + (rows ? value : '—') + '</dd>' +
      '<i aria-hidden="true" style="--share:' + (total ? value / total : 0) + '"></i></div>';
    return item('all', t.mapCount, total) + severityLevels.map(level =>
      item(level, t.severity[level], counts[level])).join('') +
      item('unspecified', t.mapSeverityUnknown, counts.unspecified);
  }

  function render(lang, listOnly = false) {
    const t = messages[lang] || messages.en;
    const options = Object.entries(areas).map(([key, name]) => '<option value="' + key + '">' + name + ' (' + key + ')</option>').join('');
    const pageTitle = listOnly ? t.allTitle : t.title;
    return '<section class="live-bulletins' + (listOnly ? ' bulletin-list-page' : '') + '" data-nws-bulletins><div class="container">' +
      (listOnly ? '<a class="back-link" href="#/bulletins">← ' + t.backToMap + '</a>' : '') +
      '<div class="bulletin-heading-row"><header class="bulletin-head"><div class="feed-kicker">' +
        (root.ND_ICONS?.iWind || '') + 'National Weather Service · NWS</div><h1>' + pageTitle + '</h1>' +
        explanations.disclosure(lang, 'us-bulletins-overview', pageTitle, [t.lead, t.cadence]) + '</header>' +
      '<div class="bulletin-actions"><label>' + t.filter + ' <select><option value="">' + t.all + '</option>' + options + '</select></label>' +
      '<button type="button" class="urgent-filter-chip" data-nws-major aria-pressed="false">' + esc(root.NDAlertIntel?.t('majorOnly', lang) || 'Major / Urgent only') + '</button>' +
      '<button type="button" class="btn btn-outline">' + (root.ND_ICONS?.refresh || '') + t.refresh +
        '</button><a href="https://www.weather.gov/" target="_blank" rel="noopener noreferrer">' + t.map + ' ' + externalIcon + '</a></div></div>' +
      '<p class="bulletin-status" role="status">' + t.loading + '</p>' +
      '<dl class="us-metrics">' + summaryHtml(null, t) + '</dl>' +
      (listOnly ? '' : '<div class="bulletin-dashboard">' + mapPanel(t, lang)) +
      '<section class="bulletin-records" aria-labelledby="nwsRecordsTitle">' +
        '<div class="bulletin-records-heading"><h2 id="nwsRecordsTitle">' + t.bulletinsTitle + '</h2><span class="bulletin-total"></span></div>' +
        (listOnly ? '' : '<a class="btn btn-outline bulletin-view-all" href="#/bulletins/all">' + t.viewAll + '</a>') +
        '<div data-nws-upcoming></div><div class="bulletin-list"></div><div data-nws-cancellations></div></section>' + (listOnly ? '' : '</div><section data-us-forecast></section>') +
      '</div></section>';
  }

  function mapPanel(t, lang) {
    const locale = Math.max(0, ['zh', 'en', 'es', 'fr', 'it', 'ja'].indexOf(lang));
    const territories = ['美国属地', 'U.S. territories', 'Territorios de EE. UU.', 'Territoires américains', 'Territori degli Stati Uniti', '米国準州'][locale];
    const otherCountries = ['其他国家', 'Other countries', 'Otros países', 'Autres pays', 'Altri paesi', 'その他の国'][locale];
    const polyLabel = ['预警多边形', 'Warning polygons', 'Polígonos de alerta', 'Polygones d’alerte', 'Poligoni di allerta', '警報ポリゴン'][locale];
    return '<section class="bulletin-map-card" aria-labelledby="nwsMapTitle">' +
        '<div class="bulletin-map-heading"><h2 id="nwsMapTitle">' + (root.ND_ICONS?.iGlobe || '') + t.mapTitle + '</h2>' +
        explanations.disclosure(lang, 'us-map-controls', t.mapTitle, [tools.t('activateHint', lang), t.mapHelp, t.mapPan]) +
        '<button type="button" class="nws-layer-toggle" data-nws-polygons aria-pressed="false">' + esc(polyLabel) + '</button>' +
        tools.mapControlButton('nwsMapViewport', lang) + '</div>' +
        '<div data-nws-saved-places></div><div class="bulletin-state-alerts" hidden></div>' +
        '<div class="bulletin-map-viewport" id="nwsMapViewport" data-map-control data-map-surface tabindex="0" role="region" aria-labelledby="nwsMapTitle"><div class="bulletin-map"></div></div>' + tools.mapList(lang) +
        '<p class="bulletin-map-coverage" hidden></p>' +
        '<p class="bulletin-map-selection" role="status" hidden></p>' +
        '<div class="bulletin-map-legend"><strong>' + t.mapHighest + '</strong>' +
          severityLevels.map(level => '<span data-map-level="' + level + '">' + t.severity[level] + '</span>').join('') +
          '<span data-map-level="clear">' + t.mapClear + '</span>' +
          '<span data-map-level="unspecified">' + t.mapSeverityUnknown + '</span>' +
          '<span data-map-level="unavailable" class="bulletin-map-unknown">' + t.mapUnknown + '</span>' +
          '<a href="https://github.com/topojson/us-atlas" target="_blank" rel="noopener noreferrer">U.S. Census Bureau / US Atlas ' + externalIcon + '</a></div>' +
        '<section class="bulletin-territory-section" aria-labelledby="nwsTerritoryTitle"><h3 id="nwsTerritoryTitle">' + territories +
          '</h3><div class="bulletin-territory-maps"></div></section>' +
        '<section class="bulletin-other-countries"><h3>' + otherCountries + '</h3><a class="btn btn-outline" href="#/global">' +
          esc(root.NDCore?.WEB.globalTab[lang] || 'Global Alerts') + ' →</a></section></section>';
  }

  function mapHtml(data) {
    const paths = [];
    const labels = [];
    const callouts = [];
    const insets = { AK: [101.7, 456], HI: [280, 535] };
    for (const [code, name] of Object.entries(areas)) {
      if (!Object.hasOwn(data.states, name)) continue;
      const [path, x, y, size] = data.states[name];
      paths.push('<path class="bulletin-state" data-state="' + code + '" d="' + esc(path) + '"><title>' + esc(name) + '</title></path>');
      if (Object.hasOwn(calloutPositions, code)) {
        const row = calloutPositions[code];
        callouts.push('<g class="bulletin-state-callout" data-state="' + code + '"><title>' + esc(name) + '</title>' +
          '<path d="M' + Number(x) + ',' + Number(y) + ' L968,' + row + '"/>' +
          '<rect x="968" y="' + (row - 12) + '" width="46" height="24" rx="4"/>' +
          '<text x="991" y="' + row + '">' + code + '</text></g>');
      } else if (size > 1700 || insets[code]) {
        const [labelX, labelY] = insets[code] || [Number(x), Number(y)];
        labels.push('<text x="' + labelX + '" y="' + labelY + '">' + code + '</text>');
      }
    }
    const [left, top, width, height] = data.viewBox;
    return '<svg viewBox="' + esc([left, top, width + 58, height].join(' ')) + '" class="bulletin-state-map" aria-hidden="true">' +
      '<g class="bulletin-map-insets"><path d="M-64 445H162L211 516V612H-64Z"/><rect x="215" y="520" width="128" height="92" rx="6.4"/></g>' +
      '<g>' + paths.join('') + '</g><g class="bulletin-state-labels">' + labels.join('') + '</g>' +
      '<g class="bulletin-state-callouts">' + callouts.join('') + '</g></svg>';
  }

  function territoryMapsHtml(data) {
    return Object.entries(data.territories || {}).map(([code, [x, y, width, height, path]]) =>
      '<button type="button" class="bulletin-territory-tile" data-state="' + esc(code) + '" aria-pressed="false">' +
      '<svg class="bulletin-state-map" viewBox="' + [x, y, width, height].map(Number).join(' ') + '" aria-hidden="true">' +
      '<title>' + esc(areas[code]) + '</title><path class="bulletin-state" d="' + esc(path) + '"/></svg>' +
      '<span>' + esc(areas[code]) + '</span></button>'
    ).join('');
  }

  function stateSummaries(rows) {
    const summaries = {};
    for (const row of rows) {
      const rank = severityLevels.indexOf(row.severity);
      for (const state of row.states) {
        const summary = summaries[state] ??= { count: 0, severity: '' };
        summary.count += 1;
        const previousRank = severityLevels.indexOf(summary.severity);
        if (rank >= 0 && (previousRank < 0 || rank < previousRank)) summary.severity = row.severity;
      }
    }
    return summaries;
  }

  function rowHtml(row, t, clock, lang = 'en', verified = false) {
    const severity = severityLevels.includes(row.severity) ? row.severity : '';
    // Older published snapshots did not preserve CAP severity. Highlight their
    // named bulletin type without presenting it as a reported severity.
    const type = /\b(warning|watch|advisory|statement)\s*$/i.exec(row.event)?.[1].toLowerCase();
    const accent = severity || ({ warning: 'severe', watch: 'moderate', advisory: 'minor', statement: 'minor' })[type] || 'unknown';
    const urgent = verified && !row.cancelled ? { extreme: 'red', severe: 'orange' }[severity] : '';
    const intel = root.NDAlertIntel;
    const capHtml = intel ? intel.capBadgesHtml(row, lang) : '';
    const countdown = intel && !row.cancelled && Number.isFinite(row.expires) ? intel.countdownHtml(row.expires, lang) : '';
    const stateName = row.states?.[0] ? areas[row.states[0]] : 'United States';
    const actionsHtml = intel ? intel.actionBarHtml({
      source: 'NWS',
      title: row.event,
      severity: severity ? t.severity[severity] : '',
      location: row.area,
      issued: row.sent,
      expires: row.cancelled ? null : row.expires,
      instruction: row.instruction || row.headline || row.description || '',
      url: 'https://api.weather.gov/alerts/' + encodeURIComponent(row.id)
    }, lang) : '';
    const rescueHtml = intel ? intel.localRescuePlaceholder(stateName, lang, '#/guide') : '';
    return '<details class="bulletin-row" data-accent="' + accent + '"' +
      (urgent ? ' data-urgency="' + urgent + '"' : '') + ' data-id="' + esc(row.id) + '"><summary><span>' +
      '<span class="bulletin-event"><strong>' + esc(row.event) + '</strong>' +
      (severity ? '<span class="bulletin-severity">' + esc(t.severity[severity]) + '</span>' : '') +
      (row.changes?.length || row.cancelled ? '<span class="bulletin-change">' + revisions.text(row.cancelled ? 'cancelled' : row.changes[0], lang) + '</span>' : '') +
      '</span><span class="bulletin-area">' + esc(row.area) + '</span></span><span class="bulletin-meta">' +
      t.issued + ' · ' + clock(row.sent) + (countdown ? ' · ' + countdown : '') + '</span></summary><div class="bulletin-detail">' +
      capHtml +
      '<dl class="alert-facts"><div><dt>' + revisions.text('area', lang) + '</dt><dd>' + esc(row.area) + '</dd></div>' +
      (Number.isFinite(row.effective) && !row.cancelled ? '<div><dt>' + revisions.text('starts', lang) + '</dt><dd>' + clock(row.effective) + '</dd></div>' : '') +
      (Number.isFinite(row.expires) && !row.cancelled ? '<div><dt>' + t.expires + '</dt><dd>' + clock(row.expires) + '</dd></div>' : '') +
      '</dl>' + revisions.html(row.cancelled ? ['cancelled'] : row.changes, lang) +
      (row.instruction && !row.cancelled ? '<div class="agency-instructions" lang="en"><strong lang="' + lang + '">' + revisions.text('instructions', lang) +
        '</strong><p class="bulletin-text">' + esc(row.instruction) + '</p></div>' : '') +
      actionsHtml +
      '<a href="https://api.weather.gov/alerts/' + encodeURIComponent(row.id) + '" target="_blank" rel="noopener noreferrer">' + t.agency + ' ' + externalIcon + '</a>' +
      (row.headline ? '<p><strong>' + esc(row.headline) + '</strong></p>' : '') +
      (row.issuer ? '<p>' + t.issuer + ' · ' + esc(row.issuer) + '</p>' : '') +
      (row.description ? '<p class="bulletin-text">' + esc(row.description) + '</p>' : '') +
      rescueHtml + '</div></details>';
  }

  let dispose;
  function unmount() {
    if (dispose) dispose();
    dispose = undefined;
  }
  function mount(container, lang, query = {}) {
    unmount();
    const section = container.querySelector('[data-nws-bulletins]');
    if (!section) return;
    const t = messages[lang] || messages.en;
    const select = section.querySelector('select'), button = section.querySelector('.bulletin-actions button');
    const metrics = section.querySelector('.us-metrics');
    function updateMetrics(rows) {
      const html = summaryHtml(rows, t);
      if (metrics.lastHtml !== html) {
        metrics.innerHTML = html;
        metrics.lastHtml = html;
      }
    }
    if (Object.hasOwn(areas, query.state)) select.value = query.state;
    const saveSlot = document.createElement('span');
    button.after(saveSlot);
    const refreshStatus = document.createElement('p');
    refreshStatus.className = 'feed-result';
    refreshStatus.setAttribute('role', 'status');
    section.querySelector('.bulletin-status').after(refreshStatus);
    const map = section.querySelector('.bulletin-map');
    const selection = section.querySelector('.bulletin-map-selection');
    const territoryMaps = section.querySelector('.bulletin-territory-maps');
    const unknown = section.querySelector('.bulletin-map-unknown');
    const savedNav = section.querySelector('[data-nws-saved-places]');
    let savedCodes = new Set();
    const listTitle = section.querySelector('#nwsRecordsTitle');
    const listTotal = section.querySelector('.bulletin-total');
    const records = listTitle.closest('.bulletin-records');
    const dashboard = records.parentElement;
    const stateAlerts = section.querySelector('.bulletin-state-alerts');
    const mapRequest = map ? new AbortController() : null;
    if (mapRequest) {
      fetch(mapPath, { signal: mapRequest.signal })
        .then(response => {
          if (!response.ok) throw Error('Map HTTP ' + response.status);
          return response.json();
        })
        .then(data => {
          if (!section.isConnected || mapRequest.signal.aborted) return;
          map.innerHTML = mapHtml(data);
          territoryMaps.innerHTML = territoryMapsHtml(data);
          if (feed) updateRows();
          else updateMap(null);
        }).catch(() => {
          if (!mapRequest.signal.aborted) map.textContent = t.mapFailed;
        });
    }
    const statusLine = section.querySelector('.bulletin-status'), list = section.querySelector('.bulletin-list');
    const formatter = new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
    function clock(ms) {
      return '<time datetime="' + new Date(ms).toISOString() + '">' + esc(formatter.format(ms)) + '</time>';
    }
    let pending, expiryTimer, feed, attemptedAt, lastHtml, selectedAlert = query.alert;
    let openSelected = Boolean(selectedAlert);
    const cancellations = section.querySelector('[data-nws-cancellations]');
    let currentRows = [];
    const viewport = map?.parentElement;
    const mapSheet = section.querySelector('.map-alert-sheet');
    const coverage = section.querySelector('.bulletin-map-coverage');
    const updateSheet = tools.mountMapList(mapSheet, viewport, bounds => {
      if (!feed || Date.now() - feed.checkedAt >= maxSnapshotAge || !map.querySelector('[data-state]')) return null;
      const visible = new Set(Array.from(map.querySelectorAll('[data-state]')).filter(node => tools.inView(node, bounds)).map(node => node.dataset.state));
      return currentRows.filter(row => row.states.some(code => visible.has(code))).sort((a, b) =>
        Number(b.states.some(code => savedCodes.has(code) && visible.has(code))) -
        Number(a.states.some(code => savedCodes.has(code) && visible.has(code)))
      ).map(row => {
        const state = row.states.includes(select.value) && visible.has(select.value) ? select.value :
          row.states.find(code => savedCodes.has(code) && visible.has(code)) || row.states.find(code => visible.has(code));
        return { html: '<button type="button" data-map-row="' + esc(row.id) + '" data-nws-area="' + state +
          '" aria-pressed="' + (row.id === selectedAlert || (!selectedAlert && row.states.includes(select.value))) + '"><strong>' + esc(row.event) + '</strong><span>' +
          esc(row.severity ? t.severity[row.severity] + ' · ' + areas[state] : areas[state]) + '</span></button>' };
      });
    }, lang);

    function updateSave() {
      root.NDForecast?.mount(section.querySelector('[data-us-forecast]'), lang, 'us', select.value && 'us:' + select.value);
      saveSlot.innerHTML = select.value ? root.ndwPlaces?.markButton('us-' + select.value) || '' : '';
    }
    updateSave();

    function positionRecords() {
      listTitle.textContent = select.value ? areas[select.value] : t.bulletinsTitle;
      if (!stateAlerts) return;
      const selectedState = Boolean(select.value);
      const destination = selectedState ? stateAlerts : dashboard;
      if (records.parentElement !== destination) destination.append(records);
      stateAlerts.hidden = !selectedState;
      dashboard.classList.toggle('has-state-alerts', selectedState);
    }
    positionRecords();

    function updateMap(valid) {
      if (!map) return;
      const summaries = stateSummaries(valid || []);
      unknown.hidden = Boolean(valid);
      const clear = section.dataset.freshness === 'current' ? t.mapClear : t.noMatches;
      const legend = section.querySelector('.bulletin-map-legend [data-map-level="clear"]');
      legend.textContent = clear;
      legend.hidden = !valid;
      function stateDescription(state) {
        const place = areas[state] + (savedCodes.has(state) ? ' · ' + root.ndwPlaces.savedLabel() : '');
        if (!valid) return place + ' · ' + t.mapUnknown;
        const summary = summaries[state];
        const level = summary ? (t.severity[summary.severity] || t.mapSeverityUnknown) : clear;
        return place + ' · ' + level + ' · ' + t.mapCount + ' ' + (summary?.count || 0);
      }
      selection.hidden = !select.value;
      selection.textContent = select.value ? stateDescription(select.value) : '';
      section.querySelectorAll('.bulletin-map [data-state], .bulletin-territory-maps [data-state]').forEach(node => {
        const state = node.dataset.state;
        const summary = summaries[state];
        node.dataset.mapLevel = !valid ? 'unavailable' : summary ? (summary.severity || 'unspecified') : 'clear';
        node.classList.toggle('is-selected', select.value === state);
        node.classList.toggle('is-saved', savedCodes.has(state));
        const description = stateDescription(state);
        node.querySelector('title').textContent = description;
        if (node.matches('button')) {
          node.setAttribute('aria-pressed', String(select.value === state));
          node.setAttribute('aria-label', description);
        }
      });
    }

    const majorBtn = section.querySelector('[data-nws-major]');
    const polyBtn = section.querySelector('[data-nws-polygons]');
    let majorOnly = false, showPolygons = false;

    function projectUsAlbers(lon, lat) {
      // Standard Albers Equal-Area Conic fitted to us-atlas@3 states-10m viewBox [-73,2,1046,614]
      if (!Number.isFinite(lon) || !Number.isFinite(lat) || lon < -130 || lon > -62 || lat < 22 || lat > 52) return null;
      const rad = Math.PI / 180;
      const phi1 = 29.5 * rad, phi2 = 45.5 * rad, phi0 = 37.5 * rad, lam0 = -96 * rad;
      const n = 0.5 * (Math.sin(phi1) + Math.sin(phi2));
      const C = Math.cos(phi1) ** 2 + 2 * n * Math.sin(phi1);
      const rho0 = Math.sqrt(C - 2 * n * Math.sin(phi0)) / n;
      const phi = lat * rad, theta = n * (lon * rad - lam0);
      const inner = C - 2 * n * Math.sin(phi);
      if (inner < 0) return null;
      const rho = Math.sqrt(inner) / n;
      const scale = 1285;
      return [488 + scale * rho * Math.sin(theta), 298 - scale * (rho0 - rho * Math.cos(theta))];
    }

    function updatePolygons(rows) {
      const svg = map?.querySelector('svg.bulletin-state-map');
      if (!svg) return;
      svg.querySelector('.bulletin-polygon-layer')?.remove();
      if (!showPolygons || !rows?.length) return;
      const ns = 'http://www.w3.org/2000/svg';
      const g = document.createElementNS(ns, 'g');
      g.setAttribute('class', 'bulletin-polygon-layer');
      g.setAttribute('aria-hidden', 'true');
      let count = 0;
      for (const row of rows) {
        if (!row.geometry || count >= 120) continue;
        const polys = row.geometry.type === 'Polygon' ? [row.geometry.coordinates] :
          row.geometry.type === 'MultiPolygon' ? row.geometry.coordinates : [];
        for (const poly of polys) {
          const ring = poly?.[0];
          if (!Array.isArray(ring) || ring.length < 3) continue;
          const pts = ring.map(pt => projectUsAlbers(pt[0], pt[1])).filter(Boolean);
          if (pts.length < 3) continue;
          const el = document.createElementNS(ns, 'polygon');
          el.setAttribute('class', 'bulletin-polygon');
          el.setAttribute('data-level', row.severity || 'unspecified');
          el.setAttribute('points', pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
          g.appendChild(el);
          count++;
        }
      }
      if (count) svg.appendChild(g);
    }

    const upcoming = section.querySelector('[data-nws-upcoming]');
    function updateRows() {
      clearTimeout(expiryTimer);
      const now = Date.now();
      const snapshot = status(feed, now);
      const tooOld = !snapshot;
      const valid = snapshot?.rows || [];
      const baseScoped = select.value ? valid.filter(row => row.states.includes(select.value)) : valid;
      const scoped = majorOnly ? baseScoped.filter(row => row.severity === 'extreme' || row.severity === 'severe') : baseScoped;
      updateMetrics(tooOld ? null : baseScoped);
      if (coverage) {
        coverage.hidden = tooOld || Boolean(select.value) || !valid.length;
        coverage.textContent = coverage.hidden ? '' : mapBreakdown(valid, lang);
      }
      currentRows = valid;
      updateSheet();
      const visible = map ? scoped.slice(0, pageSize) : scoped;
      if (map && selectedAlert && !visible.some(row => row.id === selectedAlert)) {
        const selected = scoped.find(row => row.id === selectedAlert);
        if (selected) visible.splice(pageSize - 1, 1, selected);
      }
      const canceledRows = tooOld ? [] : feed.cancellations.filter(row =>
        row.effective <= now && now - row.sent < maxSnapshotAge && (!select.value || row.states.includes(select.value)));
      const canceledHtml = canceledRows.length ? '<details class="nws-cancellations"><summary>' + revisions.text('cancellations', lang) +
        ' · ' + canceledRows.length + '</summary>' + canceledRows.map(row => rowHtml(row, t, clock, lang)).join('') + '</details>' : '';
      if (cancellations.savedHtml !== canceledHtml) {
        const wasOpen = cancellations.firstElementChild?.open;
        cancellations.innerHTML = canceledHtml;
        cancellations.savedHtml = canceledHtml;
        if (wasOpen && cancellations.firstElementChild) cancellations.firstElementChild.open = true;
      }
      const verified = !!snapshot?.fresh;
      const future = verified ? upcomingRows(feed,now).filter(row =>
        (!select.value || row.states.includes(select.value)) &&
        (!majorOnly || ['extreme','severe'].includes(row.severity))) : [];
      const upcomingHtml = future.length ? '<details><summary>NWS · ' +
        esc(root.__modules.reliability.text('upcoming',lang)) + ' · ' + future.length + '</summary>' +
        future.map(row=>rowHtml(row,t,clock,lang,false)).join('') + '</details>' : '';
      if (upcoming.savedHtml !== upcomingHtml) {
        upcoming.innerHTML = upcomingHtml;
        upcoming.savedHtml = upcomingHtml;
      }
      if (!select.value) listTitle.textContent = verified ? t.bulletinsTitle : t.lastTitle;
      section.dataset.freshness = tooOld ? 'unavailable' : verified ? 'current' : 'previous';
      const html = visible.map(row => rowHtml(row, t, clock, lang, verified)).join('') ||
        '<p class="bulletin-list-empty">' + (tooOld ? t.mapUnknown : t.empty) + '</p>';
      listTotal.textContent = tooOld ? '' : visible.length < scoped.length ? visible.length + ' / ' + scoped.length : String(scoped.length);
      updateMap(tooOld ? null : valid);
      updatePolygons(tooOld ? null : scoped);
      if (html !== lastHtml) {
        const openIds = new Set(Array.from(list.querySelectorAll('details[open]'), item => item.dataset.id));
        const focused = document.activeElement.closest('.bulletin-row');
        const focusedTag = focused && document.activeElement.tagName;
        list.innerHTML = html;
        list.querySelectorAll('details').forEach(item => {
          item.open = openIds.has(item.dataset.id);
          if (focused && item.dataset.id === focused.dataset.id) item.querySelector(focusedTag)?.focus({ preventScroll: true });
        });
        lastHtml = html;
      }
      const selected = openSelected && selectedAlert && list.querySelector('[data-id="' + CSS.escape(selectedAlert) + '"]');
      if (selected) {
        openSelected = false;
        selected.open = true;
        if (map) list.scrollTop = selected.offsetTop - list.firstElementChild.offsetTop;
      }
      if (tooOld) {
        statusLine.textContent = t.failed;
        return;
      }
      const source = feed.published && !feed.retained ? t.published : '';
      const delayed = now - feed.checkedAt >= freshAge ? t.overdue : '';
      statusLine.innerHTML = [source, delayed, root.__modules.reliability.text('lastChecked', lang) + ' ' + clock(feed.checkedAt),
        feed.updated ? t.updated + ' ' + clock(feed.updated) : ''].filter(Boolean).join(' · ');
      expiryTimer = setTimeout(updateRows, snapshot.nextChange - now + 1);
    }
    function clearRows() {
      clearTimeout(expiryTimer);
      feed = null;
      updateMetrics(null);
      section.dataset.freshness = 'unavailable';
      lastHtml = null;
      list.innerHTML = '<p class="bulletin-list-empty">' + t.mapUnknown + '</p>';
      upcoming.replaceChildren();
      upcoming.savedHtml = '';
      cancellations.replaceChildren();
      cancellations.savedHtml = '';
      listTotal.textContent = '';
      updateMap(null);
      currentRows = [];
      updateSheet();
    }
    function versions(result) {
      return result?.allRows.map(row => ({ id: row.id, revision: [row.sent, row.expires, row.severity, row.headline, row.description, row.instruction].join('|') }));
    }
    async function load(manual = false) {
      if (pending || document.hidden || !section.isConnected) return;
      const request = new AbortController();
      pending = request;
      button.disabled = true;
      if (!feed) statusLine.textContent = t.loading;
      if (manual) refreshStatus.textContent = tools.t('checking', lang);
      attemptedAt = Date.now();
      try {
        const result = await loadCurrentBulletins(request.signal);
        if (pending !== request) return;
        const previous = feed;
        feed = result;
        updateRows();
        const fallback = result.published || result.retained;
        if (!manual && (fallback || previous?.retained || previous?.published)) {
          refreshStatus.textContent = result.retained ? tools.t('fallback', lang) : '';
        }
        if (manual) refreshStatus.textContent = [fallback ? tools.t('fallback', lang) : '',
          result.retained ? '' : tools.feedback(lang, versions(previous), versions(result))].filter(Boolean).join(' · ');
      } catch (error) {
        if (pending !== request) return;
        if (feed) {
          feed = { ...feed, retained: true };
          updateRows();
          refreshStatus.textContent = tools.t('fallback', lang);
        } else {
          clearRows();
          statusLine.textContent = t.failed;
          refreshStatus.textContent = '';
        }
      } finally {
        if (pending === request) {
          pending = null;
          button.disabled = false;
        }
      }
    }
    function changeArea() {
      updateSave();
      positionRecords();
      if (feed) updateRows();
      else updateMap(null);
      if (!selectedAlert) list.scrollTop = 0;
    }
    function selectState(event) {
      const path = event.target.closest('[data-state]');
      if (!path) return;
      select.value = select.value === path.dataset.state ? '' : path.dataset.state;
      selectedAlert = '';
      openSelected = false;
      changeArea();
      if (map.contains(path)) tools.centerInScroll(path, viewport);
      if (select.value) records.scrollIntoView({ block: 'start' });
    }
    function selectMapAlert(event) {
      const row = event.target.closest('[data-nws-area]');
      if (!row) return;
      select.value = row.dataset.nwsArea;
      selectedAlert = row.dataset.mapRow;
      openSelected = true;
      changeArea();
      tools.centerInScroll(map.querySelector('[data-state="' + select.value + '"]'), viewport);
      records.scrollIntoView({ block: 'start' });
    }
    function selectSaved(event) {
      const place = event.target.closest('[data-nws-saved]');
      if (!place) return;
      select.value = place.dataset.nwsSaved;
      selectArea();
      const region = map.querySelector('[data-state="' + select.value + '"]');
      tools.centerInScroll(region, viewport);
      if (!region) territoryMaps.querySelector('[data-state="' + select.value + '"]')?.scrollIntoView({ block: 'nearest' });
    }
    function updateSavedPlaces() {
      savedCodes = new Set(root.ndwPlaces?.mapPlaces('us').map(place => place.code));
      const html = root.ndwPlaces?.mapNav('us') || '';
      if (savedNav.savedHtml !== html) {
        savedNav.innerHTML = html;
        savedNav.savedHtml = html;
      }
      if (feed) updateRows();
      else updateMap(null);
    }
    function visibilityChanged() {
      if (document.hidden) return;
      if (feed) updateRows();
      if (!feed || Date.now() - attemptedAt >= pollInterval) load();
    }
    const selectArea = () => { selectedAlert = ''; openSelected = false; changeArea(); };
    const toggleMajor = () => {
      majorOnly = !majorOnly;
      majorBtn?.setAttribute('aria-pressed', String(majorOnly));
      if (feed) updateRows();
    };
    const togglePolygons = () => {
      showPolygons = !showPolygons;
      polyBtn?.setAttribute('aria-pressed', String(showPolygons));
      if (feed) updateRows();
    };
    select.addEventListener('change', selectArea);
    majorBtn?.addEventListener('click', toggleMajor);
    polyBtn?.addEventListener('click', togglePolygons);
    map?.addEventListener('click', selectState);
    territoryMaps?.addEventListener('click', selectState);
    const refresh = () => load(true);
    button.addEventListener('click', refresh);
    mapSheet?.addEventListener('click', selectMapAlert);
    document.addEventListener('visibilitychange', visibilityChanged);
    const offline = () => { if (feed) updateRows(); };
    root.addEventListener('offline', offline);
    root.addEventListener('online', visibilityChanged);
    if (savedNav) {
      savedNav.addEventListener('click', selectSaved);
      root.addEventListener('ndw-saved-places-changed', updateSavedPlaces);
      updateSavedPlaces();
    }
    const poll = setInterval(() => load(), pollInterval);
    dispose = function () {
      updateSheet.dispose?.();
      clearInterval(poll);
      mapRequest?.abort();
      map?.removeEventListener('click', selectState);
      territoryMaps?.removeEventListener('click', selectState);
      clearTimeout(expiryTimer);
      if (pending) pending.abort();
      pending = null;
      select.removeEventListener('change', selectArea);
      majorBtn?.removeEventListener('click', toggleMajor);
      polyBtn?.removeEventListener('click', togglePolygons);
      button.removeEventListener('click', refresh);
      document.removeEventListener('visibilitychange', visibilityChanged);
      root.removeEventListener('offline', offline);
      root.removeEventListener('online', visibilityChanged);
      savedNav?.removeEventListener('click', selectSaved);
      if (savedNav) root.removeEventListener('ndw-saved-places-changed', updateSavedPlaces);
    };
    load();
  }
  function severityLabels(lang) {
    const labels = (messages[lang] || messages.en).severity;
    return [labels.severe + ' / ' + labels.extreme, labels.extreme];
  }

  function severityLabel(level, lang) {
    const t = messages[lang] || messages.en;
    return severityLevels.includes(level) ? t.severity[level] : t.mapSeverityUnknown;
  }

  function status(feed = lastBulletins, now = Date.now()) {
    if (!feed || !Number.isFinite(feed.checkedAt) || now - feed.checkedAt >= maxSnapshotAge ||
        feed.checkedAt > now + 300000) return null;
    const rows = activeRows(feed, now);
    let nextChange = feed.checkedAt + maxSnapshotAge;
    const consider = time => { if (time > now && time < nextChange) nextChange = time; };
    consider(feed.checkedAt + freshAge);
    for (const row of feed.reports.values()) {
      if (row.effective < row.expires) consider(row.effective);
      consider(row.expires);
    }
    for (const row of feed.cancellations) {
      consider(row.effective);
      consider(row.sent + maxSnapshotAge);
    }
    for (const replacement of feed.replacements) consider(replacement.at);
    return { rows, nextChange, count: rows.length, checkedAt: feed.checkedAt,
      priority: rows.filter(row => row.severity === 'extreme' || row.severity === 'severe').length,
      fresh: root.navigator?.onLine !== false && !feed.retained && now - feed.checkedAt < freshAge };
  }

  const api = { render, mount, unmount, loadCurrentBulletins, activeRows, maxSnapshotAge, areas, severityLabel, severityLabels, status };
  if (typeof module === 'object' && module.exports) module.exports = { ...api, upcomingRows, readFeed, loadBulletins, newestBulletins, stateSummaries, mapBreakdown, summaryHtml, mapHtml, territoryMapsHtml, rowHtml, messages };
  else root.NDLiveBulletins = api;
})(typeof window === 'object' ? window : globalThis);
