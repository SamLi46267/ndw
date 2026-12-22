import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import bulletins from '../js/live-bulletins.js';

const now = Date.parse('2026-11-20T10:00:00Z');
const iso = delta => new Date(now + delta).toISOString();
function feature(id, changes) {
  return {
    type: 'Feature', properties: {
      id, status: 'Actual', messageType: 'Alert', event: 'Flood Warning', areaDesc: 'Example County',
      effective: iso(-7200000), sent: iso(-7200000), expires: iso(3600000), ...changes
    }
  };
}
function collection(features) {
  return { type: 'FeatureCollection', features, updated: iso(-1000) };
}

test('states and territory maps render in separate groups', () => {
  const data = JSON.parse(readFileSync(new URL('../assets/us-states-map.json', import.meta.url), 'utf8'));
  const mapped = html => new Set(Array.from(html.matchAll(/data-state="([A-Z]{2})"/g), match => match[1]));
  const mainland = mapped(bulletins.mapHtml(data));
  const tiles = bulletins.territoryMapsHtml(data);
  const territories = mapped(tiles);
  assert.deepEqual(territories, new Set(['AS', 'GU', 'PR', 'VI']));
  assert.deepEqual(mainland, new Set(Object.keys(bulletins.areas).filter(code => !territories.has(code))));
  assert.equal((tiles.match(/<path class="bulletin-state"/g) || []).length, 4);
});

test('national map counts each notice once across overlapping UGC codes, territories and unassigned waters', () => {
  const reports = [['CAZ001','NVZ001'], ['FLZ003','PRZ001'], ['GUZ001'], ['AMZ001']].map((UGC, i) =>
    feature(String(i), {geocode: { UGC }}));
  const { allRows } = bulletins.readFeed(collection(reports), now);
  assert.equal(bulletins.mapBreakdown(allRows, 'en'),
    'National coverage · States and D.C. 2 · Territories only 1 · No matching code 1');
  assert.match(bulletins.mapBreakdown(allRows, 'zh'), /全美通告分布/);
});

test('NWS shows unexpired, effective actual bulletins and removes superseded and canceled IDs', () => {
  const payload = collection([
    feature('new', { messageType: 'Update', sent: iso(-1000), references: [{ identifier: 'superseded' }], onset: iso(50000) }),
    feature('exercise', { status: 'Exercise' }), feature('expired', { expires: iso(0) }),
    feature('future', { effective: iso(1) }), feature('superseded'), feature('canceled'), feature('another'),
    feature('cancel', { messageType: 'Cancel', references: [{ identifier: 'canceled' }] }), feature('another')
  ]);
  const data = bulletins.readFeed(payload, now);
  assert.deepEqual(data.rows.map(r => r.id), ['new', 'another']);
  assert.equal(data.updated, now - 1000);
  assert.equal(data.rows[0].sent, now - 1000);
  assert.equal(data.rows[0].expires, now + 3600000);
});

test('malformed responses produce an error, valid empty collections are accepted, timestamps require offsets', () => {
  assert.throws(() => bulletins.readFeed({}, now));
  assert.throws(() => bulletins.readFeed(collection([{}]), now));
  assert.throws(() => bulletins.readFeed(collection([feature('unknown-time', { expires: '2026-11-20T12:00:00' })]), now));
  assert.deepEqual(bulletins.readFeed(collection([]), now).rows, []);
  assert.equal(bulletins.readFeed({ ...collection([]), updated: iso(86400000) }, now).updated, null);
});

