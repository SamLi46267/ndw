/* Compare only identifiable reports. Missing fields carry no evidence of change. */
(function (root) {
  'use strict';

  const labels = {
    changes: ['预警更新', 'What changed', 'Qué cambió', 'Ce qui a changé', 'Che cosa è cambiato', '更新内容'],
    raised: ['级别升高', 'Severity increased', 'Aumentó la gravedad', 'Gravité accrue', 'Gravità aumentata', 'レベル引き上げ'],
    lowered: ['级别降低', 'Severity decreased', 'Disminuyó la gravedad', 'Gravité réduite', 'Gravità diminuita', 'レベル引き下げ'],
    expanded: ['范围扩大', 'Area expanded', 'Se amplió el área', 'Zone élargie', 'Area estesa', '対象範囲拡大'],
    areaChanged: ['范围变更', 'Area changed', 'Cambió el área', 'Zone modifiée', 'Area modificata', '対象範囲変更'],
    extended: ['有效期延长', 'Expiry extended', 'Se amplió la vigencia', 'Validité prolongée', 'Scadenza posticipata', '有効期限延長'],
    shortened: ['有效期缩短', 'Expiry shortened', 'Se acortó la vigencia', 'Validité raccourcie', 'Scadenza anticipata', '有効期限短縮'],
    periodChanged: ['报告时段变更', 'Reported period changed', 'Cambió el período informado', 'Période signalée modifiée', 'Periodo segnalato modificato', '報告期間変更'],
    cancelled: ['已取消', 'Canceled', 'Cancelado', 'Annulé', 'Annullato', '解除・取り消し'],
    cancellations: ['近期取消的预警', 'Recent cancellations', 'Cancelaciones recientes', 'Annulations récentes', 'Annullamenti recenti', '最近の解除情報'],
    revised: ['发布方已更新', 'Updated by issuer', 'Actualizado por el emisor', 'Mis à jour par l’émetteur', 'Aggiornato dall’ente', '発表元により更新'],
    instructions: ['发布方指引', 'Instructions from the issuing agency', 'Indicaciones del organismo emisor', 'Consignes de l’organisme émetteur', 'Istruzioni dell’ente emittente', '発表機関からの指示'],
    guidance: ['一般防护建议', 'General safety guidance', 'Consejos generales de seguridad', 'Conseils généraux de sécurité', 'Consigli generali di sicurezza', '一般的な安全行動'],
    starts: ['生效时间', 'Effective from', 'Vigente desde', 'En vigueur à partir de', 'In vigore da', '発効時刻'],
    expires: ['失效时间', 'Expires', 'Vence', 'Expire', 'Scade', '失効時刻'],
    area: ['影响区域', 'Affected area', 'Zona afectada', 'Zone touchée', 'Area interessata', '影響地域']
  };
  const languages = ['zh', 'en', 'es', 'fr', 'it', 'ja'];

  function text(key, lang) {
    return labels[key][Math.max(0, languages.indexOf(lang))];
  }

  function compare(previous, current, options = {}) {
    if (current.cancelled) return ['cancelled'];
    if (!previous || previous.cancelled) return current.revised ? ['revised'] : [];
    const changes = [];
    if (previous.rank > 0 && current.rank > 0 && previous.rank !== current.rank) {
      changes.push(current.rank > previous.rank ? 'raised' : 'lowered');
    }
    if (previous.areas?.length && current.areas?.length) {
      const before = new Set(previous.areas), after = new Set(current.areas);
      if (before.size !== after.size || [...before].some(area => !after.has(area))) {
        changes.push(options.expansion && after.size > before.size && [...before].every(area => after.has(area)) ?
          'expanded' : 'areaChanged');
      }
    }
    const endChanged = Number.isFinite(previous.end) && Number.isFinite(current.end) && previous.end !== current.end;
    if (options.reportPeriod) {
      const startChanged = Number.isFinite(previous.start) && Number.isFinite(current.start) && previous.start !== current.start;
      if (startChanged || endChanged) changes.push('periodChanged');
    } else if (endChanged) {
      changes.push(current.end > previous.end ? 'extended' : 'shortened');
    }
    return changes.length || !current.revised ? changes : ['revised'];
  }

  function html(changes, lang) {
    if (!changes?.length) return '';
    return '<div class="alert-changes"><strong>' + text('changes', lang) + '</strong><ul>' +
      changes.map(change => '<li data-alert-change="' + change + '">' + text(change, lang) + '</li>').join('') + '</ul></div>';
  }

  function reportedArea(value) {
    const area = typeof value === 'string' && value.trim().replace(/\s+/g, ' ').toLowerCase();
    return area ? [area] : [];
  }

  // Index the archive only when a GDACS report is opened.
  const archiveMaxAge = 3 * 60000;
  const gdacsLive = new Map();
  let gdacsArchive;
  let gdacsArchiveAt = 0;

  function gdacsKey(report) {
    return report.eventtype + ':' + report.eventid;
  }

  function indexGdacs(data) {
    const index = new Map();
    for (const feature of data.features || []) {
      const report = feature?.properties;
      if (!report || !report.eventtype || !report.eventid) continue;
      const key = gdacsKey(report);
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(report);
    }
    return index;
  }

  function refreshGdacsArchive() {
    gdacsArchiveAt = 0;
  }

  function rememberGdacs(data) {
    if (!Array.isArray(data?.features)) return;
    gdacsArchiveAt = Date.now();
    gdacsArchive = Promise.resolve(indexGdacs(data));
  }

  function rememberGdacsLive(data) {
    for (const [key, reports] of indexGdacs(data)) {
      const recent = new Map((gdacsLive.get(key) || []).map(report => [Number(report.episodeid), report]));
      for (const report of reports) {
        const episode = Number(report.episodeid);
        if (Number.isInteger(episode) && episode > 0) recent.set(episode, report);
      }
      gdacsLive.delete(key);
      gdacsLive.set(key, Array.from(recent.values()).sort((a, b) => Number(b.episodeid) - Number(a.episodeid)).slice(0, 2));
    }
    while (gdacsLive.size > 300) gdacsLive.delete(gdacsLive.keys().next().value);
  }

  function gdacsIndex() {
    if (!gdacsArchive || Date.now() - gdacsArchiveAt >= archiveMaxAge) {
      const previous = gdacsArchive;
      gdacsArchiveAt = Date.now();
      gdacsArchive = fetch('public-data/gdacs-disaster-history.json', { cache: 'no-cache', signal: AbortSignal.timeout(12000) })
        .then(response => {
          if (!response.ok) throw Error('GDACS archive unavailable');
          return response.json();
        }).then(indexGdacs).catch(() => previous || new Map());
    }
    return gdacsArchive;
  }

  function gdacsChanges(report, index, time) {
    const episode = Number(report.episodeid);
    if (!Number.isInteger(episode) || episode <= 1) return [];
    const key = gdacsKey(report);
    const reports = (gdacsLive.get(key) || []).concat(index.get(key) || []);
    const previous = reports.find(candidate => Number(candidate.episodeid) === episode - 1);
    if (!previous) return reports.some(candidate => Number(candidate.episodeid) < episode) ? ['revised'] : [];
    const rank = { green: 1, orange: 2, red: 3 };
    const fields = value => ({
      rank: rank[String(value.alertlevel).toLowerCase()], areas: reportedArea(value.country),
      start: time(value.fromdate), end: time(value.todate)
    });
    return compare(fields(previous), { ...fields(report), revised: true }, { reportPeriod: true });
  }

  function showGdacs(target, report, lang) {
    if (!target || target.dataset.revisionsLoaded) return;
    target.dataset.revisionsLoaded = 'true';
    gdacsIndex().then(index => {
      if (target.isConnected) target.innerHTML = html(gdacsChanges(report, index, root.GdacsStatus.time), lang);
    });
  }

  const api = { text, compare, html, reportedArea, gdacsChanges, rememberGdacs, rememberGdacsLive, refreshGdacsArchive, showGdacs };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDAlertRevisions = api;
})(typeof window === 'object' ? window : globalThis);
