/* ==== api.js（自小程序 utils/api.js 移植，逻辑保持一致） ==== */
(function () {
  var module = { exports: {} };
  var exports = module.exports;
/**
 * 数据获取适配层
 * ================================================================
 * 根据 utils/config.js 中 dataSource 的配置，从真实接口或演示数据
 * 获取预警与天气信息。支持按区域（省份 → 城市）查询，覆盖全国。
 * 所有入口统一返回：
 *   { ok, mock, source, alerts, weather, error }
 *
 * 设计约定：
 * 1. 真实接口失败时不会回退演示数据（避免误导用户），而是返回 error 供页面展示错误态；
 * 2. 查询目标城市：页面传入 region（用户选择的省份对应城市）→ 兜底 config.defaultCity；
 * 3. 预警数据按城市分别缓存（config.cacheMinutes 分钟），减少接口配额消耗；
 * 4. 华风 q 坐标顺序为「纬度,经度」。
 * ================================================================
 */
const config = __require('config');
const mock = __require('data');
const cities = __require('cities');
const i18n = __require('i18n');

const LEVELS = mock.LEVELS;
const ALERT_CACHE_PREFIX = 'alerts_cache_';
const WEATHER_CACHE_PREFIX = 'weather_cache_';
const REGION_STORAGE_KEY = 'selected_region';
const DATA_SOURCE_STORAGE_KEY = 'data_source_override';

/**
 * 生效数据源：优先设置页（utils 缓存覆盖），否则用 utils/config.js 配置。
 * 设置页切换后无需改代码，重新加载即生效。
 */
function effectiveDataSource() {
  let ds = config.dataSource;
  try {
    const ov = wx.getStorageSync(DATA_SOURCE_STORAGE_KEY);
    // 演示数据仅可通过 utils/config.js 手动切换，设置页不提供该选项；
    // 忽略历史残留的 mock 覆盖，避免界面被锁在演示模式
    if (ov === 'weathercn') {
      ds = ov;
    }
  } catch (e) {
    // 读取失败沿用配置值
  }
  return ds;
}

/* ---------- 基础工具 ---------- */

function request(url) {
  return readSharedSnapshot(new URL(url).pathname);
}

var snapshotPromise = null, snapshotLoadedAt = 0;
var snapshotInfo = { checked: 0, total: 77, fromCache: false, cachedAt: 0 };
var snapshotEntries = {};
var cachedSnapshots = new WeakSet();
var snapshotHistoryRestored = false;

function validEntry(entry) {
  const list = entry && (Array.isArray(entry.data) ? entry.data : entry.data && entry.data.alerts);
  return Array.isArray(list) && list.every(item => item && typeof item === 'object' && !Array.isArray(item) &&
    [item.AlertID, item.alertId, item.id, item.HeadlineText, item.headlineText, item.title, item.Description?.Localized, item.Description].some(identity =>
      typeof identity === 'string' && identity.trim() || typeof identity === 'number' && Number.isFinite(identity)));
}

function rememberSnapshotEntries(entries) {
  // Partial publications must not erase a city's last successful scan.
  Object.keys(entries).forEach(function (route) {
    const entry = entries[route], previous = snapshotEntries[route];
    if (validEntry(entry) &&
        window.__modules.reliability.freshness(entry.checkedAt) !== 'unavailable' &&
        (!previous || entry.checkedAt >= previous.checkedAt)) snapshotEntries[route] = entry;
  });
}

function restoreSnapshotHistory() {
  if (snapshotHistoryRestored) return;
  snapshotHistoryRestored = true;
  try {
    // Existing browsers may only have the previous snapshot cache.
    const cached = wx.getStorageSync('shared_snapshot_cache');
    rememberSnapshotEntries(cached?.snapshot?.entries || {});
    const snapshot = wx.getStorageSync('shared_snapshot_history');
    rememberSnapshotEntries(snapshot?.entries || {});
  } catch (e) { /* History can still be read from the current session. */ }
}

function applySnapshot(snapshot) {
  if (!snapshot || snapshot.version !== 1 || !snapshot.entries ||
      typeof snapshot.entries !== 'object' || Array.isArray(snapshot.entries)) { throw new Error('Invalid snapshot'); }
  rememberSnapshotEntries(snapshot.entries);
  const coverage = snapshotCoverage(snapshot);
  snapshotInfo.checked = coverage?.fresh || 0;
  if (coverage) snapshotInfo.total = coverage.total;
  return snapshot;
}

function loadSharedSnapshot() {
  restoreSnapshotHistory();
  if (!snapshotPromise || Date.now() - snapshotLoadedAt >= 60000) {
    snapshotLoadedAt = Date.now();
    try { wx.setStorageSync('shared_snapshot_reads', (Number(wx.getStorageSync('shared_snapshot_reads')) || 0) + 1); } catch (e) { /* Local statistics must not block downloads. */ }
    snapshotPromise = fetch('public-data/warnings.json?updated=' + snapshotLoadedAt, { cache: 'no-store', signal: AbortSignal.timeout(10000) })
      .then(function (res) {
        if (!res.ok) { throw new Error('Shared snapshot unavailable'); }
        return res.json();
      }).then(function (snapshot) {
        var applied = applySnapshot(snapshot);
        snapshotInfo.fromCache = false;
        try {
          wx.setStorageSync('shared_snapshot_cache', { savedAt: Date.now(), snapshot: applied });
          wx.setStorageSync('shared_snapshot_history', { entries: snapshotEntries });
        } catch (e) { /* Best effort: caching must never block. */ }
        return applied;
      }).catch(function (error) {
        snapshotInfo.checked = 0;
        // Offline or transient failure: fall back to the last successfully downloaded
        // snapshot. Entries still pass through the same 6-hour freshness check, so
        // stale data never masquerades as a current warning.
        var cached = null;
        try { cached = wx.getStorageSync('shared_snapshot_cache'); } catch (e) { /* ignore */ }
        if (cached && cached.snapshot) {
          snapshotInfo.fromCache = true;
          snapshotInfo.cachedAt = cached.savedAt || 0;
          var historical = applySnapshot(cached.snapshot);
          cachedSnapshots.add(historical);
          snapshotInfo.checked = 0;
          return historical;
        }
        throw error;
      });
  }
  return snapshotPromise;
}

function snapshotCoverage(snapshot) {
  const entries = snapshot?.entries;
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) return null;
  const reliability = window.__modules.reliability;
  const now = Date.now();
  const locationKeys = new Set(cities.PROVINCES.flatMap(province =>
    cities.getCitiesOfProvince(province.name).map(city => city.key)).filter(Boolean));
  const coverage = { total: locationKeys.size, fresh: 0, older: 0, missing: 0,
    cached: cachedSnapshots.has(snapshot), nextExpiry: Infinity };
  for (const key of locationKeys) {
    const route = '/alerts/v1/' + key + '.json';
    const entry = entries[route];
    const state = entryState(route, entry, now);
    if (state === 'available') {
      coverage.fresh++;
      coverage.nextExpiry = Math.min(coverage.nextExpiry, entry.checkedAt + reliability.maxAge);
    } else if (state === 'outdated') {
      coverage.older++;
    } else {
      coverage.missing++;
    }
  }
  return coverage.total ? coverage : null;
}

function entryState(route, entry, now) {
  return validEntry(entry) && !(entry.checkedAt < snapshotEntries[route]?.checkedAt)
    ? window.__modules.reliability.freshness(entry.checkedAt, now) : 'unavailable';
}

function readSharedSnapshot(route, requirePublished) {
  return loadSharedSnapshot().then(function (snapshot) {
    if (requirePublished && cachedSnapshots.has(snapshot)) throw new Error('Could not download published warnings');
    var entry = snapshot.entries[route];
    if (entry && route.startsWith('/alerts/') && !validEntry(entry)) throw new Error('Invalid warning payload');
    if (!entry || window.__modules.reliability.freshness(entry.checkedAt) !== 'available' ||
        entry.checkedAt < snapshotEntries[route]?.checkedAt) {
      var error = new Error(entry ? 'outdated' : 'pending');
      error.code = entry ? 'outdated' : 'pending';
      throw error;
    }
    var data = JSON.parse(JSON.stringify(entry.data));
    data.fetchedAt = entry.checkedAt;
    return data;
  });
}

function readCache(key, minutes) {
  try {
    const data = wx.getStorageSync(key);
    if (!data || !data.time) {
      return null;
    }
    const expires =
      (minutes !== undefined ? minutes : config.cacheMinutes) * 60 * 1000;
    if (window.__modules.reliability.freshness(data.time) !== 'available' || Date.now() - data.time >= expires) {
      return null;
    }
    if (Array.isArray(data.value)) { data.value.fetchedAt = data.time; }
    if (Array.isArray(data.value)) data.value.forEach(function (alert) { if (alert && typeof alert === 'object') alert.checkedAt = data.time; });
    return data.value;
  } catch (e) {
    return null;
  }
}

function writeCache(key, value) {
  try {
    wx.setStorageSync(key, { time: value && value.fetchedAt || Date.now(), value: value });
  } catch (e) {
    // 缓存失败不影响主流程
  }
}

function cacheTime(key) {
  try { return (wx.getStorageSync(key) || {}).time || null; }
  catch (e) { return null; }
}

/* 内存预警注册表：缓存 TTL 过期或跨缓存读取时，详情页仍可凭 id 取到本次会话已加载的预警 */
var ALERT_REGISTRY = {};
function rememberAlerts(alerts) {
  (alerts || []).forEach(function (a) {
    if (a && a.id) { ALERT_REGISTRY[a.id] = a; }
  });
}
function writeAlertCache(key, alerts) {
  rememberAlerts(alerts);
  writeCache(key, alerts);
}

function pickFirst(data) {
  if (Array.isArray(data)) {
    return data[0] || null;
  }
  if (data && Array.isArray(data.items)) {
    return data.items[0] || null;
  }
  return data || null;
}

function normalizeLevelKey(raw) {
  const map = {
    '1': 'red', '2': 'orange', '3': 'yellow', '4': 'blue',
    red: 'red', orange: 'orange', yellow: 'yellow', blue: 'blue',
    红: 'red', 橙: 'orange', 黄: 'yellow', 蓝: 'blue',
    红色: 'red', 橙色: 'orange', 黄色: 'yellow', 蓝色: 'blue',
    extreme: 'red', severe: 'orange', moderate: 'yellow', minor: 'blue'
  };
  const key = map[String(raw || '').toLowerCase()];
  return key || 'unknown';
}

/**
 * 影响区域字段在官方接口中可能是字符串、数组或对象，
 * 统一转换为可读文本；传入城市名时对未带城市前缀的区县名补全（如“天河区”→“广州市天河区”）。
 */
function stringifyArea(area, cityName) {
  if (!area) {
    return '';
  }
  let text;
  if (typeof area === 'string') {
    text = area;
  } else if (Array.isArray(area)) {
    text = area
      .map(function (a) {
        if (!a) {
          return '';
        }
        if (typeof a === 'string') {
          return a;
        }
        return a.LocalizedName || a.EnglishName || a.Name || a.name || '';
      })
      .filter(Boolean)
      .join('、');
  } else {
    text =
      area.LocalizedName || area.EnglishName || area.Name || area.name || String(area);
  }
  // 区县名补全城市前缀：接口常只返回“天河区”，展示为“广州市天河区”
  if (cityName && text) {
    const shortName = cityName.replace(/市$/, '');
    if (text.indexOf(cityName) < 0 && text.indexOf(shortName) < 0) {
      const first = text.split('、')[0];
      text = cityName + first + text.slice(first.length);
    }
  }
  return text;
}

/**
 * 发布单位字段名在不同数据源中不一致，取多个候选。
 */
function pickSource(item) {
  const v =
    item.SenderName || item.senderName ||
    item.Source || item.source ||
    item.SourceName || item.sourceName ||
    item.Sender || item.sender ||
    '';
  return v || '气象部门';
}

function formatTime(t) {
  if (!t) {
    return '';
  }
  if (typeof t === 'number') {
    const d = new Date(t);
    const pad = function (n) {
      return n < 10 ? '0' + n : '' + n;
    };
    return (
      d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
    );
  }
  return String(t).replace('T', ' ').slice(0, 16);
}

/**
 * 从预警正文中尽力提取防御指南分条（按“防御指南/防范指南”之后分句）
 */
function splitDefense(content) {
  if (!content) {
    return [];
  }
  let text = String(content);
  const mark1 = text.indexOf('防御指南');
  const mark2 = text.indexOf('防范指南');
  if (mark1 > -1) {
    text = text.slice(mark1 + 4);
  } else if (mark2 > -1) {
    text = text.slice(mark2 + 4);
  }
  const parts = text
    .split(/(?:[；;]\s*|\n+|(?:\d+[\.、]))/)
    .map(function (s) {
      return s.trim();
    })
    .filter(function (s) {
      return s.length > 3;
    });
  return parts
    .slice(0, 8)
    .map(function (s) {
      return s.replace(/^[（(]?\d+[）).、]\s*/, '');
    });
}

/**
 * 把任意来源的预警字段统一为页面使用的结构
 */
/**
 * 从预警正文中提取受影响区县（华风 Area[].Text 含区县级信息，如“广州市越秀区、天河区”）。
 * @returns {{list: string[], focus: string[]}} list=全部受影响区县（去重保序）；
 *   focus=正文中“其中/尤其/特别是/最”等词后出现的区县（判断受影响最重的区）
 */
function extractDistricts(text) {
  const list = [];
  const focus = [];
  if (!text) {
    return { list: list, focus: focus };
  }
  const exclude = /(风景区|开发区|高新区|工业园区|保税区|度假区|示范区|科技园)/;
  const re = /([\u4e00-\u9fff]{1,4}(?:区|县))/g;
  const seen = {};
  const matches = [];
  let m;
  while ((m = re.exec(text))) {
    // 清洗：去掉城市前缀与引导词（“北京市朝阳区”→“朝阳区”，“其中朝阳区”→“朝阳区”），并记录清洗后区名的真实位置
    let d = m[1];
    let pos = m.index;
    const si = d.lastIndexOf('市');
    if (si > -1) {
      d = d.slice(si + 1);
      pos += si + 1;
    }
    const lead = d.match(/^(重点关注|其中|包括|预计|位于|主要在|重点|关注|全市|及|和|点)/);
    if (lead) {
      d = d.slice(lead[0].length);
      pos += lead[0].length;
    }
    if (!d || d.length < 2 || exclude.test(d)) {
      continue;
    }
    // 位置记录保留全部出现（供重点区判断），展示列表去重
    matches.push({ name: d, index: pos });
    if (!seen[d]) {
      seen[d] = true;
      list.push(d);
    }
  }
  // 重点影响区：正文中“其中/尤其/特别是/尤为/最”之后 20 字内出现的区县
  // （用位置索引判断，避免字符串切片截断产生半个区名）
  const kwRe = /重点关注|其中|尤其|特别是|尤为|最/g;
  let kwm;
  while ((kwm = kwRe.exec(text))) {
    const kp = kwm.index;
    matches.forEach(function (mt) {
      if (mt.index >= kp && mt.index <= kp + 20 && focus.indexOf(mt.name) < 0) {
        focus.push(mt.name);
      }
    });
  }
  return { list: list, focus: focus };
}

/**
 * 组装影响区域：优先从正文提取区县级信息（带城市前缀）；
 * 正文无区县时回退 Area 字段（可能是城市级），再回退城市名。
 * 非中文语言（en-us 请求）：区县名仅官方以中文提供，直接使用接口的英文城市名，
 * 避免在非中文界面出现中文区县。
 */
function buildArea(item, cityName, lang) {
  const areaRaw = item.Area || item.area;
  const firstArea = Array.isArray(areaRaw) ? areaRaw[0] : areaRaw;
  const textRaw =
    item.Text || item.AlertText || item.alertText ||
    (firstArea && (firstArea.Text || firstArea.text)) ||
    (firstArea && (firstArea.Summary || firstArea.summary)) || '';
  if (lang && lang !== 'zh') {
    const fallback = stringifyArea(areaRaw, '');
    return { area: fallback || '', focus: [] };
  }
  const d = extractDistricts(textRaw);
  if (d.list.length) {
    return { area: (cityName || '') + d.list.join('、'), focus: d.focus };
  }
  const fallback = stringifyArea(areaRaw, cityName);
  return { area: fallback || (cityName || ''), focus: d.focus };
}

/**
 * 从正文中提取具体发布单位（如“广州市气象台”），提取不到时回退 Source 字段。
 */
function extractPublisher(text) {
  if (!text) {
    return '';
  }
  const m = String(text).match(/([\u4e00-\u9fff]{2,12}?(?:气象台|气象局|应急管理厅|应急管理局|人民政府))/);
  return m ? m[1] : '';
}

function officialInstructions(content) {
  const text = String(content || '');
  const heading = /防[御范](?:指南|指引)[：:\s]*/.exec(text);
  return heading ? text.slice(heading.index + heading[0].length).trim() : '';
}

function reportedWarningAreas(area) {
  const values = Array.isArray(area) ? area : [area];
  return values.flatMap(value => {
    const name = typeof value === 'string' ? value : value && (value.LocalizedName || value.Name || value.name || value.EnglishName);
    return typeof name === 'string' ? name.split(/[、；;]+/).map(part => part.trim()).filter(Boolean) : [];
  });
}

function warningRevision(alert) {
  const reliability = window.__modules.reliability;
  const level = reliability.alertLevels.indexOf(alert.level);
  return {
    rank: level < 0 ? 0 : reliability.alertLevels.length - level,
    areas: alert.reportedAreas,
    end: reliability.warningPeriod(alert).end,
    cancelled: alert.cancelled
  };
}

let warningHistory;
async function loadWarningChanges(alert) {
  const revisions = window.NDAlertRevisions;
  const current = warningRevision(alert);
  if (current.cancelled) return ['cancelled'];
  if (!alert.providerId || !alert.cityName || !Number.isFinite(alert.checkedAt)) return [];
  const locationKey = cities.getLocationKey(alert.cityName);
  if (!locationKey) return [];
  if (!warningHistory) {
    warningHistory = fetch('public-data/china-warning-history.json', { cache: 'no-cache', signal: AbortSignal.timeout(12000) })
      .then(response => {
        if (!response.ok) throw Error('Warning archive unavailable');
        return response.json();
      }).then(data => data.records || []).catch(() => { warningHistory = null; return []; });
  }
  const earlier = (await warningHistory).filter(record => {
    const id = record.alert?.AlertID ?? record.alert?.alertId ?? record.alert?.id;
    return record.route === '/alerts/v1/' + locationKey + '.json' && String(id) === alert.providerId &&
      Number.isFinite(record.lastSeen) && record.lastSeen < alert.checkedAt;
  }).sort((a, b) => b.lastSeen - a.lastSeen);
  for (const record of earlier) {
    const previous = normalizeAlert(record.alert, { city: alert.cityName, lang: 'zh' });
    const changes = revisions.compare(warningRevision(previous), current, { expansion: true });
    if (changes.length || previous.cancelled) return changes;
    if (previous.content !== alert.content || previous.title !== alert.title) return ['revised'];
  }
  return [];
}

function normalizeAlert(item, opts) {
  if (!item) {
    return null;
  }
  const type = item.Type || item.Category || item.type || '气象';
  const level = normalizeLevelKey(item.Level || item.AlarmLevel || item.Severity || item.level);
  const lv = LEVELS[level] || { name: '级别未知', color: '#8b989d', bg: 'transparent' };
  const areaRaw = item.Area || item.area;
  const firstArea = Array.isArray(areaRaw) ? areaRaw[0] : areaRaw;
  const globalStart = item.StartTime || item.startTime;
  const globalEnd = item.ExpirationTime || item.expirationTime || item.EndTime || item.endTime;
  const reportedStart = globalStart || firstArea?.StartTime || firstArea?.startTime;
  const startTime = globalStart || item.IssueTime || item.issueTime || reportedStart || '';
  const endTime = globalEnd || firstArea?.EndTime || firstArea?.endTime || '';
  function areaCancelled(area) {
    const action = area?.LastAction;
    return !!action && /cancel|解除|撤销|取消|终止/i.test([action.English, action.Localized].join(' '));
  }
  const areaPeriods = Array.isArray(areaRaw) && areaRaw.length > 1 ? areaRaw.map(area => ({
    name: reportedWarningAreas(area).join('、'),
    start: window.__modules.reliability.warningTime(area?.StartTime || area?.startTime || globalStart),
    end: window.__modules.reliability.warningTime(area?.EndTime || area?.endTime || globalEnd),
    cancelled: areaCancelled(area)
  })) : [];
  const title =
    item.HeadlineText || item.headlineText ||
    (item.Description && item.Description.Localized) ||
    item.title || (type + '预警');
  const content =
    item.Text || item.text || item.AlertText || item.alertText ||
    (firstArea && (firstArea.Text || firstArea.text)) ||
    (firstArea && (firstArea.Summary || firstArea.summary)) ||
    item.Summary || item.summary || '';
  const areaInfo = buildArea(item, opts && opts.city, 'zh');
  const rawId = item.AlertID || item.alertId || item.id || (type + '_' + String(startTime));
  const publisher = extractPublisher(content) || pickSource(item);
  return {
    id: 'wc_' + String(rawId),
    providerId: String(item.AlertID ?? item.alertId ?? item.id ?? ''),
    reportedAreas: reportedWarningAreas(areaRaw),
    areaPeriods: areaPeriods,
    noticePeriod: {
      start: window.__modules.reliability.warningTime(reportedStart),
      end: window.__modules.reliability.warningTime(endTime)
    },
    issuedAt: window.__modules.reliability.warningTime(item.IssueTime || item.issueTime),
    cityName: (opts && opts.city) || '',
    type: type,
    level: level,
    levelName: lv.name,
    color: lv.color,
    bg: lv.bg,
    title: title,
    area: areaInfo.area || '待补充',
    focusArea: areaInfo.focus.length ? areaInfo.focus.join('、') : '',
    startsAt: window.__modules.reliability.warningTime(startTime),
    endsAt: window.__modules.reliability.warningTime(endTime),
    cancelled: /解除|撤销|取消|终止/.test(title) || areaCancelled(firstArea),
    time: formatTime(startTime),
    source: publisher,
    issuingAgency: item.SenderName || item.senderName || item.Sender || item.sender || extractPublisher(content) || extractPublisher(pickSource(item)),
    sourceUrl: safeSourceUrl(item.MobileLink || item.Link || ''),
    noticeUrl: safeSourceUrl(item.Link) || safeSourceUrl(item.MobileLink),
    instructions: [item.Instruction, item.Instructions, firstArea?.Instruction, firstArea?.Instructions]
      .find(value => typeof value === 'string' && value.trim()) || officialInstructions(content),
    duration: formatTime(startTime) + (endTime ? ' 至 ' + formatTime(endTime) : ''),
    summary: (firstArea && (firstArea.Summary || firstArea.summary)) || item.Summary || item.summary || '',
    content: content || title,
    defense: splitDefense(content)
  };
}

function safeSourceUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'http:' && url.hostname === 'm.weathercn.com') url.protocol = 'https:';
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch (e) { return ''; }
}