test('NWS escapes upstream text and retains the official link', () => {
  const input = feature('urn:oid:example', { severity: 'Severe', description: '<b>Severe flooding</b>', instruction: 'Leave & seek help' });
  const row = bulletins.readFeed(collection([input]), now).rows[0];
  const html = bulletins.rowHtml(row, bulletins.messages.en, value => iso(value - now));
  assert.match(html, /&lt;b&gt;Severe flooding&lt;\/b&gt;/);
  assert.match(html, /Leave &amp; seek help/);
  assert.match(html, /https:\/\/api\.weather\.gov\/alerts\/urn%3Aoid%3Aexample/);
  assert.doesNotMatch(html, /<b>Severe flooding/);
  assert.match(html, /data-accent="severe"/);
  assert.match(html, /class="bulletin-severity">Severe</);
  const olderRow = bulletins.readFeed(collection([feature('older', { event: 'Wind Advisory' })]), now).rows[0];
  const olderHtml = bulletins.rowHtml(olderRow, bulletins.messages.en, value => iso(value - now));
  assert.match(olderHtml, /data-accent="minor"/);
  assert.doesNotMatch(olderHtml, /class="bulletin-severity"/);
});

test('only verified, uncancelled bulletins with reported high severity receive urgent styling', () => {
  const render = (severity, verified, cancelled = false) => bulletins.rowHtml({
    id: 'fixture', event: 'Flood Warning', area: 'Example County', severity, sent: now, cancelled
  }, bulletins.messages.en, () => iso(0), 'en', verified);
  assert.match(render('extreme', true), /data-urgency="red"/);
  assert.match(render('severe', true), /data-urgency="orange"/);
  for (const html of [render('severe', false), render('extreme', true, true), render('moderate', true), render('', true)]) {
    assert.doesNotMatch(html, /data-urgency=/);
  }
});

test('every supported language supplies all feed controls and status text', () => {
  for (const [lang, copy] of Object.entries(bulletins.messages)) {
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(bulletins.messages.en).sort());
    const html = bulletins.render(lang);
    assert.ok(html.includes(copy.title));
    assert.ok(html.includes(copy.filter));
    assert.ok(html.includes(copy.loading));
    assert.ok(html.includes(copy.map));
    if (lang !== 'en') assert.notEqual(copy.failed, bulletins.messages.en.failed);
  }
});

test('blocked direct access uses the published collection time and filters zones before limiting results', async () => {
  const features = Array.from({ length: 41 }, (_, index) =>
    feature('tx-' + index, { sent: iso(-10000), geocode: { UGC: ['TXC001'] } }));
  features.push(feature('pr', { sent: iso(-20000), geocode: { UGC: ['PRZ001', 'PRZ003', 'VIZ001', 'AMZ001', 'txZ001', 'FLinvalid'] } }));
  const payload = { ...collection(features), checkedAt: iso(-3600000) };
  const calls = [];
  const fetcher = async url => {
    calls.push(url);
    return url.startsWith('https:') ? new Response(null, { status: 403 }) : Response.json(payload);
  };
  const signal = new AbortController().signal;
  const result = await bulletins.loadBulletins('PR', signal, fetcher, () => now);
  assert.deepEqual(result.rows.map(r => r.id), ['pr']);
  assert.equal(result.checkedAt, now - 3600000);
  assert.equal(result.published, true);
  assert.deepEqual(calls, ['https://api.weather.gov/alerts/active', 'public-data/nws-active-alerts.json']);
  assert.deepEqual(bulletins.stateSummaries(result.allRows), {
    TX: { count: 41, severity: '' }, PR: { count: 1, severity: '' }, VI: { count: 1, severity: '' }
  });
  assert.equal((await bulletins.loadBulletins('', signal, fetcher, () => now)).rows.length, 40);
  payload.checkedAt = iso(-6 * 3600000);
  await assert.rejects(bulletins.loadBulletins('PR', signal, fetcher, () => now), /too old/);
});

test('the map keeps the highest reported severity and total count for each state', () => {
  const payload = collection([
    feature('many', { severity: 'Moderate', geocode: { UGC: ['TXC001', 'TXC003', 'OKC001'] } }),
    feature('extreme', { severity: 'Extreme', geocode: { UGC: ['TXC001'] } }),
    feature('unknown', { severity: 'Unknown', geocode: { UGC: ['TXC001', 'AKZ001'] } }),
    feature('minor', { severity: 'Minor', geocode: { UGC: ['TXC001'] } })
  ]);
  assert.deepEqual(bulletins.stateSummaries(bulletins.readFeed(payload, now).allRows), {
    TX: { count: 4, severity: 'extreme' },
    OK: { count: 1, severity: 'moderate' },
    AK: { count: 1, severity: '' }
  });
});

