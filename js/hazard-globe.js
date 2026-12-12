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

  // The dashboard rebuilds its DOM on filter changes. Reuse the GPU resources
  // across these synchronous repaints and release them on navigation.
  let idleEarth;
  function createEarth(THREE) {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 5);
    camera.position.z = 3;
    const geometry = new THREE.SphereGeometry(1, 192, 128);
    const material = new THREE.MeshBasicMaterial({ color: 0x1a4451 });
    const globe = new THREE.Mesh(geometry, material);
    scene.add(globe);
    const image = new Image();
    // Draw the same country geometry used by the 2D view directly into
    // equirectangular texture space, so boundaries follow Earth's curvature.
    const surface = document.createElement('canvas');
    surface.width = 2048;
    surface.height = 1024;
    const map = surface.getContext('2d');
    const texture = new THREE.CanvasTexture(surface);
    const boundaries = new Map();
    function updateBorders(countries, selectedCountry) {
      if (!image.naturalWidth) return;
      if (countries !== earth.countries) {
        earth.countries = countries;
        boundaries.clear();
        for (const feature of countries?.features || []) {
          const geo = feature.geometry;
          if (!geo || !['Polygon', 'MultiPolygon'].includes(geo.type)) continue;
          const polygons = geo.type === 'Polygon' ? [geo.coordinates] : geo.coordinates;
          const path = new Path2D();
          for (const polygon of polygons) {
            for (const ring of polygon) {
              ring.forEach(([lon, lat], index) => {
                const x = (.5 + lon / 360) * surface.width;
                const y = (.5 - lat / 180) * surface.height;
                if (!index) path.moveTo(x, y);
                else path.lineTo(x, y);
              });
              path.closePath();
            }
          }
          boundaries.set(feature.properties.name, path);
        }
      } else if (material.map && selectedCountry === earth.selection) return;
      earth.selection = selectedCountry;
      map.drawImage(image, 0, 0, surface.width, surface.height);
      map.lineJoin = 'round';
      map.lineWidth = .8;
      map.strokeStyle = 'rgba(194,239,247,.42)';
      for (const path of boundaries.values()) map.stroke(path);
      const selected = boundaries.get(selectedCountry);
      if (selected) {
        map.fillStyle = 'rgba(61,211,200,.20)';
        map.fill(selected, 'evenodd');
        map.strokeStyle = '#7effe7';
        map.lineWidth = 2;
        map.stroke(selected);
      }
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
    host.replaceChildren(renderer.domElement, canvas, tooltip);

    const pointers = new Map();
    const projected = new Map();
    const vector = new root.THREE.Vector3();
    let width, height, radius, frame, moved, gesture, destroyed, failed;
    let lat = options.lat ?? 15;
    let lon = options.lon ?? 115;
    let zoom = clamp(options.zoom || 1, 1, 12);
    let markers;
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
    function draw() {
      frame = 0;
      if (destroyed || failed || !width || !height) return;
      radius = Math.min(width, height) * .455 * zoom;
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
      options.onView?.({ lat, lon, zoom });
    }
    function schedule() {
      tooltip.hidden = true;
      canvas.removeAttribute('data-hover');
      if (!frame && !destroyed && !failed) frame = requestAnimationFrame(draw);
    }
    function resize() {
      width = host.clientWidth;
      height = host.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(root.devicePixelRatio || 1, 2, Math.sqrt(4000000 / (width * height)));
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      schedule();
    }
    function move(latitude, longitude, scale) {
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
      tooltip.hidden = !marker;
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
    canvas.addEventListener('pointerleave', () => { tooltip.hidden = true; });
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
      zoomBy, reset, setMarkers,
      destroy() {
        if (destroyed) return;
        destroyed = true;
        cancelAnimationFrame(frame);
        observer.disconnect();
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