function cityFreshness(region) {
  const r = normalizeRegion(region);
  const key = cities.getLocationKey(r.city) || (r.city === config.defaultCity.name && config.defaultCity.locationKey);
  const entry = key && snapshotEntries['/alerts/v1/' + key + '.json'];
  const cached = wx.getStorageSync(ALERT_CACHE_PREFIX + r.cacheKey);
  return { checkedAt: entry ? entry.checkedAt : (cached && cached.time || null) };
}

// Historical summaries are separate from the current-warning API. Never renew
// their timestamp or use them as evidence that there are no current warnings.
function lastKnownCityWarnings(region) {
  restoreSnapshotHistory();
  const r = normalizeRegion(region);
  const key = cities.getLocationKey(r.city) || (r.city === config.defaultCity.name && config.defaultCity.locationKey);
  const entry = key && snapshotEntries['/alerts/v1/' + key + '.json'];
  const cached = wx.getStorageSync(ALERT_CACHE_PREFIX + r.cacheKey);
  const candidates = [];
  if (entry) {
    const list = Array.isArray(entry.data) ? entry.data : entry.data && entry.data.alerts;
    if (Array.isArray(list) && list.every(item => item && typeof item === 'object')) {
      candidates.push({ checkedAt: entry.checkedAt, alerts: normalizedNotices(list, r.city, entry.checkedAt) });
    }
  }
  if (cached && Array.isArray(cached.value)) candidates.push({ checkedAt: cached.time, alerts: cached.value });
  return candidates.filter(item => window.__modules.reliability.freshness(item.checkedAt) !== 'unavailable')
    .sort((a, b) => b.checkedAt - a.checkedAt)[0] || null;
}

