import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { buildAtomXml, buildFeeds } from './build-feeds.mjs';
import { parseMeteoAlarmAtom } from './collect-meteoalarm.mjs';
import { normalizeJmaFeeds } from './collect-jma.mjs';
import { simplifyGeometry } from './collect-nws.mjs';

const require = createRequire(import.meta.url);
const intel = require('../js/alert-intelligence.js');
const inbox = require('../js/alert-inbox.js');
const crisis = require('../js/crisis-mode.js');
const regional = require('../js/regional-feeds.js');

const CJK = /[\u4e00-\u9fff]/;

const KANA = /[\u3040-\u30ff]/;

test('alert-intelligence formats CAP badges, countdowns, MMI scale, tsunami banner, and briefs across all 6 languages', () => {
  const now = Date.parse('2026-12-20T12:00:00Z');
  for (const lang of ['zh', 'en', 'es', 'fr', 'it', 'ja']) {
    const cap = intel.capBadgesHtml({ urgency: 'Immediate', certainty: 'Observed', response: 'Evacuate' }, lang);
    assert.match(cap, /cap-chip/);
    assert.match(cap, /data-cap-tone="urgent"/);
    if (lang === 'ja') assert.equal(KANA.test(cap), true, 'Expected Japanese kana in CAP badges');
    else if (lang !== 'zh') assert.equal(CJK.test(cap), false, `CJK leak in CAP badges for ${lang}`);

    const cdFuture = intel.countdownText(now + 2 * 3600000 + 15 * 60000, lang, now);
    assert.ok(cdFuture.includes('2') && cdFuture.includes('15'));
    const cdExp = intel.countdownText(now - 60000, lang, now);
    assert.ok(cdExp.length > 0);
    if (lang === 'ja') assert.equal(KANA.test(cdFuture + cdExp), true, 'Expected Japanese kana in countdown');
    else if (lang !== 'zh') assert.equal(CJK.test(cdFuture + cdExp), false, `CJK leak in countdown for ${lang}`);

    const mmi = intel.mmiScaleLabel(5.4, lang);
    assert.match(mmi, /MMI V \(5\.4\)/);
    if (lang === 'ja') assert.equal(mmi.includes('中程度'), true, 'Expected Japanese MMI label');
    else if (lang !== 'zh') assert.equal(CJK.test(mmi), false);

    const impact = intel.quakeImpactHtml({ tsunami: true, mmi: 6.2, felt: 142 }, lang);
    assert.match(impact, /tsunami-banner/);
    assert.match(impact, /142/);
    assert.match(impact, /MMI VI/);

    const brief = intel.formatAlertBrief({
      source: 'NWS', title: 'Tornado Warning', severity: 'Extreme',
      location: 'Example County', issued: now, expires: now + 3600000,
      instruction: 'Take shelter immediately.', url: 'https://api.weather.gov/alerts/1'
    }, lang);
    assert.ok(brief.includes('[NWS] Tornado Warning'));
    assert.ok(brief.includes('Take shelter immediately.'));
  }

  const matched = intel.matchRescueRecords([
    { organization: 'Xiamen Shuguang', country: 'China', city: 'Xiamen', iso: 'CN', aliases: [] },
    { organization: 'Tokyo Volunteer', country: 'Japan', city: 'Tokyo', iso: 'JP', aliases: [] }
  ], 'Japan');
  assert.equal(matched.length, 1);
  assert.equal(matched[0].organization, 'Tokyo Volunteer');
});

test('quiet hours handles overnight spans, daytime spans, and Red/Extreme breakthrough', () => {
  const overnight = { enabled: true, start: '22:00', end: '07:00', allowExtreme: true };
  assert.equal(inbox.isQuietNow(overnight, new Date(2026, 11, 20, 23, 30), 2), true);
  assert.equal(inbox.isQuietNow(overnight, new Date(2026, 11, 20, 3, 15), 3), true);
  assert.equal(inbox.isQuietNow(overnight, new Date(2026, 11, 20, 12, 0), 2), false);
  // Red/Extreme breakthrough (rank >= 4)
  assert.equal(inbox.isQuietNow(overnight, new Date(2026, 11, 20, 23, 30), 4), false);
  assert.equal(inbox.isQuietNow({ ...overnight, allowExtreme: false }, new Date(2026, 11, 20, 23, 30), 4), true);

  const daytime = { enabled: true, start: '13:00', end: '15:00', allowExtreme: true };
  assert.equal(inbox.isQuietNow(daytime, new Date(2026, 11, 20, 14, 0), 1), true);
  assert.equal(inbox.isQuietNow(daytime, new Date(2026, 11, 20, 16, 0), 1), false);
});