test('NWS fallback retains newer bulletins and allows a newer collection to replace them', () => {
  const live = { checkedAt: now, published: false, allRows: [{ id: 'new', severity: 'extreme' }] };
  const older = { checkedAt: now - 60000, published: true, allRows: [{ id: 'old', severity: 'severe' }] };
  const newer = { checkedAt: now + 60000, published: true, allRows: [] };
  assert.deepEqual(bulletins.newestBulletins(live, older, now), { ...live, retained: true });
  assert.deepEqual(bulletins.newestBulletins(live, null, now), { ...live, retained: true });
  assert.deepEqual(bulletins.newestBulletins(live, { ...older, checkedAt: now }, now), { ...live, retained: true });
  assert.equal(bulletins.newestBulletins(live, newer, now + 60000), newer);
  assert.equal(bulletins.newestBulletins(live, newer, now + 6 * 3600000), newer);
  assert.equal(bulletins.newestBulletins(live, null, now + 6 * 3600000), null);
});

test('collector validates all pages, preserves regional codes and accepts only NWS pagination', async () => {
  const { collectNws } = await import('./collect-nws.mjs');
  const page1 = collection([feature('tx')]);
  page1.pagination = { next: 'https://api.weather.gov/alerts/active?cursor=more' };
  const page2 = collection([feature('fl', { severity: 'Moderate', geocode: { UGC: ['FLZ001'] }, unused: true })]);
  const snapshot = await collectNws(async url => Response.json(url.includes('cursor=') ? page2 : page1), () => now);
  assert.equal(snapshot.checkedAt, iso(0));
  assert.deepEqual(snapshot.features.map(f => f.properties.id), ['tx', 'fl']);
  assert.equal(snapshot.features[1].properties.unused, undefined);
  assert.equal(snapshot.features[1].properties.severity, 'Moderate');
  assert.deepEqual(bulletins.readFeed(snapshot, now, 'FL').rows.map(row => row.id), ['fl']);
  page1.pagination.next = 'https://example.org/alerts/active';
  await assert.rejects(collectNws(async () => Response.json(page1), () => now), /pagination/);
});

test('NWS compares identified updates and separates explicit cancellations from active alerts', () => {
  const before = feature('previous', { severity: 'Moderate', geocode: { UGC: ['TXC001'] } });
  const update = feature('updated', {
    messageType: 'Update', sent: iso(-1000), expires: iso(7200000), severity: 'Severe',
    geocode: { UGC: ['TXC001', 'TXC003'] }, references: [{ identifier: 'previous' }]
  });
  const canceled = feature('cancellation', {
    messageType: 'Cancel', sent: iso(-1000), references: [{ identifier: 'closed' }]
  });
  const feed = bulletins.readFeed(collection([before, update, feature('closed'), canceled]), now);
  assert.deepEqual(feed.allRows.map(row => row.id), ['updated']);
  assert.deepEqual(feed.allRows[0].changes, ['raised', 'expanded', 'extended']);
  assert.deepEqual(feed.cancellations.map(row => row.id), ['cancellation']);
  assert.deepEqual(bulletins.readFeed(collection([update]), now).rows[0].changes, ['revised']);
});

test('a scheduled NWS update supersedes the current warning only when effective', () => {
  const before = feature('current', { expires: iso(60000) });
  const update = feature('scheduled', {
    messageType: 'Update', effective: iso(1000), expires: iso(120000), references: [{ identifier: 'current' }]
  });
  const feed = bulletins.readFeed(collection([before, update]), now);
  assert.deepEqual(feed.allRows.map(row => row.id), ['current']);
  assert.deepEqual(bulletins.activeRows(feed, now + 999).map(row => row.id), ['current']);
  assert.deepEqual(bulletins.activeRows(feed, now + 1000).map(row => row.id), ['scheduled']);
  assert.deepEqual(bulletins.activeRows(feed, now + 120000), []);
});