// A successful scan can outlive individual warning periods. Retain the
// complete scan for history, but use only valid notices to color a city.
function activeCityWarnings(alerts, checkedAt, now = Date.now()) {
  const policy = window.__modules.reliability;
  return alerts.filter(alert => {
    const periods = alert.areaPeriods?.length ? alert.areaPeriods :
      [{ ...(alert.noticePeriod || policy.warningPeriod(alert)), cancelled: alert.cancelled }];
    return periods.some(area => policy.warningValidity({
      title: alert.title, checkedAt, startsAt: area.start, endsAt: area.end, cancelled: area.cancelled
    }, now) === 'active');
  });
}

function cityMapStatus(alerts, checkedAt, now = Date.now()) {
  const policy = window.__modules.reliability;
  const active = activeCityWarnings(alerts, checkedAt, now);
  // When only expired or unconfirmed notices remain, we cannot infer an
  // all-clear. A genuine empty response is the only green marker.
  const unavailable = policy.freshness(checkedAt, now) !== 'available' || (alerts.length > 0 && !active.length);
  return { checkedAt, count: unavailable ? alerts.length : active.length,
    level: policy.highestAlertLevel(active), unavailable };
}

function lastKnownCityStatus(region) {
  const latest = lastKnownCityWarnings(region);
  return latest ? { checkedAt: latest.checkedAt, count: latest.alerts.length, level: window.__modules.reliability.highestAlertLevel(latest.alerts) } : null;
}

