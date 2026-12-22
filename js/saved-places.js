/* Saved places and opt-in notices. All preferences and coordinates stay in this browser. */
(function (root) {
  'use strict';
  const key = 'ndw-saved-places';
  const seenKey = 'ndw-saved-alerts';
  const radiusKm = 150;
  const copy = {
    reports: ['通报', 'Reports', 'Informes', 'Signalements', 'Segnalazioni', '報告'],
    remaining: ['更多附近报告', 'More nearby reports', 'Más informes cercanos', 'Autres signalements à proximité', 'Altre segnalazioni vicine', 'その他の付近の報告'],
    changes: ['上次访问后新增或升级', 'New or escalated since last visit', 'Nuevos o agravados desde la última visita', 'Nouveaux ou aggravés depuis votre dernière visite', 'Nuovi o aggravati dall’ultima visita', '前回訪問後に新規または引き上げ'],
    forecast: ['未来 24 小时预报', '24-hour forecast', 'Previsión de 24 horas', 'Prévisions sur 24 h', 'Previsioni a 24 ore', '今後24時間の予報'],
    point: ['参考点', 'Reference point', 'Punto de referencia', 'Point de référence', 'Punto di riferimento', '基準点'],
    gusts: ['最强阵风', 'Peak gust', 'Racha máxima', 'Rafale maximale', 'Raffica massima', '最大瞬間風速'],
    precipitation: ['最大小时降水概率', 'Peak hourly precipitation chance', 'Probabilidad horaria máxima de precipitación', 'Probabilité horaire maximale de précipitations', 'Probabilità oraria massima di precipitazioni', '最大1時間降水確率'],
    temperature: ['气温范围', 'Temperature range', 'Rango de temperatura', 'Plage de températures', 'Intervallo di temperatura', '気温の範囲'],
    title: ['关注地点', 'Saved places', 'Lugares guardados', 'Lieux enregistrés', 'Luoghi salvati', '保存した地点'],
    empty: ['添加地点，在首页查看当地预警。', 'Add a place to see its alerts here.', 'Añade un lugar para ver sus alertas.', 'Ajoutez un lieu pour voir ses alertes.', 'Aggiungi un luogo per vederne gli avvisi.', '地点を追加すると、ここに地域の警報が表示されます。'],
    addPlace: ['添加地点', 'Add a place', 'Añadir un lugar', 'Ajouter un lieu', 'Aggiungi un luogo', '地点を追加'],
    searchPlace: ['搜索城市、国家或美国州', 'Search for a city, country, or U.S. state', 'Busca una ciudad, un país o un estado de EE. UU.', 'Rechercher une ville, un pays ou un État américain', 'Cerca una città, un paese o uno stato USA', '都市・国・米国州を検索'],
    searchHint: ['也可输入纬度和经度，例如 35.69, 139.75。', 'You can also enter latitude and longitude, for example 35.69, 139.75.', 'También puedes introducir latitud y longitud, por ejemplo 35.69, 139.75.', 'Vous pouvez aussi saisir une latitude et une longitude, par exemple 35.69, 139.75.', 'Puoi anche inserire latitudine e longitudine, ad esempio 35.69, 139.75.', '緯度と経度を直接入力することもできます（例: 35.69, 139.75）。'],
    searchEmpty: ['没有匹配地点。试试其他名称或输入坐标。', 'No matching places. Try another name or enter coordinates.', 'No hay coincidencias. Prueba otro nombre o introduce coordenadas.', 'Aucun lieu trouvé. Essayez un autre nom ou saisissez des coordonnées.', 'Nessuna corrispondenza. Prova un altro nome o inserisci le coordinate.', '一致する地点がありません。別の名称を試すか座標を入力してください。'],
    catalogError: ['全球城市列表暂不可用。仍可输入坐标。', 'The global city list is unavailable. You can still enter coordinates.', 'No se puede cargar la lista mundial. Aún puedes introducir coordenadas.', 'La liste mondiale est indisponible. Vous pouvez saisir des coordonnées.', 'L’elenco mondiale non è disponibile. Puoi comunque inserire le coordinate.', '世界都市リストを取得できません。座標は直接入力できます。'],
    china: ['中国城市', 'China city', 'Ciudad de China', 'Ville chinoise', 'Città cinese', '中国の都市'],
    us: ['美国州或属地', 'US state or territory', 'Estado o territorio de EE. UU.', 'État ou territoire américain', 'Stato o territorio USA', '米国の州・準州'],
    save: ['保存地点', 'Save place', 'Guardar lugar', 'Enregistrer le lieu', 'Salva luogo', '地点を保存'],
    saved: ['已保存', 'Saved', 'Guardado', 'Enregistré', 'Salvato', '保存済み'],
    remove: ['移除地点', 'Remove place', 'Quitar lugar', 'Retirer le lieu', 'Rimuovi luogo', '地点を削除'],
    locate: ['使用我的位置', 'Use my location', 'Usar mi ubicación', 'Utiliser ma position', 'Usa la mia posizione', '現在地を使用'],
    locateError: ['无法获取位置。你仍可手动添加地点。', 'Location unavailable. You can still add a place manually.', 'Ubicación no disponible. Puedes añadir un lugar manualmente.', 'Position indisponible. Vous pouvez ajouter un lieu manuellement.', 'Posizione non disponibile. Puoi aggiungere un luogo manualmente.', '位置情報を取得できませんでした。手動で地点を追加できます。'],
    locating: ['正在获取位置…', 'Finding your location…', 'Buscando tu ubicación…', 'Recherche de votre position…', 'Ricerca della posizione…', '現在地を取得中…'],
    nearby: ['附近的全球灾害报告', 'Nearby global reports', 'Informes globales cercanos', 'Signalements mondiaux à proximité', 'Segnalazioni globali vicine', '付近の世界災害報告'],
    nearbyCity: ['附近的已覆盖城市', 'Closest covered city', 'Ciudad cubierta más cercana', 'Ville couverte la plus proche', 'Città coperta più vicina', '最寄りの対象都市'],
    radius: ['地点周边 150 公里内的报告', 'Reported locations within 150 km', 'Ubicaciones notificadas a menos de 150 km', 'Positions signalées dans un rayon de 150 km', 'Posizioni segnalate entro 150 km', '半径150km以内の報告地点'],
    nearbyEmpty: ['范围内暂无报告', 'No reports in range', 'Sin informes en el área', 'Aucun signalement à proximité', 'Nessuna segnalazione nell’area', '範囲内の報告なし'],
    noAlerts: ['上次检查无有效预警', 'No active alerts at last check', 'Sin alertas activas en la última comprobación', 'Aucune alerte active à la dernière vérification', 'Nessun avviso attivo all’ultimo controllo', '最終確認時点では有効な警報なし'],
    more: ['查看全部', 'View all', 'Ver todo', 'Tout afficher', 'Vedi tutti', 'すべて表示'],
    threshold: ['通知级别', 'Notify me about', 'Notificarme sobre', 'Me notifier pour', 'Notificami per', '通知レベル'],
    all: ['所有级别', 'All levels', 'Todos los niveles', 'Tous les niveaux', 'Tutti i livelli', 'すべてのレベル'],
    high: ['较高级别', 'Higher levels', 'Niveles altos', 'Niveaux élevés', 'Livelli elevati', '高レベル以上'],
    highest: ['最高级别', 'Highest level', 'Nivel máximo', 'Niveau maximal', 'Livello massimo', '最高レベルのみ'],
    muted: ['不通知', 'Muted', 'Silenciado', 'En sourdine', 'Disattivato', 'ミュート'],
    settings: ['通知设置', 'Notification settings', 'Ajustes de notificaciones', 'Paramètres de notification', 'Impostazioni notifiche', '通知設定'],
    limit: ['最多保存 12 个地点。请先移除一个地点。', 'You can save up to 12 places. Remove a place to add another.', 'Puedes guardar hasta 12 lugares. Quita uno para añadir otro.', 'Vous pouvez enregistrer 12 lieux. Retirez-en un pour en ajouter.', 'Puoi salvare fino a 12 luoghi. Rimuovine uno per aggiungerne un altro.', '最大12地点まで保存できます。追加するには1件削除してください。'],
    escalation: ['预警升级', 'Alert escalated', 'Alerta agravada', 'Alerte aggravée', 'Livello di allerta aumentato', '警報レベル引き上げ']
  };
  const ranks = {
    china: { blue: 1, yellow: 2, orange: 3, red: 4 },
    us: { minor: 1, moderate: 2, severe: 3, extreme: 4 },
    gdacs: { green: 1, orange: 3, red: 4 }
  };
  // Representative points from the US Census boundaries in us-atlas@3 (states-10m).
  const usPoints = {
    AK: [64.99, -153.85], AL: [32.26, -86.66], AR: [35.36, -92.26], AS: [-14.27, -170.64],
    AZ: [33.32, -111.89], CA: [34.67, -117.53], CO: [38.70, -105.55], CT: [41.44, -72.67],
    DC: [38.89, -76.99], DE: [38.66, -75.39], FL: [30.24, -83.65], GA: [31.98, -82.96],
    GU: [13.46, 144.74], HI: [19.52, -155.39], IA: [42.02, -93.19], ID: [44.27, -114.07],
    IL: [40.15, -89.52], IN: [39.17, -86.23], KS: [38.50, -98.33], KY: [37.76, -85.19],
    LA: [30.16, -91.64], MA: [42.11, -72.08], MD: [39.36, -77.05], ME: [44.82, -69.01],
    MI: [43.54, -84.54], MN: [47.77, -93.60], MO: [37.38, -92.02], MS: [31.14, -90.03],
    MT: [46.68, -109.34], NC: [35.22, -80.39], ND: [47.47, -100.45], NE: [41.50, -100.03],
    NH: [43.22, -71.63], NJ: [39.66, -74.85], NM: [35.44, -106.04], NV: [39.20, -117.03],
    NY: [42.22, -76.61], OH: [40.73, -82.66], OK: [35.39, -97.22], OR: [44.13, -120.52],
    PA: [41.00, -77.82], PR: [18.21, -66.40], RI: [41.79, -71.56], SC: [33.94, -80.59],
    SD: [44.21, -100.25], TN: [35.83, -86.32], TX: [31.97, -100.31], UT: [39.00, -111.55],
    VA: [37.56, -78.32], VI: [17.73, -64.76], VT: [44.56, -72.47], WA: [47.10, -120.61],
    WI: [45.06, -90.21], WV: [39.18, -80.09], WY: [42.70, -107.55]
  };
  const warningColors = { minor: 'blue', moderate: 'yellow', severe: 'orange', extreme: 'red' };
  const thresholds = [0, 1, 3, 4];

  function t(label, lang) {
    return copy[label][Math.max(0, ['zh', 'en', 'es', 'fr', 'it', 'ja'].indexOf(lang))];
  }

  function distanceKm(lat, lon, otherLat, otherLon) {
    const radians = Math.PI / 180;
    const a = Math.sin((otherLat - lat) * radians / 2) ** 2 +
      Math.cos(lat * radians) * Math.cos(otherLat * radians) * Math.sin((otherLon - lon) * radians / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(Math.min(1, a)));
  }

  async function deliver(title, options) {
    if (root.Notification?.permission !== 'granted') throw Error('Notification permission');
    const registration = await navigator.serviceWorker?.getRegistration().catch(() => null);
    if (registration?.active) return registration.showNotification(title, options);
    const notice = new Notification(title, options);
    notice.onclick = () => {
      root.focus();
      if (options.data?.href) location.hash = options.data.href;
      notice.close();
    };
  }

  function start(ctx) {
    const { esc, lang, api, reliability, i18n, districts } = ctx;
    const results = new Map();
    const forecasts = new Map();
    const previousVisits = new Map();
    const visitKey = 'ndw-place-visit:';

    // Compare only complete observations seen on the homepage. Background
    // notification checks must never mark alerts as viewed.
    function visitChanges(place, report) {
      if (document.hidden || !report || report.uncertain || !report.checkedAt) return null;
      const storageKey = visitKey + place.id;
      if (!previousVisits.has(place.id)) previousVisits.set(place.id, read(storageKey, null));
      const previous = previousVisits.get(place.id);
      const stored = read(storageKey, null);
      if (stored?.checkedAt > report.checkedAt) return null;
      const levels = new Map();
      for (const row of report.rows) {
        const id = row.messageId || row.id;
        levels.set(id, Math.max(row.rank, levels.get(id) ?? 0));
      }
      const snapshot = { checkedAt: report.checkedAt, ranks: Object.fromEntries(levels) };
      if (stored?.checkedAt !== report.checkedAt || JSON.stringify(stored.ranks) !== JSON.stringify(snapshot.ranks)) {
        try { localStorage.setItem(storageKey, JSON.stringify(snapshot)); } catch (_) { /* Private browsing */ }
      }
      if (!previous?.ranks || previous.checkedAt > report.checkedAt) return null;
      let changes = 0;
      for (const [id, rank] of levels) {
        if (!Object.hasOwn(previous.ranks, id) || rank > previous.ranks[id]) changes++;
      }
      return changes;
    }

    function forgetVisit(id) {
      previousVisits.delete(id);
      forecasts.delete(id);
      try { localStorage.removeItem(visitKey + id); } catch (_) { /* Private browsing */ }
    }

    function relativeLocation(place, row, l) {
      const distance = row.distance;
      if (distance < 0.5) return '< 0.5 km';
      const radians = Math.PI / 180;
      const from = place.lat * radians;
      const to = row.lat * radians;
      const delta = (row.lon - place.lon) * radians;
      const angle = Math.atan2(Math.sin(delta) * Math.cos(to),
        Math.cos(from) * Math.sin(to) - Math.sin(from) * Math.cos(to) * Math.cos(delta));
      const directions = i18n.t('diagramDirections', l).split(' ');
      return Math.round(distance) + ' km · ' + directions[(Math.round(angle / radians / 45) + 8) % 8];
    }

    function forecastPoint(id) {
      const entry = resolve(id);
      if (!entry) return null;
      const [lat, lon] = entry.city ? [entry.city.lat, entry.city.lng] : usPoints[entry.code];
      return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
    }

    function pointForecast(place, l) {
      // Only public city/state reference points may be sent to the model.
      if (place.id === 'nearby') return '';
      const forecast = forecasts.get(place.id);
      const point = forecastPoint(place.id);
      if (!point) return '';
      const location = t('point', l) + ' · ' + point.lat.toFixed(2) + '°, ' + point.lon.toFixed(2) + '°';
      let content = '';
      if (forecast?.pending) content = esc(NDAlertTools.t('checking', l));
      else if (forecast?.failed) content = esc(reliability.text('unavailable', l));
      else if (forecast && Date.now() - forecast.at < 3600000) {
        const time = ms => new Date(ms).toLocaleTimeString(l, { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
        const stats = [
          ['temperature', forecast.low + '–' + forecast.high + ' °C'],
          ['gusts', forecast.gust + ' km/h · ' + time(forecast.gustAt)],
          ['precipitation', forecast.chance + '% · ' + time(forecast.chanceAt)]
        ];
        content = '<dl>' + stats.map(([name, value]) =>
          '<div><dt>' + esc(t(name, l)) + '</dt><dd>' + esc(value) + '</dd></div>').join('') + '</dl>' +
          '<small>' + esc(reliability.checkedAt(forecast.at, l)) + '</small>';
      }
      if (forecast?.collapsed) content = '';
      return '<div class="saved-outlook"><button type="button" data-outlook="' + esc(place.id) +
        '" aria-expanded="' + Boolean(content) + '">' + esc(t('forecast', l)) + '</button>' +
        '<small>' + esc(location) + ' · <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo ↗</a></small>' +
        '<div role="status">' + content + '</div></div>';
    }

    async function loadForecast(id) {
      if (id === 'nearby') return;
      const point = forecastPoint(id);
      const existing = forecasts.get(id);
      if (!point || existing?.pending) return;
      if (existing && !existing.failed && Date.now() - existing.at < 3600000) {
        existing.collapsed = !existing.collapsed;
        render();
        return;
      }
      const request = { pending: true };
      forecasts.set(id, request);
      render();
      try {
        const params = new URLSearchParams({
          latitude: point.lat.toFixed(2), longitude: point.lon.toFixed(2),
          hourly: 'temperature_2m,wind_gusts_10m,precipitation_probability', forecast_hours: '25', timeformat: 'unixtime'
        });
        const response = await fetch('https://api.open-meteo.com/v1/forecast?' + params, {
          credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000)
        });
        if (!response.ok) throw Error('Weather forecast unavailable');
        const { hourly } = await response.json();
        const now = Date.now();
        const times = hourly.time.slice(1).map(seconds => seconds * 1000);
        const temp = hourly.temperature_2m.slice(1);
        const gust = hourly.wind_gusts_10m.slice(1);
        const chance = hourly.precipitation_probability.slice(1);
        if (![times, temp, gust, chance].every(values => values.length === 24 && values.every(Number.isFinite)) ||
            times[0] <= now || times[0] > now + 3600000 || times.some((value, i) => value !== times[0] + i * 3600000) ||
            chance.some(value => value < 0 || value > 100) || gust.some(value => value < 0)) throw Error('Incomplete forecast');
        root.NDCore.recordDataCheck('Open-Meteo', now);
        const peakTime = series => times[series.indexOf(Math.max(...series))];
        Object.assign(request, {
          at: now, low: Math.round(Math.min(...temp)), high: Math.round(Math.max(...temp)),
          gust: Math.round(Math.max(...gust)), gustAt: peakTime(gust), chance: Math.max(...chance), chanceAt: peakTime(chance)
        });
      } catch (_) {
        request.failed = true;
      } finally {
        request.pending = false;
        render();
      }
    }
    let locationStatus = '';
    let temporary;
    let temporarySeen;
    let settingsRevision = 0;
    let loadedRevision = -1;
    let lastNotificationCheck = 0;

    function read(storageKey, fallback) {
      try { return JSON.parse(localStorage.getItem(storageKey)) ?? fallback; } catch (_) { return fallback; }
    }

    function hasCoordinates(place) {
      return Number.isFinite(place.lat) && Math.abs(place.lat) <= 90 &&
        Number.isFinite(place.lon) && Math.abs(place.lon) <= 180;
    }

    function pointId(lat, lon) {
      return 'point:' + lat.toFixed(4) + ',' + lon.toFixed(4);
    }

    function isGlobal(place) {
      return place.id === 'nearby' || place.id.startsWith('point:');
    }

    function places() {
      const stored = temporary || read(key, []);
      return Array.isArray(stored) ? stored.filter(place =>
        place && typeof place.id === 'string' && thresholds.includes(place.threshold) &&
        (isGlobal(place) ? hasCoordinates(place) && (place.id === 'nearby' ||
          (place.id === pointId(place.lat, place.lon) && typeof place.name === 'string' && place.name.length <= 180)) :
          Boolean(resolve(place.id)))) : [];
    }

    function resolve(id) {
      if (id.startsWith('cn-')) {
        const adcode = id.slice(3);
        const city = districts.getCityGeo(adcode);
        return city && { id, type: 'china', city: { ...city, adcode } };
      }
      const code = id.slice(3);
      const areas = root.NDLiveBulletins.areas;
      if (id.startsWith('us-') && Object.hasOwn(areas, code)) return { id, type: 'us', code };
      return null;
    }

    function describe(place) {
      if (isGlobal(place)) return place.name || t('nearby', lang());
      const resolved = resolve(place.id);
      return resolved.type === 'china' ? i18n.placeName(resolved.city.name, lang()) : root.NDLiveBulletins.areas[resolved.code];
    }

    function label(place) {
      return isGlobal(place) ? 'USGS / GDACS · ' + t('radius', lang()) : t(resolve(place.id).type, lang());
    }

    function placeUrl(place) {
      if (isGlobal(place)) return '#/global?mode=live';
      const resolved = resolve(place.id);
      return resolved.type === 'china' ? '#/china?city=' + resolved.city.adcode + '&section=alerts' :
        '#/bulletins/all?state=' + resolved.code;
    }

    function mapPlaces(scope) {
      return places().flatMap(place => {
        const resolved = isGlobal(place) ? place : resolve(place.id);
        if (scope !== 'global' && scope !== resolved.type) return [];
        const { city, code } = resolved;
        const [lat, lon] = city ? [city.lat, city.lng] : code ? usPoints[code] : [place.lat, place.lon];
        const rKm = [50, 150, 300, 500].includes(Number(place.radiusKm)) ? Number(place.radiusKm) : radiusKm;
        return [{ id: place.id, name: describe(place), code: city ? city.adcode : code, lat, lon, radiusKm: rKm }];
      });
    }

    function mapNav(scope) {
      const saved = mapPlaces(scope);
      if (!saved.length) return '';
      const title = esc(t('title', lang()));
      return '<nav class="map-saved-places" aria-label="' + title + '"><strong>' + title + '</strong>' +
        saved.map(place => {
          const action = scope === 'china' ? 'data-action="focus-saved-city" data-city="' + esc(place.code) + '"' :
            scope === 'us' ? 'data-nws-saved="' + esc(place.code) + '"' :
              'data-g="saved-place" data-v="' + esc(place.id) + '"';
          return '<button type="button" ' + action + '>' + esc(place.name) + '</button>';
        }).join('') + '</nav>';
    }

    function savedLabel() { return t('saved', lang()); }

    function warningBadge(row, place, l) {
      if (place.id.startsWith('cn-')) {
        return [ranks.china[row.level] ? row.level : 'unknown', i18n.levelName(row.level, l)];
      }
      if (place.id.startsWith('us-')) {
        return [warningColors[row.level] || 'unknown', root.NDLiveBulletins.severityLabel(row.level, l)];
      }
      if (row.source === 'usgs') {
        return ['magnitude', 'M' + row.magnitude, NDCore.magnitudeColor(row.magnitude, true)];
      }
      return ranks.gdacs[row.level] ? [row.level, 'GDACS · ' + NDCore.web('gdacs' + row.level[0].toUpperCase() + row.level.slice(1))] : [];
    }

    function renderWarning(row, place, l, result) {
      const [color, label, accent] = warningBadge(row, place, l);
      const verified = navigator.onLine !== false && (!result.uncertain || (row.source === 'gdacs' && result.sources?.gdacs));
      const severity = place.id.startsWith('cn-') && row.validity === 'active' && ['red','orange'].includes(row.level) ? row.level :
        place.id.startsWith('us-') ? {extreme:'red',severe:'orange'}[row.level] :
        row.source === 'gdacs' && row.level === 'red' ? 'red' : '';
      return '<li><a class="saved-warning" href="' + esc(row.href || placeUrl(place)) + '"' +
        (verified && severity ? ' data-urgency="' + severity + '"' : '') +
        (color ? ' data-warning-color="' + color + '"' : '') +
        (accent ? ' style="--warning-accent:' + esc(accent) + '"' : '') + '>' +
        (label ? '<span class="saved-warning-badge">' + esc(label) + '</span>' : '') +
        '<span>' + esc(row.source === 'usgs' ? row.location : row.title) + '</span>' +
        (isGlobal(place) ? '<small>' + esc(relativeLocation(place, row, l)) + '</small>' : '') +
        (row.validity === 'unknown' ? '<small>' + esc(reliability.text('unknown', l)) + '</small>' : '') +
        '</a></li>';
    }

    function save(next, placesChanged = true) {
      try { localStorage.setItem(key, JSON.stringify(next)); temporary = null; }
      catch (_) { temporary = next; }
      settingsRevision++;
      render();
      if (placesChanged) root.dispatchEvent(new Event('ndw-saved-places-changed'));
    }

    function add(place) {
      const current = places();
      const exists = current.some(existing => existing.id === place.id);
      if (!exists) {
        if (current.length >= 12) {
          locationStatus = 'limit';
          render();
          ctx.toast(t('limit', lang()));
          return;
        }
        save(current.concat({ ...place, threshold: 3 }));
      } else if (place.id === 'nearby') {
        results.delete(place.id);
        forgetVisit(place.id);
        save(current.map(existing => existing.id === place.id ? { ...existing, ...place } : existing));
        resetSeen(place.id).then(() => check(place.id));
        return;
      }
      check(exists ? null : place.id);
    }

    function markButton(id) {
      if (!id || !resolve(id)) return '';
      const saved = places().some(place => place.id === id);
      return '<button type="button" class="btn btn-outline save-place-button" data-save-place="' + esc(id) +
        '" aria-pressed="' + saved + '">' + esc(t(saved ? 'saved' : 'save', lang())) + '</button>';
    }

    function panel(manage = false) {
      return '<section class="saved-places" data-saved-panel' + (manage ? ' data-manage' : '') +
        ' aria-label="' + esc(t('title', lang())) + '"></section>';
    }

    function closestCoveredCity(place) {
      let nearest = null;
      let closest = 35;
      for (const city of districts.allCityGeo()) {
        const distance = distanceKm(place.lat, place.lon, city.lat, city.lng);
        if (distance >= closest) continue;
        closest = distance;
        nearest = city;
      }
      if (!nearest || places().some(city => city.id === 'cn-' + nearest.adcode)) return '';
      return '<p><a href="' + placeUrl({ id: 'cn-' + nearest.adcode }) + '">' +
        esc(t('nearbyCity', lang()) + ' · ' + i18n.placeName(nearest.name, lang())) + '</a></p>';
    }

    function renderCard(place, manage) {
      const result = results.get(place.id);
      const l = lang();
      const title = describe(place);
      let summary = '';
      if (!manage) {
        const changes = visitChanges(place, result);
        if (result?.checkedAt) {
          summary = '<div class="saved-report-stats"><strong>' + result.rows.length + '</strong> ' + esc(t('reports', l)) +
            (changes === null ? '' : '<span>' + esc(t('changes', l)) + ' · <b>' + changes + '</b></span>') +
            '</div><small>' + esc(reliability.checkedAt(result.checkedAt, l)) + '</small>';
        }
        summary += '<p>' + esc(result?.uncertain ? NDAlertTools.t(result.checkedAt ? 'fallback' : 'unavailable', l) :
          !result ? NDAlertTools.t('checking', l) : result.fallback ? NDAlertTools.t('fallback', l) :
            result.rows.length ? '' : t(isGlobal(place) ? 'nearbyEmpty' : 'noAlerts', l)) +
          '</p>';
        if (result?.rows.length) summary += '<ul>' + result.rows.slice(0, 3).map(row => renderWarning(row, place, l, result)).join('') + '</ul>';
        if (result?.rows.length > 3) {
          summary += isGlobal(place) ?
            '<details class="saved-more"><summary>' + esc(t('remaining', l)) + ' (' + (result.rows.length - 3) +
            ')</summary><ul>' + result.rows.slice(3).map(row => renderWarning(row, place, l, result)).join('') + '</ul></details>' :
            '<a href="' + esc(placeUrl(place)) + '">' + esc(t('more', l)) + ' (' + result.rows.length + ')</a>';
        }
      }
      if (place.id === 'nearby' && !manage) summary += closestCoveredCity(place);
      const labels = ['muted', 'all', 'high', 'highest'];
      const severityNames = place.id.startsWith('cn-') ?
        [i18n.t('orangeAlert', l) + ' / ' + i18n.t('redAlert', l), i18n.t('redAlert', l)] :
        place.id.startsWith('us-') ? root.NDLiveBulletins.severityLabels(l) :
          [NDCore.web('gdacsOrange') + ' / ' + NDCore.web('gdacsRed') + ' · M5.5+', NDCore.web('gdacsRed') + ' · M7+'];
      const radiusChoices = [50, 150, 300, 500];
      const currentRadius = radiusChoices.includes(Number(place.radiusKm)) ? Number(place.radiusKm) : radiusKm;
      const hazardOptions = [
        ['quake', { zh: '地震', en: 'Quake', es: 'Sismo', fr: 'Séisme', it: 'Sisma', ja: '地震' }],
        ['cyclone', { zh: '气旋', en: 'Cyclone', es: 'Ciclón', fr: 'Cyclone', it: 'Ciclone', ja: '台風' }],
        ['flood', { zh: '洪水', en: 'Flood', es: 'Inund.', fr: 'Crue', it: 'Alluv.', ja: '洪水' }],
        ['wildfire', { zh: '山火', en: 'Fire', es: 'Incendio', fr: 'Feu', it: 'Incendio', ja: '山火事' }],
        ['weather', { zh: '天气', en: 'Weather', es: 'Clima', fr: 'Météo', it: 'Meteo', ja: '気象' }]
      ];
      const selectedHazards = Array.isArray(place.hazards) ? place.hazards : null;
      const radiusLabel = { zh: '关注半径', en: 'Radius', es: 'Radio', fr: 'Rayon', it: 'Raggio', ja: '監視半径' }[l] || 'Radius';
      const prefsHtml = isGlobal(place)
        ? '<div class="place-prefs-row"><label>' + esc(radiusLabel) + ' <select data-watch-radius="' + esc(place.id) + '" aria-label="' + esc(radiusLabel + ' · ' + title) + '">' +
            radiusChoices.map(r => '<option value="' + r + '"' + (r === currentRadius ? ' selected' : '') + '>' + r + ' km</option>').join('') +
            '</select></label>' +
            '<span class="place-hazard-chips">' + hazardOptions.map(([hk, labelsMap]) => {
              const active = !selectedHazards || selectedHazards.includes(hk);
              return '<button type="button" class="place-hazard-chip" data-watch-hazard="' + esc(place.id) + '" data-hazard-key="' + hk + '" aria-pressed="' + active + '">' + esc(labelsMap[l] || labelsMap.en) + '</button>';
            }).join('') + '</span></div>'
        : '';
      return '<article class="saved-place" data-saved-id="' + esc(place.id) + '"><header><div><h3><a href="' + esc(placeUrl(place)) + '">' + esc(title) +
        '</a></h3><small>' + esc(label(place)) + '</small></div><button type="button" class="btn btn-outline" data-remove-place="' +
        esc(place.id) + '" aria-label="' + esc(t('remove', l) + ' · ' + title) + '">' + esc(t('remove', l)) + '</button></header>' +
        summary + (manage ? '' : pointForecast(place, l)) + '<label>' + esc(t('threshold', l)) + '<select data-watch-threshold="' + esc(place.id) + '" aria-label="' +
        esc(t('threshold', l) + ' · ' + title) + '">' + thresholds.map((value, i) => '<option value="' + value +
          '"' + (value === place.threshold ? ' selected' : '') + '>' + esc(i >= 2 ? t(labels[i], l) + ' · ' + severityNames[i - 2] : t(labels[i], l)) + '</option>').join('') + '</select></label>' + prefsHtml + '</article>';
    }

    function riskSummaryHtml(current, l) {
      if (!current.length) return '';
      let totalAlerts = 0;
      let topPlace = null;
      let topRank = 0;
      for (const p of current) {
        const res = results.get(p.id);
        if (!res?.rows?.length) continue;
        totalAlerts += res.rows.length;
        const maxRank = Math.max(...res.rows.map(r => r.rank || 0));
        if (maxRank > topRank) { topRank = maxRank; topPlace = p; }
      }
      const labelText = {
        zh: '关注地点风险汇总', en: 'My places risk summary', es: 'Resumen de riesgo', fr: 'Synthèse des risques', it: 'Riepilogo rischi', ja: '登録地点のリスク概要'
      }[l] || 'My places risk summary';
      const highestText = {
        zh: '最高级别地点', en: 'Highest', es: 'Mayor', fr: 'Plus élevé', it: 'Più alto', ja: '最高レベル'
      }[l] || 'Highest';
      const inboxLabel = root.NDAlertInbox?.t('inbox', l) || 'Alert inbox';
      const unread = root.NDAlertInbox?.unreadCount?.() || 0;
      return '<div class="places-risk-summary"><span><strong>' + esc(labelText) + '</strong> · ' + totalAlerts + ' ' + esc(t('reports', l)) +
        (topPlace ? ' · ' + esc(highestText) + ': <b>' + esc(describe(topPlace)) + '</b>' : '') +
        '</span><button type="button" class="btn btn-outline" data-open-inbox>' + esc(inboxLabel) +
        (unread ? ' (' + unread + ')' : '') + '</button></div>';
    }

    function render() {
      const current = places();
      const l = lang();
      document.querySelectorAll('[data-saved-panel]').forEach(node => {
        const manage = node.hasAttribute('data-manage');
        const active = node.contains(document.activeElement) && document.activeElement;
        const href = active?.getAttribute?.('href');
        const savedId = href && active.closest('[data-saved-id]')?.dataset.savedId;
        const controls = Object.keys(active?.dataset || {});
        const restore = controls.map(name => [name, active.dataset[name]]);
        const html = '<header><h2>' + esc(t('title', l)) + '</h2>' +
          (manage ? '' : '<a href="#/settings?notifications=1">' + esc(t('settings', l)) + '</a>') + '</header>' +
          (current.length ? riskSummaryHtml(current, l) + '<div class="saved-places-grid">' + current.map(place => renderCard(place, manage)).join('') + '</div>' :
            '<p>' + esc(t('empty', l)) + '</p>') +
          '<div class="saved-places-actions"><button type="button" class="btn btn-outline" data-add-place aria-haspopup="dialog">' +
          esc(t('addPlace', l)) + '</button></div>' +
          '<p role="status" class="saved-place-status">' + esc(locationStatus ? t(locationStatus, l) : '') + '</p>';
        if (node.ndPlacesHtml === html) return;
        const expanded = node.querySelector('.saved-more')?.open;
        node.ndPlacesHtml = html;
        node.innerHTML = html;
        if (expanded) node.querySelector('.saved-more')?.setAttribute('open', '');
        if (href) {
          const scope = savedId ? node.querySelector('[data-saved-id="' + CSS.escape(savedId) + '"]') : node;
          const link = scope?.querySelector('a[href="' + CSS.escape(href) + '"]');
          (link || scope?.querySelector('h3 a'))?.focus({ preventScroll: true });
        }
        restore.some(([name, value]) => {
          const attr = name.replace(/[A-Z]/g, char => '-' + char.toLowerCase());
          const control = node.querySelector('[data-' + attr + '="' + CSS.escape(value) + '"]');
          control?.focus({ preventScroll: true });
          return Boolean(control);
        });
      });
      document.querySelectorAll('[data-save-place]').forEach(button => {
        const saved = current.some(place => place.id === button.dataset.savePlace);
        button.setAttribute('aria-pressed', String(saved));
        button.textContent = t(saved ? 'saved' : 'save', l);
      });
    }

    let worldCities;
    function openPlacePicker(panel) {
      if (document.getElementById('saved-place-picker')) return;
      const l = lang();
      panel.insertAdjacentHTML('afterend', '<dialog id="saved-place-picker" class="saved-place-picker" aria-labelledby="saved-place-picker-title">' +
        '<header><h2 id="saved-place-picker-title">' + esc(t('addPlace', l)) + '</h2><form method="dialog">' +
        '<button class="btn btn-outline">' + esc(i18n.t('close', l)) + '</button></form></header>' +
        '<label for="saved-place-query">' + esc(t('searchPlace', l)) + '</label>' +
        '<input type="search" id="saved-place-query" aria-describedby="saved-place-hint" maxlength="150" autofocus>' +
        '<p id="saved-place-hint">' + esc(t('searchHint', l)) + '</p>' +
        '<button type="button" class="btn btn-outline" data-locate-place' + (locationStatus === 'locating' ? ' disabled' : '') +
        '>' + esc(t('locate', l)) + '</button>' +
        '<p role="status" data-search-status></p><ul data-place-results></ul></dialog>');
      const dialog = document.getElementById('saved-place-picker');
      const input = dialog.querySelector('input');
      const list = dialog.querySelector('ul');
      const status = dialog.querySelector('[data-search-status]');
      const fold = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
      const options = districts.allCityGeo().map(city => ({
        id: 'cn-' + city.adcode, name: i18n.placeName(city.name, l),
        keywords: city.name + ' ' + i18n.placeName(city.name, 'en') + ' ' + city.province + ' China 中国',
        scope: 'WeatherCN · ' + t('china', l)
      })).concat(Object.entries(root.NDLiveBulletins.areas).map(([code, name]) => ({
        id: 'us-' + code, name, keywords: code + ' United States USA 美国', scope: 'NWS · ' + t('us', l)
      })));
      let matches = [];
      let catalogLoaded = false;
      let catalogFailed = false;
      function renderMatches() {
        const query = input.value.trim();
        const coordinate = /^([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/.exec(query);
        const [lat, lon] = coordinate ? coordinate.slice(1).map(Number) : [];
        const tokens = fold(query).split(/\s+/);
        matches = coordinate && hasCoordinates({ lat, lon }) ?
          [{ id: pointId(lat, lon), name: lat + ', ' + lon, lat, lon }] :
          query ? options.filter(({name, keywords}) =>
            tokens.every(token => fold(name + ' ' + keywords).includes(token))).slice(0, 20) : [];
        const saved = new Set(places().map(place => place.id));
        list.innerHTML = matches.map((place, index) => '<li><button type="button" class="btn btn-outline" data-place-index="' + index +
          '"' + (saved.has(place.id) ? ' disabled' : '') + '><strong>' + esc(place.name) + '</strong><small>' +
          esc((place.scope || label(place)) + (saved.has(place.id) ? ' · ' + t('saved', l) : '')) + '</small></button></li>').join('');
        status.textContent = catalogFailed ? t('catalogError', l) :
          catalogLoaded && query && !matches.length ? t('searchEmpty', l) : '';
      }
      input.addEventListener('input', renderMatches);
      dialog.addEventListener('close', () => {
        dialog.remove();
        panel.querySelector('[data-add-place]')?.focus({ preventScroll: true });
      }, { once: true });
      dialog.addEventListener('click', event => {
        if (event.target.closest('[data-locate-place]')) {
          dialog.close();
          locate();
        }
        const choice = event.target.closest('[data-place-index]');
        if (choice && !choice.disabled) {
          const {id, name, lat, lon} = matches[Number(choice.dataset.placeIndex)];
          dialog.close();
          add(id.startsWith('point:') ? { id, name, lat, lon } : { id });
        }
      });
      dialog.showModal();
      worldCities ||= fetch('assets/world-cities.json').then(response => {
        if (!response.ok) throw new Error('City catalog unavailable');
        return response.json();
      }).catch(() => {
        worldCities = null;
        return null;
      });
      worldCities.then(cities => {
        if (!dialog.open) return;
        catalogLoaded = true;
        catalogFailed = !Array.isArray(cities);
        for (const city of catalogFailed ? [] : cities) {
          if (!city || !hasCoordinates(city) || typeof city.name !== 'string' || typeof city.country !== 'string') continue;
          const { name, country, lat, lon } = city;
          options.push({ id: pointId(lat, lon), name: name + ', ' + country, keywords: '', lat, lon });
        }
        renderMatches();
      });
    }

    function locate() {
      if (!navigator.geolocation) { locationStatus = 'locateError'; render(); return; }
      locationStatus = 'locating';
      render();
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        locationStatus = '';
        const position = { id: 'nearby', lat: Math.round(coords.latitude * 100) / 100, lon: Math.round(coords.longitude * 100) / 100 };
        add(position);
      }, () => {
        locationStatus = 'locateError';
        render();
      }, { maximumAge: 300000, timeout: 12000 });
    }

    function chinaReport(city) {
      return api.fetchAlertsOnly({ province: city.province, city: city.name, adcode: city.adcode }).then(alerts => {
        if (!alerts) return null;
        const active = alerts.filter(alert => ['active', 'unknown'].includes(reliability.warningValidity(alert)));
        const checkedAt = alerts.fetchedAt || api.getCityFreshness({ city: city.name, adcode: city.adcode }).checkedAt;
        return { checkedAt, uncertain: api.getSnapshotInfo().fromCache || reliability.freshness(checkedAt) !== 'available',
          rows: active.map(alert => ({
            validity: reliability.warningValidity(alert),
            id: alert.id, rank: ranks.china[alert.level] || 0, level: alert.level, notify: reliability.warningValidity(alert) === 'active',
            title: i18n.alertTitle(alert.title, alert.type, alert.level, lang()), href: '#/detail?id=' + encodeURIComponent(alert.id)
          })) };
      });
    }

    function usReport(code, result) {
      if (!result) return null;
      const snapshot = root.NDLiveBulletins.status(result);
      if (!snapshot) return null;
      return { checkedAt: snapshot.checkedAt, uncertain: !snapshot.fresh, fallback: result.published || result.retained, rows: snapshot.rows.filter(row => row.states.includes(code)).map(row => ({
        id: row.incidentId || row.id, messageId: row.id, rank: ranks.us[row.severity] || 0, level: row.severity, notify: true, title: row.event,
        href: '#/bulletins/all?state=' + code + '&alert=' + encodeURIComponent(row.id)
      })) };
    }

    function nearbyReport(place, feeds) {
      const [seismic, disasters] = feeds;
      const now = Date.now();
      const freshQuakes = GdacsStatus.quakeSnapshotFresh(seismic.data, now);
      const gdacsView = root.NDGlobalFeeds.gdacsWindow(disasters.data, now);
      const freshDisasters = !!gdacsView?.fresh;
      if (!freshQuakes && !freshDisasters) return null;
      const placeRadius = [50, 150, 300, 500].includes(Number(place.radiusKm)) ? Number(place.radiusKm) : radiusKm;
      const allowedHazards = Array.isArray(place.hazards) ? new Set(place.hazards) : null;
      const allow = key => !allowedHazards || allowedHazards.has(key);
      const gdacsCategory = t => ({ TC: 'cyclone', FL: 'flood', WF: 'wildfire', DR: 'weather', VO: 'quake', TS: 'flood' })[t] || 'weather';
      const near = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) &&
        distanceKm(place.lat, place.lon, lat, lon) <= placeRadius;
      const quakes = freshQuakes && allow('quake') ? GdacsStatus.recentQuakes(seismic.data, now).filter(quake => near(quake.latitude, quake.longitude)).map(quake => ({
        lat: quake.latitude, lon: quake.longitude, id: 'quake:' + quake.id, rank: quake.magnitude >= 7 ? 4 : quake.magnitude >= 5.5 ? 3 : 1, notify: true, source: 'usgs', magnitude: quake.magnitude,
        title: 'M' + quake.magnitude + ' · ' + (quake.place || 'USGS'), location: quake.place || 'USGS',
        href: '#/disasters?mode=live&event=' + encodeURIComponent(quake.id)
      })) : [];
      const gdacs = freshDisasters ? gdacsView.events.flatMap(feature => {
        const p = feature.properties;
        const [lon, lat] = feature.geometry?.coordinates || [];
        if (!near(lat, lon) || !allow(gdacsCategory(p.eventtype))) return [];
        const level = String(p.alertlevel).toLowerCase();
        return [{
          lat, lon, id: p.eventtype + ':' + p.eventid, rank: ranks.gdacs[level] || 0, level, notify: true, source: 'gdacs',
          title: p.name || p.description || 'GDACS',
          href: '#/disasters?mode=live&event=' + encodeURIComponent([p.eventtype, p.eventid, p.episodeid].join(':'))
        }];
      }) : [];
      const checkedAt = Math.min(...[freshQuakes && Date.parse(seismic.data.fetchedAt), freshDisasters && gdacsView?.checkedAt].filter(Boolean));
      return { checkedAt, uncertain: !freshQuakes || !freshDisasters, fallback: feeds.some(root.NDGlobalFeeds.usesFallback),
        rows: quakes.concat(gdacs), sources: { usgs: freshQuakes, gdacs: freshDisasters } };
    }

    async function notify(place, report, revision, baselineOnly) {
      if (!ctx.enabled() || !place.threshold || root.Notification?.permission !== 'granted' ||
          !report || (report.uncertain && !report.sources)) return;
      const update = async () => {
        if (!ctx.enabled() || revision !== settingsRevision) return;
        const seen = temporarySeen || read(seenKey, {});
        const records = seen[place.id] || {};
        const isNws = place.id.startsWith('us-');
        // A separate tab or a reload may only have access to an older snapshot.
        if (isNws && report.checkedAt < records.nwsCheckedAt) return;
        const now = Date.now();
        const sources = report.sources || { local: true };
        for (const [source, ready] of Object.entries(sources)) {
          if (!ready) continue;
          const previous = records[source];
          const history = Object.fromEntries(Object.entries(previous || {}).filter(([, entry]) => now - entry.at < 7 * 86400000));
          const active = new Map();
          report.rows.forEach(row => {
            if (row.notify && (row.source || 'local') === source && row.rank > (active.get(row.id)?.rank ?? -1)) active.set(row.id, row);
          });
          for (const row of active.values()) {
            if (!ctx.enabled() || revision !== settingsRevision) return;
            const old = Object.hasOwn(history, row.id) ? history[row.id] : null;
            if (previous && !baselineOnly && row.rank >= place.threshold && (!old || row.rank > old.rank)) {
              const entry = {
                key: place.id + ':' + row.id, placeId: place.id, placeName: describe(place),
                title: row.title, severity: row.level || '', rank: row.rank, kind: source,
                href: row.href || placeUrl(place), at: now
              };
              root.NDAlertInbox?.record?.(entry);
              const quiet = root.NDAlertInbox?.isQuietNow?.(undefined, new Date(now), row.rank);
              if (!quiet) {
                root.NDAlertAudio?.playChime?.(row.rank);
                root.NDAlertInbox?.showEscalationBanner?.(entry, lang());
                try {
                  await deliver(row.title, { body: describe(place) + (old ? ' · ' + t('escalation', lang()) : ''),
                    tag: 'ndw-' + row.id, data: { href: row.href || placeUrl(place) } });
                } catch (_) { continue; }
              }
            }
            Object.defineProperty(history, row.id, { value: { rank: row.rank, at: now }, enumerable: true, configurable: true });
          }
          records[source] = history;
        }
        if (isNws) records.nwsCheckedAt = report.checkedAt;
        seen[place.id] = records;
        try { localStorage.setItem(seenKey, JSON.stringify(seen)); temporarySeen = null; }
        catch (_) { temporarySeen = seen; }
      };
      return navigator.locks ? navigator.locks.request(seenKey, update) : update();
    }

    let pending;
    function check(baselineId = null) {
      if (pending) return pending.then(() => settingsRevision === loadedRevision && !baselineId ? undefined : check(baselineId));
      const current = places();
      if (!current.length) return Promise.resolve();
      const revision = settingsRevision;
      const now = Date.now();
      const notifyThisCheck = ctx.enabled() && (baselineId === '*' || now - lastNotificationCheck >= ctx.interval() * 60000);
      if (notifyThisCheck) lastNotificationCheck = now;
      loadedRevision = revision;
      const us = current.some(place => place.id.startsWith('us-')) ?
        root.NDLiveBulletins.loadCurrentBulletins(new AbortController().signal).catch(() => null) : null;
      const global = current.some(isGlobal) ?
        Promise.all([root.NDGlobalFeeds.quakes(), root.NDGlobalFeeds.gdacs()]) : null;
      pending = Promise.allSettled(current.map(async place => {
        const record = resolve(place.id);
        const report = isGlobal(place) ? nearbyReport(place, await global) :
          record.type === 'us' ? usReport(record.code, await us) : await chinaReport(record.city).catch(() => null);
        if (revision !== settingsRevision) return;
        const last = results.get(place.id);
        if (report) {
          if (isGlobal(place)) {
            for (const row of report.rows) row.distance = distanceKm(place.lat, place.lon, row.lat, row.lon);
          }
          report.rows.sort((a, b) => b.rank - a.rank || (a.distance ?? 0) - (b.distance ?? 0) || a.title.localeCompare(b.title));
        }
        results.set(place.id, report || { ...last, rows: last?.rows || [], uncertain: true });
        const baselineOnly = baselineId === '*' || baselineId === place.id;
        if (notifyThisCheck || baselineOnly) await notify(place, report, revision, baselineOnly);
      })).finally(() => { pending = null; render(); });
      return pending;
    }

    function resetSeen(id) {
      const reset = () => {
        const seen = temporarySeen || read(seenKey, {});
        if (id) delete seen[id];
        try { localStorage.setItem(seenKey, JSON.stringify(id ? seen : {})); temporarySeen = null; }
        catch (_) { temporarySeen = id ? seen : {}; }
      };
      return navigator.locks ? navigator.locks.request(seenKey, reset) : Promise.resolve().then(reset);
    }

    document.addEventListener('click', async event => {
      const forecast = event.target.closest('[data-outlook]');
      if (forecast) {
        const panel = document.getElementById('homeForecast');
        if (!panel?.chooseSaved) return loadForecast(forecast.dataset.outlook);
        panel.chooseSaved(forecast.dataset.outlook);
        panel.scrollIntoView({block:'center'});
        panel.querySelector('select')?.focus({preventScroll:true});
        return;
      }
      const picker = event.target.closest('[data-add-place]');
      if (picker) return openPlacePicker(picker.closest('[data-saved-panel]'));
      const hazardBtn = event.target.closest('[data-watch-hazard]');
      if (hazardBtn) {
        const pid = hazardBtn.dataset.watchHazard;
        const hk = hazardBtn.dataset.hazardKey;
        const allKeys = ['quake', 'cyclone', 'flood', 'wildfire', 'weather'];
        save(places().map(place => {
          if (place.id !== pid) return place;
          const set = new Set(Array.isArray(place.hazards) ? place.hazards : allKeys);
          if (set.has(hk) && set.size > 1) set.delete(hk);
          else set.add(hk);
          return { ...place, hazards: set.size === allKeys.length ? 'all' : [...set] };
        }), false);
        check(pid);
        return;
      }
      const target = event.target.closest('[data-save-place], [data-remove-place]');
      if (!target) return;
      const toggle = target.dataset.savePlace;
      if (toggle && !places().some(place => place.id === toggle)) { add({ id: toggle }); return; }
      const id = target.dataset.removePlace || toggle;
      if (id) {
        locationStatus = '';
        results.delete(id);
        forgetVisit(id);
        save(places().filter(place => place.id !== id));
        await resetSeen(id);
        render();
      }
    });
    document.addEventListener('change', async event => {
      const radiusId = event.target.dataset.watchRadius;
      if (radiusId) {
        const val = Number(event.target.value);
        if ([50, 150, 300, 500].includes(val)) {
          save(places().map(place => place.id === radiusId ? { ...place, radiusKm: val } : place), true);
          check(radiusId);
        }
        return;
      }
      const id = event.target.dataset.watchThreshold;
      const threshold = Number(event.target.value);
      if (!id || !thresholds.includes(threshold)) return;
      save(places().map(place => place.id === id ? { ...place, threshold } : place), false);
      await resetSeen(id);
      check(id);
    });
    root.addEventListener('storage', event => {
      if (event.key !== key) return;
      settingsRevision++;
      render();
      root.dispatchEvent(new Event('ndw-saved-places-changed'));
      check();
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    root.addEventListener('online', () => check());
    setInterval(() => { if (!document.hidden || ctx.enabled()) check(); }, 180000);

    return { check, render, add, places, panel, markButton, resetSeen, mapPlaces, mapNav, savedLabel };
  }
  const api = { start, deliver, distanceKm, usPoints };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDSavedPlaces = api;
})(typeof window === 'object' ? window : globalThis);