test('alert inbox deduplicates, caps at 100 items, and tracks read state', () => {
  inbox.clear();
  const first = inbox.record({ key: 'cn-1:alertA', title: 'Rainstorm Yellow', rank: 2 });
  assert.ok(first);
  assert.equal(inbox.record({ key: 'cn-1:alertA', title: 'Rainstorm Yellow', rank: 2 }), null);
  assert.ok(inbox.record({ key: 'cn-1:alertA', title: 'Rainstorm Orange', rank: 3 }));
  assert.equal(inbox.unreadCount(), 2);
  inbox.markRead(first.id);
  assert.equal(inbox.unreadCount(), 1);
  inbox.markAllRead();
  assert.equal(inbox.unreadCount(), 0);
  for (let i = 0; i < 115; i++) inbox.record({ key: 'k' + i, title: 'Event ' + i, rank: 1 });
  assert.equal(inbox.list().length, 100);
  inbox.clear();
});

test('backup validation accepts valid GeoWarning backups and rejects malformed payloads', () => {
  const valid = {
    app: 'GeoWarning', version: 1, exportedAt: new Date().toISOString(),
    data: { ndw_saved_places_v1: '[]', ndw_alert_sound: '1', unknown_key: 'ignored' }
  };
  const clean = crisis.validateBackupObject(valid);
  assert.deepEqual(clean, { ndw_saved_places_v1: '[]', ndw_alert_sound: '1' });
  assert.equal(crisis.validateBackupObject({ app: 'Other', version: 1, data: {} }), null);
  assert.equal(crisis.validateBackupObject({ app: 'GeoWarning', version: 1, data: { family_plan: '{bad' } }), null);
  assert.equal(crisis.validateBackupObject(null), null);

  for (const lang of ['zh', 'en', 'es', 'fr', 'it', 'ja']) {
    const safeMsg = crisis.formatCheckinMessage('safe', 'Tokyo', true, lang);
    const helpMsg = crisis.formatCheckinMessage('help', 'Osaka', false, lang);
    assert.ok(safeMsg.includes('Tokyo') && safeMsg.includes('[GeoWarning]'));
    assert.ok(helpMsg.includes('Osaka'));
    if (lang === 'ja') assert.equal(KANA.test(safeMsg + helpMsg), true);
    else if (lang !== 'zh') assert.equal(CJK.test(safeMsg + helpMsg), false);
  }
});

