/* Shared by the collector, static exports and browser. Index entries describe
 * bulletins. A bulletin title alone never establishes an active warning. */
(function (root) {
  'use strict';
  const lifetime = 2 * 3600000;
  const levels = { '大津波警報': 'major', '津波警報': 'warning', '津波注意報': 'advisory',
    'Major Tsunami Warning': 'major', 'Tsunami Warning': 'warning', 'Tsunami Advisory': 'advisory' };
  const links = { earthquake: 'https://www.data.jma.go.jp/multi/quake/index.html',
    tsunami: 'https://www.data.jma.go.jp/multi/tsunami/index.html' };
  function time(s) {
    return typeof s === 'string' && /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(s) ? Date.parse(s) : NaN;
  }
  function category(item) {
    const name = item.event || '';
    if (/取消|解除|撤回|cancel|lifted|withdraw/i.test([item.description, name].join(' '))) return 'cancelled';
    if (item.kind === 'earthquake' && /^(?:震源・震度情報|震度速報|震源に関する情報|遠地地震に関する情報|顕著な地震の震源要素更新のお知らせ|Earthquake(?: and Seismic Intensity)?(?: Information)?|Seismic Intensity Information|Distant Earthquake Information)$/i.test(name)) return 'observation';
    if (item.kind === 'tsunami' && /^(津波予報|Tsunami Forecast)/i.test(name)) return 'forecast';
    return 'unknown';
  }
  function view(data, now = Date.now()) {
    const checked = time(data?.checkedAt);
    const legacy = data?.version === 1;
    const alerts = [], reports = [];
    if (data?.source !== 'JMA' || !Number.isFinite(checked) || checked > now + 300000 ||
        !Array.isArray(data.alerts) || (!legacy && (data.version !== 2 || !Array.isArray(data.reports)))) {
      return { state: 'unavailable', alerts, reports };
    }
    let partial = legacy || data.coverage?.quake !== true || data.coverage?.tsunami !== true;
    const stale = now - checked > lifetime;
    const seen = new Set();
    const withdrawn = new Set((legacy ? [] : data.reports).filter(r => r?.category === 'cancelled')
      .map(r => r.id));
    for (const row of [...(legacy ? [] : data.reports), ...data.alerts]) {
      if (!row?.id || !Object.hasOwn(links, row.kind)) { partial = true; continue; }
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      const { urgency, certainty, severity, level, ...item } = row;
      item.url = links[row.kind];
      item.category = category(item);
      const end = time(item.expires), start = time(item.effective), issued = time(item.issued);
      if (!legacy && row.category === 'cancelled') item.category = 'cancelled';
      else if (!legacy && item.kind === 'tsunami' && item.category === 'unknown') {
        if (withdrawn.has(String(item.id).split(':').slice(0,2).join(':'))) continue;
        if (end <= now) item.category = 'expired';
        else if (row.category === 'active' && item.confirmed === true && Object.hasOwn(levels, item.areaKind)
            && !stale && data.coverage?.tsunami === true && issued <= checked && start <= now && end > now && end > issued) {
          alerts.push({ ...item, category: 'active', level: levels[item.areaKind] });
          continue;
        } else partial = true;
      }
      if (item.category === 'unknown') {
        partial = true;
        if (item.kind === 'earthquake' && item.event) item.headline = item.event;
      }
      reports.push(item);
    }
    return { state: stale ? 'outdated' : partial ? 'partial' : 'current', alerts, reports };
  }
  const api = { view, category, links, levels, time };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDJma = api;
})(typeof window === 'object' ? window : globalThis);
