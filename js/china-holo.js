/* ================================================================
 * china-holo.js —— 全息中国轮廓态势图（SVG）
 * 国界实线 + 省界虚线 + 城市脉冲点；点击城市切换；状态外部注入
 * ================================================================ */
(function () {
  var W = 1000, H = 780;
  var LNG0 = 72, LNG1 = 136, LAT0 = 17, LAT1 = 55;

  function X(lng) { return (lng - LNG0) / (LNG1 - LNG0) * W; }
  function Y(lat) { return (LAT1 - lat) / (LAT1 - LAT0) * H; }

  function ringPath(ring) {
    var d = '';
    for (var i = 0; i < ring.length; i++) {
      var x = X(ring[i][0]).toFixed(1), y = Y(ring[i][1]).toFixed(1);
      d += (i === 0 ? 'M' : 'L') + x + ' ' + y + ' ';
    }
    return d + 'Z';
  }

  function geomPaths(geom) {
    var d = '';
    if (geom.type === 'Polygon') {
      geom.coordinates.forEach(function (r) { d += ringPath(r); });
    } else if (geom.type === 'MultiPolygon') {
      geom.coordinates.forEach(function (poly) {
        poly.forEach(function (r) { d += ringPath(r); });
      });
    }
    return d;
  }

  function ChinaHolo(container, onClickCity, onInspectCity) {
    var geo = window.__modules['china-geo'];
    var distMod = window.__modules['districts'];
    var cities = distMod.allCityGeo();
    var alertLevels = window.__modules.reliability.alertLevels;

    var nationalD = '';
    geo.national.features.forEach(function (f) { nationalD += geomPaths(f.geometry); });
    var provinceD = '';
    geo.provinces.features.forEach(function (f) { provinceD += geomPaths(f.geometry); });

    var LABEL_OFFSETS = {
      '440100': [-8, -8, 'end'],   /* Guangzhou NW */
      '440600': [-9, 5, 'end'],    /* Foshan W */
      '440400': [-8, 14, 'end'],   /* Zhuhai SW */
      '440300': [8, -5, 'start'],  /* Shenzhen E */
      '810100': [8, 9, 'start'],   /* Hong Kong SE */
      '820100': [2, 20, 'middle'], /* Macao S */
      '350100': [7, -7, 'start'],  /* Fuzhou NE */
      '350500': [8, 2, 'start'],   /* Quanzhou E */
      '350200': [-7, 12, 'end'],   /* Xiamen SW */
      '310100': [8, 1, 'start'],   /* Shanghai E */
      '320500': [-8, 4, 'end'],    /* Suzhou W */
      '320200': [-7, -7, 'end'],   /* Wuxi NW */
      '330100': [-7, 11, 'end'],   /* Hangzhou SW */
      '330200': [8, 9, 'start'],   /* Ningbo SE */
      '110100': [-7, -7, 'end'],   /* Beijing NW */
      '120100': [8, 8, 'start']    /* Tianjin SE */
    };

    var cityNodes = '';
    cities.forEach(function (c) {
      var x = X(c.lng).toFixed(1), y = Y(c.lat).toFixed(1);
      var label = window.__modules['i18n'].placeName(c.name, window.__modules['i18n'].getLang()).replace(/市$/, '');
      var off = LABEL_OFFSETS[c.adcode] || [7, -6, 'start'];
      cityNodes +=
        '<g class="ch-city"' + (onClickCity ? ' role="button" tabindex="0" aria-label="' + label + '"' : '') + ' data-city="' + c.adcode + '" data-name="' + c.name + '">' +
        '<circle class="ch-hit" cx="' + x + '" cy="' + y + '" r="12" fill="transparent"/>' +
        '<circle class="ch-halo" cx="' + x + '" cy="' + y + '" r="9"/>' +
        '<circle class="ch-saved-ring" cx="' + x + '" cy="' + y + '" r="12"/>' +
        '<circle class="ch-dot" cx="' + x + '" cy="' + y + '" r="3.2"/>' +
        '<text class="ch-label" x="' + (parseFloat(x) + off[0]).toFixed(1) + '" y="' + (parseFloat(y) + off[1]).toFixed(1) + '" text-anchor="' + off[2] + '">' + label + '</text>' +
        '</g>';
    });

    container.innerHTML =
      '<svg class="china-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet">' +
      '<defs>' +
      '<filter id="holoGlow" x="-20%" y="-20%" width="140%" height="140%">' +
      '<feGaussianBlur stdDeviation="2.4" result="b"/>' +
      '<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
      '</filter>' +
      '<linearGradient id="scanGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#43ffd8" stop-opacity="0.14"/>' +
      '<stop offset="1" stop-color="#43ffd8" stop-opacity="0"/>' +
      '</linearGradient>' +
      '<clipPath id="chinaClip"><path d="' + nationalD + '"/></clipPath>' +
      '</defs>'

      + '<image class="ch-nasa" href="assets/china-nasa.webp" x="0" y="0" width="' + W + '" height="' + H + '" preserveAspectRatio="none" clip-path="url(#chinaClip)" pointer-events="none"/>'
      + '<rect class="ch-nasa-shade" x="0" y="0" width="' + W + '" height="' + H + '" fill="#020a10" opacity=".22" clip-path="url(#chinaClip)" pointer-events="none"/>'
      + '<path class="ch-national" d="' + nationalD + '" vector-effect="non-scaling-stroke"/>'
      + '<path class="ch-provinces" d="' + provinceD + '" vector-effect="non-scaling-stroke"/>'

      /* 扫描线（裁剪到国界内） */
      + '<g clip-path="url(#chinaClip)">' +
        '<rect class="ch-scan" x="0" y="-120" width="' + W + '" height="120" fill="url(#scanGrad)"/>' +
        '<g class="ch-gridlines"></g>' +
      '</g>'

      + cityNodes +
      '</svg>';

    var svg = container.querySelector('.china-svg');

    /* 经纬网格线（裁剪区内可见） */
    var gl = container.querySelector('.ch-gridlines');
    var gld = '';
    for (var lng = 80; lng <= 130; lng += 10) {
      gld += '<line x1="' + X(lng).toFixed(1) + '" y1="0" x2="' + X(lng).toFixed(1) + '" y2="' + H + '" vector-effect="non-scaling-stroke"/>';
    }
    for (var lat = 20; lat <= 50; lat += 10) {
      gld += '<line x1="0" y1="' + Y(lat).toFixed(1) + '" x2="' + W + '" y2="' + Y(lat).toFixed(1) + '" vector-effect="non-scaling-stroke"/>';
    }
    gl.innerHTML = gld;

    svg.addEventListener('click', function (e) {
      var g = e.target.closest('.ch-city');
      if (!g || !onClickCity) return;
      // Overlapping hit circles must prefer the closest city, regardless of
      // the order in which the SVG groups were drawn.
      var matrix = e.detail && svg.getScreenCTM();
      if (matrix) {
        var p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
        var min = 12;
        svg.querySelectorAll('.ch-hit').forEach(function (hit) {
          var distance = Math.hypot(hit.cx.baseVal.value - p.x, hit.cy.baseVal.value - p.y);
          if (distance < min) { min = distance; g = hit.parentElement; }
        });
      }
      onClickCity(g.getAttribute('data-city'), g.getAttribute('data-name'));
    });
    svg.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') { return; }
      var city = e.target.closest('.ch-city');
      if (city && onClickCity) {
        e.preventDefault();
        onClickCity(city.getAttribute('data-city'), city.getAttribute('data-name'));
      }
    });
    ['pointerover', 'focusin'].forEach(function (event) {
      svg.addEventListener(event, function (e) {
        var city = e.target.closest('.ch-city');
        if (city && onInspectCity) onInspectCity(city.getAttribute('data-city'));
      });
    });

    function layoutLabels(map) {
      var nodes = Array.from(svg.querySelectorAll('.ch-city'));
      nodes.sort(function (a, b) {
        function priority(node) {
          var status = map[node.getAttribute('data-city')] || {};
          if (node.classList.contains('is-selected')) return alertLevels.length + 2;
          if (node.classList.contains('is-saved')) return alertLevels.length + 1;
          if (status.unavailable || window.__modules.reliability.freshness(status.checkedAt) !== 'available') return 0;
          var rank = alertLevels.indexOf(status.level);
          return rank < 0 ? 0 : alertLevels.length - rank;
        }
        return priority(b) - priority(a);
      });
      // Measure once in SVG coordinates, then batch all writes. Shared
      // offsets remain valid through pan, zoom, and device rotation.
      var markers = [], labels = [];
      var candidates = nodes.map(function (node) {
        var dot = node.querySelector('.ch-hit');
        var x = +dot.getAttribute('cx'), y = +dot.getAttribute('cy');
        var radius = node.classList.contains('is-saved') ? 12 : node.classList.contains('st-safe') ? 5 : 9;
        markers.push({ x: x - radius, y: y - radius, width: radius * 2, height: radius * 2 });
        var text = node.querySelector('.ch-label');
        var box = text.getBBox();
        labels.push({ text: text, dx: +text.getAttribute('x') - box.x, dy: +text.getAttribute('y') - box.y });
        var preferred = LABEL_OFFSETS[node.dataset.city];
        var side = preferred && preferred[0] < 0 ? -1 : 1;
        var vertical = preferred && preferred[1] > 0 ? 1 : -1;
        var gap = radius + 6;
        return [[side, 0], [-side, 0], [0, vertical], [0, -vertical],
          [side, vertical], [-side, vertical], [side, -vertical], [-side, -vertical]].map(function (pair) {
          var dx = pair[0], dy = pair[1];
          return {
            x: x + dx * (gap + box.width / 2) - box.width / 2,
            y: y + dy * (gap + box.height / 2) - box.height / 2,
            width: box.width, height: box.height
          };
        }).filter(function (r) {
          return r.x >= 3 && r.y >= 3 && r.x + r.width < W - 3 && r.y + r.height < H - 3;
        });
      });
      var positions = window.__modules.reliability.labelPositions(candidates, markers);
      nodes.forEach(function (node, index) {
        var pos = positions[index], label = labels[index];
        node.classList.toggle('label-hidden', !pos);
        if (!pos) return;
        label.text.setAttribute('x', (pos.x + label.dx).toFixed(1));
        label.text.setAttribute('y', (pos.y + label.dy).toFixed(1));
      });
    }

    function setStatus(map, savedCodes, savedLabel) {
      map = map || {};
      cities.forEach(function (c) {
        var node = svg.querySelector('.ch-city[data-city="' + c.adcode + '"]');
        if (!node) { return; }
        node.classList.remove('st-none', 'st-safe', 'st-red', 'st-orange', 'st-yellow', 'st-blue', 'st-history');
        var saved = savedCodes?.has(c.adcode);
        node.classList.toggle('is-saved', Boolean(saved));
        var s = map[c.adcode];
        var reliability = window.__modules.reliability;
        var state = reliability.freshness(s && s.checkedAt);
        if (state === 'available' && (s.unavailable || navigator.onLine === false)) state = 'unavailable';
        var language = window.__modules.i18n.getLang();
        var hasHistory = s && Number.isInteger(s.count) && s.count >= 0 && reliability.freshness(s.checkedAt) !== 'unavailable';
        var description = reliability.text(state, language);
        if (hasHistory) description += '. ' + (state === 'available'
          ? window.__modules.i18n.tpl('alertCount', { n: s.count }, language)
          : reliability.text('scanCount', language).replace('{n}', s.count));
        if (hasHistory && state !== 'available') description += '. ' + reliability.text('historyNotice', language);
        var level = hasHistory && state === 'available' && alertLevels.includes(s.level) ? s.level : '';
        if (level) description += '. ' + window.__modules.i18n.t(level + 'Alert', language);
        var tooltip = node.querySelector('title');
        if (!tooltip) { tooltip = document.createElementNS('http://www.w3.org/2000/svg', 'title'); node.prepend(tooltip); }
        tooltip.textContent = window.__modules.i18n.placeName(c.name, window.__modules.i18n.getLang()) + ' — ' + (saved ? savedLabel + ' · ' : '') + description;
        if (onClickCity) node.setAttribute('aria-label', tooltip.textContent);
        if (hasHistory && state !== 'available') { node.classList.add('st-history'); }
        else if (hasHistory && s.count === 0) { node.classList.add('st-safe'); }
        else if (level) { node.classList.add('st-' + level); }
        else { node.classList.add('st-none'); }
      });
      layoutLabels(map);
    }

    function setAlertLabels(names) {
      /* names: {adcode: shortText} —— 预警城市显示标签 */
      svg.querySelectorAll('.ch-city').forEach(function (g) {
        var lab = g.querySelector('.ch-label');
        var ad = g.getAttribute('data-city');
        if (names && names[ad]) {
          lab.textContent = names[ad];
          lab.classList.add('is-alert');
        } else {
          var nm = window.__modules['i18n'].placeName(g.getAttribute('data-name'), window.__modules['i18n'].getLang()).replace(/市$/, '');
          lab.textContent = nm;
          lab.classList.remove('is-alert');
        }
      });
    }

    function setBase(base) {
      svg.classList.toggle('is-nasa', base === 'nasa');
      return base;
    }

    return { setStatus: setStatus, setAlertLabels: setAlertLabels, setBase: setBase };
  }

  window.__modules['china-holo'] = { create: ChinaHolo };
})();