test('static Atom 1.0 XML and unified GeoJSON feed builder escapes XML and emits valid structures', () => {
  const xml = buildAtomXml({
    id: 'urn:test', title: 'A & B <Alert>', subtitle: 'Sub',
    updated: '2026-12-20T00:00:00Z',
    entries: [{ id: 'e1', title: 'Storm "Red" <1>', url: 'https://example.com/?a=1&b=2', updated: '2026-12-20T00:00:00Z', summary: 'Stay safe & dry', severity: 'red' }]
  });
  assert.match(xml, /xmlns="http:\/\/www\.w3\.org\/2005\/Atom"/);
  assert.match(xml, /A &amp; B &lt;Alert&gt;/);
  assert.match(xml, /https:\/\/example\.com\/\?a=1&amp;b=2/);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ndw-feeds-'));
  try {
    const pd = path.join(tmp, 'public-data');
    fs.mkdirSync(pd, { recursive: true });
    fs.writeFileSync(path.join(pd, 'global-earthquakes.json'), JSON.stringify({
      fetchedAt: '2026-12-20T00:00:00Z',
      earthquakes: [{ id: 'eq1', magnitude: 6.1, place: 'Pacific Ocean', timestamp: Date.parse('2026-12-20T00:00:00Z'), longitude: 140, latitude: 35, tsunami: true, alert: 'orange' }]
    }));
    fs.writeFileSync(path.join(pd, 'nws-active-alerts.json'), JSON.stringify({
      checkedAt: '2026-12-20T00:00:00Z',
      features: [{
        type: 'Feature',
        properties: { id: 'nws1', status: 'Actual', messageType: 'Alert', event: 'Tornado Warning', severity: 'Extreme', areaDesc: 'County', sent: '2026-12-20T00:00:00Z', expires: '2026-12-20T01:00:00Z' },
        geometry: { type: 'Polygon', coordinates: [[[-97, 32], [-96, 32], [-96, 33], [-97, 32]]] }
      }]
    }));
    fs.writeFileSync(path.join(pd, 'japan-alerts.json'), JSON.stringify({
      source: 'JMA', version: 1, checkedAt: new Date().toISOString(),
      alerts: [{id: 'eq:old', kind: 'earthquake', event: 'Earthquake Information', lat: 35, lon: 140}]
    }));
    const counts = buildFeeds(tmp);
    assert.equal(counts.globalCount, 1);
    assert.equal(counts.usCount, 1);
    assert.equal(counts.geoCount, 2);
    const geo = JSON.parse(fs.readFileSync(path.join(pd, 'feeds/all-active.geojson'), 'utf8'));
    assert.equal(geo.type, 'FeatureCollection');
    assert.equal(geo.features.length, 2);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('MeteoAlarm Atom parser rejects XXE, filters expired/non-Actual entries, and maps severity', () => {
  const now = Date.parse('2026-12-20T12:00:00Z');
  assert.throws(() => parseMeteoAlarmAtom('<!DOCTYPE foo [<!ENTITY xxe "bar">]><feed></feed>', now));
  const atom = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
    <entry><id>eu-1</id><title>Heavy Rain</title><cap:status>Actual</cap:status><cap:event>Rain</cap:event>
      <cap:severity>Severe</cap:severity><cap:urgency>Immediate</cap:urgency><cap:areaDesc>Bavaria</cap:areaDesc>
      <cap:expires>2026-12-21T00:00:00Z</cap:expires><link href="https://meteoalarm.org/en/alert/1"/></entry>
    <entry><id>eu-exp</id><title>Old</title><cap:status>Actual</cap:status><cap:expires>2026-12-19T00:00:00Z</cap:expires></entry>
    <entry><id>eu-test</id><title>Drill</title><cap:status>Test</cap:status><cap:expires>2026-12-21T00:00:00Z</cap:expires></entry>
  </feed>`;
  const parsed = parseMeteoAlarmAtom(atom, now);
  assert.equal(parsed.alerts.length, 1);
  assert.equal(parsed.alerts[0].id, 'eu-1');
  assert.equal(parsed.alerts[0].severity, 'severe');
  assert.equal(parsed.alerts[0].urgency, 'Immediate');
});

test('JMA preserves earthquake coordinates and intensity without inventing active status', () => {
  const now = Date.parse('2026-12-20T12:00:00Z');
  const res = normalizeJmaFeeds(
    [{ eid: 'q1', en_ttl: 'Earthquake', en_anm: 'Off Chiba', mag: '5.8', maxi: '5+', cod: '+35.5+140.8-20000/', at: '2026-12-20T11:00:00Z' }],
    [{ eid: 't1', ttl: 'Tsunami Advisory', anm: 'Pacific Coast', rdt: '2026-12-20T11:02:00Z' }],
    now
  );
  assert.equal(res.alerts.length, 0);
  assert.equal(res.reports[1].category, 'unknown');
  assert.match(res.reports[0].headline, /Shindo 5\+/);
  assert.equal(res.reports[0].lat, 35.5);
  assert.equal(res.reports[0].lon, 140.8);
});

test('regional-feeds state distinguishes awaiting, current, outdated, and unavailable honestly', () => {
  const now = Date.parse('2026-12-20T12:00:00Z');
  assert.equal(regional.feedState({ checkedAt: null, alerts: [] }, now), 'awaiting');
  assert.equal(regional.feedState({ checkedAt: '2026-12-20T11:30:00Z', alerts: [] }, now), 'current');
  assert.equal(regional.feedState({ checkedAt: '2026-12-20T05:00:00Z', alerts: [] }, now), 'outdated');
  assert.equal(regional.feedState({ checkedAt: '2026-12-21T00:00:00Z', alerts: [] }, now), 'unavailable');
  assert.equal(regional.feedState(null, now), 'unavailable');
});

test('bundled tectonic-plates.geojson is valid GeoJSON and simplifyGeometry compacts NWS polygons', () => {
  const plates = JSON.parse(fs.readFileSync(new URL('../assets/tectonic-plates.geojson', import.meta.url), 'utf8'));
  assert.equal(plates.type, 'FeatureCollection');
  assert.ok(plates.features.length >= 10);
  for (const f of plates.features) {
    assert.equal(f.geometry.type, 'LineString');
    assert.ok(f.geometry.coordinates.length >= 2);
    for (const [lon, lat] of f.geometry.coordinates) {
      assert.ok(lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90);
    }
  }
  const bigRing = Array.from({ length: 120 }, (_, i) => [-97.123456 + Math.cos(i / 19) * 0.5, 32.987654 + Math.sin(i / 19) * 0.5]);
  bigRing.push(bigRing[0]);
  const simp = simplifyGeometry({ type: 'Polygon', coordinates: [bigRing] });
  assert.equal(simp.type, 'Polygon');
  assert.ok(simp.coordinates[0].length <= 48);
  assert.equal(Math.round(simp.coordinates[0][0][0] * 1000) / 1000, simp.coordinates[0][0][0]);
});

test('regional rollout notice and awaiting checks stay independent in all six languages', () => {
  const notices = {zh:'建设中', en:'Under Construction', es:'En construcción', fr:'En construction', it:'In costruzione', ja:'準備中'};
  for (const [lang, title] of Object.entries(notices)) {
    const html = regional.homeRowHtml(lang);
    assert.equal(regional.t('building', lang), title);
    assert.equal(html.split(title).length - 1, 2);
    for (const region of ['japan','europe']) {
      assert.ok(html.includes('data-reg-count="' + region + '">—'));
      assert.ok(html.includes('data-reg-status="' + region + '">' + regional.t('awaiting', lang)));
    }
  }
  assert.equal(regional.feedState({checkedAt:new Date().toISOString()}), 'unavailable');
  assert.equal(regional.feedState({checkedAt:null, alerts:[{}]}), 'awaiting');
});