/* ---------- 区域处理 ---------- */

/**
 * 规范化查询区域：region 缺省时回退 config.defaultCity
 * @param {{province?: string, city?: string, adcode?: string}} [region]
 */
function normalizeRegion(region) {
  if (region && region.city) {
    return {
      province: region.province || '',
      city: region.city,
      adcode: region.adcode || '',
      cacheKey: region.adcode || region.city
    };
  }
  return {
    province: '',
    city: config.defaultCity.name,
    adcode: config.defaultCity.adcode || '',
    cacheKey: config.defaultCity.adcode || config.defaultCity.name
  };
}

/** 读取用户选择的区域（供详情页读取对应缓存） */
function getCurrentRegion() {
  let region = null;
  try {
    region = wx.getStorageSync(REGION_STORAGE_KEY) || null;
  } catch (e) {
    region = null;
  }
  return normalizeRegion(region);
}

/* ---------- 华风爱科（中国气象局授权官方数据） ---------- */

function weathercnResolveKey(apiKey, host, region) {
  // 1) 配置了默认城市 Location Key 且查询的就是该城市时直接使用
  if (config.defaultCity.locationKey && region.city === config.defaultCity.name) {
    return Promise.resolve(config.defaultCity.locationKey);
  }
  // 2) 命中 cities.js 预填的常用城市 Key → 直接使用，省 1 次定位解析请求
  const preKey = cities.getLocationKey(region.city);
  if (preKey) {
    return Promise.resolve(preKey);
  }
  // 3) 兜底：按城市名搜索（支持任意城市）
  const url =
    host + '/locations/v1/cities/translate?apikey=' + apiKey +
    '&q=' + encodeURIComponent(region.city) +
    '&language=zh-cn&details=false';
  return request(url).then(function (data) {
    const item = pickFirst(data);
    if (item && item.Key) {
      return item.Key;
    }
    throw new Error('城市「' + region.city + '」解析失败，请检查城市名称或网络');
  });
}

