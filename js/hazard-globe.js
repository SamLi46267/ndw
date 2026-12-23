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
    it: 'Globo 3D delle allerte. Trascina o usa le frecce per ruotare, + e − per lo zoom e Home per ripristinare. Scegli un evento nell’elenco.',
    ja: '3D警報地球儀。ドラッグまたは矢印キーで回転、+ と − で拡大・縮小、Home キーでリセットできます。下のリストから警報を選択してください。'
  };

  // Illustrative sky, kept separate from geographic markers and redrawn only on resize.
  function drawSpace(sky, width, height, ratio) {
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
  }

  const motion = root.matchMedia('(prefers-reduced-motion: reduce)');
  const rotateLabels = {
    en: ['Pause rotation', 'Start rotation'],
    zh: ['暂停自转', '开始自转'],
    es: ['Pausar rotación', 'Iniciar rotación'],
    fr: ['Suspendre la rotation', 'Lancer la rotation'],
    it: ['Pausa rotazione', 'Avvia rotazione'],
    ja: ['回転を一時停止', '回転を開始']
  };
  let rotateChoice;

  // The dashboard rebuilds its DOM on filter changes. Reuse the GPU resources
  // across these synchronous repaints and release them on navigation.
  let idleEarth;
  // A view-space key light keeps coastlines readable at every longitude.
  // All three pieces of the sphere use the same normals and lighting at the
  // joins. The accent light is illustrative, not a real-time day/night map.
  function surfaceMaterial(THREE, hero) {
    const material = new THREE.MeshBasicMaterial({ color: 0x153550 });
    material.onBeforeCompile = shader => {
      shader.uniforms.artwork = { value: hero ? 1 : 0 };
      shader.vertexShader = 'varying vec3 sphereNormal;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n sphereNormal = normalMatrix * normal;');
      shader.fragmentShader = 'varying vec3 sphereNormal; uniform float artwork;\n' +
        shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          vec3 n = normalize(sphereNormal);
          vec3 light = normalize(vec3(-0.68, 0.72, mix(0.88, 0.29, artwork)));
          float sun = dot(n, light);
          float lit = smoothstep(-0.32, 0.82, sun);
          float edge = 1.0 - clamp(n.z, 0.0, 1.0);
          float rim = 0.32 + 0.68 * smoothstep(-0.4, 0.85, sun);
          vec3 color = diffuseColor.rgb;
          float sea = smoothstep(0.018, 0.14, color.b - color.r) * (1.0 - smoothstep(0.24, 0.65, color.r));
          vec3 ocean = vec3(0.015, 0.065, 0.105) + vec3(0.01, 0.085, 0.15) * lit;
          color = mix(color, color * vec3(0.76, 0.76, 0.52) + ocean, sea);
          color *= mix(vec3(0.67, 0.73, 0.81), vec3(0.075, 0.135, 0.25), artwork)
                   + vec3(0.43 + 0.62 * artwork) * lit;
          vec3 reflection = reflect(-light, n);
          float glint = pow(max(reflection.z, 0.0), 32.0);
          color += sea * vec3(0.46, 0.72, 0.9) * glint * (0.22 + artwork * 0.22);
          color += vec3(0.06, 0.36, 0.68) * pow(edge, 2.6) * rim;
          color += vec3(0.63, 0.88, 1.0) * pow(edge, 12.0) * rim;
          diffuseColor.rgb = color;
        `);
    };
    return material;
  }

  // Equirectangular mipmaps blur both axes when longitude converges at
  // a pole. Sample each cap on its own polar plane instead. The cap rims
  // coincide with existing sphere rings, keeping positions and picks intact.
  function polarCap(THREE, north, edge, hero) {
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
    const material = surfaceMaterial(THREE, hero);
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

  function createEarth(THREE, hero = false) {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 5);
    camera.position.z = 3;
    const edge = Math.PI / 8;
    const geometry = new THREE.SphereGeometry(1, 192, 96, 0, tau, edge, Math.PI - 2 * edge);
    const { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setY(i, .125 + .75 * uv.getY(i));
    const caps = [polarCap(THREE, true, edge, hero), polarCap(THREE, false, edge, hero)];
    const material = surfaceMaterial(THREE, hero);
    const globe = new THREE.Mesh(geometry, material);
    for (const cap of caps) globe.add(cap.mesh);
    scene.add(globe);
    const image = new Image();
    const clouds = hero && !root.navigator.connection?.saveData ? new Image() : null;
    // Draw the same country geometry used by the 2D view directly into
    // equirectangular texture space, so boundaries follow Earth's curvature.
    const surface = document.createElement('canvas');
    surface.width = 2048;
    surface.height = 1024;
    const map = surface.getContext('2d', { willReadFrequently: true });
    const texture = new THREE.CanvasTexture(surface);
    texture.wrapS = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const boundaries = new Map();
    const outlines = new Map();
    function updateBorders(countries, selectedCountry, force = false, plates = null) {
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
      } else if (!force && material.map && selectedCountry === earth.selection && plates === earth.plates) return;
      earth.selection = selectedCountry;
      earth.plates = plates;
      map.drawImage(image, 0, 0, surface.width, surface.height);
      // Static Blue Marble cloud mosaic on the decorative landing view only.
      if (clouds?.naturalWidth) {
        map.save();
        map.globalAlpha = .82;
        map.globalCompositeOperation = 'screen';
        map.drawImage(clouds, 0, 0, surface.width, surface.height);
        map.restore();
      }
      map.lineJoin = 'round';
      map.lineWidth = .8;
      map.strokeStyle = 'rgba(190,231,255,.55)';
      for (const path of outlines.values()) map.stroke(path);
      if (plates?.features?.length) {
        map.save();
        map.strokeStyle = 'rgba(255,154,60,.82)';
        map.lineWidth = 1.6;
        map.beginPath();
        for (const feature of plates.features) {
          const coords = feature?.geometry?.coordinates || [];
          coords.forEach(([lon, lat], idx) => {
            const x = (.5 + lon / 360) * surface.width;
            const y = (.5 - lat / 180) * surface.height;
            const prev = coords[idx - 1];
            if (!prev || Math.abs(lon - prev[0]) > 180) map.moveTo(x, y);
            else map.lineTo(x, y);
          });
        }
        map.stroke();
        map.restore();
      }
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
        if (clouds) clouds.onload = null;
        for (const cap of caps) cap.dispose();
        geometry.dispose();
        material.dispose();
        texture.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
      }
    };
    image.src = 'assets/world-satellite.webp';
    if (clouds) {
      clouds.onload = () => updateBorders(null, null, true);
      clouds.src = 'assets/earth-clouds.webp';
    }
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
    const symbols = root.NDHazardMarkers;
    let groups = [];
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
    let samples = (options.samples || []).map(toPoint), sampleHits = [];
    function setSamples(rows) {
      samples = rows.map(toPoint);
      sampleHits = [];
      schedule();
    }
    function toPoint(marker) {
      // SphereGeometry places longitude zero on +X, east at −Z and north at +Y.
      const north = marker.lat * rad;
      const east = marker.lon * rad;
      return { ...marker, position: new root.THREE.Vector3(
        Math.cos(north) * Math.cos(east), Math.sin(north), -Math.cos(north) * Math.sin(east)
      ) };
    }
    function setMarkers(rows) {
      markers = symbols.prepare(rows).map(toPoint);
      if (markers.some(row => row.selected)) pause();
      schedule();
    }
    function project(row) {
      vector.copy(row.position).applyQuaternion(globe.quaternion);
      if (vector.z < 0) return false;
      row.x = width / 2 + vector.x * radius;
      row.y = height / 2 - vector.y * radius;
      return row.x >= 0 && row.x <= width && row.y >= 0 && row.y <= height;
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
      const atmosphere = ctx.createRadialGradient(x, y, radius * .99, x, y, radius * 1.13);
      atmosphere.addColorStop(0, '#5698ff00');
      atmosphere.addColorStop(.07, '#c5edff9c');
      atmosphere.addColorStop(.12, '#5bacff54');
      atmosphere.addColorStop(.4, '#368bff22');
      atmosphere.addColorStop(1, '#237cff00');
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
      if (samples.length) {
        const visibleSamples = samples.filter(project);
        options.drawSamples(ctx, visibleSamples);
        sampleHits = visibleSamples.map(row => ({ x: row.x, y: row.y, rows: [row] }));
      }
      projected.clear();
      for (const marker of markers) {
        if (!project(marker)) continue;
        projected.set(marker.key, marker);
      }
      const compact = width < 500;
      groups = symbols.group(projected.values(), compact ? 34 : 32);
      symbols.draw(ctx, groups, compact);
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
        drawSpace(sky, width, height, ratio);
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
    function hover(event) {
      const group = symbols.hit(groups, event, canvas) || symbols.hit(sampleHits, event, canvas);
      canvas.toggleAttribute('data-hover', !!group);
      const hidden = tooltip.hidden;
      symbols.hover(tooltip, group, options.lang, width, height);
      if (hidden !== tooltip.hidden) updateSpin();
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
        const group = symbols.hit(groups, event, canvas);
        const sample = !group && symbols.hit(sampleHits, event, canvas);
        if (sample) options.onSample?.(sample.rows[0]);
        else if (group?.rows.length > 1) {
          symbols.picker(group.rows, options.lang, row => options.onSelect?.(row.key));
        } else if (group) options.onSelect?.(group.rows[0].key);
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
        case 'Enter':
          pause();
          symbols.picker([...projected.values()], options.lang, row => options.onSelect?.(row.key));
          break;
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
    earth.ready = () => earth.updateBorders(options.countries, options.selectedCountry, false, options.plates || null);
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
      zoomBy, reset, setMarkers, setSamples, pause,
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
  root.NDHazardGlobe = { mount, createEarth, drawSpace, rotateLabels };
})(window);
