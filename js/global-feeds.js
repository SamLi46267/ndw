/* Shared live feed checks for the global map and list. */
(function (root) {
  'use strict';

  const interval = 3 * 60000;
  const usgsUrl = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson';
  const gdacsUrl = 'https://www.gdacs.org/xml/rss.xml';
  const gdacsTypes = ['WF', 'FL', 'TC', 'DR', 'VO', 'TS'];

  async function get(url, format, timeout = 8000) {
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(timeout) });
    if (!response.ok) throw Error('Feed HTTP ' + response.status);
    return response[format]();
  }

  function readUsgs(data) {
    const generated = data?.metadata?.generated;
    const now = Date.now();
    if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features) ||
        (data.metadata?.count != null && data.metadata.count !== data.features.length) ||
        !Number.isFinite(generated) || generated > now + 300000 || now - generated >= 3600000) {
      throw Error('Invalid or overdue USGS feed');
    }
    const earthquakes = data.features.map(feature => {
      const p = feature?.properties;
      const [longitude, latitude, depth_km] = feature?.geometry?.coordinates || [];
      if (!p || !feature.id || !Number.isFinite(p.mag) || !Number.isFinite(p.time) ||
          !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
          !Number.isFinite(latitude) || Math.abs(latitude) > 90) {
        throw Error('Incomplete USGS earthquake feed');
      }
      return { id: feature.id, magnitude: p.mag, updated: p.updated, place: p.place, timestamp: p.time,
        longitude, latitude, depth_km, alert: p.alert, tsunami: p.tsunami == null ? null : Boolean(p.tsunami),
        intensity_mmi: p.mmi, significance: p.sig, event_type: p.type, url: p.url };
    });
    return { source: 'USGS', sourceName: 'USGS Earthquake Hazards Program',
      fetchedAt: new Date(generated).toISOString(), earthquakes };
  }

  function episodeKey(properties) {
    return [properties.eventtype, properties.eventid, properties.episodeid].join(':');
  }

  function readGdacs(xml, snapshot) {
    if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('Unexpected XML declaration');
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const channel = doc.querySelector('rss > channel');
    if (!channel || doc.querySelector('parsererror')) throw Error('Invalid GDACS RSS feed');

    const now = Date.now();
    const publication = channel.querySelector(':scope > pubDate');
    if (publication) {
      const publishedAt = Date.parse(publication.textContent);
      if (!Number.isFinite(publishedAt) || publishedAt > now + 300000 || now - publishedAt >= 1800000) {
        throw Error('Overdue or invalid GDACS RSS publication time');
      }
    }
    const checkedAt = new Date(now).toISOString();
    const published = new Map((snapshot?.features || []).map(feature => [episodeKey(feature.properties), feature.properties]));
    const features = [];
    const items = channel.querySelectorAll(':scope > item');
    // A bare RSS channel without a publication date or items is not a
    // verified all-clear. Retain the last good publication in this case.
    if (!publication && !items.length) throw Error('Incomplete GDACS channel');
    for (const item of items) {
      const fields = Object.fromEntries(Array.from(item.children, node => [node.localName, node.textContent.trim()]));
      const eventtype = fields.eventtype;
      if (!eventtype) throw Error('Missing GDACS event type');
      if (!gdacsTypes.includes(eventtype) || fields.iscurrent?.toLowerCase() === 'false') continue;
      const eventid = fields.eventid;
      const geo = name => item.getElementsByTagNameNS('*', name)[0]?.textContent.trim();
      const [lat, lon] = (fields.point || geo('point') || '').split(/\s+/);
      const latitude = Number(lat || geo('lat') || undefined);
      const longitude = Number(lon || geo('long') || undefined);
      if (!eventid || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
          !Number.isFinite(longitude) || Math.abs(longitude) > 180) throw Error('Invalid GDACS event');
      const episodeid = fields.episodeid || '';
      const detail = published.get(episodeKey({ eventtype, eventid, episodeid })) || {};
      const properties = {
        ...detail, eventtype, eventid, episodeid, name: detail.name || fields.title,
        description: detail.description || fields.description, country: fields.country || detail.country,
        alertlevel: fields.alertlevel, fromdate: fields.fromdate, todate: fields.todate,
        datemodified: fields.pubDate, url: { report: fields.link || detail.url?.report },
        _active: true, _currentFeed: true, iscurrent: true, _verifiedAt: checkedAt
      };
      // The common normalizer compares both episode number and modification
      // time, including corrections issued under the same episode number.
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [longitude, latitude] }, properties });
    }
    return { source: 'GDACS', currentFeed: gdacsUrl, checkedAt, features };
  }

  function validGdacs(data) {
    if (!data.features.length) return data.source === 'GDACS' && data.currentFeed === gdacsUrl;
    return data.features.every(feature => {
      const p = feature?.properties;
      const coordinates = feature?.geometry?.coordinates;
      if (!Array.isArray(coordinates)) return false;
      const [lon, lat] = coordinates;
      return p?._currentFeed === true && p.eventid != null && String(p.eventid).trim() &&
        gdacsTypes.includes(p.eventtype) && Number.isFinite(Date.parse(p._verifiedAt)) &&
        Date.parse(p._verifiedAt) <= Date.parse(data.checkedAt) + 300000 &&
        ['true', 'false'].includes(String(p.iscurrent).toLowerCase()) &&
        Number.isFinite(lon) && Math.abs(lon) <= 180 && Number.isFinite(lat) && Math.abs(lat) <= 90;
    });
  }

  // Deduplicate before any view (including saved places) can count the feed.
  // An invalid publication is missing evidence, never a zero-event day.
  function normalize(value, index, timestamp, recordsKey) {
    const time = Date.parse(value?.[timestamp]);
    const rows = value?.[recordsKey];
    if (!Array.isArray(rows) || !Number.isFinite(time) || time > Date.now() + 300000) return null;
    const count = index === 0 ? value.summary?.count : value.count;
    if (count != null && count !== rows.length) return null;
    if (index === 1 && !validGdacs(value)) return null;
    const latest = new Map();
    // Published USGS revisions are ISO strings. The direct feed uses
    // epoch milliseconds. GDACS can also revise a single episode in place.
    function revision(entry) {
      return index === 0 ? Number(entry.updated) || Date.parse(entry.updated) || entry.timestamp :
        Date.parse(entry.properties.datemodified) || Date.parse(entry.properties._verifiedAt);
    }
    function newer(row, old) {
      if (index === 1) {
        const episode = p => Number(p.episodeid) || 0;
        const diff = episode(row.properties) - episode(old.properties);
        if (diff) return diff > 0;
      }
      return revision(row) >= revision(old);
    }
    for (const row of rows) {
      const p = row?.properties;
      if (index === 0 && (!row?.id || !Number.isFinite(row.timestamp) || row.timestamp > time + 300000 || !Number.isFinite(row.magnitude) ||
          !Number.isFinite(row.longitude) || Math.abs(row.longitude) > 180 ||
          !Number.isFinite(row.latitude) || Math.abs(row.latitude) > 90)) return null;
      const id = index === 0 ? String(row.id) : p.eventtype + ':' + p.eventid;
      const old = latest.get(id);
      if (!old || newer(row, old)) latest.set(id, row);
    }
    if (latest.size === rows.length) return value;
    const unique = { ...value, [recordsKey]: [...latest.values()] };
    if (index === 0 && value.summary) unique.summary = { ...value.summary, count: latest.size };
    if (index === 1) unique.count = latest.size;
    return unique;
  }

  function loader(url, format, path, convert, recordsKey, timestamp, index) {
    let pending, publication;
    let cached;
    function accept(received, live) {
      const accepted = received && (!cached || Date.parse(received[timestamp]) >= Date.parse(cached[timestamp]));
      if (accepted) {
        cached = received;
        root.NDCore.recordDataCheck(index === 0 ? (cached.source || 'USGS') : 'GDACS', cached[timestamp]);
        if (index === 1) root.NDAlertRevisions.rememberGdacsLive(cached);
      }
      return { data: cached || null, fetched: Boolean(accepted), live: Boolean(accepted && live) };
    }
    function load({ publishedOnly = false } = {}) {
      if (pending) return pending;
      // The landing page can share an in-flight read but never opens a
      // third-party connection just to populate the summary.
      if (!publication) publication = get(path, 'json', 4000)
        .then(data => normalize(data, index, timestamp, recordsKey)).catch(() => null)
        .finally(() => { publication = null; });
      if (publishedOnly) return publication.then(snapshot => accept(snapshot, false));
      pending = (async () => {
        const snapshot = await publication;
        const now = Date.now();
        let live;
        // A recent same-origin snapshot provides the current view without
        // requiring a second connection to an external feed.
        if (!snapshot || now - Date.parse(snapshot[timestamp]) >= interval) {
          try {
            const raw = await get(url, format);
            live = normalize(convert(raw, snapshot), index, timestamp, recordsKey);
          } catch (_) { /* Keep usable published data. */ }
        }
        const received = [live, snapshot].filter(Boolean).sort((a, b) => Date.parse(b[timestamp]) - Date.parse(a[timestamp]))[0];
        return accept(received, received === live);
      })().finally(() => { pending = null; });
      return pending;
    }
    load.latest = () => cached;
    return load;
  }

  function records(data, index) {
    if (index === 0) return (data?.earthquakes || []).map(quake => ({
      id: String(data.source || 'USGS').toLowerCase() + ':' + quake.id,
      revision: [quake.magnitude, quake.timestamp, quake.latitude, quake.longitude, quake.alert, quake.tsunami, quake.place].join('|'),
      reported: quake.timestamp
    }));
    return (data?.features || []).map(feature => {
      const p = feature.properties || {};
      return {
        id: 'gdacs:' + p.eventtype + ':' + p.eventid,
        revision: [p.episodeid, p.datemodified, p.alertlevel, p.fromdate, p.todate, p.name].join('|'),
        reported: root.GdacsStatus.reportTime(p)
      };
    });
  }

  function usesFallback(result, index) {
    if (!result.fetched || !result.data) return true;
    if (result.live) return false;
    const timestamp = index === 0 ? result.data.fetchedAt : result.data.checkedAt;
    return Date.now() - Date.parse(timestamp) >= interval;
  }

  function gdacsWindow(data, now) {
    const checkedAt = Date.parse(data?.checkedAt);
    if (!Array.isArray(data?.features) || !Number.isFinite(checkedAt) || checkedAt > now + 300000) return null;
    const events = data.features.filter(row => root.GdacsStatus.active(row.properties, now));
    const fresh = now - checkedAt < 1800000 && events.every(row => root.GdacsStatus.fresh(row.properties, now));
    return { checkedAt, events, fresh };
  }

  function summary(results, previous, lang) {
    const tools = root.NDAlertTools;
    const fallback = results.some(usesFallback);
    const known = previous.some(Boolean);
    const next = results.flatMap((result, index) => records(result.data, index));
    const before = known ? previous.flatMap(records) : null;
    return [
      fallback ? tools.t(results.some(result => result.data) ? 'fallback' : 'unavailable', lang) : '',
      results.some(result => result.fetched) ? tools.feedback(lang, before, next) : ''
    ].filter(Boolean).join(' · ');
  }

  root.NDGlobalFeeds = {
    interval, summary, usesFallback, gdacsWindow,
    latest: (data, index) => records(data, index).reduce((latest, row) => Math.max(latest, row.reported || 0), 0),
    quakes: loader(usgsUrl, 'json', 'public-data/global-earthquakes.json', readUsgs, 'earthquakes', 'fetchedAt', 0),
    gdacs: loader(gdacsUrl, 'text', 'public-data/gdacs-events.json', readGdacs, 'features', 'checkedAt', 1)
  };
})(window);
