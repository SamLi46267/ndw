import fs from 'node:fs';
import path from 'node:path';
import directory from '../js/directory-search.js';

function textValue(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function scalarValue(value) {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function isoDate(value) {
  if (value == null || value === '' || typeof value === 'boolean' || typeof value === 'object') return '';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : '';
}

function textDate(value) {
  if (typeof value === 'string') return value.trim().slice(0, 10);
  if (typeof value === 'number' && Number.isFinite(value)) return isoDate(value);
  return '';
}

function stripHtml(value) {
  return textValue(value)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compact(parts) {
  const tokens = [];
  const push = value => {
    if (Array.isArray(value)) { value.forEach(push); return; }
    const text = scalarValue(value);
    if (text) tokens.push(text);
  };
  push(parts);
  return tokens.join(' ');
}

export function buildSearchIndex(root) {
  const documents = [], seen = new Set();
  const route = (base, params) => base + '?' + Object.entries(params).map(([k, v]) => k + '=' + encodeURIComponent(scalarValue(v))).join('&');
  function add(label, category, href, keywords = '') {
    const cleanLabel = scalarValue(label);
    if (!cleanLabel || typeof href !== 'string' || !/^(?:#\/|\.?\/?[\w-]+\.html)/.test(href)) return;
    const key = href + '\0' + cleanLabel;
    if (seen.has(key)) return; seen.add(key);
    documents.push({ label: cleanLabel, category, href, keywords: typeof keywords === 'string' ? keywords : JSON.stringify(keywords) });
  }
  function generic(value) {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) return value.forEach(generic);
    const label = scalarValue(value.title) || scalarValue(value.label) || scalarValue(value.name);
    const target = typeof value.href === 'string' ? value.href : (typeof value.route === 'string' ? value.route : '');
    if (label && target) {
      const extra = [value.keywords, value.body, value.description, value.summary, value.text].filter(Boolean);
      add(label, scalarValue(value.category) || 'Page content', target, extra.length ? compact(extra) : value);
    }
    Object.values(value).forEach(generic);
  }
  const dir = path.join(root, 'public-data');
  if (fs.existsSync(dir)) for (const filename of fs.readdirSync(dir).sort()) {
    if (!filename.endsWith('.json') || filename.startsWith('search-index')) continue;
    const data = JSON.parse(fs.readFileSync(path.join(dir, filename), 'utf8'));
    if (!data || typeof data !== 'object') continue;
    if (filename === 'rescue-contacts.json' && Array.isArray(data.records)) for (const r of data.records) {
      if (!r || typeof r !== 'object') continue;
      const base = { iso: scalarValue(r.iso) };
      const orgOrRegion = textValue(r.organization) || textValue(r.region);
      const href = r.entryType === 'organization' ? route('#/rescue', { ...base, org: base.iso + ':' + orgOrRegion }) : route('#/rescue', base);
      const scopeDesc = r.serviceScope && typeof r.serviceScope === 'object' && r.serviceScope.description && typeof r.serviceScope.description === 'object' ? r.serviceScope.description : null;
      add(orgOrRegion, 'Rescue contacts', href, compact([r.organization, r.region, r.city, r.state, r.iso, r.iso3, r.aliases, directory.names(r.iso), r.services, scopeDesc?.en, scopeDesc?.zh]));
      add(r.region, 'Countries & regions', route('#/rescue', base), compact([r.aliases, directory.names(r.iso), r.iso, r.iso3]));
    }
    else if (Array.isArray(data.features)) for (const f of data.features) {
      if (!f || typeof f !== 'object') continue;
      const p = f.properties;
      if (!p || typeof p !== 'object' || Array.isArray(p)) continue;
      const eventType = scalarValue(p.eventtype);
      const eventId = scalarValue(p.eventid);
      if (!eventType || !eventId) continue;
      const mode = filename === 'gdacs-events.json' ? 'live' : 'history';
      const id = [eventType, eventId, scalarValue(p.episodeid)].join(':');
      const htmlDesc = stripHtml(p.htmldescription);
      const plainDesc = stripHtml(p.description);
      const rawName = textValue(p.name);
      const label = (rawName === 'Event in rss format' ? htmlDesc : rawName) || plainDesc || htmlDesc || (eventType + ' ' + eventId);
      const summary = (plainDesc || htmlDesc).slice(0, 140);
      add(label, mode === 'live' ? 'Live disasters' : 'Disaster history', route('#/disasters', { mode, event: id }), compact([eventType, eventId, p.country, p.iso3, p.alertlevel, textDate(p.fromdate), textDate(p.todate), summary]));
    }
    else if (Array.isArray(data.earthquakes)) for (const q of data.earthquakes) {
      if (!q || typeof q !== 'object') continue;
      const mag = scalarValue(q.magnitude), place = textValue(q.place);
      if (!mag && !place) continue;
      add('M' + mag + ' · ' + place, 'Live earthquakes', route('#/disasters', { mode: 'live', event: q.id }), compact([place, q.id, mag ? 'M' + mag : '', isoDate(q.time)]));
    }
    else if (Array.isArray(data.rows)) for (const r of data.rows) {
      if (!Array.isArray(r)) continue;
      const mag = scalarValue(r[4]), place = textValue(r[5]);
      if (!mag && !place) continue;
      add('M' + mag + ' · ' + place, 'Earthquake history', route('#/disasters', { mode: 'history', event: r[7] || [r[0], r[1], r[2]].join(':') }), compact([place, r[6], r[7], mag ? 'M' + mag : '', isoDate(r[0])]));
    }
    else if (filename === 'china-warning-history.json' && Array.isArray(data.records)) for (const r of data.records) {
      if (!r || typeof r !== 'object') continue;
      const a = r.alert;
      if (!a || typeof a !== 'object' || Array.isArray(a)) continue;
      const desc = a.Description && typeof a.Description === 'object' && !Array.isArray(a.Description) ? a.Description : null;
      const localizedDesc = desc ? textValue(desc.Localized) : textValue(a.Description);
      const englishDesc = desc ? textValue(desc.English) : '';
      const areaList = Array.isArray(a.Area)
        ? a.Area.map(x => typeof x === 'string' ? textValue(x) : (x && typeof x === 'object' ? textValue(x.Name) : '')).filter(Boolean)
        : (a.Area && typeof a.Area === 'object' ? [textValue(a.Area.Name)].filter(Boolean) : [textValue(a.Area)].filter(Boolean));
      const alertId = scalarValue(a.AlertID) || scalarValue(a.alertId) || scalarValue(a.id);
      const label = localizedDesc || textValue(a.HeadlineText) || textValue(a.title) || textValue(a.Type);
      add(label, 'China warning history', route('#/database', { category: 'china', q: alertId || textValue(a.title) }), compact([alertId, a.Type, scalarValue(a.Level) || scalarValue(a.AlarmLevel), textValue(a.SenderName) || textValue(a.Source), areaList.join(' '), a.HeadlineText, englishDesc]));
    }
    generic(data);
  }
  // Future static pages and linked content records need no search UI changes.
  for(const filename of fs.readdirSync(root)) if(filename.endsWith('.html')&&filename!=='index.html') {
    const html=fs.readFileSync(path.join(root,filename),'utf8');
    const title=html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||filename;
    add(title,'Pages','./'+filename,html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' '));
  }
  return {version:1,documents};
}
