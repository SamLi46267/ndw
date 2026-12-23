/* Historical summaries of published archives. Visitors only read static files. */
(function (root) {
  'use strict';
  const { esc, lang, web } = root.NDCore;
  const words = {
    title: ['数据分析', 'Analytics', 'Análisis', 'Statistiques', 'Analisi', 'データ分析'],
    global: ["全球 · 所有灾害", "Global · All hazards", "Global · Todas las amenazas", "Monde · Tous les aléas", "Globale · Tutti i pericoli", "世界 · すべての災害"],
    earthquake: ["地震", "Earthquake", "Sismo", "Séisme", "Terremoto", "地震"],
    time: ["时间", "Time", "Tiempo", "Temps", "Tempo", "時間"],
    severity: ["发布等级", "Alert severity", "Nivel de alerta", "Niveau d’alerte", "Livello di allerta", "発表レベル"],
    magnitude: ["震级", "Magnitude", "Magnitud", "Magnitude", "Magnitudo", "マグニチュード"],
    feed: ["数据来源", "Data source", "Fuente de datos", "Source des données", "Fonte dati", "データソース"],
    plot: ["自定义图表", "Build a chart", "Crear un gráfico", "Créer un graphique", "Crea un grafico", "カスタムグラフ"],
    axisX: ["横轴", "X axis", "Eje X", "Axe X", "Asse X", "X軸"],
    axisY: ["纵轴", "Y axis", "Eje Y", "Axe Y", "Asse Y", "Y軸"],
    chart: ["图表类型", "Chart type", "Tipo de gráfico", "Type de graphique", "Tipo di grafico", "グラフ形式"],
    bar: ["柱形图", "Columns", "Columnas", "Colonnes", "Colonne", "縦棒グラフ"],
    line: ["折线图", "Line", "Línea", "Courbe", "Linea", "折れ線グラフ"],
    heat: ["热力图", "Heatmap", "Mapa de calor", "Carte thermique", "Mappa di calore", "ヒートマップ"],
    dot: ["点图", "Dots", "Puntos", "Points", "Punti", "ドットプロット"],
    heatKey: ["颜色越深代表记录越多", "Stronger color shows more records", "El color más intenso indica más registros", "Une couleur plus intense indique plus de relevés", "Un colore più intenso indica più record", "色が濃いほど記録件数が多い"],
    dotKey: ["点越大代表记录越多", "Larger dots show more records", "Los puntos más grandes indican más registros", "Les gros points indiquent plus de relevés", "I punti più grandi indicano più record", "点が大きいほど記録件数が多い"],
    plotLimit: ["显示记录最多的类别，可用筛选查看其他类别。", "The plot shows the largest groups. Use the filters to view others.", "El gráfico muestra los grupos principales. Usa los filtros para ver los demás.", "Le graphique montre les principaux groupes. Filtrez pour voir les autres.", "Il grafico mostra i gruppi principali. Filtra per vedere gli altri.", "件数が多い分類を表示しています。その他はフィルターで確認できます。"],
    drill: ['点击图形标记查看数值，或在图表数值表中筛选记录。','Select a chart point to see its value. Use the chart values table to filter records.','Selecciona un punto para ver su valor. Usa la tabla para filtrar registros.','Sélectionnez un point pour voir sa valeur. Utilisez le tableau pour filtrer les relevés.','Seleziona un punto per vedere il valore. Usa la tabella per filtrare i record.','グラフ上の点を選ぶと値を表示します。下の数値表から記録を絞り込めます。'],
    plotValues: ["图表数值", "Chart values", "Valores del gráfico", "Valeurs du graphique", "Valori del grafico", "グラフの数値"],
    globalNote: ["地震按发生时间统计；GDACS 灾害按最早存档的开始时间统计。地震使用震级，GDACS 使用发布等级。", "Earthquakes use origin time and magnitude. GDACS incidents use the earliest archived start and their reported alert level.", "Los sismos usan hora de origen y magnitud. GDACS usa el inicio archivado y su nivel de alerta.", "Les séismes utilisent l’heure d’origine et la magnitude. GDACS utilise le premier début archivé et son niveau d’alerte.", "I terremoti usano l’ora di origine e la magnitudo. GDACS usa il primo inizio archiviato e il livello di allerta.", "地震は発生時刻とマグニチュードで集計します。GDACS 災害は最古のアーカイブ開始時刻と発表レベルを使用します。"],
    overlap: ["地点可重叠。自然区域边界为近似值。", "Locations can overlap. Physical region boundaries are approximate.", "Las ubicaciones pueden solaparse. Los límites naturales son aproximados.", "Les lieux peuvent se recouper. Les limites naturelles sont approximatives.", "Le località possono sovrapporsi. I confini naturali sono approssimativi.", "地域は重複する場合があります。自然地域の境界は近似値です。"],
    waterUnknown: ['水域名称未确定','Water body unassigned','Masa de agua sin asignar','Plan d’eau non attribué','Corpo idrico non assegnato','水域未特定'],
    missingArchives: ['部分档案无法加载','Some archives could not be loaded','No se pudieron cargar algunos archivos','Certaines archives sont indisponibles','Alcuni archivi non sono disponibili','一部のアーカイブを読み込めませんでした'],
    noPlace: ["地点未确认", "Location unassigned", "Ubicación sin asignar", "Lieu non attribué", "Località non assegnata", "場所未特定"],
    blue: ["蓝色", "Blue", "Azul", "Bleu", "Blu", "青"],
    yellow: ["黄色", "Yellow", "Amarillo", "Jaune", "Giallo", "黄"],
    green: ["绿色", "Green", "Verde", "Vert", "Verde", "緑"],
    orange: ["橙色", "Orange", "Naranja", "Orange", "Arancione", "オレンジ"],
    red: ["红色", "Red", "Rojo", "Rouge", "Rosso", "赤"],
    applyDates: ["应用日期", "Apply dates", "Aplicar fechas", "Appliquer les dates", "Applica date", "日付を適用"],
    resetDates: ["重置日期", "Reset dates", "Restablecer fechas", "Réinitialiser les dates", "Azzera date", "日付をリセット"],
    area: ["面积图", "Area", "Área", "Aire", "Area", "面グラフ"],
    compare: ["比较地区", "Compare places", "Comparar lugares", "Comparer les lieux", "Confronta località", "地域を比較"],
    addPlace: ['添加地点','Add place','Añadir lugar','Ajouter un lieu','Aggiungi località','地域を追加'],
    removePlace: ['移除地点','Remove place','Quitar lugar','Retirer le lieu','Rimuovi località','地域を削除'],
    searchPlace: ['搜索国家或地区','Search countries or regions','Buscar países o regiones','Rechercher un pays ou une région','Cerca paesi o regioni','国や地域を検索'],
    noPlaceMatch: ['未找到匹配地点','No matching places','No hay lugares coincidentes','Aucun lieu correspondant','Nessuna località trovata','一致する地域がありません'],
    clearChoice: ['清除选择','Clear selection','Borrar selección','Effacer la sélection','Cancella selezione','選択をクリア'],
    closePicker: ['关闭','Close','Cerrar','Fermer','Chiudi','閉じる'],
    compareMetric: ['指标','Metric','Métrica','Indicateur','Metrica','指標'],
    compareAll: ['全部存档记录','All archived records','Todos los registros archivados','Tous les relevés archivés','Tutti i record archiviati','全アーカイブ記録'],
    compareSelection: ['所选灾害记录','Selected hazard records','Registros de amenazas seleccionadas','Relevés des aléas sélectionnés','Record dei pericoli selezionati','選択中の災害記録'],
    compareHighlight: ['标记表示该行最高值。破折号表示没有匹配的存档记录。','Highlights mark the largest value in a row. A dash means no matching archived records.','Se destaca el valor mayor de cada fila. Un guion indica que no hay registros coincidentes.','La valeur la plus élevée est mise en évidence. Un tiret indique une absence de relevé correspondant.','È evidenziato il valore maggiore di ogni riga. Un trattino indica che non ci sono record corrispondenti.','強調表示はその行の最大値を示します。ハイフンは一致する記録がないことを意味します。'],
    choosePlace: ["选择地点", "Choose a place", "Elige un lugar", "Choisir un lieu", "Scegli una località", "地域を選択"],
    compareBasis: ["共享时间范围。百分比分母为该地点在此时段内的全部存档记录。", "Both places use the same date range. Percentages use all archived records in that range for each place.", "Ambos lugares usan las mismas fechas. Los porcentajes usan todos los registros del lugar en ese periodo.", "Les lieux utilisent les mêmes dates. Les pourcentages portent sur tous les relevés du lieu durant la période.", "Le località usano le stesse date. Le percentuali usano tutti i record della località nel periodo.", "同じ日付範囲を使用します。割合は各地域の同期間における全アーカイブ記録を分母とします。"],
    compareShared: ["比较使用同一档案和日期范围。", "Compare records from the same archive and date range.", "Compara registros del mismo archivo y periodo.", "Comparez les relevés des mêmes archives et de la même période.", "Confronta i record dello stesso archivio e periodo.", "同じアーカイブと日付範囲の記録を比較します。"],
    overview: ["概览", "Overview", "Resumen", "Aperçu", "Panoramica", "概要"],
    charts: ["图表", "Charts", "Gráficos", "Graphiques", "Grafici", "グラフ"],
    analyticsNav: ["分析导航", "Analytics navigation", "Navegación de análisis", "Navigation des analyses", "Navigazione analisi", "分析ナビゲーション"],
    monthly: ["月度变化", "Monthly change", "Cambio mensual", "Évolution mensuelle", "Variazione mensile", "前月比"],
    monthCurrent: ["本月", "This month", "Este mes", "Ce mois-ci", "Questo mese", "今月"],
    monthPrevious: ["上月同期", "Same days last month", "Mismos días del mes pasado", "Mêmes jours du mois dernier", "Stessi giorni del mese scorso", "先月同時期"],
    monthlyBasis: ["在所选地点和灾害类型中比较两个月等长的完整 UTC 日期内的存档记录。此比较使用独立日期，存档覆盖可能变化。", "Compares archived records for the selected place and hazard over the same number of completed UTC days in each month. This comparison uses its own dates. Archive coverage can vary.", "Compara registros del lugar y tipo seleccionados con el mismo número de días UTC completos en cada mes. La comparación usa sus propias fechas y la cobertura puede variar.", "Compare les relevés du lieu et de l’aléa sélectionnés sur le même nombre de jours UTC complets par mois. La comparaison utilise ses propres dates et la couverture peut varier.", "Confronta i record della località e del pericolo selezionati per lo stesso numero di giorni UTC completi per mese. Il confronto usa date proprie e la copertura può variare.", "選択した地域・災害種別について、両月の同じ日数分の完了済み UTC 日付の記録を比較します。この比較は独自の日付を使用し、収集範囲が異なる場合があります。"],
    filteredHazards: ["使用当前筛选条件。","Uses the current filters.","Usa los filtros actuales.","Utilise les filtres actuels.","Usa i filtri attuali.","現在のフィルターを適用しています。"],
    monthlySources: ["两段时间记录来源不同。","The sources represented differ between these periods.","Las fuentes representadas difieren entre los periodos.","Les sources représentées diffèrent entre les périodes.","Le fonti rappresentate differiscono tra i periodi.","両期間に含まれるデータ元が異なります。"],
    monthlyUnavailable: ["计算变化需要两段时间均有记录且所选存档均已加载。", "Change requires matching records in both periods and access to all selected archives.", "El cambio requiere registros en ambos periodos y acceso a todos los archivos seleccionados.", "La variation nécessite des relevés dans les deux périodes et l’accès à toutes les archives sélectionnées.", "La variazione richiede record in entrambi i periodi e l’accesso a tutti gli archivi selezionati.", "変化を算出するには両期間の記録と全選択アーカイブの読み込みが必要です。"],
    archiveCoverage: ['档案覆盖期间因来源而异，记录数仅反映已存档数据。','Archive coverage varies by source. Counts reflect the records available for each period.','La cobertura varía por fuente. Los recuentos reflejan los registros disponibles.','La couverture varie selon la source. Les totaux reflètent les relevés disponibles.','La copertura varia per fonte. I conteggi riflettono i record disponibili.','アーカイブの収録期間はデータ元により異なります。件数は保存済みデータのみを反映します。'],
    coverageCaveat: ['数据覆盖说明：USGS/APIZERO 始于 2022-08，GDACS 始于 2023-08，且不同来源可能存在采集缺口；记录数变化反映存档覆盖差异，而非灾害实际频率变化。','Coverage caveat: USGS/APIZERO begins 2022-08, GDACS begins 2023-08, and collection gaps may exist; count changes reflect archive coverage rather than disaster frequency.','Nota de cobertura: USGS/APIZERO comienza en 2022-08 y GDACS en 2023-08, con posibles lagunas; los cambios reflejan cobertura de archivo y no frecuencia real.','Avertissement de couverture : USGS/APIZERO débute en 2022-08, GDACS en 2023-08, avec d’éventuelles lacunes ; les écarts reflètent la collecte, non la fréquence réelle.','Nota sulla copertura: USGS/APIZERO inizia nel 2022-08 e GDACS nel 2023-08, con possibili lacune; le variazioni riflettono la copertura d’archivio e non la frequenza reale.','収録範囲の注意：USGS/APIZERO は 2022-08 開始、GDACS は 2023-08 開始で、収集の欠落期間がある場合があります。件数の変化は実際の災害発生頻度ではなく収録状況の差を反映します。'],
    showAllRegions: ["显示所有地区", "Show all regions", "Mostrar todas las regiones", "Afficher toutes les régions", "Mostra tutte le regioni", "すべての地域を表示"],
    allPlaces: ["所有地点", "All places", "Todos los lugares", "Tous les lieux", "Tutte le località", "すべての地域"],
    coverage: ["来源与覆盖", "Sources and coverage", "Fuentes y cobertura", "Sources et couverture", "Fonti e copertura", "データ元と対象範囲"],
    batch: ['查询批次', 'Query period', 'Periodo consultado', 'Période interrogée', 'Periodo interrogato', '取得期間'],
    currentArchive: ['所有月份', 'All months', 'Todos los meses', 'Tous les mois', 'Tutti i mesi', 'すべての月'],
    source: ['档案', 'Archive', 'Archivo', 'Archives', 'Archivio', 'アーカイブ'],
    quake: ['全球地震', 'Global earthquakes', 'Sismos mundiales', 'Séismes mondiaux', 'Terremoti globali', '世界の地震'],
    gdacs: ['全球灾害', 'Global disasters', 'Desastres mundiales', 'Catastrophes mondiales', 'Disastri globali', '世界の災害'],
    china: ['中国预警', 'China warnings', 'Alertas de China', 'Alertes en Chine', 'Allerte in Cina', '中国の警報'],
    ipaws: ['美国天气预警（FEMA 历史档案）', 'U.S. weather alerts (FEMA archive)', 'Alertas de EE. UU. (archivo FEMA)', 'Alertes américaines (archives FEMA)', 'Allerte USA (archivio FEMA)', '米国の気象警報（FEMA 履歴）'],
    ipawsNote: ['FEMA IPAWS 收录的 NWS 实际天气消息子集。按原消息发布时间计数。不同档案的覆盖范围不同。', 'Actual NWS weather messages carried by FEMA IPAWS, counted by issue time. This subset has different coverage from the NWS API archive.', 'Mensajes meteorológicos reales del NWS difundidos por FEMA IPAWS, por fecha de emisión. La cobertura difiere de la del archivo de la API NWS.', 'Messages météo réels du NWS diffusés par FEMA IPAWS, comptés par date d’émission. La couverture diffère de celle des archives de l’API NWS.', 'Messaggi meteo effettivi NWS diffusi da FEMA IPAWS, per data di emissione. La copertura differisce da quella dell’archivio API NWS.', 'FEMA IPAWS が配信した NWS の実気象メッセージの一部を発表時刻で集計したものです。NWS API アーカイブとは収録範囲が異なります。'],
    us: ['美国预警', 'U.S. alerts', 'Alertas de EE. UU.', 'Alertes aux États-Unis', 'Allerte USA', '米国の警報'],
    measure: ['显示', 'Display', 'Mostrar', 'Affichage', 'Visualizza', '表示'],
    count: ['数量', 'Count', 'Cantidad', 'Nombre', 'Conteggio', '件数'],
    percent: ['百分比', 'Percentage', 'Porcentaje', 'Pourcentage', 'Percentuale', '割合'],
    from: ['从', 'From', 'Desde', 'Du', 'Dal', '開始'],
    to: ['至', 'Through', 'Hasta', 'Au', 'Al', '終了'],
    all: ['全部', 'All', 'Todo', 'Tout', 'Tutto', 'すべて'],
    type: ['灾害类型', 'Hazard type', 'Tipo de amenaza', 'Type d’aléa', 'Tipo di pericolo', '災害種別'],
    place: ['国家或地区', 'Country or region', 'País o región', 'Pays ou région', 'Paese o regione', '国・地域'],
    records: ['匹配记录', 'Matching records', 'Registros coincidentes', 'Enregistrements correspondants', 'Record corrispondenti', '一致する記録'],
    raw: ['存档字段', 'Archived fields', 'Campos archivados', 'Champs archivés', 'Campi archiviati', 'アーカイブ項目'],
    basis: ['百分比以匹配记录总数为基数。', 'Percentages use the total number of matching records.', 'El porcentaje se calcula sobre los registros coincidentes.', 'Les pourcentages portent sur les enregistrements correspondants.', 'Le percentuali si riferiscono ai record corrispondenti.', '割合は一致する記録の総数を基準に算出します。'],
    gap: ['仅显示有匹配记录的日期。采集可能有缺口。','Only dates with matching records appear. Collection may have gaps.','Solo se muestran las fechas con registros coincidentes. Puede haber lagunas.','Seules les dates avec des relevés correspondants apparaissent. La collecte peut avoir des lacunes.','Sono mostrate solo le date con record corrispondenti. La raccolta può avere lacune.','一致する記録がある日付のみを表示しています。収集に欠損がある場合があります。'],
    noData: ['没有匹配的存档记录', 'No matching archived records', 'Sin registros coincidentes', 'Aucun enregistrement correspondant', 'Nessun record corrispondente', '一致するアーカイブ記録がありません'],
    invalid: ['结束日期须晚于或等于开始日期', 'End date must be on or after the start date', 'La fecha final debe ser igual o posterior a la inicial', 'La fin doit suivre ou égaler le début', 'La fine deve essere uguale o successiva all’inizio', '終了日は開始日以降にしてください'],
    reset: ['重置筛选', 'Reset filters', 'Restablecer filtros', 'Réinitialiser les filtres', 'Azzera filtri', 'フィルターをリセット'],
    unknown: ['未提供', 'Unspecified', 'Sin especificar', 'Non précisé', 'Non specificato', '未指定'],
    quakeNote: ['地震按发生时间归类。USGS 历史回填为 M2.5+。','Earthquakes are grouped by origin time. USGS backfill covers M2.5 and above.','Sismos agrupados por hora de origen. El histórico USGS usa M2,5 o más.','Séismes regroupés par date d’origine. Le rattrapage USGS couvre M2,5 et plus.','Terremoti raggruppati per ora di origine. Lo storico USGS usa M2,5 e oltre.','地震は発生時刻で分類されます。USGS の履歴補完は M2.5 以上が対象です。'],
    gdacsNote: ['每个 GDACS 事件计一次，按最早存档的开始日期统计。详情含已保存的各期报告。', 'One record per GDACS event, dated by its earliest archived start. Details include the retained episodes.', 'Un registro por evento GDACS, según el primer inicio archivado. El detalle incluye los episodios.', 'Un enregistrement par événement GDACS, selon son premier début archivé. Le détail inclut les épisodes.', 'Un record per evento GDACS, secondo il primo inizio archiviato. Il dettaglio include gli episodi.', 'GDACS イベントごとに1件として最古のアーカイブ開始日で集計します。詳細には保存済みの各報告が含まれます。'],
    chinaNote: ['按首次采集时间统计各城市的预警版本。两次查询之间可能漏报。地图为监测城市中心。', 'Warning versions per monitored city, dated by first observation. Notices between checks can be missed. Map points represent city centers.', 'Versiones por ciudad según la primera observación. Puede haber avisos entre consultas. Los puntos indican centros urbanos.', 'Versions par ville selon la première observation. Des avis peuvent manquer entre deux relevés. Les points indiquent les centres des villes.', 'Versioni per città secondo la prima osservazione. Alcuni avvisi possono sfuggire tra i controlli. I punti indicano i centri urbani.', '監視都市ごとの警報版を初回取得時刻で集計しています。確認間隔の間の通知は記録されない場合があります。地図上の点は都市の中心です。'],
    usNote: ['按发布时间统计实际 NWS 消息，包括更新和撤销。多州消息可出现在多个州。历史来自保存的快照及最近七天接口。', 'Actual NWS messages by issue time, including updates and cancellations. A message can cover several states. History comes from retained snapshots and the seven-day API.', 'Mensajes reales del NWS por emisión, incluidas actualizaciones y cancelaciones. Un aviso puede cubrir varios estados. Fuentes: instantáneas y API de siete días.', 'Messages réels du NWS par date d’émission, mises à jour et annulations incluses. Un avis peut couvrir plusieurs États. Sources : instantanés et API sur sept jours.', 'Messaggi effettivi NWS per emissione, inclusi aggiornamenti e annullamenti. Un avviso può coprire più stati. Fonti: istantanee e API di sette giorni.', '更新・解除を含む NWS の実メッセージを発表時刻で集計しています。複数の州にまたがる場合があります。履歴は保存スナップショットと過去7日APIから構成されます。'],
    archiveRange: ['存档记录日期', 'Archived record dates', 'Fechas archivadas', 'Dates archivées', 'Date archiviate', 'アーカイブ記録日'],
    windows: ['已完成 NWS 查询的时段', 'Completed NWS query windows', 'Intervalos consultados del NWS', 'Périodes interrogées du NWS', 'Intervalli interrogati NWS', '完了した NWS 取得期間'],
    more: ['下一页', 'Next', 'Siguiente', 'Suivant', 'Avanti', '次へ'],
    prev: ['上一页', 'Previous', 'Anterior', 'Précédent', 'Indietro', '前へ']
  };
  function text(key) { return words[key][Math.max(0, ['zh','en','es','fr','it','ja'].indexOf(lang()))]; }
  const archives = ['global', 'quake', 'gdacs', 'china', 'us', 'ipaws'];
  const filenames = { quake: 'global-quakes-history', gdacs: 'gdacs-disaster-history', china: 'china-warning-history', us: 'nws-history/index', ipaws: 'nws-ipaws-history' };
  const sourceNames = { global: 'USGS / APIZERO · GDACS', quake: 'USGS / APIZERO', gdacs: 'GDACS', china: 'WeatherCN', us: 'NWS', ipaws: 'NWS via FEMA IPAWS' };
  const stateArchive = source => source === 'us' || source === 'ipaws';
  const dateKey = time => new Date(time).toISOString().slice(0, 10);
  const geojsonCache = new Map();
  const catalogCache = new Map();
  const landPathsCache = new WeakMap();
  const worldMetaCache = new WeakMap();
  const yieldMain = () => new Promise(resolve => setTimeout(resolve, 0));
  function takePreload(path, signal) {
    const preloads = root.__ndwPreload;
    if (!preloads || !Object.prototype.hasOwnProperty.call(preloads, path)) return null;
    const promise = preloads[path];
    delete preloads[path];
    return promise.then(data => {
      if (signal?.aborted) throw Error('Aborted');
      return data;
    });
  }
  async function json(path, signal) {
    const request = new AbortController();
    const cancel = () => request.abort();
    if (signal?.aborted) cancel();
    signal?.addEventListener('abort',cancel,{once:true});
    const timer = setTimeout(cancel,45000);
    try {
      const response = await fetch(path,{signal:request.signal,priority:'low'});
      if (!response.ok) throw Error('Archive unavailable');
      return await response.json();
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort',cancel);
    }
  }
  async function cachedAsset(path, signal) {
    if (geojsonCache.has(path)) return geojsonCache.get(path);
    const pre = await takePreload(path, signal);
    if (pre) {
      geojsonCache.set(path, pre);
      return pre;
    }
    const data = await json(path, signal);
    geojsonCache.set(path, data);
    return data;
  }
  async function cachedCatalog(kind, signal, fresh) {
    const path = 'public-data/history-catalog/' + kind + '.json';
    if (fresh) {
      catalogCache.delete(kind);
      if (root.__ndwPreload) delete root.__ndwPreload[path];
    } else if (catalogCache.has(kind)) {
      return catalogCache.get(kind);
    }
    const pre = fresh ? null : await takePreload(path, signal);
    const catalog = pre || await json(path, signal);
    if (catalog?.version !== 1 || !Array.isArray(catalog.rows)) throw Error('Invalid archive catalog');
    catalogCache.set(kind, catalog);
    return catalog;
  }
  const archiveFile = (name,signal,version) => json('public-data/' + name + '.json' + (version ? '?v='+version : ''),signal);
  const format = n => n.toLocaleString(lang());
  function point(coords) {
    return Array.isArray(coords) && coords.length >= 2 && coords.slice(0, 2).every(Number.isFinite) &&
      Math.abs(coords[0]) <= 180 && Math.abs(coords[1]) <= 90 ? coords.slice(0, 2) : null;
  }
  const {locationIndex, polygons, placeKey} = root.NDHistoryGeography;
  const levels = ['red','orange','yellow','blue','green','extreme','severe','moderate','minor'];
  function severity(value) {
    const key = String(value || '').toLowerCase();
    return levels.includes(key) ? key : 'unknown';
  }
  // Keep the upstream archives usable if a catalog is missing or a static checkout predates it.
  async function rawCatalog(kind, months, signal) {
    const recent = archiveFile(filenames[kind],signal);
    const older = [];
    const groups = (async () => {
      for (let i=0; i<months.length; i+=8) {
        older.push(...await Promise.all(months.slice(i,i+8).map(m=>archiveFile('global-history/'+kind+'-'+m,signal))));
      }
    })();
    const [data] = await Promise.all([recent,groups]);
    if (kind==='quake') return {rows:data.rows.concat(older.flatMap(shard=>shard.rows))};
    return {features:uniqueReports([...older,data].flatMap(shard=>shard.features))};
  }

  function uniqueReports(features) {
    const reports = new Map();
    for (const f of features) {
      const p = f.properties;
      if (!p?.eventtype || !p.eventid || p.eventid==='0') continue;
      const key = [p.eventtype,p.eventid,String(p.episodeid ?? '')].join(':');
      const prev = reports.get(key);
      if (!prev || root.GdacsStatus.reportTime(p)>=root.GdacsStatus.reportTime(prev.properties)) reports.set(key,f);
    }
    return [...reports.values()];
  }

  function magnitudeBand(magnitude) {
    return !Number.isFinite(magnitude) ? text('unknown') : magnitude < 3 ? 'M < 3' :
      magnitude >= 7 ? 'M ≥ 7' : Math.floor(magnitude) + ' ≤ M < ' + (Math.floor(magnitude) + 1);
  }

  function quakeRecord(row, places, title) {
    const [time,x,y,depth,magnitude,,eventType,id] = row;
    return {time,type:text('earthquake'),magnitude:magnitudeBand(magnitude),severity:'unknown',feed:'quake',places,
      xy:point([x,y]),title,origin:{id,eventType,magnitude,depth}};
  }

  function compactQuakes(data) {
    const locale = Math.max(0,['zh','en','es','fr','it','ja'].indexOf(lang()));
    const places = data.places.map(group=>[...new Set(group.map(label =>
      typeof label === 'string' ? text(label) : (label[locale] ?? label[1] ?? label[0])))]);
    const type = text('earthquake');
    const bands = new Map([null,2,3,4,5,6,7].map(value=>[value,magnitudeBand(value)]));
    const cells = Array.from({length:36*18},(_,i)=>[Math.floor(i/18)*10-175,(i%18)*10-85]);
    const n = data.rows.length;
    const out = new Array(n);
    let time = 0;
    for (let i = 0; i < n; i++) {
      const [delta,cell,band,place,slot] = data.rows[i];
      time += delta;
      out[n - 1 - i] = {time,type,feed:'quake',severity:'unknown',magnitude:bands.get(band),places:places[place],
        xy:cell===null ? null : cells[cell],originSlot:slot};
    }
    return out;
  }

  function compactGdacs(data) {
    const locale = Math.max(0,['zh','en','es','fr','it','ja'].indexOf(lang()));
    const places = data.places.map(group=>[...new Set(group.map(label =>
      typeof label === 'string' ? text(label) : (label[locale] ?? label[1] ?? label[0])))]);
    const noPlace = [text('noPlace')];
    const unknown = text('unknown');
    const types = new Map();
    const files = data.files;
    return data.rows.map(([code,id,level,title,start,coords,,reportMonth,reportIndices,,placeId])=>{
      if (!types.has(code)) types.set(code,root.NDGlobal.typeLabel(code));
      return {time:start===null ? null : Date.parse(start),type:types.get(code),severity:severity(level),
        magnitude:unknown,feed:'gdacs',places:places[placeId] || noPlace,xy:point(coords),title,reportMonth,
        reportKey:code+':'+id,reportFiles:reportIndices.map(i=>files[i])};
    });
  }

  function normalize(key, data, geoIndex) {
    const unknown = text('unknown');
    if (key === 'quake') return root.GdacsStatus.uniqueCatalogRows(data.rows).filter(r => root.GdacsStatus.isEarthquakeType(r[6]))
      .map(r=>quakeRecord(r,geoIndex.places(point([r[1],r[2]])),r[5]));
    if (key === 'gdacs') {
      if (data.version===1) {
        const types = new Map();
        return data.rows.map(([code,id,level,title,start,coords,affected,reportMonth,files])=>{
          if (!types.has(code)) types.set(code,root.NDGlobal.typeLabel(code));
          const xy = point(coords);
          const reported = affected.map(c=>geoIndex.reported(c.countryname,c.iso2));
          return {time:start===null ? null : Date.parse(start),type:types.get(code),severity:severity(level),
            magnitude:unknown,feed:key,places:geoIndex.places(xy,reported),xy,title,reportMonth,
            reportKey:code+':'+id,reportFiles:files.map(i=>data.files[i])};
        });
      }
      const events = new Map(), types = new Map();
      for (const f of data.features) {
        const p = f.properties;
        if (!p?.eventtype || !p.eventid) continue;
        const id = p.eventtype + ':' + p.eventid;
        if (!events.has(id)) events.set(id, []);
        events.get(id).push(f);
      }
      return Array.from(events.values(), episodes => {
        episodes.sort((a,b) => root.GdacsStatus.reportTime(b.properties) - root.GdacsStatus.reportTime(a.properties));
        const f = episodes[0], p = f.properties;
        const starts = episodes.map(e => root.GdacsStatus.time(e.properties.fromdate)).filter(Number.isFinite);
        const countries = episodes.flatMap(({properties:e}) => {
          if (e.affectedcountries?.length) return e.affectedcountries.filter(c=>c.countryname)
            .map(c=>geoIndex.reported(c.countryname,c.iso2));
          return String(e.country || '').split(/[,;]/).map(country=>country.trim()).filter(Boolean)
            .map(country=>geoIndex.reported(country));
        });
        const xy = point(f.geometry?.coordinates);
        if (!types.has(p.eventtype)) types.set(p.eventtype, root.NDGlobal.typeLabel(p.eventtype));
        return {time:starts.length ? Math.min(...starts) : null, type:types.get(p.eventtype),
          severity:severity(p.alertlevel), magnitude:unknown, feed:'gdacs', places:geoIndex.places(xy,countries),
          xy, title:p.name, detail:episodes.map(e => e.properties),
          reportMonth:p.detailMonth, reportKey:p.eventtype+':'+p.eventid};
      });
    }
    if (key === 'china') {
      const cities = __require('cities'), districts = __require('districts'), i18n = __require('i18n');
      const byRoute = new Map();
      for (const province of cities.PROVINCES) for (const city of cities.getCitiesOfProvince(province.name)) {
        if (city.key) byRoute.set('/alerts/v1/' + city.key + '.json', {...city,province:province.name});
      }
      return data.records.map(r => {
        const city = byRoute.get(r.route), geo = city && districts.getCityGeo(city.adcode);
        const a = r.alert, label = a.Description || {};
        return {time:r.firstSeen, type:i18n.disasterName(a.Type || unknown, lang()), severity:severity(a.AlarmLevel), magnitude:unknown, feed:'china', places:[city ? i18n.placeName(city.province, lang()) : text('noPlace')], xy:geo && point([geo.lng, geo.lat]), title:(lang() === 'zh' ? label.Localized : label.English) || label.Localized || a.Type, detail:r};
      });
    }
    return data.map(([id, sent, event, level, states, kind, issuer]) => ({
      time:Date.parse(sent), type:event || unknown, severity:severity(level), magnitude:unknown, feed:key,
      places:states.length ? states : [text('noPlace')], title:[event, level, kind].filter(Boolean).join(' · '), id,
      detail:key === 'ipaws' ? {id,sent,event,severity:level,states,messageType:kind,issuer,archive:sourceNames.ipaws} : undefined
    }));
  }

  function bins(rows, getKeys) {
    const groups = new Map();
    for (const row of rows) for (const k of getKeys(row)) groups.set(k, (groups.get(k) || 0) + 1);
    return groups;
  }
  let chartObserver;
  let removeChartValues;
  let stopArchiveLoad;
  function unmount() {
    chartObserver?.disconnect();
    chartObserver = null;
    removeChartValues?.();
    removeChartValues = null;
    stopArchiveLoad?.();
    stopArchiveLoad = null;
  }

  function mount(host) {
    unmount();
    const observer = root.IntersectionObserver && new root.IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!target.isConnected) observer.unobserve(target);
        else if (isIntersecting) {
          target.classList.replace('hist-chart-pending', 'chart-reveal');
          observer.unobserve(target);
        }
      }
    });
    chartObserver = observer;
    function watchChart(chart) {
      if (!observer || !chart || observer !== chartObserver) return;
      chart.classList.add('hist-chart-pending');
      observer.observe(chart);
    }

    let source = 'global', mode = 'count', rows = [], windows = [], map, page = 0, revision = 0;
    let batch = '', archivedMonths = [], startMonths = [];
    let missingSources = [], dates = [], from = '', to = '', category = '', location = '';
    const labels = key => stateArchive(source) && root.NDLiveBulletins.areas[key] || key;
    const plots = root.NDHistoryPlots;
    const insights = root.NDArchiveInsights;
    let countries, trendMonth = '';
    let archiveTypes = [], archivePlaces = [];
    let initialTypes = new Map(), initialPlaces = new Map(), initialCoverage = new Map(), initialGeoShapes = '';
    let placeAliases;
    let pickerOptions;
    const searchable = typeof root.HTMLDialogElement?.prototype.showModal === 'function';
    const shared = new URLSearchParams(root.location.hash.split('?')[1]);
    const sharedLanguage = shared.get('locale');
    const chartValueSelector = '.hist-plot [data-chart-value]';
    const chartMark = event => event.target.closest(chartValueSelector);
    const { tooltip, hide: hideValue, show: showValue, stop } =
      root.__modules.charts.bindValues(host, chartValueSelector);
    removeChartValues = stop;

    let plotX = 'time', plotY = 'value', plotType = 'line', selection, selectionLabel = '';
    let view = 'overview';
    let compareType = 'line', compareMode = 'count';
    const sides = [{place:'',type:''},{place:'',type:''}];
    const maxPlaces = 4;
    const draft = {from:'',to:''};
    const dimensions = () => ['type','place','feed',...(source === 'quake' ? [] : ['severity']),
      ...(['global','quake'].includes(source) ? ['magnitude'] : [])];
    function plotLabel(axis,key) {
      if (axis === 'axis') return text(key);
      if (axis === 'place') return labels(key);
      if (axis === 'feed') return sourceNames[key];
      if (axis === 'severity') {
        if (key === 'unknown') return text('unknown');
        return ['extreme','severe','moderate','minor'].includes(key) ? root.NDLiveBulletins.severityLabel(key,lang()) : text(key);
      }
      return key;
    }
    function shareView() {
      const params = {source, batch, from, to, view, locale:lang(), categoryFilter:category, location, trendMonth,
        plotX, plotY, plotType, mode, compareMode, compareType};
      sides.forEach(({place,type},i)=>{
        params['place'+i] = place;
        params['type'+i] = type;
      });
      if (selection) params.pick = JSON.stringify(selection);
      insights.copyLink(host.querySelector('.hist-export output'),params);
    }

    function restoreView() {
      if (shared.get('category')!=='analytics' || !shared.has('source')) return;
      const read = key=>shared.get(key) || '';
      const choice = (key,allowed,fallback)=>allowed.includes(read(key)) ? read(key) : fallback;
      const date = key=>/^\d{4}-\d{2}-\d{2}$/.test(read(key)) ? read(key) : '';
      source = choice('source',archives,source);
      if (['gdacs','quake'].includes(source) && /^\d{4}-\d{2}$/.test(read('batch'))) batch = read('batch');
      from = draft.from = date('from');
      to = draft.to = date('to');
      trendMonth = read('trendMonth');
      view = choice('view',['overview','trends','plot','compare'],view);
      plotX = choice('plotX',['time',...dimensions()],plotX);
      plotY = choice('plotY',['value',...dimensions()],plotY);
      plotType = choice('plotType',plots.formats(plotX,plotY),plotType);
      compareType = choice('compareType',['bar','area','line'],compareType);
      compareMode = choice('compareMode',['count','percent'],compareMode);
      mode = choice('mode',['count','percent'],mode);
      if (sharedLanguage && sharedLanguage!==lang()) return;
      category = read('categoryFilter');
      location = read('location');
      for (let i=0;i<maxPlaces && shared.has('place'+i);i++) {
        sides[i] = {place:read('place'+i),type:read('type'+i)};
      }
      if (shared.has('pick')) {
        try {
          const pick = JSON.parse(read('pick'));
          if (['time',...dimensions()].includes(pick.x) && ['value',...dimensions()].includes(pick.y) &&
              typeof pick.a==='string' && typeof pick.b==='string' && [7,10].includes(pick.precision)) {
            selection = pick;
            selectionLabel = [plotLabel(pick.x,pick.a),pick.y==='value'?'':plotLabel(pick.y,pick.b)].filter(Boolean).join(' · ');
          }
        } catch { /* Ignore malformed drill-down data in a shared link. */ }
      }
    }
    restoreView();
    const cachedDays = new Map();
    let loading, detailVersions;
    function cachedFile(file,version) {
      const key = version ? file+'?'+version : file;
      if (!cachedDays.has(key)) cachedDays.set(key,archiveFile(file,undefined,version).catch(err=>{
        cachedDays.delete(key);
        throw err;
      }));
      return cachedDays.get(key);
    }
    function earthquakeDetails(month) {
      return cachedFile('history-catalog/quake-'+month,detailVersions[month]);
    }
    async function exactQuake(row) {
      if (row.origin) return row;
      const month = row.day.slice(0,7);
      const version = detailVersions[month];
      const data = await earthquakeDetails(month);
      const origin = data.rows?.[row.originSlot];
      if (data.version!==version || origin?.[0]!==row.time) throw Error('Earthquake catalog changed');
      return {...quakeRecord(origin,row.places,origin[5]),day:row.day};
    }
    async function exportRecords(button) {
      button.disabled = true;
      button.textContent = root.NDCore.T().loading;
      const records = rows.filter(matches);
      const output = host.querySelector('.hist-export output');
      const months = [...new Set(records.filter(row=>row.feed==='quake' && !row.origin).map(row=>row.day.slice(0,7)))];
      const current = revision;
      try {
        for (let i=0; i<months.length; i+=6) {
          await Promise.all(months.slice(i,i+6).map(earthquakeDetails));
          if (!host.isConnected || current!==revision) return;
        }
        const exact = await Promise.all(records.map(row=>row.feed==='quake' ? exactQuake(row) : row));
        if (!host.isConnected || current!==revision) return;
        insights.csv(exact,labels,sourceNames);
        output.textContent = '';
      } catch { output.textContent = web('dataUnavailable'); }
      finally {
        button.disabled = false;
        button.textContent = insights.t('export');
      }
    }
    async function gdacsReports(row) {
      if (!/^(undated|\d{4}-\d{2})$/.test(row.reportMonth)) throw Error('Invalid report date');
      try {
        const record = (await cachedFile('analysis/reports-'+row.reportMonth))[row.reportKey];
        if (record?.length) return record;
      } catch { /* Branch-based Pages builds serve the original archives directly. */ }
      const data = await Promise.all(row.reportFiles.map(cachedFile));
      return uniqueReports(data.flatMap(shard=>shard.features.filter(({properties:p})=>
        p?.eventtype+':'+p?.eventid===row.reportKey))).map(f=>f.properties)
        .sort((a,b)=>root.GdacsStatus.reportTime(b)-root.GdacsStatus.reportTime(a));
    }
    function options(items, selected, label = k => k) {
      return items.map(k => '<option value="' + esc(k) + '"' + (k === selected ? ' selected' : '') + '>' + esc(label(k)) + '</option>').join('');
    }
    function select(id, title, body) {
      return '<label>' + esc(title) + '<select data-filter="' + id + '">' + body + '</select></label>';
    }
    function choice(id, title, keys, current, label) {
      return select(id, title, '<option value="">' + text('all') + '</option>' + options([...keys].sort(), current, label));
    }
    function controls() {
      return '<div class="hist-controls">' +
        select('source', text('source'), options(archives, source, text)) +
        (archivedMonths.length ? select('batch', text('batch'), '<option value="">' + text('currentArchive') + '</option>' + options(archivedMonths,batch)) : '') +
        choice('type',text('type'), archiveTypes, category) +
        choice('place',text('place'), archivePlaces, location, labels) +
        (selection ? '<button data-hist="clear-plot">' + esc(selectionLabel) + ' ×</button>' : '') +
        '<button type="button" data-hist="reset">' + text('reset') + '</button></div>' +
        '<div class="hist-controls hist-dates">' +
        ['from','to'].map(k=>'<label>' + text(k) + ' (UTC)<input type="date" data-filter="' + k +
          '" value="' + esc(draft[k]) + '"></label>').join('') +
        '<button type="button" data-hist="apply-dates">' + text('applyDates') + '</button>' +
        '<button type="button" data-hist="reset-dates">' + text('resetDates') + '</button></div>';
    }
    function applyDates() {
      for (const input of host.querySelectorAll('input[type="date"][data-filter]')) draft[input.dataset.filter] = input.value;
      ({from,to} = draft);
    }
    function clearDates() {
      draft.from = from = '';
      draft.to = to = '';
    }
    function radioGroup(id,title,items,current,label=text) {
      return '<fieldset class="hist-choice"><legend>' + esc(title) + '</legend><div>' + items.map(key=>
        '<label><input type="radio" name="hist-' + id + '" data-filter="' + id + '" value="' + esc(key) + '"' +
        (key===current ? ' checked' : '') + '><span>' + esc(label(key)) + '</span></label>').join('') + '</div></fieldset>';
    }
    function display(n, total, digits = 2) {
      if (mode !== 'percent') return format(n);
      const share = n / total, minimum = 10 ** (-digits - 2);
      const label = value => value.toLocaleString(lang(), {style:'percent', maximumFractionDigits:digits});
      return share > 0 && share < minimum / 2 ? '<' + label(minimum) : label(share);
    }
    function plotEditor(filtered, valid) {
      const available = dimensions();
      if (!['time',...available].includes(plotX)) plotX = 'type';
      const allowedY = ['value',...available.filter(axis=>axis!==plotX)];
      if (!allowedY.includes(plotY)) plotY = 'value';
      const kinds = plots.formats(plotX,plotY);
      if (!kinds.includes(plotType)) plotType = kinds[0];
      return radioGroup('x',text('axisX'),['time',...available],plotX) +
        radioGroup('y',text('axisY'),allowedY,plotY,k=>k==='value' ? text(mode) : text(k)) +
        radioGroup('chart',text('chart'),kinds,plotType) +
        '<div class="hist-controls hist-builder-actions">' +
        select('mode',text('measure'),options(['count','percent'],mode,text)) + '</div>' +
        (valid ? plots.draw({rows:filtered,x:plotX,y:plotY,kind:plotType,label:plotLabel,
          measure:text(mode),display,word:text}) + (filtered.length ? '<p>' + text('drill') + (mode==='percent' ? ' ' + text('basis') : '') + '</p>' : '') : '');
    }
    function placePicker(i, place, names) {
      const title = text('place') + ' ' + (i + 1);
      if (!searchable) return select('place-'+i,title,'<option value="">' + text('choosePlace') + '</option>' + options(names,place,labels));
      return '<div class="hist-place-field"><span id="place-title-' + i + '">' + esc(title) + '</span>' +
        '<button type="button" class="hist-place-picker" data-filter="place-' + i + '" aria-haspopup="dialog" ' +
        'aria-labelledby="place-title-' + i + ' place-value-' + i + '" value="' + esc(place) + '">' +
        '<span id="place-value-' + i + '">' + esc(place ? labels(place) : text('choosePlace')) + '</span></button></div>';
    }
    function openPlaceList(button,i,names) {
      const dialog = document.createElement('dialog');
      const title = text('place') + ' ' + (i + 1);
      dialog.className = 'hist-place-list';
      dialog.setAttribute('aria-label',title);
      dialog.innerHTML = '<header><strong>' + esc(title) + '</strong><button type="button" aria-label="' +
        text('closePicker') + '">×</button></header><input autofocus type="search" autocomplete="off" aria-label="' +
        text('searchPlace') + '" placeholder="' + text('searchPlace') + '"><div class="hist-place-options"></div>' +
        '<span role="status" hidden>' + text('noPlaceMatch') + '</span>' +
        (button.value ? '<button type="button" class="hist-place-clear">' + text('clearChoice') + '</button>' : '');
      const input = dialog.querySelector('input'), list = dialog.querySelector('.hist-place-options');
      const entries = names.map(place => {
        const item = document.createElement('button');
        item.type = 'button';
        item.value = place;
        item.textContent = labels(place);
        item.setAttribute('aria-pressed', String(place===button.value));
        list.append(item);
        return {item, key:placeKey(labels(place) + ' ' + place + ' ' + (placeAliases?.get(place) || ''))};
      });
      function choose(value) {
        dialog.close();
        if (button.value===value) return;
        sides[i] = {place:value,type:''};
        selection = null;
        page = 0;
        render(button.dataset.filter);
      }
      let visible = entries;
      input.oninput = () => {
        const query = placeKey(input.value);
        visible = entries.filter(({item,key}) => {
          item.hidden = !key.includes(query);
          return !item.hidden;
        });
        dialog.querySelector('[role="status"]').hidden = !!visible.length;
        list.scrollTop = 0;
      };
      dialog.onkeydown = e => {
        if (e.isComposing || !visible.length) return;
        const index = visible.findIndex(row=>row.item===e.target);
        if (e.target!==input && index<0) return;
        if (e.key==='ArrowDown' || e.key==='ArrowUp') {
          e.preventDefault();
          const next = e.key==='ArrowDown' ? Math.min(index+1,visible.length-1) : index<0 ? visible.length-1 : index-1;
          (next<0 ? input : visible[next].item).focus();
        } else if (e.key==='Enter' && e.target===input) {
          e.preventDefault();
          choose(visible[0].item.value);
        }
      };
      dialog.onclick = e => {
        if (e.target===dialog || e.target.closest('header button')) dialog.close();
        else if (e.target.matches('.hist-place-clear, .hist-place-options button')) choose(e.target.value);
      };
      dialog.onclose = () => dialog.remove();
      host.append(dialog);
      dialog.showModal();
      list.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'});
    }
    function compareEditor(valid) {
      const places = [...bins(rows,r=>r.places).keys()].sort((a,b)=>labels(a).localeCompare(labels(b),lang()));
      // Shared links may contain duplicate or outdated place names.
      sides.forEach(({place},i)=>{
        if (place && (!places.includes(place) || sides.findIndex(side=>side.place===place)!==i)) sides[i] = {place:'',type:''};
      });
      const otherPlaces = places.length > sides.filter(side=>side.place).length;
      const canAdd = sides.length < maxPlaces && otherPlaces && sides.every(side=>side.place);
      const columns = sides.map(({place,type},i)=>{
        const names = places.filter(p=>!sides.some((side,j)=>j!==i && side.place===p));
        const hazards = place ? [...bins(rows.filter(r=>r.places.includes(place)),r=>[r.type]).keys()] : [];
        const scope = place && valid ? rows.filter(r=>r.day && dateMatches(r) && r.places.includes(place)) : [];
        return {
          names,place,type,scope,counts:bins(scope,r=>[r.type]),matching: scope.filter(r=>!type || r.type===type),
          header: '<th scope="col"><div class="hist-compare-side">' +
            placePicker(i,place,names) +
            (place ? choice('hazard-'+i,text('type'),hazards,type) : '') +
            (sides.length>2 ? '<button type="button" data-hist="remove-place" value="' + i + '">' + text('removePlace') + '</button>' : '') +
            '</div></th>'
        };
      });
      pickerOptions = columns.map(c=>c.names);
      const showHighlights = columns.filter(c=>c.scope.length).length > 1;
      const comparable = columns.filter(c=>c.place).every((c,_,a)=>c.type===a[0].type);
      const hazardTypes = [...new Set(columns.flatMap(c=>[...c.counts.keys()]))].sort((a,b)=>a.localeCompare(b,lang()));
      const share = (n,total) => compareMode==='percent' ? n/total : n;
      function metric(label, getCount, highlight=true, rowClass='') {
        const counts = columns.map(getCount);
        const sizes = counts.map((n,i)=>n ? share(n,columns[i].scope.length) : null);
        const max = Math.max(0,...sizes.filter(Number.isFinite));
        return '<tr class="' + rowClass + '"><th scope="row">' + esc(label) + '</th>' + counts.map((n,i)=>{
          const marked = showHighlights && highlight && max>0 && sizes[i]===max &&
            sizes.some(v=>v!==null && v<max);
          const value = n ? compareMode==='percent' ?
            sizes[i].toLocaleString(lang(),{style:'percent',maximumFractionDigits:3}) : format(n) : '—';
          return '<td>' + (marked ? '<strong class="hist-compare-highlight">' + esc(value) + '</strong>' :
            rowClass ? '<strong>' + esc(value) + '</strong>' : esc(value)) + '</td>';
        }).join('') + '</tr>';
      }
      const series = columns.filter(c=>c.place).map(c=>({name:[labels(c.place),c.type || text('all')].join(' · '),
        scope:c.scope.length,matching:c.matching}));
      const values = valid && series.length ? metric(text('compareAll'),c=>c.scope.length) +
        metric(text('compareSelection'),c=>c.matching.length,comparable,'hist-compare-selected') +
        hazardTypes.map(type=>metric(type,c=>c.counts.get(type))).join('') : '';
      return '<p>' + text(compareMode==='percent' ? 'compareBasis' : 'compareShared') + '</p>' +
        '<div class="hist-controls hist-builder-actions">' +
        select('compare-mode',text('measure'),options(['count','percent'],compareMode,text)) +
        (canAdd ? '<button type="button" data-hist="add-place">+ ' + text('addPlace') + '</button>' : '') + '</div>' +
        '<div class="hist-compare-table" tabindex="0" role="region" aria-label="' + esc(text('compare')) + '"><table><thead><tr><th scope="col">' +
        text('compareMetric') + '</th>' + columns.map(c=>c.header).join('') + '</tr></thead><tbody>' + values + '</tbody></table></div>' +
        (values ? '<p>' + text('compareHighlight') + '</p>' : '') +
        (valid && series.some(c=>c.matching.length) ? radioGroup('compare-chart',text('chart'),['line','area','bar'],compareType) +
          plots.comparison(series,{kind:compareType,mode:compareMode,word:text,lang:lang()}) : '');
    }
    function navigation() {
      return '<nav class="hist-tabs" aria-label="' + text('analyticsNav') + '">' + [
        ['overview','overview','overview'],['trends','trends','trends'],['plot','charts','chart'],['compare','compare','compare'],
        ['places','place','place'],['records','records','records']
      ].map(([key,label,icon])=>{
        const section = key==='places' || key==='records';
        return '<button type="button" data-hist="' + (section ? 'jump' : 'view') + '" value="' + key +
          '"' + (section ? '' : ' aria-pressed="' + (view===key) + '"') + '>' +
          '<span aria-hidden="true" class="hist-nav-icon hist-icon-' + icon + '"></span>' + (label==='trends' ? insights.t(label) : text(label)) + '</button>';
      }).join('') + '</nav>';
    }
    function overview(filtered, valid) {
      const monthlyRows = !category && !location ? rows : rows.filter(r=>(!category || r.type===category) && (!location || r.places.includes(location)));
      const months = plots.monthlyChange(monthlyRows);
      const scope = [location ? labels(location) : text('allPlaces'),category,text(source)].filter(Boolean).join(' · ');
      const signs = new Intl.NumberFormat(lang(),{signDisplay:'exceptZero'});
      const relative = new Intl.NumberFormat(lang(),{signDisplay:'exceptZero',style:'percent',maximumFractionDigits:1});
      const canCompare = months.change !== null && missingSources.length===0;
      const direction = !canCompare || months.change===0 ? 'even' : months.change>0 ? 'up' : 'down';
      const peak = Math.max(1,months.current.count,months.previous.count);
      const monthCard = (key,period) => '<article><span>' + text(key) + '</span><strong>' +
        (period.count ? format(period.count) : '—') + '</strong><small>' + esc(period.first && period.last ?
          period.first + ' – ' + period.last + ' UTC' : '—') + '</small>' +
        [...period.bySource].sort(([a],[b])=>a.localeCompare(b)).map(([feed,count])=>
          '<small>' + esc(sourceNames[feed] + ' · ' + format(count)) + '</small>').join('') +
        (period.count ? '<span class="hist-month-meter" aria-hidden="true"><i style="width:' +
          (100*period.count/peak) + '%"></i></span>' : '') + '</article>';
      const unfiltered = !from && !to && !category && !selection && !location;
      const kinds = [...(unfiltered && initialTypes.size ? initialTypes : bins(filtered,r=>[r.type]))].sort((a,b)=>b[1]-a[1]).slice(0,8);
      const max = kinds[0]?.[1] || 1;
      const chart = valid ? '<section class="hist-overview-chart"><header><div><h3>' +
        esc(text('count') + ' / ' + text('time')) + '</h3><p>' + esc(scope) + '</p></div></header>' +
        plots.draw({rows:filtered,x:'time',y:'value',kind:'line',label:plotLabel,measure:text('count'),display:n=>format(n),word:text}) +
        '</section>' : '';
      return '<div class="hist-overview"><section class="hist-monthly"><header><div><h3>' + text('monthly') +
        '</h3><p>' + esc(scope) + '</p></div><span class="hist-delta hist-delta-' + direction + '" aria-label="' + text('monthly') + '">' +
        (canCompare ? esc(signs.format(months.change) + ' · ' + relative.format(months.change/months.previous.count)) : '—') +
        '</span></header><div class="hist-month-cards">' + monthCard('monthPrevious',months.previous) +
        monthCard('monthCurrent',months.current) + '</div><p class="hist-caption">' +
        text('monthlyBasis') + (canCompare ? '' : ' ' + text(!missingSources.length && months.current.count &&
          months.previous.count ? 'monthlySources' : 'monthlyUnavailable')) + '</p>' +
        '<p class="hist-coverage-caveat">' + esc(text('coverageCaveat')) + '</p></section>' +
        '<section class="hist-hazard-overview"><header><h3>' + text('type') + '</h3><strong aria-label="' + text('records') + '">' +
        format(filtered.length) + '</strong></header><p class="hist-caption">' + text('filteredHazards') + '</p>' + (kinds.length ? '<div class="hist-bars">' + kinds.map(([type,n])=>
          '<button type="button" data-hist="hazard" value="' + esc(type) + '" aria-pressed="' + (type===category) + '"><span>' + esc(type) + '</span><b>' + format(n) +
          '</b><i aria-hidden="true" style="width:' + (100*n/max) + '%;background:' + plots.color(type,'type') +
          '"></i></button>').join('') + '</div>' : '<p>' + text('noData') + '</p>') + '</section>' + chart + '</div>';
    }
    function analysisPanel(filtered,valid) {
      return '<section class="hist-builder hist-view-' + view + '">' + (view==='overview' ? overview(filtered,valid) :
        view==='trends' ? insights.trends(filtered,{month:trendMonth,labels,sourceNames,text,countries}) :
        view==='plot' ? plotEditor(filtered,valid) : compareEditor(valid)) + '</section>';
    }
    function locationBars(entries,total) {
      const max = Math.max(1,...entries.map(([,n])=>n));
      return '<section><h3>' + text('place') + '</h3><div class="hist-bars">' + entries.map(([key,n]) =>
        '<button type="button" data-hist="place" aria-pressed="' + (key===location) + '" value="' + esc(key) + '"><span>' + esc(labels(key)) + '</span><b>' +
        display(n,total) + '</b><i aria-hidden="true" style="width:' + (100*n/(mode === 'percent' ? total : max)) +
        '%;background:' + plots.color(key,'place') + '"></i></button>').join('') + '</div></section>';
    }
    function geoMap(filtered) {
      if (!map || !filtered.length) return '';
      let shapes = '', viewBox;
      if (stateArchive(source)) {
        const groups = bins(filtered, r => r.places);
        viewBox = map.viewBox.join(' ');
        for (const [code, name] of Object.entries(root.NDLiveBulletins.areas)) {
          if (!map.states[name]) continue;
          const n = groups.get(code);
          shapes += '<path d="' + esc(map.states[name][0]) + '"' + (n ? ' class="hist-state" data-place="' + code + '" style="fill:' + plots.color(code,'place') + ';fill-opacity:' +
            (.35 + .65 * Math.sqrt(n/filtered.length)) + '"' : '') + '><title>' + esc(name + (n ? ' · ' + display(n,filtered.length) : '')) + '</title></path>';
        }
      } else {
        const grid = ['global','quake','gdacs'].includes(source);
        viewBox = source === 'china' ? '70 -56 67 42' : '-180 -85 360 155';
        let circleHtml = '';
        if (filtered === rows && !location && mode === 'count' && initialGeoShapes) {
          circleHtml = initialGeoShapes;
        } else if (grid) {
          const buckets = new Map();
          for (let i = 0; i < filtered.length; i++) {
            const r = filtered[i], xy = r.xy;
            if (!xy) continue;
            const x = Math.min(170, Math.floor(xy[0] / 10) * 10) + 5;
            const y = Math.min(80, Math.floor(xy[1] / 10) * 10) + 5;
            const cellId = ((x + 175) / 10) * 18 + ((y + 85) / 10);
            const place = location && r.places.includes(location) ? location : r.places[0];
            let byPlace = buckets.get(cellId);
            if (!byPlace) buckets.set(cellId, byPlace = new Map());
            byPlace.set(place, (byPlace.get(place) || 0) + 1);
          }
          const parts = [];
          for (const [cellId, byPlace] of buckets) {
            const cx = Math.floor(cellId / 18) * 10 - 175;
            const cy = (cellId % 18) * 10 - 85;
            for (const [place, n] of byPlace) {
              const radius = .8 + Math.sqrt(n / filtered.length) * 6;
              parts.push('<circle data-place="' + esc(place) + '" cx="' + cx + '" cy="' + -cy + '" r="' + radius + '" style="fill:' + plots.color(place,'place') + '"><title>' +
                esc(place + ' · ' + display(n,filtered.length)) + '</title></circle>');
            }
          }
          circleHtml = parts.join('');
          if (filtered === rows && !location && mode === 'count') initialGeoShapes = circleHtml;
        } else {
          const markers = new Map();
          for (let i = 0; i < filtered.length; i++) {
            const r = filtered[i], xy = r.xy;
            if (!xy) continue;
            const x = xy[0], y = xy[1];
            const place = location && r.places.includes(location) ? location : r.places[0];
            const k = x + ',' + y + '|' + place;
            if (!markers.has(k)) markers.set(k,{x,y,place,n:0});
            markers.get(k).n++;
          }
          const parts = [];
          for (const m of markers.values()) {
            const radius = (source === 'china' ? .35 : .8) + Math.sqrt(m.n / filtered.length) * (source === 'china' ? 3 : 6);
            parts.push('<circle data-place="' + esc(m.place) + '" cx="' + m.x + '" cy="' + -m.y + '" r="' + radius + '" style="fill:' + plots.color(m.place,'place') + '"><title>' +
              esc(m.place + ' · ' + display(m.n,filtered.length)) + '</title></circle>');
          }
          circleHtml = parts.join('');
        }
        shapes = map + circleHtml;
      }
      return '<svg class="hist-map" viewBox="' + viewBox + '" role="img" aria-label="' + esc(text('place')) + '">' + shapes + '</svg>';
    }
    function dateMatches(r) {
      return (!from || r.day && r.day >= from) && (!to || r.day && r.day <= to);
    }
    function matchesScope(r) {
      return dateMatches(r) && (!category || category === r.type) &&
        (!selection || (plots.keysFor(r,selection.x,selection.precision).includes(selection.a) &&
          (selection.y === 'value' || plots.keysFor(r,selection.y,selection.precision).includes(selection.b))));
    }
    function matches(r) {
      return matchesScope(r) && (!location || r.places.includes(location));
    }
    function render(focusKey, animate = true) {
      observer?.disconnect();
      const tableScroll = host.querySelector('.hist-compare-table')?.scrollLeft;
      const recordsOpen = host.querySelector('[data-records]')?.open;
      const coverageOpen = host.querySelector('.hist-coverage')?.open;
      const start = from || dates[0], end = to || dates[1];
      const hasScopeFilter = !!(from || to || category || selection);
      const scope = hasScopeFilter ? rows.filter(matchesScope) : rows;
      const filtered = location ? scope.filter(r=>r.places.includes(location)) : scope;
      const number = filtered.length;
      const locationCounts = !hasScopeFilter && initialPlaces.size ? initialPlaces : bins(scope,r=>r.places);
      const listedPlaces = location ? [[location,locationCounts.get(location) || 0]] : [...locationCounts]
        .sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0]));
      function coverage() {
        let feeds = initialCoverage;
        if (!feeds.size && rows.length) {
          feeds = new Map();
          for (const {day,feed} of rows) {
            if (!day) continue;
            const range = feeds.get(feed);
            if (!range) feeds.set(feed,[day,day]);
            else {
              if (day < range[0]) range[0] = day;
              if (day > range[1]) range[1] = day;
            }
          }
        }
        return [...feeds].map(([feed,range])=>'<li>' + esc(sourceNames[feed] + ' · ' +
          range.join(' — ') + ' (UTC)') + '</li>').join('');
      }
      const offset = page * 20;
      const visibleRecords = filtered.slice(offset,offset+20);
      const invalid = start && end && start>end;
      host.innerHTML = '<div class="hist-panel"><header class="hist-heading"><h2>' + text('title') + '</h2></header>' + navigation() +
        '<div class="hist-filter-band">' + controls() + '</div>' +
        (startMonths.length ? '<p class="hist-caption">'+esc(text('archiveRange')+' · '+text('from')+' · '+startMonths.join('  |  '))+'</p>' : '') +
        (missingSources.length ? '<p role="status">' + text('missingArchives') + ' · ' + missingSources.map(k=>text(k)).join(', ') + '</p>' : '') +
        (invalid ? '<p role="status">' + text('invalid') + '</p>' : '') +
        (source === 'ipaws' ? '<p class="hist-caption">' + esc(text('ipawsNote')) + '</p>' :
          view==='overview' ? '' : '<p class="hist-caption">' + esc(text('archiveCoverage')) + '</p>') +
        (sharedLanguage && sharedLanguage!==lang() ? '<p role="status">'+insights.t('language')+' · '+esc(sharedLanguage)+'</p>' : '') +
        analysisPanel(filtered,!invalid) +
        '<div class="hist-controls hist-export"><button type="button" data-hist="share">'+insights.t('share')+'</button>'+
        (number && view!=='compare' ? '<button type="button" data-hist="export">'+insights.t('export')+'</button>' : '')+
        '<button type="button" data-hist="image" hidden>'+insights.t('image')+'</button><output></output></div>'+
        '<details class="hist-coverage"' + (coverageOpen ? ' open' : '') + '><summary>' + text('coverage') + '</summary><p>' + sourceNames[source] + ' · ' + text(source+'Note') + (source === 'ipaws' ?
          ' <a href="https://catalog.data.gov/dataset/ipaws-archived-alerts" target="_blank" rel="noopener noreferrer">FEMA IPAWS ↗</a>' : '') + '</p><p>' + text('archiveRange') + ' (UTC) · ' +
        (dates.length ? dates.join(' — ') : '—') + '</p><ul>' + coverage() + '</ul>' +
        (stateArchive(source) && windows.length ? '<details><summary>' + text('windows') + '</summary>' + windows.map(w=>'<p>' + esc(w.slice(0,2).join(' — ')) + (source === 'ipaws' ? ' · ' + format(w[2]) : '') + '</p>').join('') + '</details>' : '') +
        '<p>' + text('gap') + '</p></details>' +
        '<div class="hist-result-header"><strong aria-live="polite" tabindex="-1">' + text('records') + ' · ' +
        format(number) + '</strong>' +
        '<span class="hist-region-filter">' +
        choice('region-switch',text('place'),archivePlaces,location,labels) +
        (location ? '<button type="button" class="btn btn-outline" data-hist="clear-place">' +
          esc(text('showAllRegions')) + '</button>' : '') + '</span></div>' +
        (invalid ? '' : !number ? (view==='compare' ? '<p>' + text('noData') + '</p>' : '') :
          '<p>' + text('overlap') + (['global','quake','gdacs'].includes(source) ?
            ' <a href="https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-physical-labels/" target="_blank" rel="noopener noreferrer">Natural Earth ↗</a>' : '') + '</p><div class="hist-geo" tabindex="-1">' + geoMap(filtered) +
          locationBars(listedPlaces,scope.length) + '</div>' +
          '<details class="hist-records" data-records' + (recordsOpen ? ' open' : '') + '><summary>' +
          text('records') + ' · ' + format(number) + '</summary>'  + visibleRecords.map((r,i)=>
            '<details data-row="' + i + '"><summary><time>' + esc(r.day || '—') + '</time> <span data-record-title>' + esc(r.title || r.type) + '</span> · ' +
            esc(location ? labels(location) : r.places.map(labels).join(', ')) + '</summary><div class="hist-detail"></div></details>').join('') +
          '<div class="db-pager"><button data-hist="prev"' + (!page ? ' disabled' : '') + '>' + text('prev') + '</button>' +
          (page+1) + ' / ' + Math.ceil(number/20) + '<button data-hist="next"' + (offset+20 >= number ? ' disabled' : '') + '>' + text('more') + '</button></div></details>') + '</div>';
      hideValue();
      host.append(tooltip);
      if (view==='compare') {
        const table = host.querySelector('.hist-compare-table');
        if (tableScroll) table.scrollLeft = tableScroll;
        table.querySelectorAll('.hist-place-picker').forEach((button,i)=>{
          button.onclick = () => openPlaceList(button,i,pickerOptions[i]);
        });
      }
      host.querySelector('[data-hist="image"]').hidden = !host.querySelector('.hist-plot');
      host.querySelectorAll('.hist-plot').forEach(plot=>plot.querySelector('[data-chart-value]')?.setAttribute('tabindex','0'));
      if (animate) host.querySelectorAll('.hist-bars, .hist-map, .hist-plot').forEach(watchChart);
      if (focusKey) {
        const picker = '[data-filter="' + focusKey + '"]';
        (host.querySelector(picker+':checked') || host.querySelector(picker))?.focus({preventScroll:true});
      }
      const recordList = host.querySelector('[data-records]');
      if (recordList) {
        const loadTitles = () => {
          if (!recordList.open) return;
          for (const [i,row] of visibleRecords.entries()) {
            if (row.feed!=='quake' || row.origin) continue;
            exactQuake(row).then(exact=>{
              const title = recordList.querySelector('[data-row="'+i+'"] [data-record-title]');
              if (title && exact.title) title.textContent = exact.title;
            }).catch(()=>{ /* Event type is already displayed if the detail file is unavailable. */ });
          }
        };
        recordList.addEventListener('toggle',loadTitles);
        loadTitles();
      }
      for (const el of host.querySelectorAll('[data-row]')) {
        el.addEventListener('toggle', async () => {
          if (!el.open) return;
          const row = filtered[offset+Number(el.dataset.row)], detail = el.querySelector('.hist-detail');
          try {
            let record = row.detail;
            if (row.feed === 'quake') {
              const exact = await exactQuake(row);
              const {id,eventType,magnitude,depth:depthKm} = exact.origin;
              record = {id,originTime:new Date(row.time).toISOString(),place:exact.title,eventType,magnitude,depthKm,
                longitude:exact.xy?.[0],latitude:exact.xy?.[1]};
            }
            if (row.feed === 'gdacs' && row.reportMonth) {
              detail.textContent = root.NDCore.T().loading;
              record = await gdacsReports(row);
              if (!record.length) throw Error('Missing episode');
            }
            if (row.feed === 'us') {
              record = (await cachedFile('nws-history/'+row.day)).find(r => r.id === row.id);
              if (!record) throw Error('Missing message');
            }
            const summary = row.feed === 'us' ? record.description || record.headline :
              row.feed === 'gdacs' ? record[0]?.description :
              row.feed === 'china' ? record.alert.Area?.[0]?.Text : record.place;
            const fields = document.createElement('details');
            const heading = document.createElement('summary');
            heading.textContent = text('raw');
            const pre = document.createElement('pre');
            pre.textContent = JSON.stringify(record,null,2);
            fields.append(heading,pre);
            detail.replaceChildren();
            if (typeof summary === 'string' && summary) detail.append(document.createTextNode(summary));
            else fields.open = true;
            detail.append(fields);
          } catch { detail.textContent = web('dataUnavailable'); }
        });
      }
    }
    async function load(fresh = false) {
      observer?.disconnect();
      loading?.abort();
      loading = new AbortController();
      const {signal} = loading;
      stopArchiveLoad = () => loading.abort();
      const version = ++revision;
      const key = source;
      rows = []; map = null; windows = []; dates = []; page = 0;
      initialTypes = new Map();
      initialPlaces = new Map();
      initialCoverage = new Map();
      initialGeoShapes = '';
      host.innerHTML = '<div class="hist-panel"><header class="hist-heading"><h2>' + text('title') +
        '</h2></header><div class="hist-controls">' +
        select('source',text('source'),options(archives,key,text)) +
        '</div><p role="status">' + root.NDCore.T().loading + '</p></div>';
      try {
        const sourceKeys = key === 'global' ? ['quake','gdacs'] : [key];
        const worldwide = sourceKeys.some(k=>k==='quake' || k==='gdacs');
        const world = stateArchive(key) ? Promise.resolve(null) : cachedAsset('assets/world-countries.geojson',signal).catch(()=>null);
        let geo, manifest;
        function geography() {
          return geo ||= Promise.all([
            world,
            worldwide ? cachedAsset('assets/database-regions.geojson',signal).catch(()=>null) : null,
            worldwide ? cachedAsset('assets/database-waters.geojson',signal).catch(()=>null) : null
          ]).then(args=>locationIndex(...args,lang(),text));
        }
        const periods = data => (data || []).filter(m=>/^\d{4}-\d{2}$/.test(m)).sort().reverse();
        let covered = [];
        const results = await Promise.allSettled(sourceKeys.map(async kind => {
          let data, months, uncertain;
          if (worldwide && !batch) {
            try {
              const catalog = await cachedCatalog(kind,signal,fresh);
              months = periods(catalog.months);
              return {catalog,kind,months,detailVersions:catalog.detailVersions,compact:true};
            } catch {
              if (signal.aborted) throw Error('Aborted');
            }
          }
          if (worldwide) {
            manifest ||= archiveFile('global-history/index',signal).catch(()=>null);
            const index = await manifest;
            months = periods(index?.[kind]);
            uncertain = !index;
          }
          const path = batch ? 'global-history/' + kind + '-' + batch : filenames[kind];
          data = worldwide && !batch && months.length ? await rawCatalog(kind, months, signal) : await archiveFile(path,signal);
          if (signal.aborted) throw Error('Aborted');
          if (kind === 'ipaws') {
            covered = data.windows;
            data = data.records;
          } else if (kind === 'us') {
            covered = data.windows;
            const shards = await Promise.all(Object.keys(data.months).sort().map(m => archiveFile('nws-history/'+m,signal)));
            data = shards.flatMap(shard => Object.values(shard).flat());
          }
          let records = normalize(kind,data,await geography());
          if (!batch && kind==='gdacs' && months.length) {
            const first = Date.parse(months.at(-1)+'-01');
            records = records.filter(r=>r.time===null || r.time>=first);
          }
          return {records,months,uncertain};
        }));
        if (!host.isConnected || version !== revision) return;
        missingSources = sourceKeys.filter((_,i)=>results[i].status==='rejected' || results[i].value.uncertain);
        if (results.every(result=>result.status==='rejected')) throw Error('Archive unavailable');
        const geometry = await world;
        if (!host.isConnected || version !== revision || signal.aborted) return;
        let worldIndex = null;
        if (worldwide && geometry) {
          let byLang = worldMetaCache.get(geometry);
          if (!byLang) worldMetaCache.set(geometry, byLang = new Map());
          worldIndex = byLang.get(lang());
          if (!worldIndex) byLang.set(lang(), worldIndex = locationIndex(geometry,null,null,lang(),text));
        }
        placeAliases = worldIndex?.aliases;
        countries = worldIndex?.countries;
        archivedMonths = ['gdacs','quake'].includes(key) ? results[0].value.months : [];
        startMonths = worldwide && !batch ? sourceKeys.flatMap((kind,i)=>{
          const first = results[i].value?.months?.at(-1);
          return first ? [sourceNames[kind]+' · '+first] : [];
        }) : [];
        await yieldMain();
        if (!host.isConnected || version !== revision || signal.aborted) return;
        map = geometry ? landPaths(geometry) : null;
        detailVersions = results.find(result=>result.value?.detailVersions)?.value.detailVersions;
        const decoded = [];
        for (const result of results) {
          if (result.status !== 'fulfilled') continue;
          const v = result.value;
          if (!v.compact) {
            decoded.push(v.records);
          } else if (v.kind === 'quake') {
            decoded.push(compactQuakes(v.catalog));
          } else {
            const hasPlaces = Array.isArray(v.catalog.places) &&
              (!v.catalog.rows.length || Number.isInteger(v.catalog.rows[0]?.[10]));
            decoded.push(hasPlaces ? compactGdacs(v.catalog) : normalize(v.kind,v.catalog,await geography()));
          }
          if (!host.isConnected || version !== revision || signal.aborted) return;
          if (decoded.at(-1)?.length > 20000) {
            await yieldMain();
            if (!host.isConnected || version !== revision || signal.aborted) return;
          }
        }
        for (const sub of decoded) {
          let desc = true;
          for (let i = 1; i < sub.length; i++) {
            if ((sub[i].time || 0) > (sub[i - 1].time || 0)) { desc = false; break; }
          }
          if (!desc) sub.sort((a,b)=> (b.time || 0)-(a.time || 0));
        }
        if (decoded.length === 0) {
          rows = [];
        } else if (decoded.length === 1) {
          rows = decoded[0];
        } else if (decoded.length === 2) {
          const [a, b] = decoded, m = a.length, k = b.length;
          rows = new Array(m + k);
          let i = 0, j = 0, p = 0;
          while (i < m && j < k) rows[p++] = (a[i].time || 0) >= (b[j].time || 0) ? a[i++] : b[j++];
          while (i < m) rows[p++] = a[i++];
          while (j < k) rows[p++] = b[j++];
        } else {
          rows = decoded.flat().sort((a,b)=> (b.time || 0)-(a.time || 0));
        }
        if (rows.length > 20000) {
          await yieldMain();
          if (!host.isConnected || version !== revision || signal.aborted) return;
        }
        const dayNames = new Map();
        let first = '', last = '';
        for (let i = 0; i < rows.length; i++) {
          if (i && i % 40000 === 0) {
            await yieldMain();
            if (!host.isConnected || version !== revision || signal.aborted) return;
          }
          const row = rows[i];
          initialTypes.set(row.type, (initialTypes.get(row.type) || 0) + 1);
          const rowPlaces = row.places;
          for (let j = 0; j < rowPlaces.length; j++) {
            const p = rowPlaces[j];
            initialPlaces.set(p, (initialPlaces.get(p) || 0) + 1);
          }
          row.day = '';
          if (!Number.isFinite(row.time)) continue;
          const day = Math.floor(row.time/86400000);
          let dayStr = dayNames.get(day);
          if (!dayStr) dayNames.set(day, dayStr = dateKey(row.time));
          row.day = dayStr;
          if (!last || dayStr > last) last = dayStr;
          if (!first || dayStr < first) first = dayStr;
          const cov = initialCoverage.get(row.feed);
          if (!cov) initialCoverage.set(row.feed, [dayStr, dayStr]);
          else {
            if (dayStr < cov[0]) cov[0] = dayStr;
            if (dayStr > cov[1]) cov[1] = dayStr;
          }
        }
        archiveTypes = [...initialTypes.keys()];
        archivePlaces = [...initialPlaces.keys()];
        dates = first ? [first,last] : [];
        windows = covered || [];
        if (rows.length > 20000) {
          await yieldMain();
          if (!host.isConnected || version !== revision || signal.aborted) return;
        }
        render();
      } catch {
        if (host.isConnected && version === revision) host.innerHTML = '<p>' + web('dataUnavailable') + '</p>' + select('source',text('source'),options(archives,source,text)) + (batch ? ' <button data-hist="regular">' + text('currentArchive') + '</button>' : '') + ' <button data-hist="retry">↻</button>';
        return;
      }
      if (!stateArchive(key)) return;
      try {
        const geometry = await cachedAsset('assets/us-states-map.json',signal);
        if (!host.isConnected || version !== revision) return;
        map = geometry;
        // Only insert the map; a delayed asset must preserve filters, focus, and open records.
        const picker = host.querySelector('[data-filter="place"]');
        if (picker && host.querySelector('.hist-geo')) {
          const subset = rows.filter(matches);
          host.querySelector('.hist-geo').insertAdjacentHTML('afterbegin',geoMap(subset));
          watchChart(host.querySelector('.hist-map'));
        }
      } catch { /* The location list also works without map geometry. */ }
    }
    function trackDate(input) {
      const key = input.dataset.filter;
      if (key!=='from' && key!=='to') return false;
      // Safari can commit a date as the Reset button receives focus. Keep the
      // controls mounted through that input/change pair so the click is delivered.
      draft[key] = input.value;
      return true;
    }
    host.oninput = e => { trackDate(e.target); };
    host.onchange = e => {
      const key = e.target.dataset.filter, val = e.target.value;
      if (!key || trackDate(e.target)) return;
      page = 0;
      if (key==='source' || key==='batch') {
        if (key==='source') { source = val; batch = ''; }
        else batch = val;
        category = location = '';
        selection = null;
        sides.splice(0,sides.length,{place:'',type:''},{place:'',type:''});
        load();
        return;
      }
      if (key==='trend-month') {
        trendMonth = val;
        render(key);
        return;
      }
      if (key==='x') plotX = val;
      if (key==='y') plotY = val;
      if (key==='chart') plotType = val;
      if (key==='mode') mode = val;
      if (key==='type') category = val;
      if (key==='region-switch' || key==='place') {
        location = val;
        render(key);
        return;
      }
      if (key==='compare-chart') compareType = val;
      if (key==='compare-mode') compareMode = val;
      if (key.startsWith('place-')) {
        const side = sides[Number(key.slice(-1))];
        side.place = val;
        side.type = '';
      }
      if (key.startsWith('hazard-')) sides[Number(key.slice(-1))].type = val;
      selection = null;
      render(key);
    };
    host.onclick = e => {
      const point = chartMark(e);
      if (point) { showValue(point); return; }
      const mark = e.target.closest('[data-plot-pick]');
      if (mark) {
        const {x,a,y,b,precision} = JSON.parse(mark.dataset.plotPick);
        selection = {x,a,y,b,precision};
        selectionLabel = [plotLabel(x,a),y === 'value' ? '' : plotLabel(y,b)].filter(Boolean).join(' · ');
        page = 0;
        render();
        host.querySelector('.hist-plot-scroll')?.focus({preventScroll:true});
        return;
      }
      const el = e.target.closest('[data-hist],[data-place]');
      if (!el) return;
      const action = el.dataset.hist || 'place', value = el.dataset.place || el.value;
      if (action==='share') { shareView(); return; }
      if (action==='export') { exportRecords(el); return; }
      if (action==='image') {
        const svg = host.querySelector('.hist-plot');
        if (svg) insights.image(svg,['GeoWarning',sourceNames[source],svg.getAttribute('aria-label')].join(' · '));
        return;
      }
      if (action==='day') {
        from = to = draft.from = draft.to = value;
        page = 0;
        render();
        const records = host.querySelector('[data-records]');
        if (records) {
          records.open = true;
          records.querySelector('summary').focus();
        }
        return;
      }
      if (action==='jump') {
        const target = host.querySelector(value==='places' ? '.hist-geo' : '[data-records] > summary');
        if (target) { target.focus({preventScroll:true}); target.scrollIntoView({block:'start'}); }
        else host.querySelector('[aria-live]')?.scrollIntoView({block:'center'});
        return;
      }
      if (action === 'regular') { batch = ''; load(); return; }
      if (action === 'retry') { load(true); return; }
      if (action === 'prev') page--;
      else if (action === 'next') page++;
      else page = 0;

      if (action==='view') view = value;
      if (action==='apply-dates') applyDates();
      if (action==='add-place' && sides.length < maxPlaces) sides.push({place:'',type:''});
      if (action==='remove-place' && sides.length > 2) sides.splice(Number(value),1);
      if (action==='reset-dates' || action==='reset') clearDates();
      const clearPlace = action==='clear-place' || (action==='place' && location===value);
      if (clearPlace) location = '';
      else if (action==='place') location = value;
      if (action==='hazard') category = category===value ? '' : value;
      if (action==='reset') {
        category = location = '';
        if (view==='compare') sides.splice(0,sides.length,{place:'',type:''},{place:'',type:''});
      }
      if (!clearPlace && ['clear-plot','apply-dates','reset-dates','reset','hazard'].includes(action)) selection = null;
      render(action==='add-place' ? 'place-'+(sides.length-1) : action==='hazard' ? 'type' : undefined, action!=='prev' && action!=='next');
      if (clearPlace) (host.querySelector('.hist-geo') || host.querySelector('.hist-result-header strong'))?.focus({preventScroll:true});
      else if (action==='place') host.querySelector('[data-hist="clear-place"]')?.focus({preventScroll:true});
      else if (action==='prev' || action==='next') host.querySelector('[data-records] > summary')?.focus();
      else {
        const button = '[data-hist="' + action + '"]' + (action==='view' ? '[value="' + value + '"]' : '');
        host.querySelector(button)?.focus({preventScroll:true});
      }
    };
    load();
  }
  function landPaths(data) {
    if (landPathsCache.has(data)) return landPathsCache.get(data);
    const paths = data.features.map(f => {
      const d = polygons(f).flatMap(p => p.map(r => r.map(([x,y],i)=>(i?'L':'M')+Number(x)+','+(-Number(y))).join('')+'Z')).join('');
      return '<path d="' + d + '"/>';
    }).join('');
    landPathsCache.set(data, paths);
    return paths;
  }
  root.NDDatabaseHistory = {mount, unmount, title:() => text('title')};
})(window);
