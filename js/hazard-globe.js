// Orthographic 3D Earth with a screen-space layer for legible, selectable alerts.
(function (root) {
  'use strict';
  const rad = Math.PI / 180;
  const tau = Math.PI * 2;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const instructions = {
    en: '3D alert globe. Drag or use arrow keys to rotate, + and − to zoom, Home to reset. Use the alert list below to select an event.',
    zh: '三维预警地球。拖动或使用方向键旋转，按 + 或 − 缩放，按 Home 复位。可在下方列表中选择预警。',
    es: 'Globo de alertas 3D. Arrastra o usa las flechas para girar, + y − para acercar o alejar e Inicio para restablecer. Selecciona una alerta en la lista.',
    fr: 'Globe des alertes en 3D. Faites glisser ou utilisez les flèches pour tourner, + et − pour zoomer, Début pour réinitialiser. Sélectionnez une alerte dans la liste.',
    it: 'Globo 3D delle allerte. Trascina o usa le frecce per ruotare, + e − per lo zoom e Home per ripristinare. Scegli un evento nell’elenco.'
  };

  // Illustrative sky, kept separate from geographic markers and redrawn only on resize.
  function drawSpace(sky, width, height, ratio, inset) {
    const ctx = sky.getContext('2d');
    if (!ctx) return;
    sky.width = Math.round(width * ratio);
    sky.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    let seed = 87211;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function haze(x, y, r, color) {
      const fog = ctx.createRadialGradient(x, y, 0, x, y, r);
      fog.addColorStop(0, color);
      fog.addColorStop(1, 'transparent');
      ctx.fillStyle = fog;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const size = Math.min(width, height);
    const band = x => height * (.82 - .66 * x / width);
    for (let i = 0; i < 45; i++) {
      const x = width * random();
      haze(x, band(x) + size * .28 * (random() - .5), (.08 + random() * .36) * size,
        ['#273a791a', '#446a951a', '#75549710'][i % 3]);
    }
    const count = Math.min(3900, Math.floor(width * height / 240));
    for (let i = 0; i < count; i++) {
      const x = random() * width;
      const y = i % 2 ? random() * height : band(x) + size * (random() + random() - 1) * .33;
      const glow = random() ** 5;
      if (glow > .91) haze(x, y, 5, '#93c9ff5c');
      ctx.fillStyle = ['#93c2ff', '#ffdfbe', '#fff', '#b5d4ee'][i % 4];
      ctx.globalAlpha = .18 + .7 * glow + .12 * random();
      ctx.beginPath();
      ctx.arc(x, y, .35 + .72 * glow, 0, tau);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // JPL equatorial radii (km) and J2000 semimajor axes (AU).
    // https://ssd.jpl.nasa.gov/planets/phys_par.html
    // https://ssd.jpl.nasa.gov/planets/approx_pos.html
    // Schematic azimuths, compressed radial distances and depth. Earth has
    // an independent map scale. Render far-to-near with one light direction.
    const planets = [
      { name: 'neptune', km: 24764, au: 30.06992, axis: -.32, flatten: .983, angle: -30 },
      { name: 'saturn', km: 60268, au: 9.53668, axis: -.39, flatten: .91, angle: -162 },
      { name: 'jupiter', km: 71492, au: 5.20289, axis: .055, flatten: .935, angle: 17 },
      { name: 'mars', km: 3396, au: 1.52371, axis: .42, flatten: .994, angle: 148 }
    ];
    const span = height - 2 * inset;
    const aspect = width / span;
    const unit = Math.min(width, span);
    const room = clamp((aspect - 1.1) / .55, 0, 1);
    const base = Math.min(72, unit * (.060 + .034 * room));
    const jupiterDepth = 1 + .25 * Math.log(5.20289 / 1.52371);
    for (const body of planets) {
      const depth = Math.log(body.au / 1.52371);
      const perspective = 1 / (1 + .25 * depth);
      const radius = Math.max(body.name === 'mars' ? Math.max(4, base * .115) : 0,
        base * (body.km / 71492) * perspective * jupiterDepth);
      const distance = unit * (.58 + .087 * depth * perspective);
      // Fit the projected centers to the corners outside the map and tools.
      const saturn = body.name === 'saturn';
      const left = Math.cos(body.angle * rad) < 0, top = body.angle < 0;
      const margin = body.name === 'mars' ? .1 * width : saturn ? 7 : 14;
      const edgeX = Math.max(0, width / 2 - (saturn ? 2.2 : 1) * radius - margin);
      const edgeY = Math.max(0, span / 2 - radius - (top ? 53 : inset ? 12 : 40));
      let dx = Math.min(edgeX, Math.abs(distance * Math.cos(body.angle * rad)));
      const dy = Math.min(edgeY, Math.sqrt(Math.max(0, distance * distance - dx * dx)));
      dx = Math.min(edgeX, Math.sqrt(Math.max(0, distance * distance - dy * dy)));
      if (body.name === 'neptune') {
        // Clear the zoom controls even on portrait phones.
        dx = Math.min(dx, width / 2 - 53 - radius);
        if (Math.hypot(dx, dy) < unit * .47 + radius) continue;
      }
      paintPlanet(body, width / 2 + (left ? -dx : dx), height / 2 + (top ? -dy : dy), radius);
    }

    // Render small supersampled sprites once per resize. Shading uses the
    // visible surface normal, keeping the terminators aligned across tilts.
    function paintPlanet({ name, axis, flatten, au }, cx, cy, radius) {
      const saturn = name === 'saturn';
      const extent = saturn ? 2.3 : 1;
      const pixels = Math.min(130, Math.ceil(radius * ratio * 1.65));
      const tile = document.createElement('canvas');
      const half = Math.ceil(pixels * extent);
      const halfHeight = saturn ? Math.ceil(pixels * 1.16) : half;
      tile.width = half * 2;
      tile.height = halfHeight * 2;
      const surface = tile.getContext('2d');
      const image = surface.createImageData(tile.width, tile.height);
      const data = image.data;
      const c = Math.cos(axis), s = Math.sin(axis);
      const lx = -.58 * c - .42 * s, ly = .58 * s - .42 * c;
      const lz = Math.sqrt(1 - lx * lx - ly * ly);
      const opening = .32;
      // Solar irradiance falls as 1/r². Compress exposure for visibility.
      const exposure = (5.20289 / au) ** .10;
      function ring(r) {
        if (r < 1.24 || r > 2.27 || (r > 1.95 && r < 2.03)) return 0;
        return (r < 1.52 ? .33 : r < 1.95 ? .99 : .79) *
          (.90 + .067 * Math.sin(91 * r) + .032 * Math.sin(235 * r));
      }
      for (let row = 0; row < tile.height; ++row) {
        for (let col = 0; col < tile.width; ++col) {
          const u = (col + .5 - half) / pixels, v = (row + .5 - halfHeight) / pixels;
          const x = u * c + v * s, y = v * c - u * s;
          const z2 = 1 - x * x - (y / flatten) ** 2;
          const z = Math.sqrt(Math.max(0, z2));
          const ringZ = y / Math.tan(opening);
          const ringStrength = saturn && (z2 < 0 || ringZ > z) && ring(Math.hypot(x, y, ringZ));
          let rgb, light, alpha = 1;
          if (ringStrength) {
            // Test the ray from the ring toward the Sun for Saturn's shadow.
            const t = -(x * lx + y * ly + ringZ * lz);
            const dark = t > 0 && (x+t*lx)**2 + ((y+t*ly)/flatten)**2 + (ringZ+t*lz)**2 < 1;
            rgb = [218,206,181];
            light = dark ? .11 : ringStrength;
            alpha = Math.min(1, ringStrength * 1.7);
          } else if (z2 >= 0) {
            const normalY = y / (flatten ** 2);
            const diffuse = (x * lx + normalY * ly + z * lz) / Math.hypot(x,normalY,z);
            light = .055 + .96 * Math.pow(Math.max(0, diffuse), .52);
            const lat = saturn ? y * Math.cos(opening) - z * Math.sin(opening) : y;
            if (saturn) {
              rgb = [243,218,166];
              light *= .92 + .036*Math.cos(30*lat) - .16*lat*lat + .019*Math.cos(100*lat);
              const t = (ringZ - z) / (lz - ly / Math.tan(opening));
              if (t > 0) light *= 1 - .8 * ring(Math.hypot(x+t*lx, y+t*ly, z+t*lz));
            } else if (name === 'jupiter') {
              const storm = Math.hypot((x+.27)/.142,(y-.35)/.082);
              const swirl = Math.sin(24*x + 6*Math.sin(15*y)) + .5*Math.sin(70*x-40*y);
              const b = Math.abs(lat + .012*swirl - .06*Math.cos(2*storm)*Math.exp(-storm/2));
              rgb = b < .126 ? [246,224,188] : b < .305 ? [177,109,75] :
                b < .44 ? [241,216,186] : b < .51 ? [191,145,113] : [198,178,158];
              light *= 1 - .24*b*b + .07*Math.sin(76*b + swirl) + .04*Math.cos(106*b);
              if (storm < 1.35) rgb = storm < 1 ? [218,108,66] : [255,234,204];
            } else if (name === 'mars') {
              const terrain = Math.sin(7*x + Math.cos(9*y)) + Math.cos(9*y-6*z) + .6*Math.sin(18*x-8*y);
              rgb = Math.abs(y) > .91 ? [238,223,205] : terrain < -.8 ? [142,85,57] : [221,138,89];
              light *= 1 + .045*terrain;
            } else {
              // Natural-color Neptune is hazy cyan, not Voyager's saturated blue.
              rgb = [133,197,218];
              light *= .99 + .03*Math.cos(15*y);
            }
          } else continue;
          const offset = (row * tile.width + col) * 4;
          for (let channel = 0; channel < 3; channel++) data[offset+channel] = rgb[channel] * light * exposure;
          data[offset+3] = 255 * alpha;
        }
      }
      surface.putImageData(image, 0, 0);
      const rx = half * radius / pixels, ry = halfHeight * radius / pixels;
      ctx.drawImage(tile, cx-rx, cy-ry, 2*rx, 2*ry);
    }
  }

  const motion = root.matchMedia('(prefers-reduced-motion: reduce)');
  const rotateLabels = {
    en: ['Pause rotation', 'Start rotation'],
    zh: ['暂停自转', '开始自转'],
    es: ['Pausar rotación', 'Iniciar rotación'],
    fr: ['Suspendre la rotation', 'Lancer la rotation'],
    it: ['Pausa rotazione', 'Avvia rotazione']
  };
  let rotateChoice;

  // The dashboard rebuilds its DOM on filter changes. Reuse the GPU resources
  // across these synchronous repaints and release them on navigation.
  let idleEarth;
  // Equirectangular mipmaps blur both axes when longitude converges at
  // a pole. Sample each cap on its own polar plane instead. The cap rims
  // coincide with existing sphere rings, keeping positions and picks intact.
  function polarCap(THREE, north, edge) {
    const size = 256;
    const radius = Math.sin(edge);
    const surface = document.createElement('canvas');
    surface.width = surface.height = size;
    const ctx = surface.getContext('2d');
    const pixels = ctx.createImageData(size, size);
    const texture = new THREE.CanvasTexture(surface);
    const geometry = new THREE.SphereGeometry(1, 192, 16, 0, tau,
      north ? 0 : Math.PI - edge, edge);
    const { uv, position } = geometry.attributes;
    for (let i = 0; i < position.count; ++i) {
      uv.setXY(i, .5 + position.getX(i) / (2 * radius), .5 - position.getZ(i) / (2 * radius));
    }
    const material = new THREE.MeshBasicMaterial({ color: 0x1a4451 });
    const mesh = new THREE.Mesh(geometry, material);
    function refresh(map) {
      const { width, height } = map.canvas;
      const rows = Math.ceil(height * edge / Math.PI) + 12;
      const source = map.getImageData(0, north ? 0 : height - rows, width, rows).data;
      const step = 2 * radius / size;
      const out = pixels.data;
      for (let y = 0; y < size; y++) {
        const z = (y + .5 - size / 2) * step;
        for (let x = 0; x < size; x++) {
          const u = (x + .5 - size / 2) * step;
          const r = Math.sqrt(u * u + z * z);
          if (r > radius + 8 * step) continue; // pad the rim for mip filtering
          const d = Math.max(0, Math.asin(r) * height / Math.PI - .5);
          const sy = north ? d : rows - 1 - d;
          const row = Math.floor(sy) * width;
          const fy = sy - Math.floor(sy);
          const sx = (.5 + Math.atan2(-z, u) / tau) * width - .5;
          // Average over the longitude footprint only. Preserve the actual
          // latitude and wrap both neighboring samples at the date line.
          const span = width * step / (tau * r);
          const count = Math.min(32, Math.ceil(span));
          let red = 0, green = 0, blue = 0;
          for (let i = 0; i < count; i++) {
            const point = sx + ((i + .5) / count - .5) * span;
            const left = Math.floor(point);
            const fx = point - left;
            const a = (row + (left + width) % width) * 4;
            const b = (row + (left + width + 1) % width) * 4;
            const c = a + 4 * width, e = b + 4 * width;
            const w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy;
            red += w0 * source[a] + w1 * source[b] + w2 * source[c] + w3 * source[e];
            green += w0 * source[a + 1] + w1 * source[b + 1] + w2 * source[c + 1] + w3 * source[e + 1];
            blue += w0 * source[a + 2] + w1 * source[b + 2] + w2 * source[c + 2] + w3 * source[e + 2];
          }
          const offset = (y * size + x) * 4;
          out[offset] = red / count;
          out[offset + 1] = green / count;
          out[offset + 2] = blue / count;
          out[offset + 3] = 255;
        }
      }
      ctx.putImageData(pixels, 0, 0);
      texture.needsUpdate = true;
      if (!material.map) {
        material.map = texture;
        material.color.setHex(0xffffff);
        material.needsUpdate = true;
      }
    }
    return { mesh, refresh, dispose() { geometry.dispose(); material.dispose(); texture.dispose(); } };
  }

  function createEarth(THREE) {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 5);
    camera.position.z = 3;
    const edge = Math.PI / 8;
    const geometry = new THREE.SphereGeometry(1, 192, 96, 0, tau, edge, Math.PI - 2 * edge);
    const { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setY(i, .125 + .75 * uv.getY(i));
    const caps = [polarCap(THREE, true, edge), polarCap(THREE, false, edge)];
    const material = new THREE.MeshBasicMaterial({ color: 0x1a4451 });
    const globe = new THREE.Mesh(geometry, material);
    for (const cap of caps) globe.add(cap.mesh);
    scene.add(globe);
    const image = new Image();
    // Draw the same country geometry used by the 2D view directly into
    // equirectangular texture space, so boundaries follow Earth's curvature.
    const surface = document.createElement('canvas');
    surface.width = 2048;
    surface.height = 1024;
    const map = surface.getContext('2d', { willReadFrequently: true });
    const texture = new THREE.CanvasTexture(surface);
    texture.wrapS = THREE.RepeatWrapping;
    const boundaries = new Map();
    const outlines = new Map();
    function updateBorders(countries, selectedCountry) {
      if (!image.naturalWidth) return;
      if (countries !== earth.countries) {
        earth.countries = countries;
        boundaries.clear();
        outlines.clear();
        for (const feature of countries?.features || []) {
          const geo = feature.geometry;
          if (!geo || !['Polygon', 'MultiPolygon'].includes(geo.type)) continue;
          const polygons = geo.type === 'Polygon' ? [geo.coordinates] : geo.coordinates;
          const path = new Path2D();
          const outline = new Path2D();
          for (const polygon of polygons) {
            for (const ring of polygon) {
              ring.forEach(([lon, lat], index) => {
                const x = (.5 + lon / 360) * surface.width;
                const y = (.5 - lat / 180) * surface.height;
                if (!index) path.moveTo(x, y);
                else path.lineTo(x, y);
                // The artificial closing edges of dateline-clipped shapes
                // belong to the fill and hit test, never the visible border.
                const previous = ring[index - 1];
                if (!previous || (Math.abs(lon) === 180 && Math.abs(previous[0]) === 180)) outline.moveTo(x, y);
                else outline.lineTo(x, y);
              });
              path.closePath();
            }
          }
          boundaries.set(feature.properties.name, path);
          outlines.set(feature.properties.name, outline);
        }
      } else if (material.map && selectedCountry === earth.selection) return;
      earth.selection = selectedCountry;
      map.drawImage(image, 0, 0, surface.width, surface.height);
      map.lineJoin = 'round';
      map.lineWidth = .8;
      map.strokeStyle = 'rgba(194,239,247,.42)';
      for (const path of outlines.values()) map.stroke(path);
      const selected = boundaries.get(selectedCountry);
      if (selected) {
        map.fillStyle = 'rgba(61,211,200,.20)';
        map.fill(selected, 'evenodd');
        map.strokeStyle = '#7effe7';
        map.lineWidth = 2;
        map.stroke(outlines.get(selectedCountry));
      }
      for (const cap of caps) cap.refresh(map);
      texture.needsUpdate = true;
      if (!material.map) {
        material.map = texture;
        material.color.setHex(0xffffff);
        material.needsUpdate = true;
      }
      earth.redraw?.();
    }
    image.onload = () => earth.ready?.();
    image.onerror = () => earth.fail?.();
    const earth = {
      renderer, globe, scene, camera, updateBorders,
      sky: document.createElement('canvas'),
      countryAt(x, y) {
        const z2 = 1 - x * x - y * y;
        if (z2 <= 0) return;
        const p = new THREE.Vector3(x, y, Math.sqrt(z2)).applyQuaternion(globe.quaternion.clone().invert());
        const u = (.5 + Math.atan2(-p.z, p.x) / tau) * surface.width;
        const v = (.5 - Math.asin(clamp(p.y, -1, 1)) / Math.PI) * surface.height;
        for (const [name, path] of boundaries) {
          if (map.isPointInPath(path, u, v, 'evenodd')) return name;
        }
      },
      dispose() {
        image.onload = image.onerror = null;
        for (const cap of caps) cap.dispose();
        geometry.dispose();
        material.dispose();
        texture.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
      }
    };
    image.src = 'assets/world-satellite.jpg';
    return earth;
  }

  function mount(host, options) {
    if (!root.THREE) return null;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    let earth;
    try {
      earth = idleEarth || createEarth(root.THREE);
      idleEarth = null;
    } catch {
      return null;
    }
    const { renderer, globe, scene, camera } = earth;
    const tooltip = document.createElement('div');
    tooltip.className = 'hazard-globe-label';
    tooltip.hidden = true;
    canvas.className = 'hazard-points';
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', instructions[options.lang] || instructions.en);
    canvas.setAttribute('data-map-surface', '');
    renderer.domElement.setAttribute('aria-hidden', 'true');
    const spin = document.createElement('button');
    spin.type = 'button';
    spin.className = 'hazard-spin';
    spin.setAttribute('data-map-engage', '');
    const sky = earth.sky;
    sky.setAttribute('aria-hidden', 'true');
    host.replaceChildren(sky, renderer.domElement, canvas, spin, tooltip);

    const pointers = new Map();
    const projected = new Map();
    const vector = new root.THREE.Vector3();
    let width, height, baseRadius, radius, frame, moved, gesture, destroyed, failed;
    let lat = options.lat ?? 15;
    let lon = options.lon ?? 115;
    let zoom = clamp(options.zoom || 1, 1, 12);
    let markers;
    let visible = !root.IntersectionObserver;
    let spinning, spinFrame, lastTick;
    function rotate(time) {
      spinFrame = 0;
      if (!spinning || destroyed || failed) return;
      if (!lastTick) lastTick = time;
      const elapsed = time - lastTick;
      if (elapsed >= 1000 / 30 - 1 && !frame) {
        lon = ((lon - Math.min(elapsed, 120) * .004 + 540) % 360) - 180;
        lastTick = time;
        draw(true);
      }
      spinFrame = requestAnimationFrame(rotate);
    }
    function updateSpin() {
      const enabled = rotateChoice ?? !(motion.matches || document.documentElement.classList.contains('reduce-motion'));
      const label = (rotateLabels[options.lang] || rotateLabels.en)[enabled ? 0 : 1];
      if (spin.title !== label) {
        spin.title = label;
        spin.setAttribute('aria-label', label);
        spin.setAttribute('data-rotating', String(enabled));
      }
      spinning = enabled && visible && !document.hidden && tooltip.hidden && !pointers.size && !destroyed && !failed;
      if (spinning && !spinFrame) {
        lastTick = 0;
        spinFrame = requestAnimationFrame(rotate);
      } else if (!spinning && spinFrame) {
        cancelAnimationFrame(spinFrame);
        spinFrame = 0;
      }
    }
    function pause() {
      rotateChoice = false;
      updateSpin();
    }
    function motionChange() {
      if (motion.matches) pause();
    }
    spin.addEventListener('click', () => {
      rotateChoice = spin.dataset.rotating !== 'true';
      updateSpin();
    });
    const visibility = root.IntersectionObserver && new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateSpin();
    });
    visibility?.observe(host);
    document.addEventListener('visibilitychange', updateSpin);
    motion.addEventListener('change', motionChange);
    updateSpin();
    const cities = (options.cities || []).map(toPoint);
    function toPoint(marker) {
      // SphereGeometry places longitude zero on +X, east at −Z and north at +Y.
      const north = marker.lat * rad;
      const east = marker.lon * rad;
      return { ...marker, position: new root.THREE.Vector3(
        Math.cos(north) * Math.cos(east), Math.sin(north), -Math.cos(north) * Math.sin(east)
      ) };
    }
    function setMarkers(rows) {
      markers = rows.filter(row => Number.isFinite(row.lat) && Number.isFinite(row.lon) &&
        Math.abs(row.lat) <= 90 && Math.abs(row.lon) <= 180).map(toPoint);
      if (markers.some(row => row.selected)) pause();
      markers.sort((a, b) => Number(!!a.selected) - Number(!!b.selected));
      schedule();
    }
    function project(row) {
      vector.copy(row.position).applyQuaternion(globe.quaternion);
      if (vector.z < 0) return false;
      row.x = width / 2 + vector.x * radius;
      row.y = height / 2 - vector.y * radius;
      return row.x >= 0 && row.x <= width && row.y >= 0 && row.y <= height;
    }
    function ring(x, y, r, color, thickness) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, tau);
      ctx.lineWidth = thickness;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    function drawMarker(row) {
      const { x, y, kind, selected } = row;
      const r = clamp(row.radius || 5, 3, 10);
      ctx.globalAlpha = row.overdue ? .65 : 1;
      if (selected) {
        ring(x, y, r + 7, '#07191e', 4);
        ring(x, y, r + 7, '#fff', 2);
      }
      if (kind === 'place') {
        ring(x, y, r + 2, '#092729', 5);
        ring(x, y, r + 2, '#89ffde', 2.5);
      } else {
        ctx.beginPath();
        if (kind === 'gdacs') {
          ctx.moveTo(x, y - r - 1);
          ctx.lineTo(x + r + 1, y);
          ctx.lineTo(x, y + r + 1);
          ctx.lineTo(x - r - 1, y);
          ctx.closePath();
        } else {
          ctx.arc(x, y, r, 0, tau);
        }
        ctx.strokeStyle = '#031619';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.fillStyle = row.color || '#fae576';
        ctx.fill();
        if (kind === 'gdacs' && row.ring) {
          if (row.overdue) ctx.setLineDash([3, 3]);
          ring(x, y, r + 3, row.ring, 1.6);
          if (row.overdue) ctx.setLineDash([]);
        }
      }
      ctx.globalAlpha = 1;
    }
    function draw(automatic) {
      frame = 0;
      if (destroyed || failed || !width || !height) return;
      radius = baseRadius * zoom;
      camera.left = -width / (2 * radius);
      camera.right = -camera.left;
      camera.top = height / (2 * radius);
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      globe.rotation.set(lat * rad, -(lon + 90) * rad, 0);
      renderer.render(scene, camera);
      ctx.clearRect(0, 0, width, height);
      const x = width / 2, y = height / 2;
      const atmosphere = ctx.createRadialGradient(x, y, 0, x, y, radius * 1.12);
      atmosphere.addColorStop(0, '#001b2c12');
      atmosphere.addColorStop(.78, '#00132142');
      atmosphere.addColorStop(.884, '#4598ae33');
      atmosphere.addColorStop(1 / 1.12, '#97ebff99');
      atmosphere.addColorStop(.91, '#2fb3cf36');
      atmosphere.addColorStop(1, '#2fb3cf00');
      ctx.fillStyle = atmosphere;
      ctx.fillRect(0, 0, width, height);
      if (cities.length) {
        ctx.font = '12px system-ui';
        ctx.fillStyle = '#d6faff';
        ctx.strokeStyle = '#07151a';
        ctx.lineWidth = 3;
        cities.forEach((city, index) => {
          if (!project(city)) return;
          ctx.fillRect(city.x - 1, city.y - 1, 2, 2);
          if (index < 45 && zoom >= 3) {
            ctx.strokeText(city.name, city.x + 4, city.y);
            ctx.fillText(city.name, city.x + 4, city.y);
          }
        });
      }
      projected.clear();
      for (const marker of markers) {
        if (!project(marker)) continue;
        projected.set(marker.key, marker);
        drawMarker(marker);
      }
      options.onView?.({ lat, lon, zoom }, automatic === true);
    }
    function schedule() {
      if (!tooltip.hidden) { tooltip.hidden = true; updateSpin(); }
      canvas.removeAttribute('data-hover');
      if (!frame && !destroyed && !failed) frame = requestAnimationFrame(() => draw(false));
    }
    function resize() {
      width = host.clientWidth;
      height = host.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(root.devicePixelRatio || 1, 2, Math.sqrt(4000000 / (width * height)));
      // Leave room for the fullscreen status strip and collapsed report list.
      const inset = Math.min(height * .26, host.parentElement.querySelector('.hazard-monitor')?.offsetHeight || 0);
      baseRadius = Math.min(width, height - inset * 2) * .455;
      const backdropKey = [width, height, ratio, inset].join('/');
      if (earth.backdropKey !== backdropKey) {
        drawSpace(sky, width, height, ratio, inset);
        earth.backdropKey = backdropKey;
      }
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      schedule();
    }
    function move(latitude, longitude, scale) {
      pause();
      lat = clamp(latitude, -90, 90);
      lon = ((longitude + 180) % 360 + 360) % 360 - 180;
      zoom = clamp(scale, 1, 12);
      schedule();
    }
    function reset() { move(15, 115, 1); }
    function zoomBy(factor) { move(lat, lon, zoom * factor); }
    function geometry() {
      const [first, second] = pointers.values();
      if (!second) return { x: first.clientX, y: first.clientY, distance: 1 };
      return {
        x: (first.clientX + second.clientX) / 2,
        y: (first.clientY + second.clientY) / 2,
        distance: Math.max(1, Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY))
      };
    }
    function begin() {
      gesture = { ...geometry(), lat, lon, zoom, radius };
    }
    function down(event) {
      if (event.button !== 0 || pointers.size >= 2 || !radius) return;
      pause();
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, event);
      moved = pointers.size > 1;
      begin();
    }
    function hit(event) {
      const bounds = canvas.getBoundingClientRect();
      let closest, best = event.pointerType === 'touch' ? 18 : 11;
      for (const row of projected.values()) {
        const distance = Math.hypot(event.clientX - bounds.left - row.x, event.clientY - bounds.top - row.y);
        if (distance <= best) {
          best = distance;
          closest = row;
        }
      }
      return closest;
    }
    function hover(event) {
      const marker = hit(event);
      canvas.toggleAttribute('data-hover', Boolean(marker));
      if (tooltip.hidden !== !marker) {
        tooltip.hidden = !marker;
        updateSpin();
      }
      if (!marker) return;
      tooltip.textContent = marker.label;
      tooltip.style.left = clamp(marker.x - tooltip.offsetWidth / 2, 6, width - tooltip.offsetWidth - 6) + 'px';
      const y = marker.y - tooltip.offsetHeight - 16;
      tooltip.style.top = (y < 4 ? marker.y + 16 : y) + 'px';
    }
    function drag(event) {
      if (!pointers.has(event.pointerId)) {
        if (event.pointerType === 'mouse' && !pointers.size) hover(event);
        return;
      }
      pointers.set(event.pointerId, event);
      const current = geometry();
      const dx = current.x - gesture.x, dy = current.y - gesture.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      const sensitivity = 1 / (rad * gesture.radius);
      move(gesture.lat + dy * sensitivity, gesture.lon - dx * sensitivity, gesture.zoom * current.distance / gesture.distance);
    }
    function end(event) {
      if (!pointers.delete(event.pointerId)) return;
      if (pointers.size) begin();
      else if (!moved && event.type === 'pointerup') {
        const marker = hit(event);
        if (marker) options.onSelect?.(marker.key);
        else if (options.onCountry) {
          const box = canvas.getBoundingClientRect();
          const country = earth.countryAt((event.clientX - box.left - width / 2) / radius,
            (height / 2 - event.clientY + box.top) / radius);
          if (country) options.onCountry(country);
        }
      }
    }
    function wheel(event) {
      if (!host.closest('[data-map-active], .gfull')) return;
      event.preventDefault();
      zoomBy(Math.exp(-clamp(event.deltaY, -200, 200) * .003));
    }
    function keydown(event) {
      const step = 12 / zoom;
      switch (event.key) {
        case 'ArrowLeft': move(lat, lon - step, zoom); break;
        case 'ArrowRight': move(lat, lon + step, zoom); break;
        case 'ArrowUp': move(lat + step, lon, zoom); break;
        case 'ArrowDown': move(lat - step, lon, zoom); break;
        case '+': case '=': zoomBy(1.4); break;
        case '-': zoomBy(1 / 1.4); break;
        case 'Home': reset(); break;
        default: return;
      }
      event.preventDefault();
      event.stopPropagation();
    }
    function fail() {
      if (destroyed || failed) return;
      failed = true;
      options.onFailure?.();
    }
    earth.redraw = schedule;
    earth.fail = fail;
    earth.ready = () => earth.updateBorders(options.countries, options.selectedCountry);
    earth.ready();
    renderer.domElement.addEventListener('webglcontextlost', fail);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', drag);
    canvas.addEventListener('pointerleave', () => { tooltip.hidden = true; updateSpin(); });
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('lostpointercapture', end);
    canvas.addEventListener('wheel', wheel, { passive: false });
    canvas.addEventListener('keydown', keydown);
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    setMarkers(options.markers || []);
    resize();
    return {
      visible: key => projected.has(key),
      point: key => projected.get(key) || null,
      focus: (latitude, longitude) => move(latitude, longitude, zoom),
      zoomBy, reset, setMarkers, pause,
      destroy() {
        if (destroyed) return;
        destroyed = true;
        cancelAnimationFrame(frame);
        observer.disconnect();
        visibility?.disconnect();
        document.removeEventListener('visibilitychange', updateSpin);
        motion.removeEventListener('change', motionChange);
        cancelAnimationFrame(spinFrame);
        sky.remove();
        spin.remove();
        earth.redraw = earth.fail = earth.ready = null;
        renderer.domElement.removeEventListener('webglcontextlost', fail);
        renderer.domElement.remove();
        canvas.remove();
        tooltip.remove();
        if (failed || idleEarth) return earth.dispose();
        idleEarth = earth;
        queueMicrotask(() => {
          if (idleEarth === earth) {
            idleEarth = null;
            earth.dispose();
          }
        });
      }
    };
  }
  root.NDHazardGlobe = { mount };
})(window);
