// The landing globe receives published observations from the same snapshot
// as the monitor cards. It does not depend on global-map playback or filters.
(function (root) {
  'use strict';
  let manuallyPaused = false;

  function create(host, lang) {
    const hero = host.closest('.main-hero');
    const intro = hero.nextElementSibling.querySelector('.home-intro');
    const cards = intro.nextElementSibling;
    const copy = hero.querySelector('.main-copy');
    let openingHeight = 0, targetReveal = 0, smoothReveal = 0, revealTime = 0, targetScroll = 0, scrollTime = 0;
    const smoothstep = v => { const x = Math.max(0, Math.min(1, v)); return x * x * (3 - 2 * x); };
    function applyReveal(r) {
      const dep = smoothstep(r);
      hero.style.setProperty('--departure', dep.toFixed(4));
      copy.style.setProperty('--departure', dep.toFixed(4));
      intro.style.setProperty('--arrival', (1 - smoothstep(r / .44)).toFixed(4));
      cards.style.setProperty('--lift', (1 - smoothstep(r / .6)).toFixed(4));
    }
    const sky = host.querySelector('#bgGlobe');
    const ctx = sky.getContext('2d');
    if (!ctx) return null;
    const button = host.querySelector('.orbit-toggle');
    const disc = document.createElement('div');
    disc.className = 'orbit-earth';
    disc.setAttribute('aria-hidden', 'true');
    const fallback = document.createElement('canvas');
    disc.append(fallback);
    host.insertBefore(disc, button);
    const globe = root.NDHazardGlobe;
    const symbols = root.NDHazardMarkers;
    const points = document.createElement('canvas');
    const ink = points.getContext('2d');
    const tooltip = document.createElement('div');
    const reports = document.createElement('button');
    points.className = 'orbit-points';
    points.setAttribute('aria-hidden', 'true');
    tooltip.className = 'hazard-globe-label';
    tooltip.hidden = true;
    reports.className = 'orbit-reports';
    reports.type = 'button';
    reports.hidden = true;
    host.insertBefore(points, button);
    host.append(tooltip, reports);
    const motion = root.matchMedia('(prefers-reduced-motion: reduce)');
    const narrow = root.matchMedia('(max-width: 760px)');
    const radians = Math.PI / 180;
    const tilt = 23 * radians;
    const controls = globe.rotateLabels[lang] || globe.rotateLabels.en;
    let earth, ready = false, disposed = false, frame = 0, last = 0;
    let radius, ratio, centerX, centerY, light, height;
    let markers = [], groups = [], holding = false, picking = false;
    let renderedLongitude = null;
    let visible = !root.IntersectionObserver;
    let elapsed = 0, scroll = 0, dirty = true, reduced = false;
    let waiting = false, failed = false;
    const paused = () => reduced || manuallyPaused || holding || picking || drag;

    let drag, moved = false, turn = 0, zoom = 1, targetZoom = 1, zoomTime = 0;
    const overlay = root.NDHeroOverlay.create(host,disc,sky,tooltip,lang,choose,frozen => {
      if (holding === frozen) return;
      holding = frozen;
      last = 0;
      schedule();
    },schedule);
    const zoomControls = document.createElement('div');
    zoomControls.className = 'orbit-zoom';
    for (const direction of [-1,1]) {
      const control = document.createElement('button');
      control.type = 'button';
      control.textContent = direction > 0 ? '+' : '−';
      control.setAttribute('aria-label',root.NDCore.web(direction > 0 ? 'zoomIn' : 'zoomOut'));
      control.onclick = () => {
        targetZoom = Math.max(.8,Math.min(1.2,targetZoom + direction * .1));
        zoomTime = performance.now();
        overlay.hide();
        schedule();
      };
      zoomControls.append(control);
    }
    host.append(zoomControls);
    function layout() {
      if (disposed || !host.clientWidth || !host.clientHeight) return;
      const w = host.clientWidth, h = host.clientHeight;
      light = document.documentElement.dataset.theme === 'light';
      height = h;
      renderedLongitude = null;
      ratio = Math.min(root.devicePixelRatio || 1, 2, Math.sqrt(2800000 / (w * h)));
      centerX = w / 2 + (narrow.matches ? 0 : Math.min(w, 1360) * .249);
      centerY = h * .495;
      const edgeX = narrow.matches ? 12 : 16;
      const edgeTop = narrow.matches ? 10 : 16;
      const edgeBottom = narrow.matches ? 8 : 10;
      const maxRadius = Math.max(64, Math.min(centerX - edgeX, w - centerX - edgeX, centerY - edgeTop, h - centerY - edgeBottom));
      const desiredRadius = Math.min(h * .465, narrow.matches ? w * .38 : Math.min(w, 1360) * .258);
      const size = Math.round(2 * Math.min(desiredRadius, maxRadius));
      radius = size / 2;
      points.width = Math.round(w * ratio);
      points.height = Math.round(h * ratio);
      ink?.setTransform(ratio, 0, 0, ratio, 0, 0);
      disc.style.width = disc.style.height = size + 'px';
      disc.style.left = (centerX - radius) + 'px';
      disc.style.top = (centerY - radius) + 'px';
      const pixels = Math.round(size * ratio);
      if (earth) {
        earth.renderer.setSize(pixels, pixels, false);
      }
      if (!light) globe.drawSpace(sky, w, h, ratio);
      else {
        sky.width = Math.round(w * ratio);
        sky.height = Math.round(h * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      }

      // A fixed star field and orbital paths only need redrawing on resize.
      ctx.save();
      ctx.translate(centerX, centerY);
      for (const [a, b, angle] of [[1.32, .69, -.39], [1.48, .77, -.39], [1.13, 1.13, 0]]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * a, radius * b, angle, 0, 2 * Math.PI);
        ctx.strokeStyle = light ? 'rgba(13,95,134,.22)' : 'rgba(127,206,244,.22)';
        ctx.lineWidth = .85;
        ctx.stroke();
      }
      ctx.restore();
      overlay.resize(w,h,centerX,centerY,radius,ratio,light,narrow.matches);
      if (!ready) drawFallback();
      updateScroll();
      schedule();
    }

    // A small orthographic land grid is also the permanent no-WebGL and
    // data-saver treatment. It never depends on the network or a render loop.
    function drawFallback() {
      const c = fallback.getContext('2d');
      if (!c) return;
      const size = fallback.width = fallback.height = Math.round(radius * 2 * ratio);
      const r = size / 2;
      const fill = c.createRadialGradient(r * .55, r * .4, 0, r, r, r * 1.3);
      fill.addColorStop(0, '#205f82');
      fill.addColorStop(1, '#041227');
      c.fillStyle = fill;
      c.fillRect(0, 0, size, size);
      for (const [lon, lat] of (root.GLOBE_LAND || [])) {
        const phi = lat * radians, delta = (lon - 108 - turn) * radians;
        const y = Math.sin(phi), z = Math.cos(delta) * Math.cos(phi);
        if (y * Math.sin(tilt) + z * Math.cos(tilt) < 0) continue;
        const x = Math.cos(phi) * Math.sin(delta);
        c.fillStyle = '#8bdeef';
        c.fillRect(r * (1 + x), r * (1 - y * Math.cos(tilt) + z * Math.sin(tilt)), .009 * r, .009 * r);
      }
    }

    // Only the homepage transforms its Earth on scroll. Cache dimensions in
    // ResizeObserver, read scrollY once, and apply disc and marker updates in
    // the same frame. No layout properties are changed by the animation.
    function updateScroll() {
      // On phones the globe leaves the viewport before the copy. Keep
      // the handoff tied to the full opening even after WebGL goes idle.
      const y = Math.max(0, root.scrollY);
      const progressY = !openingHeight ? 0 : Math.min(1, y / openingHeight);
      if (progressY !== targetReveal) {
        if (reduced || !openingHeight) {
          targetReveal = smoothReveal = progressY;
          applyReveal(smoothReveal);
        } else {
          if (smoothReveal === targetReveal) revealTime = performance.now();
          targetReveal = progressY;
          if (!disposed && !document.hidden && !frame) frame = requestAnimationFrame(draw);
        }
      }
      if (!visible || !height) return;
      // Keep the sphere centered in the remaining visible banner while
      // shrinking as the page scrolls down. Once 37% has scrolled away,
      // ease the scale to its minimum size and let the whole scene scroll
      // out. Ease only the presentation, never the actual scroll offset.
      const travel = reduced ? 0 : Math.min(.55, y / height);
      const tail = Math.max(0, travel - .37);
      const progress = travel - tail * tail / .36;
      if (progress !== targetScroll) {
        if (scroll === targetScroll) scrollTime = performance.now();
        targetScroll = progress;
        clearHover();
        schedule();
      }
    }
    function project(lon, scale, dy, rafTime, waveSpan) {
      if (!ink) return;
      const r = radius * scale, sin = Math.sin(tilt), cos = Math.cos(tilt);
      const visibleRows = [];
      for (const row of markers) {
        const delta = (row.lon - lon) * radians;
        const z = row.cosLat * Math.cos(delta);
        if (row.sinLat * sin + z * cos < 0) continue;
        row.x = centerX + r * row.cosLat * Math.sin(delta);
        row.y = centerY + dy - r * (row.sinLat * cos - z * sin);
        visibleRows.push(row);
      }
      ink.clearRect(0, 0, points.width / ratio, points.height / ratio);
      groups = symbols.group(visibleRows, narrow.matches ? 37 : 35);
      overlay.draw(ink,groups,r,centerY+dy,scroll,elapsed,rafTime,waveSpan);
      symbols.draw(ink, groups, true);
    }
    function draw(time) {
      frame = 0;
      if (disposed || document.hidden) return;
      let revealChanged = false;
      if (smoothReveal !== targetReveal) {
        const dt = Math.max(0, time - revealTime);
        revealTime = time;
        smoothReveal += (targetReveal - smoothReveal) * (1 - Math.exp(-dt / 75));
        if (reduced || Math.abs(targetReveal - smoothReveal) < .0005) smoothReveal = targetReveal;
        applyReveal(smoothReveal);
        revealChanged = true;
      }
      if (!radius || !visible) {
        if (smoothReveal !== targetReveal && !disposed && !document.hidden) frame = requestAnimationFrame(draw);
        return;
      }
      const moving = ready && !paused();
      const minStep = narrow.matches ? 1000 / 30 - 1 : 0;
      const spin = moving && (!last || time - last >= minStep);
      const cursorActive = overlay.active();
      if (dirty || spin || cursorActive || zoom !== targetZoom || scroll !== targetScroll || revealChanged) {
        // One shared transform for the surface, projected points and labels.
        // Smooth wheel steps with a short, frame-rate-independent tail.
        if (scroll !== targetScroll) {
          const dt = Math.max(0, time - scrollTime);
          scrollTime = time;
          scroll += (targetScroll - scroll) * (1 - Math.exp(-dt / 70));
          if (reduced || Math.abs(targetScroll - scroll) < .0006) scroll = targetScroll;
        }
        if (zoom !== targetZoom) {
          const dt = Math.max(0,time-zoomTime);
          zoomTime = time;
          zoom += (targetZoom-zoom)*(1-Math.exp(-dt/75));
          if (paused() || !ready || Math.abs(targetZoom-zoom)<.001) zoom=targetZoom;
        }
        if (spin) {
          if (last) elapsed += Math.min(100, time - last);
          last = time;
        }
        // The static fallback and the satellite surface have the same tilt.
        const approach = reduced ? 0 : Math.exp(-elapsed / 700);
        const lon = 108 + turn + (!ready || reduced ? 0 : 14 * approach + (elapsed * .0025) % 360);
        if (ready && lon !== renderedLongitude) {
          earth.globe.rotation.set(tilt, -(lon + 90) * radians, 0);
          earth.renderer.render(earth.scene, earth.camera);
          renderedLongitude = lon;
        }
        const dive = reduced ? 0 : scroll;
        const dy = dive * height * .5;
        const scale = zoom * (1 - .64 * dive);
        const waveSpan = reduced ? 1 : (1 - smoothstep(smoothReveal / .84));
        disc.style.transform = 'translate3d(0,' + dy + 'px,0) scale(' + scale + ')';
        project(lon, scale, dy, time, waveSpan);
        dirty = false;
      }
      if (moving || cursorActive || zoom !== targetZoom || scroll !== targetScroll || smoothReveal !== targetReveal) {
        frame = requestAnimationFrame(draw);
      }
    }
    function schedule() {
      dirty = true;
      if (disposed || document.hidden || (!visible && smoothReveal === targetReveal)) {
        cancelAnimationFrame(frame);
        frame = last = 0;
      } else if (!frame) frame = requestAnimationFrame(draw);
    }
    function clearHover() { overlay.hide(); }
    function startDrag(event) {
      if (event.target.closest('button,.orbit-detail') || !event.isPrimary || event.button !== 0) return;
      moved = false;
      const box = disc.getBoundingClientRect();
      if (Math.hypot(event.clientX-box.left-box.width/2,event.clientY-box.top-box.height/2) > box.width/2) return;
      drag = { x:event.clientX, turn, id:event.pointerId };
    }
    function stopDrag(event) {
      if (event.pointerId !== drag?.id) return;
      drag = null;
      last = 0;
      schedule();
    }
    function hover(event) {
      if (event.pointerId === drag?.id) {
        const dx = event.clientX-drag.x;
        if (Math.abs(dx) < 6 && !moved) return;
        moved = true;
        host.setPointerCapture(event.pointerId);
        turn = drag.turn - dx * 50 / radius;
        if (!ready) drawFallback();
        schedule();
        return;
      }
      if (event.pointerType !== 'mouse' || picking || event.target.closest('.orbit-tag,.orbit-detail')) return;
      const group = !event.target.closest('button') && symbols.hit(groups, event, points);
      if (group) overlay.show(group);
      else overlay.leave();
    }
    function choose(rows) {
      if (picking || !rows.length) return;
      picking = true;
      clearHover();
      symbols.picker(rows, lang, row => { root.location.hash = row.href; }, () => {
        picking = false;
        last = 0;
        schedule();
      });
    }
    function inspect(event) {
      if (event.target.closest('button,.orbit-detail') || moved) return;
      const group = symbols.hit(groups, event, points);
      if (!group) return;
      if (group.rows.length > 1) choose(group.rows);
      else overlay.show(group,true);
    }
    reports.addEventListener('click', () => choose(markers));
    host.addEventListener('pointermove', hover);
    host.addEventListener('pointerleave', overlay.leave);
    host.addEventListener('pointerdown', startDrag);
    root.addEventListener('pointerup', stopDrag);
    host.addEventListener('pointercancel', stopDrag);
    host.addEventListener('lostpointercapture', stopDrag);
    host.addEventListener('click', inspect);
    function preference() {
      reduced = motion.matches || document.documentElement.classList.contains('reduce-motion') ||
        document.documentElement.classList.contains('crisis-mode');
      if (reduced) {
        smoothReveal = targetReveal;
        applyReveal(smoothReveal);
      }
      overlay.motion(!reduced && !manuallyPaused && !failed && !root.navigator.connection?.saveData);
      button.hidden = reduced || !ready;
      button.setAttribute('aria-label', controls[manuallyPaused ? 1 : 0]);
      button.title = button.getAttribute('aria-label');
      button.dataset.paused = String(manuallyPaused);
      last = 0;
      updateScroll();
      schedule();
    }
    function release() {
      if (!earth) return;
      earth.renderer.domElement.removeEventListener('webglcontextlost', fallbackOnly);
      earth.renderer.domElement.remove();
      earth.dispose();
      earth = null;
    }
    function fallbackOnly() {
      failed = true;
      overlay.motion(false);
      ready = false;
      release();
      fallback.hidden = false;
      host.classList.remove('earth-ready');
      button.hidden = true;
      layout();
    }
    function load() {
      if (waiting || earth || disposed || failed || document.hidden || !visible || !radius ||
          root.navigator.connection?.saveData || document.documentElement.classList.contains('high-contrast')) return;
      waiting = true;
      root.NDCore.loadScript('js/three.min.js?v=20261114n', {
        check: () => Boolean(root.THREE), timeout: 15000
      }).then(() => {
        if (disposed || !host.isConnected || !visible || document.hidden) return;
        earth = globe.createEarth(root.THREE, true);
        earth.renderer.domElement.addEventListener('webglcontextlost', fallbackOnly);
        earth.fail = fallbackOnly;
        earth.ready = () => earth.updateBorders(null, null);
        earth.redraw = () => {
          renderedLongitude = null;
          if (ready) return schedule();
          ready = true;
          disc.append(earth.renderer.domElement);
          fallback.hidden = true;
          host.classList.add('earth-ready');
          layout();
          preference();
        };
        earth.ready();
      }).catch(() => { if (!disposed) fallbackOnly(); }).finally(() => { waiting = false; });
    }
    function visibility() {
      if (visible && !document.hidden) {
        updateScroll();
        load();
      }
      schedule();
    }
    button.addEventListener('click', () => {
      manuallyPaused = !manuallyPaused;
      preference();
    });
    const observer = new ResizeObserver(() => {
      openingHeight = hero.offsetHeight;
      layout();
      load();
    });
    observer.observe(hero);
    observer.observe(host);
    const intersection = root.IntersectionObserver && new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      visibility();
    });
    intersection?.observe(host);
    const settings = new MutationObserver(() => { preference(); layout(); load(); });
    settings.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    motion.addEventListener('change', preference);
    document.addEventListener('visibilitychange', visibility);
    root.addEventListener('scroll', updateScroll, { passive: true });
    preference();
    layout();
    load();
    return {
      resize: layout,
      setMarkers(rows) {
        clearHover();
        markers = symbols.prepare(rows).map(row => ({
          ...row, sinLat: Math.sin(row.lat * radians), cosLat: Math.cos(row.lat * radians)
        }));
        reports.hidden = !markers.length;
        reports.textContent = symbols.title(lang);
        schedule();
      },
      destroy() {
        disposed = true;
        cancelAnimationFrame(frame);
        host.removeEventListener('pointermove', hover);
        overlay.destroy();
        host.removeEventListener('pointerleave', overlay.leave);
        host.removeEventListener('pointerdown', startDrag);
        root.removeEventListener('pointerup', stopDrag);
        host.removeEventListener('pointercancel', stopDrag);
        host.removeEventListener('lostpointercapture', stopDrag);
        host.removeEventListener('click', inspect);
        observer.disconnect();
        intersection?.disconnect();
        settings.disconnect();
        motion.removeEventListener('change', preference);
        document.removeEventListener('visibilitychange', visibility);
        root.removeEventListener('scroll', updateScroll);
        release();
      }
    };
  }
  root.__modules['holo-globe'] = { create };
})(window);
