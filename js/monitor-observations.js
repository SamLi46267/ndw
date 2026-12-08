/* Shared archive validation and chart sampling for verified alert counts. */
(function (root) {
  'use strict';
  const hour = 3600000;
  const sources = { global: 'GDACS', us: 'NWS', china: 'WeatherCN' };

  function read(payload, region, city) {
    if (payload?.version !== 1 || payload.source !== sources[region]) return null;
    if (region !== 'china') return Array.isArray(payload.observations) ? payload.observations : null;
    if (!payload.cities || typeof payload.cities !== 'object' || Array.isArray(payload.cities)) return null;
    return Object.hasOwn(payload.cities, city) ? payload.cities[city] : [];
  }

  function sample(rows, hours, now) {
    const bucket = hours === 24 ? hour : 24 * hour;
    const byPeriod = new Map();
    for (const row of rows) {
      if (!Number.isSafeInteger(row?.at) || row.at <= 0 || row.at < now - hours * hour || row.at > now ||
          !Number.isSafeInteger(row.count) || row.count < 0) continue;
      const period = Math.floor(row.at / bucket) * bucket;
      if (!byPeriod.has(period) || byPeriod.get(period).at < row.at) {
        byPeriod.set(period, { at: row.at, count: row.count, period });
      }
    }
    const points = Array.from(byPeriod.values()).sort((a, b) => a.period - b.period);
    const segments = [];
    for (const point of points) {
      const previous = segments.at(-1);
      if (previous && point.period - previous.at(-1).period === bucket) previous.push(point);
      else segments.push([point]);
    }
    return { points, segments };
  }

  const api = { read, sample };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDMonitorObservations = api;
})(typeof window === 'object' ? window : globalThis);
