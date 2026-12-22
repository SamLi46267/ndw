/* Shared refresh feedback, map lists, and map controls. */
(function (root) {
  'use strict';
  const copy = {
    mapBreakdown: [
      '全美通告分布 · 州及华盛顿特区 {states} · 仅属地 {territories} · 无匹配代码 {other}',
      'National coverage · States and D.C. {states} · Territories only {territories} · No matching code {other}',
      'Cobertura nacional · Estados y D. C. {states} · Solo territorios {territories} · Sin código coincidente {other}',
      'Couverture nationale · États et D.C. {states} · Territoires seuls {territories} · Code non reconnu {other}',
      'Copertura nazionale · Stati e D.C. {states} · Solo territori {territories} · Nessun codice corrispondente {other}',
      '全米対象 · 州およびD.C. {states} · 準州のみ {territories} · 未一致コード {other}'
    ],
    confirmedCities: ['状态已确认', 'Cities confirmed', 'Ciudades confirmadas', 'Villes confirmées', 'Città confermate', '確認済み都市'],
    mapSymbols: [
      '数字表示附近的报告数，点按可查看每条报告。彩色外圈表示地震震级或来源给出的预警等级。虚线表示上次报告的数据。',
      'Numbers group nearby reports. Select a group to see each report. Colored rings show earthquake magnitude or a published alert level. Dashed rings mark older data.',
      'Los números agrupan informes cercanos. Selecciona un grupo para verlos. El borde de color indica la magnitud del sismo o el nivel de alerta publicado. Las líneas discontinuas indican datos anteriores.',
      'Les nombres regroupent les signalements proches. Sélectionnez un groupe pour les consulter. La couleur du contour indique la magnitude ou le niveau d’alerte publié. Les pointillés signalent des données antérieures.',
      'I numeri raggruppano le segnalazioni vicine. Seleziona un gruppo per consultarle. Il bordo colorato indica la magnitudo o il livello di allerta pubblicato. I bordi tratteggiati indicano dati precedenti.',
      '数字は付近の報告件数を表します。タップすると各報告を確認できます。色付きの輪はマグニチュードまたは警報レベル、破線は前回報告データを示します。'
    ],
    checked: ['上次检查', 'Last checked', 'Última comprobación', 'Dernière vérification', 'Ultimo controllo', '最終確認'],
    reported: ['最新报告', 'Latest report', 'Último informe', 'Dernier signalement', 'Ultima segnalazione', '最新報告'],
    observed: ['观察到变更', 'Change observed', 'Cambio observado', 'Changement observé', 'Cambiamento osservato', '変更を検出'],
    updated: ['来源更新时间', 'Source updated', 'Actualización de la fuente', 'Mise à jour de la source', 'Aggiornamento della fonte', '出典更新時刻'],
    attempt: ['本次检查', 'Refresh attempted', 'Actualización solicitada', 'Actualisation tentée', 'Aggiornamento tentato', '更新確認'],
    checking: ['正在检查…', 'Checking…', 'Comprobando…', 'Vérification…', 'Controllo…', '確認中…'],
    newAlerts: ['{n} 条新记录', 'New records: {n}', 'Nuevos registros: {n}', 'Nouveaux signalements : {n}', 'Nuove segnalazioni: {n}', '新規 {n} 件'],
    loaded: ['已加载记录', 'Records loaded', 'Registros cargados', 'Signalements chargés', 'Segnalazioni caricate', '読み込み済み記録'],
    changed: ['记录已变化', 'Records changed', 'Registros modificados', 'Signalements modifiés', 'Segnalazioni modificate', '記録に更新あり'],
    unchanged: ['已检查 · 记录无变化', 'Checked · records unchanged', 'Comprobado · sin cambios', 'Vérifié · aucun changement', 'Controllato · nessuna modifica', '確認済み・変更なし'],
    fallback: ['实时来源不可用 · 使用最近发布或已知数据', 'Live source unavailable · showing published or last known data', 'Fuente en directo no disponible · se muestran los últimos datos', 'Source en direct indisponible · dernières données affichées', 'Fonte in tempo reale non disponibile · ultimi dati visualizzati', 'ライブ取得不可・公開済みまたは直近データを表示'],
    unavailable: ['暂不可用', 'Unavailable', 'No disponible', 'Indisponible', 'Non disponibile', '利用不可'],
    controls: ['地图操作', 'Control map', 'Controlar mapa', 'Contrôler la carte', 'Controlla la mappa', '地図を操作'],
    release: ['退出地图操作', 'Release map', 'Soltar mapa', 'Libérer la carte', 'Rilascia la mappa', '操作を終了'],
    activateHint: ['点击或轻触地图后可操作。点击地图外部或按 Esc 退出。', 'Click or tap the map to control it. Click outside it or press Escape to return to the page.', 'Pulsa el mapa para controlarlo. Pulsa fuera o presiona Escape para volver a la página.', 'Cliquez ou touchez la carte pour la contrôler. Cliquez en dehors ou appuyez sur Échap pour revenir à la page.', 'Tocca o fai clic sulla mappa per controllarla. Tocca fuori o premi Esc per tornare alla pagina.', '地図をクリックまたはタップして操作します。外側をクリックするか Esc で戻ります。'],
    tapReleaseHint: ['点击或轻触地图进入或退出操作。拖动或双指缩放时保持操作状态。', 'Click or tap the map to take or release control. Dragging and pinching keep control active.', 'Pulsa el mapa para tomar o soltar el control. Arrastrar o pellizcar mantiene el control activo.', 'Cliquez ou touchez la carte pour prendre ou libérer le contrôle. Le déplacement et le pincement maintiennent le contrôle actif.', 'Tocca la mappa per attivare o rilasciare il controllo. Trascinare o pizzicare mantiene il controllo attivo.', '地図をタップして操作の開始／終了を切り替えます。ドラッグ・ピンチ中は操作が維持されます。'],
    inView: ['地图范围内的预警', 'Alerts in this map view', 'Alertas en esta vista', 'Alertes dans cette vue', 'Avvisi in questa vista', '表示範囲内の警報'],
    emptyView: ['当前地图范围内无可列出的记录', 'No alert records to show in this view', 'No hay registros en esta vista', 'Aucun signalement à afficher dans cette vue', 'Nessuna segnalazione in questa vista', 'この表示範囲に表示できる記録はありません']
  };
  function t(key, lang) {
    return copy[key][Math.max(0, ['zh', 'en', 'es', 'fr', 'it', 'ja'].indexOf(lang))];
  }

  function compare(before, after) {
    const old = new Map(before.map(row => [row.id, row.revision]));
    const current = new Map(after.map(row => [row.id, row.revision]));
    let added = 0;
    let changed = old.size !== current.size;
    current.forEach((revision, id) => {
      if (!old.has(id)) added++;
      if (!old.has(id) || old.get(id) !== revision) changed = true;
    });
    return { added, changed };
  }

  function feedback(lang, before, after) {
    if (!before) return t('loaded', lang);
    const { added, changed } = compare(before, after);
    return added ? t('newAlerts', lang).replace('{n}', added) : t(changed ? 'changed' : 'unchanged', lang);
  }

  function inView(node, viewport) {
    if (!node) return false;
    const box = node.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && box.right > viewport.left &&
      box.left < viewport.right && box.bottom > viewport.top && box.top < viewport.bottom;
  }

  function mapList(lang, title) {
    return '<details class="map-alert-sheet"><summary>' + (title || t('inView', lang)) +
      ' <span data-map-count></span></summary><div class="map-alert-rows"></div></details>';
  }

  function mountMapList(sheet, viewport, getRows, lang) {
    if (!sheet || !viewport) return () => {};
    const list = sheet.querySelector('.map-alert-rows');
    const count = sheet.querySelector('[data-map-count]');
    let html = '';
    let frame;
    let disposed = false;
    function render() {
      frame = null;
      if (!sheet.isConnected) return;
      const rows = getRows(viewport.getBoundingClientRect());
      const value = rows ? String(rows.length) : '—';
      if (count.textContent !== value) count.textContent = value;
      if (!sheet.open) return;
      const next = rows?.map(row => row.html).join('') || '<p>' + t(rows ? 'emptyView' : 'unavailable', lang) + '</p>';
      if (next === html) return;
      const focused = list.contains(document.activeElement) && document.activeElement.dataset.mapRow;
      html = next;
      list.innerHTML = html;
      if (focused) list.querySelector('[data-map-row="' + CSS.escape(focused) + '"]')?.focus({ preventScroll: true });
    }
    function update() {
      if (!disposed && frame == null) frame = requestAnimationFrame(render);
    }
    viewport.addEventListener('scroll', update, { passive: true });
    sheet.addEventListener('toggle', update);
    const observer = root.ResizeObserver ? new ResizeObserver(update) : null;
    if (observer) observer.observe(viewport);
    else root.addEventListener('resize', update);
    update.dispose = function () {
      if (disposed) return;
      disposed = true;
      if (frame != null) cancelAnimationFrame(frame);
      viewport.removeEventListener('scroll', update);
      sheet.removeEventListener('toggle', update);
      if (observer) observer.disconnect();
      else root.removeEventListener('resize', update);
    };
    update();
    return update;
  }

  function centerInScroll(node, viewport) {
    if (!node || !viewport) return;
    const target = node.getBoundingClientRect();
    const view = viewport.getBoundingClientRect();
    viewport.scrollBy({
      left: (target.left + target.right - view.left - view.right) / 2,
      top: (target.top + target.bottom - view.top - view.bottom) / 2,
      behavior: 'instant'
    });
  }

  let activeMap;

  function mapControlButton(id, lang) {
    return '<button type="button" class="btn btn-outline map-control-toggle" aria-controls="' + id +
      '" data-map-toggle="' + lang + '">' +
      t('controls', lang) + '</button>';
  }

  function setMapActive(map, active) {
    map.toggleAttribute('data-map-active', active);
    const button = document.querySelector('[data-map-toggle][aria-controls="' + map.id + '"]');
    if (button) {
      button.classList.toggle('is-active', active);
      button.textContent = t(active ? 'release' : 'controls', button.dataset.mapToggle);
    }
  }

  function releaseMapControls() {
    if (!activeMap) return;
    setMapActive(activeMap, false);
    activeMap = null;
  }

  function activateMapControls(map) {
    if (activeMap === map) return;
    releaseMapControls();
    activeMap = map;
    setMapActive(map, true);
  }

  function restoreMapControls(map) {
    if (activeMap && !activeMap.isConnected && activeMap.id === map.id) {
      activeMap = map;
      setMapActive(map, true);
    }
  }

  function mapForEvent(event) {
    const button = event.target.closest('[data-map-toggle]');
    return button ? document.getElementById(button.getAttribute('aria-controls')) : event.target.closest('[data-map-control]');
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', event => {
      if (activeMap && mapForEvent(event) !== activeMap) releaseMapControls();
    }, true);
    document.addEventListener('click', event => {
      if (event.target.closest('[data-map-custom-gestures]')) return;
      if (!event.target.closest('[data-map-surface], [data-map-toggle], [data-map-engage]')) return;
      const map = mapForEvent(event);
      if (!map) return;
      if (event.target.closest('[data-map-toggle]') && activeMap === map) releaseMapControls();
      else activateMapControls(map);
    }, true);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') releaseMapControls();
    });
  }

  const api = { t, compare, feedback, inView, mapList, mountMapList, centerInScroll, mapControlButton, activateMapControls, restoreMapControls, releaseMapControls };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDAlertTools = api;
})(typeof window === 'object' ? window : globalThis);