/**
 * 华风接口统一请求 zh-cn（中文原文），所有语言的界面文案
 * 由 utils/i18n.js 在页面层翻译——保证西/法/意等语言完整对应。
 */
function normalizedNotices(data, city, checkedAt) {
  const list = Array.isArray(data) ? data : data.alerts;
  const normalized = [];
  const indices = new Map();
  for (const item of list) {
    const alert = normalizeAlert(item, { city, lang: i18n.getLang() });
    if (!alert) continue;
    // A publisher can use the same identifier for multiple affected areas.
    // Only collapse repeat notices for the same area and provider identifier.
    const key = alert.providerId && JSON.stringify([alert.providerId, [...alert.reportedAreas].sort()]);
    if (key && indices.has(key)) {
      const index = indices.get(key);
      const previous = normalized[index];
      const issued = alert.issuedAt || alert.startsAt || 0;
      const earlier = previous.issuedAt || previous.startsAt || 0;
      if (issued > earlier || (issued === earlier && alert.cancelled)) normalized[index] = alert;
    } else {
      if (key) indices.set(key, normalized.length);
      normalized.push(alert);
    }
  }
  normalized.fetchedAt = checkedAt;
  normalized.forEach(alert => { alert.checkedAt = checkedAt; });
  return normalized;
}

