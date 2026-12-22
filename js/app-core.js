/* ================================================================
 * app-core.js —— 主控共享层
 * 从 app.js 抽出：HTML 转义、日期格式化、语言包快捷方式、5 语言 UI 文案。
 * 通过 window.NDCore 暴露给 app.js / ui.js。
 * ================================================================ */
(function () {
  var i18n = __require('i18n');

  /* ---------- HTML 转义（接口文本不可信，防注入） ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function lang() { return i18n.getLang(); }
  function T(l) { return i18n.pack(l || lang()).t; }

  function formatNow(time) {
    var d = new Date(time || Date.now());
    try {
      return new Intl.DateTimeFormat(lang() === 'zh' ? 'zh-CN' : lang(), {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      }).format(d);
    } catch (e) {
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
        ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
  }

  function formatLocalDate(value, language, dateOnly) {
    var time = typeof value === 'number' ? value : window.GdacsStatus.time(value);
    if (!value || !Number.isFinite(time) || !Number.isFinite(new Date(time).getTime())) return '—';
    var options = { year: 'numeric', month: '2-digit', day: '2-digit' };
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      // A source calendar date has no time of day to convert.
      options.timeZone = 'UTC';
    } else if (!dateOnly) {
      options.hour = '2-digit';
      options.minute = '2-digit';
      options.timeZoneName = 'short';
    }
    return new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : language, options).format(time);
  }

  /* ---------- 网页版特有文案（5 语言） ---------- */
  var WEB = {
    expandMap: { zh: "展开地图", en: "Open larger map", es: "Ampliar mapa", fr: "Agrandir la carte", it: "Apri la mappa ingrandita", ja: "地図を拡大" },
    fitMap: { zh: "适配屏幕", en: "Fit to screen", es: "Ajustar a pantalla", fr: "Ajuster à l’écran", it: "Adatta allo schermo", ja: "画面に合わせる" },
    backToWarnings: { zh: "返回预警总览", en: "Back to warnings", es: "Volver a las alertas", fr: "Retour aux alertes", it: "Torna alle allerte", ja: "警報一覧に戻る" },
    expandedMapHint: { zh: "滑动或滚动查看地图，选择城市即可查看当地预警。", en: "Swipe or scroll to explore. Select a city to view its warnings.", es: "Deslice o desplácese para explorar. Seleccione una ciudad para ver sus alertas.", fr: "Faites défiler la carte. Sélectionnez une ville pour voir ses alertes.", it: "Scorri per esplorare. Seleziona una città per vedere le allerte.", ja: "スワイプまたはスクロールで探索し、都市を選択して地域の警報を表示します。" },
    pendingData: { zh: "该城市的数据尚未发布，请稍后刷新。", en: "This city has not been checked yet. Please check again shortly.", es: "Esta ciudad aún no se ha consultado. Vuelva más tarde.", fr: "Cette ville n’a pas encore été vérifiée. Réessayez bientôt.", it: "Questa città non è ancora stata controllata. Riprova tra poco.", ja: "この都市はまだ確認されていません。しばらくしてから再確認してください。" },
    outdatedData: { zh: "该城市的数据已过期，正在等待下一次更新。", en: "This city’s data is outdated. Awaiting the next update.", es: "Datos desactualizados. Esperando la próxima actualización.", fr: "Données obsolètes. En attente de la prochaine mise à jour.", it: "Dati obsoleti. In attesa del prossimo aggiornamento.", ja: "この都市のデータは古くなっています。次の更新を待っています。" },
    snapshotHint: { zh: "预警定期更新，未查询或过期不代表没有预警。", en: "Warnings update periodically. Unknown or outdated data does not mean no warnings.", es: "Las alertas se actualizan periódicamente. Sin datos no significa sin alertas.", fr: "Les alertes sont périodiques. L’absence de données ne signifie pas l’absence d’alertes.", it: "Le allerte sono aggiornate periodicamente. Dati assenti non significano assenza di allerte.", ja: "警報は定期的に更新されます。未確認または古いデータは、警報がないことを意味しません。" },
    retryFetch: { zh: "刷新数据", en: "Refresh data", es: "Actualizar datos", fr: "Actualiser", it: "Aggiorna dati", ja: "データを更新" },
    coverage: { zh: "近期查询的城市", en: "Recent city checks", es: "Ciudades consultadas", fr: "Villes consultées récemment", it: "Città controllate di recente", ja: "最近確認された都市" },
    overviewTitle: { zh: "中国气象预警", en: "Weather warnings across China", es: "Alertas meteorológicas en China", fr: "Alertes météo en Chine", it: "Allerte meteo in Cina", ja: "中国の気象警報" },
    overviewSubtitle: { zh: "关注所在城市，了解全国预警态势。", en: "Your local warnings, with a view across the country.", es: "Alertas locales y una visión de todo el país.", fr: "Vos alertes locales et une vue sur tout le pays.", it: "Allerte locali e una panoramica nazionale.", ja: "お住まいの地域の警報と全国状況を確認できます。" },
    mapHint: { zh: "点击城市，查看当地预警。", en: "Select a city to view its warnings.", es: "Seleccione una ciudad para ver sus alertas.", fr: "Sélectionnez une ville pour voir ses alertes.", it: "Seleziona una città per vedere le allerte.", ja: "都市を選択して地域の警報を表示します。" },
    unknown: { zh: "无历史数据", en: "No past data", es: "Sin datos anteriores", fr: "Sans historique", it: "Nessun dato precedente", ja: "過去データなし" },
    dataUnavailable: { zh: "数据暂不可用", en: "Data unavailable", es: "Datos no disponibles", fr: "Données indisponibles", it: "Dati non disponibili", ja: "データ利用不可" },
    lastSuccess: { zh: "上次成功获取：", en: "Last successful fetch: ", es: "Última consulta correcta: ", fr: "Dernière récupération réussie : ", it: "Ultimo recupero riuscito: ", ja: "最終取得成功: " },
    configHint: { zh: "请检查网络连接，或稍后重试；如持续失败，可能是当日接口免费配额已用尽", en: "Check your network or try again later; persistent failures may mean the daily API quota is exhausted", es: "Compruebe la conexión o inténtelo más tarde; si persiste, la cuota diaria de la API puede haberse agotado", fr: "Vérifiez votre connexion ou réessayez plus tard ; en cas d’échec persistant, le quota quotidien de l’API est peut-être épuisé", it: "Controlla la connessione o riprova più tardi; se il problema persiste, la quota giornaliera dell’API potrebbe essere esaurita", ja: "ネットワーク接続を確認するか、後でもう一度お試しください。失敗が続く場合は、1日のAPI上限に達した可能性があります。" },
    srcWeathercn: { zh: "中国气象局授权官方数据，实时预警与实况天气", en: "Official data authorized by the China Meteorological Administration", es: "Datos oficiales autorizados por la Administración Meteorológica de China", fr: "Données officielles autorisées par l’Administration météorologique chinoise", it: "Dati ufficiali autorizzati dall’Amministrazione meteorologica cinese", ja: "中国気象局公認の公式データ" },
    searchTitle: { zh: "搜索", en: "Search", es: "Buscar", fr: "Rechercher", it: "Cerca", ja: "検索" },
    searchPlaceholder: { zh: "搜索功能、城市、关键词…", en: "Search features, cities, keywords…", es: "Buscar funciones, ciudades, palabras clave…", fr: "Rechercher fonctions, villes, mots-clés…", it: "Cerca funzioni, città, parole chiave…", ja: "機能・都市・キーワードを検索…" },
    searchEmpty: { zh: "没有匹配结果", en: "No matches", es: "Sin resultados", fr: "Aucun résultat", it: "Nessun risultato", ja: "一致する結果がありません" },
    realTimeData: { zh: "实时数据", en: "Real-time Data", es: "Datos en tiempo real", fr: "Données en temps réel", it: "Dati in tempo reale", ja: "リアルタイムデータ" },
    globalTab: { zh: "全球预警", en: "Global Alerts", es: "Alertas globales", fr: "Alertes mondiales", it: "Allerte globali", ja: "世界の警報" },
    liveDisasterList: { zh: "实时灾害列表", en: "Live disaster list", es: "Lista de desastres en vivo", fr: "Liste des catastrophes en direct", it: "Elenco disastri in tempo reale", ja: "現在の災害一覧" },
    mainTab: { zh: "主页", en: "Main", es: "Inicio", fr: "Accueil", it: "Home", ja: "ホーム" },
    chinaTab: { zh: "中国", en: "China", es: "China", fr: "Chine", it: "Cina", ja: "中国" },
    database: { zh: "数据库", en: "Database", es: "Base de datos", fr: "Base de données", it: "Database", ja: "データベース" },
    databaseTitle: { zh: "灾害历史数据库", en: "Disaster history database", es: "Base de datos histórica", fr: "Base de données historique", it: "Database storica", ja: "災害履歴データベース" },
    databaseSub: { zh: "全球地震与灾害、中国预警及美国天气警报档案。", en: "Archived global earthquakes and disasters, China warnings and U.S. weather alerts.", es: "Archivo de sismos y desastres mundiales, alertas de China y avisos de EE. UU.", fr: "Archives des séismes et catastrophes mondiales, des alertes chinoises et des avis américains.", it: "Archivio di terremoti e disastri globali, allerte cinesi e avvisi statunitensi.", ja: "保存された世界の地震・災害、中国の警報、米国の気象警報。" },
    dbSearchHint: { zh: "搜索地点、国家或事件名称", en: "Search place, country or event", es: "Buscar lugar, país o evento", fr: "Rechercher un lieu, un pays ou un événement", it: "Cerca luogo, paese o evento", ja: "地域・国・事象を検索" },
    databaseDailyNote: { zh: "保留已采集记录；历史回填每天运行。采集开始前、查询间隔或源服务故障期间可能缺失数据，地震历史回填为 M2.5+。", en: "Collected records are retained; historical backfills run daily. Coverage can have gaps before collection, between queries or during source outages. Earthquake backfills cover M2.5+.", es: "Se conservan los registros recopilados. El historial se completa a diario; puede haber lagunas. Los sismos históricos incluyen M2.5+.", fr: "Les données collectées sont conservées. Le complément historique est quotidien et peut présenter des lacunes. Séismes historiques : M2.5+.", it: "I dati raccolti sono conservati. Il recupero storico è giornaliero e può avere lacune. Terremoti storici: M2.5+.", ja: "収集された記録は保存され、過去データの補完は毎日実行されます。収集開始前や取得間隔、障害時には欠落が生じる場合があります。地震補完はM2.5以上を対象とします。" },
    locationLabel: { zh: "位置", en: "Location", es: "Ubicación", fr: "Lieu", it: "Località", ja: "場所" },
    bulletinsNav: { zh: "美国天气预警", en: "U.S. weather alerts", es: "Alertas de EE. UU.", fr: "Alertes météo américaines", it: "Allerte meteo USA", ja: "米国の気象警報" },
    sourcesNav: { zh: "数据来源与覆盖范围", en: "Sources & coverage", es: "Fuentes y cobertura", fr: "Sources et couverture", it: "Fonti e copertura", ja: "データ出典と対象範囲" },
    rescueNav: { zh: "救援联系", en: "Rescue contacts", es: "Contactos de rescate", fr: "Contacts de secours", it: "Contatti di soccorso", ja: "救助連絡先" },
    skipContent: { zh: "跳至正文", en: "Skip to content", es: "Saltar al contenido", fr: "Aller au contenu", it: "Vai al contenuto", ja: "本文へスキップ" },
    alertsNav: { zh: "预警", en: "Alerts", es: "Alertas", fr: "Alertes", it: "Allerte", ja: "警報" },
    monitorNav: { zh: "灾害监测", en: "Monitoring", es: "Vigilancia", fr: "Surveillance", it: "Monitoraggio", ja: "監視" },
    referenceNav: { zh: "档案与救援", en: "Records & contacts", es: "Registros y contactos", fr: "Archives et contacts", it: "Archivi e contatti", ja: "記録と連絡先" },
    prepareNav: { zh: "应急准备", en: "Preparedness", es: "Preparación", fr: "Préparation", it: "Preparazione", ja: "防災備蓄" },
    mainEyebrow: { zh: "全球灾害与中国预警", en: "Global hazards & China alerts", es: "Amenazas globales y alertas de China", fr: "Risques mondiaux et alertes Chine", it: "Rischi globali e allerte Cina", ja: "世界の災害と中国の警報" },
    lightTheme: { zh: "切换到浅色主题", en: "Use light theme", es: "Usar tema claro", fr: "Utiliser le thème clair", it: "Usa il tema chiaro", ja: "ライトテーマを使用" },
    darkTheme: { zh: "切换到深色主题", en: "Use dark theme", es: "Usar tema oscuro", fr: "Utiliser le thème sombre", it: "Usa il tema scuro", ja: "ダークテーマを使用" },
    themeLabel: { zh: "外观主题", en: "Theme", es: "Tema", fr: "Thème", it: "Tema", ja: "テーマ" },
    mainTitle: { zh: "看见风险，提前一步。", en: "See risk before it arrives.", es: "Ve el riesgo antes de que llegue.", fr: "Voyez le risque avant qu’il n’arrive.", it: "Vedi il rischio prima che arrivi.", ja: "リスクをいち早く把握。" },
    citiesWithAlerts: { zh: "有预警的城市", en: "Cities with alerts", es: "Ciudades con alertas", fr: "Villes en alerte", it: "Città in allerta", ja: "警報発表中の都市" },
    mainKicker: { zh: "全球灾害监测", en: "Global hazard monitoring", es: "Monitoreo mundial de riesgos", fr: "Surveillance mondiale des risques", it: "Monitoraggio dei rischi globali", ja: "世界災害モニタリング" },
    mainIntro: { zh: "跟踪全球地震和灾害报告，查看中国和美国的气象预警，并比较各地的历史趋势。", en: "Track earthquakes and disasters worldwide, check weather alerts in China and the U.S., and compare trends over time.", es: "Sigue los sismos y desastres en todo el mundo, consulta alertas del tiempo en China y EE. UU. y compara tendencias.", fr: "Suivez les séismes et les catastrophes dans le monde, consultez les alertes météo en Chine et aux États-Unis et comparez les tendances.", it: "Segui terremoti e calamità nel mondo, consulta le allerte meteo in Cina e negli Stati Uniti e confronta le tendenze.", ja: "世界中の地震や災害を追跡し、中国や米国の気象警報を確認して、推移を比較できます。" },
    mainChinaCta: { zh: "中国天气与预警", en: "China weather & alerts", es: "Clima y alertas de China", fr: "Météo et alertes Chine", it: "Meteo e allerte Cina", ja: "中国の天気・警報" },
    mainGlobalCta: { zh: "打开全球预警", en: "Open Global Alerts", es: "Abrir alertas globales", fr: "Ouvrir les alertes mondiales", it: "Apri allerte globali", ja: "世界の警報を開く" },
    globalTitle: { zh: "全球预警监测", en: "Global Alerts Monitor", es: "Monitor de alertas globales", fr: "Surveillance des alertes mondiales", it: "Monitor allerte globali", ja: "世界警報モニター" },
    globalUpdate: { zh: "更新数据", en: "Update data", es: "Actualizar datos", fr: "Mettre à jour", it: "Aggiorna dati", ja: "データを更新" },
    globalChecking: { zh: "正在查询灾害数据…", en: "Checking hazard data…", es: "Consultando datos de desastres…", fr: "Consultation des données…", it: "Verifica dei dati in corso…", ja: "災害データを確認中…" },
    globalSub: { zh: "在地图上查看报告位置、事件时间与历史记录。", en: "Explore reported locations, event times and archived records on the map.", es: "Explora en el mapa ubicaciones notificadas, fechas de eventos y registros históricos.", fr: "Explorez les lieux signalés, les dates des événements et les archives sur la carte.", it: "Esplora sulla mappa le località segnalate, le date degli eventi e gli archivi.", ja: "地図上で報告地点・発生時刻・保存済み記録を確認できます。" },
    live: { zh: "实时", en: "Live", es: "En vivo", fr: "En direct", it: "In tempo reale", ja: "ライブ" },
    history: { zh: "历史", en: "History", es: "Historial", fr: "Historique", it: "Storico", ja: "履歴" },
    layers: { zh: "图层", en: "Layers", es: "Capas", fr: "Calques", it: "Livelli", ja: "レイヤー" },
    affected: { zh: "影响范围", en: "Affected areas", es: "Áreas afectadas", fr: "Zones touchées", it: "Aree colpite", ja: "影響地域" },
    population: { zh: "人口暴露", en: "Population exposure", es: "Exposición poblacional", fr: "Exposition de la population", it: "Esposizione della popolazione", ja: "影響推定人口" },
    evacuation: { zh: "疏散区", en: "Evacuation zones", es: "Zonas de evacuación", fr: "Zones d’évacuation", it: "Zone di evacuazione", ja: "避難区域" },
    infrastructure: { zh: "基础设施", en: "Infrastructure", es: "Infraestructura", fr: "Infrastructures", it: "Infrastrutture", ja: "インフラ" },
    depth: { zh: "深度", en: "Depth", es: "Profundidad", fr: "Profondeur", it: "Profondità", ja: "深さ" },
    intensity: { zh: "烈度", en: "Intensity", es: "Intensidad", fr: "Intensité", it: "Intensità", ja: "揺れの強さ" },
    tsunami: { zh: "海啸", en: "Tsunami", es: "Tsunami", fr: "Tsunami", it: "Tsunami", ja: "津波" },
    sourceLabel: { zh: "数据来源", en: "Source", es: "Fuente", fr: "Source", it: "Fonte", ja: "出典" },
    issued: { zh: "发震时间", en: "Origin time", es: "Hora de origen", fr: "Heure d’origine", it: "Ora di origine", ja: "発生時刻" },
    coordinates: { zh: "坐标", en: "Coordinates", es: "Coordenadas", fr: "Coordonnées", it: "Coordinate", ja: "座標" },
    recommended: { zh: "建议行动", en: "Recommended actions", es: "Acciones recomendadas", fr: "Actions recommandées", it: "Azioni consigliate", ja: "推奨行動" },
    historyRange: { zh: "历史数据范围", en: "History range", es: "Rango histórico", fr: "Plage historique", it: "Intervallo storico", ja: "履歴期間" },
    records: { zh: "条记录", en: "records", es: "registros", fr: "enregistrements", it: "record", ja: "件の記録" },
    totalRecords: { zh: "记录总数", en: "Total records", es: "Total de registros", fr: "Total des relevés", it: "Totale record", ja: "総記録数" },
    loadAnalytics: { zh: "加载历史统计", en: "Load historical analytics", es: "Cargar análisis histórico", fr: "Charger les statistiques historiques", it: "Carica analisi storica", ja: "過去の統計分析を読み込む" },
    dataTime: { zh: "数据时间", en: "Data time", es: "Hora de datos", fr: "Heure des données", it: "Ora dei dati", ja: "データ時刻" },
    selectHint: { zh: "点击地震点查看详情，点击国家/地区筛选。", en: "Select a quake for details or a country/region to filter.", es: "Selecciona un sismo para ver detalles o un país para filtrar.", fr: "Sélectionnez un séisme pour les détails ou un pays pour filtrer.", it: "Seleziona un terremoto per i dettagli o un paese per filtrare.", ja: "地震を選択して詳細を表示するか、国・地域を選んで絞り込みます。" },
    quakeDetail: { zh: "地震详情", en: "Earthquake details", es: "Detalles del sismo", fr: "Détails du séisme", it: "Dettagli del terremoto", ja: "地震の詳細" },
    countryLabel: { zh: "国家/地区", en: "Country / region", es: "País / región", fr: "Pays / région", it: "Paese / regione", ja: "国・地域" },
    nearQuakes: { zh: "附近地震", en: "Nearby quakes", es: "Sismos cercanos", fr: "Séismes proches", it: "Terremoti vicini", ja: "付近の地震" },
    globalNote: { zh: "地震来自极数本源 / USGS；灾害事件来自 GDACS；点击国家可缩放。", en: "Earthquakes from APIZERO / USGS; disaster events from GDACS; tap a country to zoom.", es: "Sismos de APIZERO / USGS; eventos de GDACS; toca un país para ampliar.", fr: "Séismes de APIZERO / USGS ; événements GDACS ; touchez un pays pour zoomer.", it: "Terremoti da APIZERO / USGS; eventi GDACS; tocca un paese per zoomare.", ja: "地震は APIZERO / USGS、災害イベントは GDACS より取得。国をタップすると拡大します。" },
    all: { zh: "全部", en: "All", es: "Todos", fr: "Tous", it: "Tutti", ja: "すべて" },
    majorOnly: { zh: "仅 7 级以上", en: "M7+ only", es: "Solo M7+", fr: "M7+ seulement", it: "Solo M7+", ja: "M7+ のみ" },
    backHome: { zh: "返回中国预警", en: "Back to China alerts", es: "Volver a alertas de China", fr: "Retour aux alertes Chine", it: "Torna agli avvisi Cina", ja: "中国の警報に戻る" },
    activeQuakes: { zh: "近期地震", en: "Recent earthquakes", es: "Sismos recientes", fr: "Séismes récents", it: "Terremoti recenti", ja: "最近の地震" },
    maxMagnitude: { zh: "最大震级", en: "Max magnitude", es: "Magnitud máxima", fr: "Magnitude max", it: "Magnitudine max", ja: "最大マグニチュード" },
    magnitude: { zh: "震级", en: "Magnitude", es: "Magnitud", fr: "Magnitude", it: "Magnitudine", ja: "マグニチュード" },
    significantQuakes: { zh: "显著地震", en: "Significant", es: "Significativos", fr: "Significatifs", it: "Significativi", ja: "主要地震" },
    tsunamiAlerts: { zh: "海啸提示", en: "Tsunami alerts", es: "Alertas de tsunami", fr: "Alertes tsunami", it: "Allerte tsunami", ja: "津波警報・情報" },
    globalStatus: { zh: "全球态势", en: "Global status", es: "Estado global", fr: "Situation mondiale", it: "Stato globale", ja: "世界の状況" },
    chinaStatus: { zh: "中国预警", en: "China alerts", es: "Alertas China", fr: "Alertes Chine", it: "Avvisi Cina", ja: "中国の警報" },
    criticalLocations: { zh: "高风险地区", en: "Critical locations", es: "Ubicaciones críticas", fr: "Zones critiques", it: "Località critiche", ja: "重要警戒地点" },
    recentWarnings: { zh: "最新预警", en: "Recent warnings", es: "Alertas recientes", fr: "Alertes récentes", it: "Avvisi recenti", ja: "最近の警報" },
    last24h: { zh: "最近 24 小时", en: "Last 24h", es: "Últimas 24 h", fr: "Dernières 24 h", it: "Ultime 24 h", ja: "過去24時間" },
    last7d: { zh: "最近 7 天", en: "Last 7 days", es: "Últimos 7 días", fr: "7 derniers jours", it: "Ultimi 7 giorni", ja: "過去7日間" },
    last3d: { zh: "最近 3 天", en: "Last 3 days", es: "Últimos 3 días", fr: "3 derniers jours", it: "Ultimi 3 giorni", ja: "過去3日間" },
    last30d: { zh: "最近 30 天", en: "Last 30 days", es: "Últimos 30 días", fr: "30 derniers jours", it: "Ultimi 30 giorni", ja: "過去30日間" },
    noMatch: { zh: "没有匹配的预警", en: "No matching alerts", es: "Sin alertas coincidentes", fr: "Aucune alerte correspondante", it: "Nessun avviso corrispondente", ja: "一致する警報がありません" },
    disasterType: { zh: "类型", en: "Type", es: "Tipo", fr: "Type", it: "Tipo", ja: "種別" },
    severity: { zh: "级别", en: "Severity", es: "Severidad", fr: "Gravité", it: "Gravità", ja: "深刻度" },
    quakeRecords: { zh: "地震记录", en: "Earthquake records", es: "Registros sísmicos", fr: "Séismes enregistrés", it: "Terremoti registrati", ja: "地震記録" },
    zoomIn: { zh: "放大", en: "Zoom in", es: "Acercar", fr: "Zoom avant", it: "Zoom avanti", ja: "拡大" },
    zoomOut: { zh: "缩小", en: "Zoom out", es: "Alejar", fr: "Zoom arrière", it: "Zoom indietro", ja: "縮小" },
    resetView: { zh: "重置视图", en: "Reset view", es: "Restablecer vista", fr: "Réinitialiser la vue", it: "Reimposta vista", ja: "表示をリセット" },
    zoomHint: { zh: "滚轮 / 双指缩放，拖动平移", en: "Scroll or pinch to zoom, drag to pan", es: "Rueda o pellizco para zoom, arrastra para mover", fr: "Molette ou pincement pour zoomer, glisser pour déplacer", it: "Rotella o pizzica per zoom, trascina per spostare", ja: "スクロール／ピンチで拡大縮小、ドラッグで移動" },
    fullscreen: { zh: "全屏", en: "Fullscreen", es: "Pantalla completa", fr: "Plein écran", it: "Schermo intero", ja: "全画面" },
    hazardType: { zh: "灾害类型", en: "Hazard type", es: "Tipo de amenaza", fr: "Type de risque", it: "Tipo di rischio", ja: "災害種別" },
    earthquakeType: { zh: "地震", en: "Earthquakes", es: "Sismos", fr: "Séismes", it: "Terremoti", ja: "地震" },
    gdacsLayer: { zh: "GDACS 灾害", en: "GDACS hazards", es: "Amenazas GDACS", fr: "Risques GDACS", it: "Rischi GDACS", ja: "GDACS 災害" },
    chinaData: { zh: "中国数据", en: "China data", es: "Datos de China", fr: "Données Chine", it: "Dati Cina", ja: "中国データ" },
    chinaSatellite: { zh: "NASA 卫星底图", en: "NASA satellite", es: "Satélite NASA", fr: "Satellite NASA", it: "Satellite NASA", ja: "NASA 衛星画像" },
    chinaHolo: { zh: "全息底图", en: "Holographic base", es: "Base holográfica", fr: "Base holographique", it: "Base olografica", ja: "ホログラフィック地図" },
    gdacsEvents: { zh: "灾害事件", en: "Disaster events", es: "Eventos de desastre", fr: "Événements", it: "Eventi", ja: "災害イベント" },
    gdacsWildfire: { zh: "山火", en: "Wildfire", es: "Incendio forestal", fr: "Feu de forêt", it: "Incendio boschivo", ja: "山火事" },
    gdacsFlood: { zh: "洪水", en: "Flood", es: "Inundación", fr: "Inondation", it: "Inondazione", ja: "洪水" },
    gdacsCyclone: { zh: "热带气旋", en: "Cyclone", es: "Ciclón", fr: "Cyclone", it: "Ciclone", ja: "サイクロン・台風" },
    gdacsDrought: { zh: "干旱", en: "Drought", es: "Sequía", fr: "Sécheresse", it: "Siccità", ja: "干ばつ" },
    gdacsVolcano: { zh: "火山", en: "Volcano", es: "Volcán", fr: "Volcan", it: "Vulcano", ja: "火山" },
    gdacsTsunami: { zh: "海啸", en: "Tsunami", es: "Tsunami", fr: "Tsunami", it: "Tsunami", ja: "津波" },
    gdacsGreen: { zh: "绿色", en: "Green", es: "Verde", fr: "Vert", it: "Verde", ja: "緑" },
    gdacsAllTypes: { zh: "全部类型", en: "All types", es: "Todos los tipos", fr: "Tous les types", it: "Tutti i tipi", ja: "すべての種別" },
    gdacsAllAlerts: { zh: "全部警报", en: "All alerts", es: "Todas las alertas", fr: "Toutes les alertes", it: "Tutte le allerte", ja: "すべての警報" },
    gdacsOrange: { zh: "橙色", en: "Orange", es: "Naranja", fr: "Orange", it: "Arancione", ja: "橙" },
    gdacsRed: { zh: "红色", en: "Red", es: "Rojo", fr: "Rouge", it: "Rosso", ja: "赤" },
    gdacsAlert: { zh: "警报", en: "Alert", es: "Alerta", fr: "Alerte", it: "Allerta", ja: "警報" },
    gdacsReport: { zh: "查看 GDACS 报告", en: "View GDACS report", es: "Ver informe GDACS", fr: "Voir le rapport GDACS", it: "Vedi rapporto GDACS", ja: "GDACS レポートを見る" },
    gdacsFrom: { zh: "开始", en: "From", es: "Desde", fr: "Du", it: "Dal", ja: "開始" },
    gdacsTo: { zh: "结束", en: "To", es: "Hasta", fr: "Au", it: "Al", ja: "終了" },
    gdacsUpdated: { zh: "更新", en: "Updated", es: "Actualizado", fr: "Mis à jour", it: "Aggiornato", ja: "更新" },
    credits: { zh: "数据署名", en: "Data credits", es: "Créditos", fr: "Crédits", it: "Crediti", ja: "データ提供元" },
    linkCopied: { zh: "链接已复制，可粘贴分享", en: "Link copied, ready to share", es: "Enlace copiado, listo para compartir", fr: "Lien copié, prêt à partager", it: "Link copiato, pronto da condividere", ja: "リンクをコピーしました" }
  };
  function web(key) { var l = lang(); return (WEB[key] && WEB[key][l]) || WEB[key].zh; }

  function setTitle(title) {
    var clean = String(title || '').trim();
    document.title = clean ? clean + ' — GeoWarning' : 'GeoWarning';
  }

  var loadedScripts = new Map();
  function loadScript(src, options) {
    var check = options && typeof options.check === 'function' ? options.check : null;
    var timeout = options && typeof options.timeout === 'number' && options.timeout > 0 ? options.timeout : 0;
    if (loadedScripts.has(src)) {
      var pending = loadedScripts.get(src);
      return check ? pending.then(function () {
        if (!check()) throw new Error('Script did not initialize: ' + src);
      }) : pending;
    }
    var settled = false;
    var timer = null;
    var promise = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      function cleanup() {
        if (timer !== null) { clearTimeout(timer); timer = null; }
        script.onload = script.onerror = null;
      }
      function fail(message) {
        if (settled) return;
        settled = true;
        cleanup();
        if (loadedScripts.get(src) === promise) loadedScripts.delete(src);
        script.remove();
        reject(new Error(message));
      }
      script.src = src;
      script.async = true;
      script.onload = function () {
        if (settled) return;
        if (check && !check()) {
          fail('Script did not initialize: ' + src);
          return;
        }
        settled = true;
        cleanup();
        resolve();
      };
      script.onerror = function () {
        fail('Failed to load ' + src);
      };
      if (timeout) {
        timer = setTimeout(function () {
          fail('Timed out loading ' + src);
        }, timeout);
      }
      document.head.appendChild(script);
    });
    if (!settled) loadedScripts.set(src, promise);
    return promise;
  }

  function magnitudeColor(value, text) {
    if (value == null || value === '' || !Number.isFinite(Number(value))) return 'inherit';
    var band = Math.min(7, Math.max(3, Math.floor(Number(value))));
    var color = ['#ffdb9b', '#ffc069', '#ff9d45', '#ff7452', '#ff5265'][band - 3];
    return text ? 'var(--magnitude-' + band + ', ' + color + ')' : color;
  }

  var dataChecks = {};
  function recordDataCheck(source, value) {
    var timestamp = typeof value === 'number' ? value : Date.parse(value);
    if (Number.isFinite(timestamp) && timestamp > 0 && timestamp <= Date.now() + 300000 &&
        timestamp > (dataChecks[source] || 0)) dataChecks[source] = timestamp;
  }

  window.NDCore = {
    dataChecks: dataChecks,
    recordDataCheck: recordDataCheck,
    magnitudeColor: magnitudeColor,
    esc: esc,
    pad: pad,
    lang: lang,
    T: T,
    formatNow: formatNow,
    formatLocalDate: formatLocalDate,
    setTitle: setTitle,
    loadScript: loadScript,
    WEB: WEB,
    web: web
  };
})();