test('NWS detects a coverage description change within the same county code', () => {
  const original = feature('north', { areaDesc: 'Northern part of Example County', geocode: { UGC: ['TXC001'] } });
  const update = feature('all', {
    messageType: 'Update', sent: iso(-1000), areaDesc: 'All of Example County', geocode: { UGC: ['TXC001'] },
    references: [{ identifier: 'north' }]
  });
  assert.deepEqual(bulletins.readFeed(collection([original, update]), now).rows[0].changes, ['areaChanged']);
});

test('NWS never reports a partial page as a complete snapshot or as an all-clear', async () => {
  for (const key of ['count', 'numberMatched', 'numberReturned']) {
    assert.throws(() => bulletins.readFeed({ ...collection([]), [key]: 1 }, now), /Incomplete/);
  }
  const incomplete = { ...collection([]), checkedAt: iso(-1000), pagination: { next: 'page2' } };
  const signal = new AbortController().signal;
  const attempts = [];
  const fetcher = async url => { attempts.push(url); return Response.json(incomplete); };
  await assert.rejects(bulletins.loadBulletins('', signal, fetcher, () => now), /partial/);
  assert.equal(attempts.length, 2);
  attempts.length = 0;
  await assert.rejects(bulletins.loadBulletins('', signal, fetcher, () => now, true), /partial/);
  assert.deepEqual(attempts, ['public-data/nws-active-alerts.json']);
  const empty = { ...collection([]), checkedAt: iso(-1000) };
  const confirmed = await bulletins.loadBulletins('', signal, async () => Response.json(empty), () => now, true);
  assert.equal(bulletins.status(confirmed, now).count, 0);
  assert.equal(bulletins.status(confirmed, now + bulletins.maxSnapshotAge), null);
});

test('NWS counts all reports before pagination, deduplicates revisions and ages cached notices without polling', () => {
  const features = Array.from({ length: 42 }, (_, i) => feature('id-' + i));
  features.push(feature('id-41', { sent: iso(-800), severity: 'Extreme', expires: iso(900) }),
    feature('id-41', { sent: iso(-1600), severity: 'Minor' }),
    feature('pending', { severity: 'Severe', effective: iso(500) }),
    feature('cancel', { sent: iso(-5), effective: iso(100), messageType: 'Cancel', references: [{ identifier: 'id-0' }] }));
  const feed = { ...bulletins.readFeed(collection(features), now), checkedAt: now - 500 };
  const summary = bulletins.status(feed, now);
  assert.equal(feed.rows.length, 40);
  assert.equal(summary.count, 42);
  assert.equal(summary.priority, 1);
  assert.equal(summary.nextChange, now + 100);
  assert.equal(bulletins.status(feed, now + 100).count, 41);
  assert.equal(bulletins.status(feed, now + 500).priority, 2);
  assert.equal(bulletins.status(feed, now + 900).priority, 1);
  assert.equal(bulletins.status({ ...feed, retained: true }, now).fresh, false);
  assert.equal(bulletins.status(feed, now + 1800000).fresh, false);
  assert.equal(bulletins.status(feed, now + bulletins.maxSnapshotAge), null);
});

test('NWS preserves CAP urgency, certainty, response, category, and Polygon geometry', () => {
  const poly = { type: 'Polygon', coordinates: [[[-97.1, 32.1], [-96.1, 32.1], [-96.1, 33.1], [-97.1, 32.1]]] };
  const payload = collection([{
    ...feature('cap-1', {
      severity: 'Extreme', urgency: 'Immediate', certainty: 'Observed',
      response: 'Shelter', category: 'Met'
    }),
    geometry: poly
  }]);
  const data = bulletins.readFeed(payload, now);
  assert.equal(data.rows.length, 1);
  assert.equal(data.rows[0].urgency, 'Immediate');
  assert.equal(data.rows[0].certainty, 'Observed');
  assert.equal(data.rows[0].response, 'Shelter');
  assert.equal(data.rows[0].category, 'Met');
  assert.deepEqual(data.rows[0].geometry, poly);
});