// Compute the landing summary from the same city validity rules as the map.
// Reading the snapshot directly avoids 77 extra storage writes on every visit.
function cityOverview(snapshot, places, now = Date.now()) {
  if (!snapshot?.entries || cachedSnapshots.has(snapshot)) return null;
  const markers = [];
  let checked = 0, confirmed = 0, warned = 0, latest = 0;
  for (const place of places) {
    const route = '/alerts/v1/' + cities.getLocationKey(place.name) + '.json';
    const entry = snapshot.entries[route];
    if (entryState(route, entry, now) !== 'available') continue;
    let status;
    try {
      const notices = normalizedNotices(entry.data, place.name, entry.checkedAt);
      status = cityMapStatus(notices, entry.checkedAt, now);
    } catch (_) {
      // A malformed city cannot invalidate the other monitors.
      continue;
    }
    checked++;
    latest = Math.max(latest, entry.checkedAt);
    if (!status.unavailable) {
      confirmed++;
      if (status.count) {
        warned++;
        markers.push({ place, count: status.count, level: status.level, checkedAt: status.checkedAt });
      }
    }
  }
  return { checked, confirmed, warned: confirmed ? warned : null, total: places.length, latest, markers };
}

function weathercnFetchAlerts(apiKey, host, locationKey, region, requirePublished) {
  const url =
    host + '/alerts/v1/' + locationKey + '.json?apikey=' + apiKey +
    '&details=true&language=zh-cn';
  return readSharedSnapshot(new URL(url).pathname, requirePublished).then(function (data) {
    return normalizedNotices(data, region?.city, data.fetchedAt);
  });
}

