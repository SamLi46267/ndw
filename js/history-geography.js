/* Shared Natural Earth place matching for historical records. */
(function (root) {
  function polygons(feature) {
    const g = feature.geometry;
    const parts = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
    return parts.filter(rings=>rings[0]?.length>=4);
  }
  // A horizontal ray only intersects edges spanning its latitude. Pre-index
  // edges once so a large catalog never scans an entire coastline per report.
  function edgesByLatitude(ring) {
    const bands = new Map();
    for (let i=0,j=ring.length-1; i<ring.length; j=i++) {
      const [a,b] = ring[i], [c,d] = ring[j];
      if (b===d) continue;
      const edge = {a,b,c,d};
      for (let y=Math.floor(Math.min(b,d)); y<=Math.floor(Math.max(b,d)); y++) {
        if (!bands.has(y)) bands.set(y,[]);
        bands.get(y).push(edge);
      }
    }
    return bands;
  }
  function insideRing(x,y,bands) {
    let inside = false;
    for (const {a,b,c,d} of bands.get(Math.floor(y)) || []) {
      if ((b>y)!==(d>y) && x < a+(c-a)*(y-b)/(d-b)) inside = !inside;
    }
    return inside;
  }
  const placeKey = value => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
  function locationIndex(world, regions, waters, language, fallback, allLanguages = false) {
    const languages = ['zh','en','es','fr','it','ja'];
    const display = new Intl.DisplayNames([language],{type:'region'});
    const country = (code, name) => /^[A-Z]{2}$/.test(code || '') ? display.of(code) || name : name;
    // Use the same localized place for reports with ISO codes and name-only reports.
    const locales = languages.map(l=>new Intl.DisplayNames([l],{type:'region'}));
    const countries = new Map(), aliases = new Map();
    const allCountries = allLanguages ? new Map() : null;
    for (const {properties:p} of world?.features || []) {
      const label = country(p.iso2,p.name);
      const allLabels = allCountries ? JSON.stringify(languages.map((_,idx)=>/^[A-Z]{2}$/.test(p.iso2) ? locales[idx].of(p.iso2) || p.name : p.name)) : null;
      const names = [p.name];
      if (/^[A-Z]{2}$/.test(p.iso2)) names.push(...locales.map(d=>d.of(p.iso2)));
      for (const name of names) {
        countries.set(placeKey(name),label);
        if (allCountries) allCountries.set(placeKey(name),allLabels);
      }
      aliases.set(label,[...names,p.iso2,p.iso3].join(' '));
    }
    function shapes(features, name) {
      return features.flatMap(f => polygons(f).map(rings => {
        const bounds = [180,90,-180,-90];
        for (const [x,y] of rings[0]) {
          bounds[0]=Math.min(bounds[0],x); bounds[1]=Math.min(bounds[1],y);
          bounds[2]=Math.max(bounds[2],x); bounds[3]=Math.max(bounds[3],y);
        }
        return {name:name(f.properties),rings:rings.map(edgesByLatitude),bounds, ocean:f.properties.featurecla === 'ocean'};
      }));
    }
    const translated = label => allLanguages ? JSON.stringify(languages.map(label)) : label(language);
    let lands, seas, regionsAt;
    function indexShapes() {
      const land = shapes(world?.features || [], p=>translated(l =>
        /^[A-Z]{2}$/.test(p.iso2) ? locales[languages.indexOf(l)].of(p.iso2) || p.name : p.name));
      const areas = shapes(regions?.features || [], p=>translated(l=>p['NAME_'+l.toUpperCase()] || p.NAME_EN));
      const marine = shapes(waters?.features || [], p=>translated(l=>p['name_'+l] || p.name_en || p.name))
        .sort((a,b)=>Number(a.ocean)-Number(b.ocean) || size(a.bounds)-size(b.bounds));
      lands = index(land);
      seas = index(marine);
      regionsAt = index(areas);
    }
    // Limit point-in-polygon tests to the ten-degree cell containing each event.
    function index(list) {
      const cells = new Map();
      for (const shape of list) {
        const [west,south,east,north] = shape.bounds;
        for (let x=Math.floor(west/10); x<=Math.floor(east/10); x++) {
          for (let y=Math.floor(south/10); y<=Math.floor(north/10); y++) {
            const key = x*32+y;
            if (!cells.has(key)) cells.set(key,[]);
            cells.get(key).push(shape);
          }
        }
      }
      return ([x,y])=>cells.get(Math.floor(x/10)*32+Math.floor(y/10)) || [];
    }
    function size([west,south,east,north]) { return (east-west)*(north-south); }
    function contains({bounds:[west,south,east,north],rings},[x,y]) {
      return x>=west && x<=east && y>=south && y<=north &&
        insideRing(x,y,rings[0]) && !rings.slice(1).some(ring=>insideRing(x,y,ring));
    }
    return {
      aliases, countries: new Set(countries.values()),
      reported: (name,iso2) => {
        const safe = String(name || '');
        if (!allLanguages) return country(iso2,countries.get(placeKey(safe)) || name);
        if (/^[A-Z]{2}$/.test(iso2 || '')) return JSON.stringify(languages.map((_,idx)=>locales[idx].of(iso2) || safe));
        if (allCountries.has(placeKey(safe))) return allCountries.get(placeKey(safe));
        return JSON.stringify(languages.map(()=>safe));
      },
      places: (xy,reported = []) => {
        if (!xy) return reported.length ? [...new Set(reported)] : [fallback('noPlace')];
        if (!lands) indexShapes();
        const primary = reported.length ? reported : [
          lands(xy).find(shape=>contains(shape,xy))?.name || seas(xy).find(shape=>contains(shape,xy))?.name ||
          fallback(world && waters ? 'waterUnknown' : 'noPlace')
        ];
        return [...new Set([...primary, ...regionsAt(xy).filter(a=>contains(a,xy)).map(a=>a.name)])];
      }
    };
  }
  const api = {locationIndex, polygons, placeKey};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NDHistoryGeography = api;
})(globalThis);