function weathercnFetchWeather(apiKey, host, locationKey) {
  const url =
    host + '/currentconditions/v1/' + locationKey + '.json?apikey=' + apiKey +
    '&language=zh-cn';
  return request(url).then(function (data) {
    const item = pickFirst(data);
    if (!item) {
      return null;
    }
    const temp = item.Temperature && item.Temperature.Metric
      ? Math.round(item.Temperature.Metric.Value) + '℃'
      : '';
    const wind =
      item.Wind && item.Wind.Direction && item.Wind.Speed && item.Wind.Speed.Metric
        ? item.Wind.Direction.Localized + item.Wind.Speed.Metric.Value + 'km/h'
        : '';
    return {
      weather: item.WeatherText || '',
      isDay: item.IsDayTime,
      temp: temp,
      wind: wind,
      aqi: ''
    };
  });
}

/* ---------- 统一入口 ---------- */

/**
 * 获取预警 + 天气摘要（按区域）
 * @param {{province?: string, city?: string, adcode?: string}} [region]
 * @returns Promise<{ ok, mock, source, alerts, weather, error }>
 */
function fetchAll(region, { requirePublished = false } = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.resolve({ ok: false, alerts: [], weather: null, error: 'offline', errorCode: 'offline' });
  }
  return new Promise(function (resolve) {
    const source = effectiveDataSource();
    const r = normalizeRegion(region);
    // 数据统一为中文原文，界面语言在页面层翻译，缓存无需按语言隔离
    const alertCacheKey = ALERT_CACHE_PREFIX + r.cacheKey;
    const weatherCacheKey = WEATHER_CACHE_PREFIX + r.cacheKey;

    if (source === 'weathercn') {
      const cfg = config.weathercn;
      if (!cfg.apiKey) {
        resolve({
          ok: false,
          mock: false,
          source: '华风爱科天气API',
          alerts: [],
          weather: null,
          error: '未配置华风爱科 API Key，请在 js/config.js 中填写'
        });
        return;
      }
      const cachedAlerts = !requirePublished && readCache(alertCacheKey);
      if (cachedAlerts) {
        rememberAlerts(cachedAlerts);
        resolve({
          ok: true,
          mock: false,
          source: '华风爱科天气API（中国气象局授权）',
          alerts: cachedAlerts,
          weather: readCache(weatherCacheKey, config.cacheWeatherMinutes),
          fromCache: true,
          fetchedAt: cacheTime(alertCacheKey)
        });
        return;
      }
      weathercnResolveKey(cfg.apiKey, cfg.host, r)
        .then(function (locationKey) {
          return Promise.all([
            weathercnFetchAlerts(cfg.apiKey, cfg.host, locationKey, r, requirePublished),
            weathercnFetchWeather(cfg.apiKey, cfg.host, locationKey).catch(function () {
              return null;
            })
          ]);
        })        .then(function (results) {
          writeAlertCache(alertCacheKey, results[0]);
          if (results[1]) {
            writeCache(weatherCacheKey, results[1]);
          }
          resolve({
            ok: true,
            mock: false,
            source: '华风爱科天气API（中国气象局授权）',
            alerts: results[0],
            weather: results[1],
            fetchedAt: results[0].fetchedAt
          });
        })
        .catch(function (err) {
          resolve({
            ok: false,
            mock: false,
            source: '华风爱科天气API',
            alerts: [],
            weather: null,
            errorCode: err && err.code || 'unavailable',
            error: err && err.message ? err.message : '预警获取失败'
          });
        });
      return;
    }

    // mock 演示模式：按所选省份展示该省省会城市的演示预警
    resolve({
      ok: true,
      mock: true,
      source: '演示数据',
      alerts: mock.getAlerts(),
      weather: mock.getWeatherSummary()
    });
  });
}

/**
 * 按 ID 获取单条预警（从当前区域的缓存读取，其次演示数据）
 */
function getAlertById(id) {
  const r = getCurrentRegion();
  const cached = readCache(ALERT_CACHE_PREFIX + r.cacheKey);
  if (cached && cached.length) {
    const found = cached.find(function (a) {
      return a.id === id;
    });
    if (found) {
      return found;
    }
  }
  return ALERT_REGISTRY[id] || null;
}

// Shared warning URLs also work in a browser that has never opened the city.
async function loadAlertById(id) {
  await loadSharedSnapshot();
  for (const province of cities.PROVINCES) {
    for (const city of cities.getCitiesOfProvince(province.name)) {
      const key = cities.getLocationKey(city.name);
      const entry = snapshotEntries['/alerts/v1/' + key + '.json'];
      if (!entry) continue;
      const records = Array.isArray(entry.data) ? entry.data : entry.data.alerts;
      for (const item of records) {
        const alert = normalizeAlert(item, { city: city.name, lang: 'zh' });
        if (alert && alert.id === id) {
          alert.checkedAt = entry.checkedAt;
          rememberAlerts([alert]);
          return alert;
        }
      }
    }
  }
  return null;
}

/**
 * 仅拉取预警列表（不含实况天气），用于全国态势图/省份状态扫描，省一半接口调用。
 * 预警缓存命中时直接返回缓存；网络失败返回 null（调用方不应把失败城市标为“无预警”）。
 * @param {{province?: string, city?: string, adcode?: string}} region
 * @returns {Promise<Array|null>}
 */
function fetchAlertsOnly(region, { requirePublished = false } = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(null);
  const source = effectiveDataSource();
  const r = normalizeRegion(region);
  const alertCacheKey = ALERT_CACHE_PREFIX + r.cacheKey;

  if (source === 'weathercn') {
    const cfg = config.weathercn;
    if (!cfg.apiKey) {
      return Promise.resolve(null);
    }
    const cached = !requirePublished && readCache(alertCacheKey);
    if (cached) {
      rememberAlerts(cached);
      return Promise.resolve(cached);
    }
    function doFetch() {
      return weathercnResolveKey(cfg.apiKey, cfg.host, r)
        .then(function (locationKey) {
          return weathercnFetchAlerts(cfg.apiKey, cfg.host, locationKey, r, requirePublished);
        })
        .then(function (list) {
          writeAlertCache(alertCacheKey, list);
          return list;
        }, function (err) {
          /* 触发限流时等待 1.2 秒重试一次 */
          if (err && err.statusCode === 429) {
            return new Promise(function (resolve, reject) {
              setTimeout(function () {
                weathercnResolveKey(cfg.apiKey, cfg.host, r)
                  .then(function (locationKey) {
                    return weathercnFetchAlerts(cfg.apiKey, cfg.host, locationKey, r, requirePublished);
                  })
                  .then(function (list) {
                    writeAlertCache(alertCacheKey, list);
                    resolve(list);
                  })
                  .catch(reject);
              }, 1200);
            });
          }
          throw err;
        });
    }
    return doFetch().catch(function () {
      return null;
    });
  }

  /* 备选数据源：复用 fetchAll，只取预警 */
  return fetchAll(r, { requirePublished }).then(function (res) {
    return res.ok && (!requirePublished || !res.mock) ? (res.alerts || []) : null;
  });
}

/**
 * 批量获取一批城市的预警状态（用于省份城市列表的状态点）。
 * 状态：none=无预警（绿） / normal=有预警（黄） / high=含红色预警（红） / unknown=查询失败（灰）
 * 说明：逐个串行查询以控制接口频率（华风约 5 QPS）；只取预警不取天气；缓存命中不请求。
 * @param {Array<{name: string, adcode?: string}>} cities
 * @returns Promise<Array<{name, adcode, status, count}>>
 */
function fetchCitiesStatus(cities, options) {
  const results = [];
  function next(i) {
    if (i >= cities.length) {
      return Promise.resolve(results);
    }
    const c = cities[i];
    return fetchAlertsOnly({ city: c.name, adcode: c.adcode || '' }, options)
      .then(function (list) {
        if (list === null) {
          results.push({ name: c.name, adcode: c.adcode || '', status: 'unknown', count: null });
        } else {
          const map = cityMapStatus(list, list.fetchedAt);
          const status = map.unavailable ? 'unknown' : map.level === 'red' ? 'high' : map.count ? 'normal' : 'none';
          results.push({ name: c.name, adcode: c.adcode || '', status, count: map.unavailable ? null : map.count, level: map.level });
        }
        return next(i + 1);
      });
  }
  return next(0);
}

/**
 * 防御指南（静态知识数据，不需要接口）
 */
function getGuides() {
  return mock.getGuides();
}

/**
 * 清除本地预警/天气缓存（设置页“清除缓存”）
 * @returns {number} 清除的缓存条目数
 */
function clearCaches() {
  let count = 0;
  try {
    const info = wx.getStorageInfoSync();
    (info.keys || []).forEach(function (k) {
      if (k.indexOf(ALERT_CACHE_PREFIX) === 0 || k.indexOf(WEATHER_CACHE_PREFIX) === 0) {
        wx.removeStorageSync(k);
        count += 1;
      }
    });
  } catch (e) {
    // 忽略存储异常
  }
  return count;
}

/**
 * 缓存统计（设置页显示）
 * @returns {{count: number, sizeKB: number}}
 */
function getCacheInfo() {
  let count = 0;
  let sizeKB = 0;
  try {
    const info = wx.getStorageInfoSync();
    (info.keys || []).forEach(function (k) {
      if (k.indexOf(ALERT_CACHE_PREFIX) === 0 || k.indexOf(WEATHER_CACHE_PREFIX) === 0) {
        count += 1;
      }
    });
    sizeKB = info.currentSize || 0;
  } catch (e) {
    // 忽略存储异常
  }
  return { count: count, sizeKB: sizeKB };
}

module.exports = {
  officialInstructions: officialInstructions,
  loadWarningChanges: loadWarningChanges,
  activeCityWarnings, cityMapStatus, cityOverview,
  getLastKnownCityWarnings: lastKnownCityWarnings,
  getLastKnownCityStatus: lastKnownCityStatus,
  getCityFreshness: cityFreshness,
  refreshSnapshot: function () {
    snapshotPromise = null;
    snapshotLoadedAt = 0;
    clearCaches();
  },
  loadSnapshot: loadSharedSnapshot,
  getSnapshotCoverage: snapshotCoverage,
  getSnapshotInfo: function () { return snapshotInfo; },
  fetchAll: fetchAll,
  fetchAlertsOnly: fetchAlertsOnly,
  fetchCitiesStatus: fetchCitiesStatus,
  getAlertById: getAlertById,
  loadAlertById: loadAlertById,
  getGuides: getGuides,
  clearCaches: clearCaches,
  getCacheInfo: getCacheInfo,
  getEffectiveDataSource: effectiveDataSource
};
  window.__modules['api'] = module.exports;
})();
