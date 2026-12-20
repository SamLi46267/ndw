/* ================================================================
 * games.js v4 — 产品目录 3D 互动游戏（Three.js + 2D Canvas 回退）
 *   aqua : AquaSentry  —— 发射口视角，真实重力/阻力和跨关侧风救援
 *   pyro : PyroGuard   —— 网格最短巡逻解谜 + 优先级余烬堆（Held-Karp 最优路径）
 *   两个游戏各 7 个关卡，支持暂停/重开/音效/触控拖拽/2D 回退对称渲染
 * ================================================================ */
(function (root) {
  var running = false;
  var scene, camera, renderer, clock;
  var rafId = null;
  var container = null, cv = null, fallbackContext = null;
  var gameWidth = 0, gameHeight = 0, gamePixelRatio = 1, gameResizeObserver = null;
  var touchAim = false;
  var lastHud = '';
  var lastWindHtml = '';
  var lastCountdownSec = 0;
  var calloutKind = '';
  var calloutTimer = 0;
  var lastCalloutHtml = '';
  var state = null, L = {};
  var frameEl = null;
  var panelEl = null;
  var onResult = null;
  var onUiState = null;
  var run;
  var FINAL_LEVEL = 7;
  var G = 9.81;
  var ENV_TEX = null;
  var TEX_CACHE = null;
  var pauseReasons = new Set();
  var audioCtx = null;
  var muted = false;
  try {
    muted = root.localStorage && root.localStorage.getItem('ndw-game-muted') === '1';
  } catch (_) { /* Storage may be unavailable. */ }

  var _raycaster = null;
  var _groundPlane = null;
  var _hitVec = null;
  var splashes = [];
  var burstParticles = [];
  var ripples = [];

  function isReducedMotion() {
    try {
      return document.documentElement.classList.contains('reduce-motion') ||
        Boolean(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) {
      return false;
    }
  }

  function isPaused() {
    return pauseReasons.size > 0;
  }

  function notifyUi() {
    if (typeof onUiState === 'function') {
      onUiState({
        paused: isPaused(),
        manualPaused: pauseReasons.has('manual'),
        muted: muted,
        over: Boolean(state && state.over)
      });
    }
  }

  /* ---------------- Web Audio SFX ---------------- */
  function ensureAudio() {
    if (muted) return null;
    var Ctor = root.AudioContext || root.webkitAudioContext;
    if (!Ctor) return null;
    if (!audioCtx) {
      try { audioCtx = new Ctor(); } catch (_) { return null; }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function tone(freqStart, freqEnd, duration, type, gainPeak, delay) {
    var ctx = ensureAudio();
    if (!ctx) return;
    try {
      var now = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak || 0.06, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_) { /* Ignore audio errors in restricted environments. */ }
  }

  function playSound(kind) {
    if (muted) return;
    if (kind === 'launch') {
      tone(190, 340, 0.09, 'triangle', 0.055);
    } else if (kind === 'splash') {
      tone(240, 88, 0.12, 'sine', 0.05);
    } else if (kind === 'rescue') {
      tone(523, 523, 0.09, 'sine', 0.06, 0);
      tone(659, 659, 0.09, 'sine', 0.06, 0.06);
      tone(784, 784, 0.13, 'sine', 0.06, 0.12);
    } else if (kind === 'step') {
      tone(220, 170, 0.038, 'triangle', 0.035);
    } else if (kind === 'leaf') {
      tone(420, 620, 0.07, 'sine', 0.05);
    } else if (kind === 'ember') {
      tone(587, 587, 0.08, 'triangle', 0.065, 0);
      tone(880, 880, 0.09, 'triangle', 0.065, 0.055);
      tone(1046, 1046, 0.14, 'triangle', 0.06, 0.11);
    } else if (kind === 'clear') {
      tone(523, 523, 0.08, 'sine', 0.06, 0);
      tone(659, 659, 0.08, 'sine', 0.06, 0.07);
      tone(784, 784, 0.08, 'sine', 0.06, 0.14);
      tone(1046, 1046, 0.18, 'sine', 0.065, 0.21);
    } else if (kind === 'fail') {
      tone(330, 240, 0.12, 'sawtooth', 0.04, 0);
      tone(220, 145, 0.2, 'sawtooth', 0.04, 0.12);
    } else if (kind === 'tick') {
      tone(660, 660, 0.06, 'sine', 0.04, 0);
    } else if (kind === 'tickFinal') {
      tone(880, 940, 0.085, 'triangle', 0.055, 0);
    }
  }

  /* ---------------- Renderer & Disposal ---------------- */
  function isSharedTexture(tex) {
    if (!TEX_CACHE || !tex) return false;
    return Object.values(TEX_CACHE).includes(tex);
  }

  function disposeMaterial(mat) {
    if (!mat) return;
    var list = Array.isArray(mat) ? mat : [mat];
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (!m) continue;
      ['map', 'normalMap', 'envMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'].forEach(function (prop) {
        var tex = m[prop];
        if (tex && tex !== ENV_TEX && !isSharedTexture(tex)) {
          try { tex.dispose(); } catch (_) {}
        }
      });
      try { m.dispose(); } catch (_) {}
    }
  }

  function disposeScene(targetScene) {
    if (state && state.cubeRT) {
      try { state.cubeRT.dispose(); } catch (_) {}
      state.cubeRT = null;
    }
    if (targetScene) {
      targetScene.traverse(function (obj) {
        if (obj.geometry) { try { obj.geometry.dispose(); } catch (_) {} }
        if (obj.material) disposeMaterial(obj.material);
      });
    }
    splashes.length = 0;
    burstParticles.length = 0;
    ripples.length = 0;
    scene = null;
  }

  function disposeTextureCache() {
    if (!TEX_CACHE) return;
    Object.keys(TEX_CACHE).forEach(function (k) {
      if (TEX_CACHE[k]) {
        try { TEX_CACHE[k].dispose(); } catch (_) {}
      }
    });
    TEX_CACHE = null;
  }

  function setupRenderer(canvas) {
    cv = canvas;
    frameEl = cv.closest('.game-frame') || cv.parentElement;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (_) {
      return useFallback();
    }
    renderer.shadowMap.enabled = frameEl.clientWidth >= 640;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.LinearToneMapping;
    renderer.toneMappingExposure = 0.72;
    cv.hidden = true;
    container = renderer.domElement;
    cv.after(container);
    container.addEventListener('webglcontextlost', useFallback);
    resizeGame();
    return true;
  }

  function disposeRenderer() {
    if (!renderer) return;
    renderer.domElement.removeEventListener('webglcontextlost', useFallback);
    renderer.dispose();
    renderer.domElement.remove();
    renderer = null;
  }

  function useFallback(event) {
    if (event) event.preventDefault();
    var restoreFocus = container && container === document.activeElement;
    disposeRenderer();
    try { fallbackContext = cv.getContext('2d'); } catch (_) { fallbackContext = null; }
    if (!fallbackContext) {
      if (event) { showUnavailable(); running = false; }
      return false;
    }
    container = cv;
    cv.hidden = false;
    cv.dataset.renderMode = '2d';
    gameWidth = 0;
    resizeGame();
    if (restoreFocus) cv.focus({ preventScroll: true });
    return true;
  }

  function resizeGame() {
    if (!container || !frameEl.clientWidth) return;
    container.classList.add('game-surface');
    var stage = frameEl.querySelector('.game-stage');
    var width = Math.max(1, stage ? stage.clientWidth : container.clientWidth);
    var height = stage ? Math.max(1, stage.clientHeight) :
      Math.min(560, Math.max(190, Math.round(width * 0.72)), Math.max(190, Math.round(root.innerHeight * 0.66)));
    var pixelRatio = Math.min(width < 640 ? 1.5 : 2, root.devicePixelRatio || 1);
    if (width === gameWidth && height === gameHeight && pixelRatio === gamePixelRatio) return;
    gameWidth = width;
    gameHeight = height;
    gamePixelRatio = pixelRatio;
    container.tabIndex = 0;
    container.setAttribute('aria-label', L.gamePlayArea || 'Play area');
    if (!stage) container.style.height = height + 'px';
    if (renderer) {
      if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
    } else {
      container.width = Math.round(width * pixelRatio);
      container.height = Math.round(height * pixelRatio);
    }
    if (camera) {
      camera.aspect = width / height;
      if (camera.userData.boardHalfExtent) fitPyroCamera(camera, width, height);
      else fitAquaCamera(camera);
    }
  }

  function showUnavailable() {
    cv.hidden = true;
    var message = document.createElement('p');
    message.className = 'state-box';
    message.setAttribute('role', 'status');
    message.textContent = L.gameGraphicsUnavailable || 'Unavailable';
    cv.after(message);
    frameEl.querySelector('.game-controls')?.setAttribute('hidden', '');
  }

  function makeLights(x, y, z) {
    scene.add(new THREE.HemisphereLight(0xc4e5ff, 0x516674, 0.56));
    var sun = new THREE.DirectionalLight(0xffedcf, 1.02);
    sun.position.set(x, y, z);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    var d = camera.userData.boardHalfExtent ? camera.userData.boardHalfExtent * 1.55 : 40;
    sun.shadow.normalBias = 0.035;
    sun.shadow.bias = -0.0003;
    sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
    sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
    scene.add(sun);
    var fill = new THREE.DirectionalLight(0x8bceff, 0.28);
    fill.position.set(-10, 8, -8);
    scene.add(fill);
    return sun;
  }

  function metal(color, rough) {
    return new THREE.MeshStandardMaterial({ color: color, metalness: 0.7, roughness: rough == null ? 0.45 : rough });
  }

  // Shared low-poly parts, in local model space. Nothing in the decoration
  // participates in aiming, path finding or collision detection.
  function shell(hex, roughness) {
    return new THREE.MeshStandardMaterial({ color: hex, roughness: roughness || .61, metalness: .14 });
  }
  function part(parent, geometry, material, x, y, z) {
    var mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function casing(parent, material, width, height, depth, x, y, z) {
    return part(parent, new THREE.BoxGeometry(width, height, depth), material, x, y, z);
  }
  function drum(parent, material, radius, length, x, y, z, axis) {
    var mesh = part(parent, new THREE.CylinderGeometry(radius, radius, length, 16), material, x, y, z);
    if (axis === 'x') mesh.rotation.z = Math.PI / 2;
    if (axis === 'z') mesh.rotation.x = Math.PI / 2;
    return mesh;
  }

  /* ---------------- Procedural Textures & Park Environment ---------------- */
  function canvasTexture(size, draw) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    draw(g, size);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function skyTexture() {
    var sky = canvasTexture(512, function (g, s) {
      var grad = g.createLinearGradient(0, s * .24, 0, s * .51);
      grad.addColorStop(0, '#15458e');
      grad.addColorStop(.5, '#349be4');
      grad.addColorStop(.85, '#98d8f7');
      grad.addColorStop(1, '#ffecc8');
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
    });
    sky.encoding = THREE.sRGBEncoding;
    return sky;
  }

  function waterAlbedo() {
    // Low ripples remain visible without a reflection cubemap or shadow map.
    // Keep the texture repeatable so it can drift with the normal map.
    var map = canvasTexture(512, function (g, s) {
      g.fillStyle = '#209cc3';
      g.fillRect(0, 0, s, s);
      for (var i = 0; i < 250; i++) {
        var x = (347 * i) % s, y = (i * 111 + Math.cos(i * 7) * 24 + s) % s;
        var len = 8 + 42 * Math.abs(Math.sin(i * 4.3));
        g.fillStyle = i % 5 === 0 ? '#cbfaff50' : i % 3 === 0 ? '#00638c5c' : '#66eeff38';
        for (var dx of [0, -s]) {
          g.beginPath();
          g.moveTo(x + dx, y);
          g.quadraticCurveTo(x + dx + len * .6, y - 5, x + dx + len, y + 1);
          g.quadraticCurveTo(x + dx + len * .4, y + 4, x + dx, y);
          g.fill();
        }
      }
    });
    map.encoding = THREE.sRGBEncoding;
    return map;
  }

  function waterNormalTexture() {
    return canvasTexture(256, function (g, s) {
      var img = g.createImageData(s, s);
      for (var y = 0; y < s; y++) {
        for (var x = 0; x < s; x++) {
          var i = (y * s + x) * 4;
          var nx = Math.sin(x / s * Math.PI * 8) * 0.35 + Math.sin((x + y) / s * Math.PI * 6) * 0.35;
          var ny = Math.cos(y / s * Math.PI * 8) * 0.35 + Math.cos((x - y) / s * Math.PI * 4) * 0.35;
          img.data[i] = Math.max(0, Math.min(255, 128 + nx * 60));
          img.data[i + 1] = Math.max(0, Math.min(255, 128 + ny * 60));
          img.data[i + 2] = 255;
          img.data[i + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    });
  }

  function grassTexture() {
    return canvasTexture(128, function (g, s) {
      g.fillStyle = '#237a2f';
      g.fillRect(0, 0, s, s);
      for (var i = 0; i < 900; i++) {
        var v = Math.random();
        g.fillStyle = v < 0.4 ? '#2f9a3f' : v < 0.8 ? '#1a6b24' : '#3fbf4f';
        g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 2, 1 + Math.random() * 2);
      }
    });
  }

  function getCachedTexture(key, factory) {
    TEX_CACHE = TEX_CACHE || {};
    if (!TEX_CACHE[key]) TEX_CACHE[key] = factory();
    return TEX_CACHE[key];
  }

  function addParkTree(targetScene, x, z, scale) {
    var g = new THREE.Group();
    var s = scale || 1;
    var trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 * s, 0.34 * s, 3 * s, 7),
      new THREE.MeshStandardMaterial({ color: 0x5b3d24, roughness: 0.95 })
    );
    trunk.position.y = 1.5 * s;
    trunk.castShadow = true;
    g.add(trunk);
    var palettes = [
      [0x053934, 0x0c5346, 0x277348],
      [0x143c31, 0x286139, 0x5e8627],
      [0x6b3916, 0xc56015, 0xffa422]
    ];
    var colors = palettes[Math.floor(Math.random() * palettes.length)];
    for (var i = 0; i < 3; i++) {
      var foliage = new THREE.Mesh(
        new THREE.IcosahedronGeometry((1.5 - i * 0.22) * s, 1),
        new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.9, flatShading: true })
      );
      foliage.position.set((Math.random() - 0.5) * 0.6 * s, (3.1 + i * 0.85) * s, (Math.random() - 0.5) * 0.6 * s);
      foliage.castShadow = true;
      g.add(foliage);
    }
    g.position.set(x, 0.4, z);
    targetScene.add(g);
    return g;
  }

  // Two irregular ridges, with snow confined to the high peaks. Each
  // ridge is a single draw call, even on the wide landscape view.
  function ridge(parent, z, heights, shades, snowLine) {
    var positions = [], colors = [];
    function face(a, b, c, hex) {
      positions.push(...a, ...b, ...c);
      var color = new THREE.Color(hex).convertSRGBToLinear();
      for (var f = 0; f < 3; f++) colors.push(color.r, color.g, color.b);
    }
    function point(i) {
      return [(i / (heights.length - 1) - .5) * 520, heights[i], z + Math.sin(i * 1.75) * 7];
    }
    for (var i = 0; i < heights.length - 1; ++i) {
      var a = point(i), b = point(i + 1);
      var c = [a[0] - 19, -5, z + 25], d = [b[0] - 19, -5, z + 25];
      var l = [a[0] - 5, a[1] * .68, z + 8];
      var r = [b[0] - 5, b[1] * .68, z + 8];
      var color = shades[i % shades.length];
      face(c, l, d, color);
      face(l, r, d, shades[(i + 1) % shades.length]);
      face(a, l, b, a[1] > snowLine ? 0xf1fcff : color);
      face(l, b, r, b[1] > snowLine ? 0xbbdef2 : color);
    }
    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    part(parent, geometry, new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.DoubleSide
    }), 0, 0, 0);
  }

  function addKiosk(targetScene, x, z) {
    var g = new THREE.Group();
    var wall = new THREE.MeshStandardMaterial({ color: 0xd8cbb0, roughness: 0.85 });
    var red = new THREE.MeshStandardMaterial({ color: 0xb5523f, roughness: 0.7 });
    var white = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.8 });
    var body = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, 3), wall);
    body.position.y = 1.2;
    body.castShadow = true;
    g.add(body);
    var roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.25, 3.6), red);
    roof.position.y = 2.55;
    g.add(roof);
    for (var i = 0; i < 4; i++) {
      var stripe = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 1.2), i % 2 ? white : red);
      stripe.position.set(-1.5 + i * 1.0, 2.05, 1.5);
      g.add(stripe);
    }
    var counter = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.12, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.9 })
    );
    counter.position.set(0, 0.9, 1.6);
    g.add(counter);
    g.position.set(x, 0.4, z);
    targetScene.add(g);
  }

  function addPark(targetScene) {
    var grassTex = getCachedTexture('grass', grassTexture);
    grassTex.repeat.set(6, 2);
    var grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, map: grassTex });

    var left = new THREE.Mesh(new THREE.BoxGeometry(100, 0.6, 220), grassMat);
    left.position.set(-80, 0.05, -50);
    left.receiveShadow = true;
    targetScene.add(left);
    var right = left.clone();
    right.position.x = 80;
    targetScene.add(right);
    var far = new THREE.Mesh(new THREE.BoxGeometry(260, 0.6, 70), grassMat);
    far.position.set(0, 0.05, -118);
    far.receiveShadow = true;
    targetScene.add(far);

    var paveMat = new THREE.MeshStandardMaterial({ color: 0xbfb5a3, roughness: 0.9 });
    [[-31.5, -50, 3, 220], [31.5, -50, 3, 220], [0, -84.5, 63, 3]].forEach(function (p) {
      var pave = new THREE.Mesh(new THREE.BoxGeometry(p[2], 0.12, p[3]), paveMat);
      pave.position.set(p[0], 0.4, p[1]);
      pave.receiveShadow = true;
      targetScene.add(pave);
    });

    var road = new THREE.Mesh(
      new THREE.BoxGeometry(210, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.9 })
    );
    road.position.set(0, 0.42, -96);
    road.receiveShadow = true;
    targetScene.add(road);
    var dashMat = new THREE.MeshBasicMaterial({ color: 0xc8b560 });
    for (var i = -11; i <= 11; i++) {
      var dash = new THREE.Mesh(new THREE.BoxGeometry(6, 0.03, 0.4), dashMat);
      dash.position.set(i * 9, 0.47, -96);
      targetScene.add(dash);
    }

    for (var t = 0; t < 16; t++) {
      addParkTree(targetScene, -36 + t * 5, -110 - (t % 3) * 4, 1.7 + Math.random() * 0.9);
    }
    for (var s = 0; s < 16; s++) {
      var side = s % 2 ? 1 : -1;
      addParkTree(targetScene, side * (40 + Math.random() * 20), -12 - s * 8, 1.6 + Math.random() * 0.9);
    }

    ridge(targetScene, -198, [28,51,33,30,22,40,35,56,42,59,38,44,29,24,31,45,52,31,35,47,34,30,26],
      [0x45699a, 0x5075a7, 0x40648e, 0x6892af, 0x84aac6], 41);
    ridge(targetScene, -154, [33,14,19,25,18,33,27,14,22,30,20,19,13,16,24,31,18,30,25,29,17],
      [0x17435a, 0x194d5d, 0x195a63, 0x143e54], 35);

    addKiosk(targetScene, -40, -66);
    addKiosk(targetScene, 42, -84);
    addKiosk(targetScene, 8, -92);

    for (var r = 0; r < 16; r++) {
      var rx = (r % 2 ? 1 : -1) * (28 + Math.random() * 3);
      var rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.7 + Math.random() * 0.8, 0),
        new THREE.MeshStandardMaterial({ color: 0x8a857c, roughness: 0.95, flatShading: true })
      );
      rock.position.set(rx, 0.25, -28 - r * 6);
      rock.rotation.set(Math.random(), Math.random(), Math.random());
      rock.castShadow = true;
      targetScene.add(rock);
    }

    var pier = new THREE.Mesh(
      new THREE.BoxGeometry(4, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.9 })
    );
    pier.position.set(20, 0.35, -22);
    pier.receiveShadow = true;
    targetScene.add(pier);
    for (var p = 0; p < 4; p++) {
      var post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 1.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x4a3320, roughness: 0.95 })
      );
      post.position.set(20 + (p % 2 ? 1.6 : -1.6), 0.2, -16 - Math.floor(p / 2) * 12);
      targetScene.add(post);
    }
  }

  /* ================================================================
   * Overlays (Pause / Level Clear / Complete / Retry)
   * ================================================================ */
  function showPanel(html) {
    hidePanel();
    panelEl = document.createElement('div');
    panelEl.className = 'game-panel';
    panelEl.innerHTML = html;
    frameEl.appendChild(panelEl);
    panelEl.querySelector('button')?.focus({ preventScroll: true });
    return panelEl;
  }
  function hidePanel() {
    if (panelEl && panelEl.parentNode) { panelEl.parentNode.removeChild(panelEl); }
    panelEl = null;
  }

  function showPausePanel() {
    var html =
      '<div class="gp-icon" style="color:#43e8cf">⏸</div>' +
      '<div class="gp-title">' + (L.gamePaused || 'Game Paused') + '</div>' +
      '<div class="game-panel-actions">' +
        '<button type="button" class="gp-btn" data-gp="resume">' + (L.gameResume || 'Resume') + '</button>' +
        '<button type="button" class="gp-btn gp-btn-secondary" data-gp="restart">' + (L.gameRestart || 'Restart') + '</button>' +
      '</div>';
    var panel = showPanel(html);
    panel.querySelector('[data-gp="resume"]')?.addEventListener('click', function () {
      setPaused('manual', false);
      container?.focus({ preventScroll: true });
    });
    panel.querySelector('[data-gp="restart"]')?.addEventListener('click', function () {
      restartGame();
    });
  }

  function releaseAllInputs() {
    if (!state) return;
    if (state.type === 'aqua') {
      state.input.l = state.input.r = state.input.u = state.input.d = false;
      state.touchDragging = false;
    } else if (state.type === 'pyro') {
      state.holdKeyDir = null;
      state.holdBtnDir = null;
      state.swipeStart = null;
    }
  }

  function setPaused(reason, flag) {
    if (!running || !state) return;
    var key = reason || 'manual';
    if (state.over && key === 'manual' && flag) return;
    var wasManual = pauseReasons.has('manual');
    if (flag) {
      pauseReasons.add(key);
      releaseAllInputs();
    } else {
      pauseReasons.delete(key);
    }
    var nowManual = pauseReasons.has('manual');
    if (!wasManual && nowManual && !state.over) {
      showPausePanel();
    } else if (wasManual && !nowManual && panelEl && panelEl.querySelector('[data-gp="resume"]')) {
      hidePanel();
    }
    updateCountdown(false);
    updateCalloutDom();
    notifyUi();
  }

  function togglePause() {
    if (!running || !state || state.over) return;
    setPaused('manual', !pauseReasons.has('manual'));
    if (!isPaused()) container?.focus({ preventScroll: true });
  }

  /* ================================================================
   * AquaSentry v4 — Direct lake aiming, crosswind & rescue feedback
   * ================================================================ */
  var PHYS = {
    mass: 0.5,
    cd: 0.8,
    rho: 1.225,
    area: 0.025,
    v0: 26
  };
  PHYS.k = 0.5 * PHYS.rho * PHYS.cd * PHYS.area / PHYS.mass;

  var flightStep = 0.012;
  var launchZ = -0.7;
  var impactHeight = 0.25;
  var MIN_PITCH = 5 * Math.PI / 180;
  var MAX_PITCH = 58 * Math.PI / 180;
  var MAX_YAW = 0.75;
  var peakPitch;

  function stepPhysics(pos, vel, windX) {
    var x = pos.x, y = pos.y, z = pos.z;
    var rvx = vel.x - (windX || 0);
    var rvy = vel.y;
    var rvz = vel.z;
    var sp = Math.hypot(rvx, rvy, rvz);
    var factor = PHYS.k * sp * flightStep;
    vel.x -= factor * rvx;
    vel.y -= factor * rvy + G * flightStep;
    vel.z -= factor * rvz;
    pos.x += vel.x * flightStep;
    pos.y += vel.y * flightStep;
    pos.z += vel.z * flightStep;
    if (pos.y > impactHeight) return false;
    var fraction = (y - impactHeight) / (y - pos.y);
    pos.x = x + (pos.x - x) * fraction;
    pos.y = impactHeight;
    pos.z = z + (pos.z - z) * fraction;
    return true;
  }

  function launchVelocityMath(yaw, pitch) {
    var cy = Math.cos(yaw), sy = Math.sin(yaw);
    var vx0 = 0;
    var vy0 = Math.sin(pitch) * PHYS.v0;
    var vz0 = -Math.cos(pitch) * PHYS.v0;
    return {
      x: vx0 * cy + vz0 * sy,
      y: vy0,
      z: -vx0 * sy + vz0 * cy
    };
  }

  function predictLandingMath(yaw, pitch, windX, collectPoints) {
    var pos = { x: 0, y: 1.4, z: launchZ };
    var vel = launchVelocityMath(yaw, pitch);
    var pts = collectPoints ? [{ x: pos.x, y: pos.y, z: pos.z }] : null;
    var guard = 0;
    while (!stepPhysics(pos, vel, windX || 0) && guard++ < 1200) {
      if (pts) pts.push({ x: pos.x, y: pos.y, z: pos.z });
    }
    if (pts) pts.push({ x: pos.x, y: pos.y, z: pos.z });
    return collectPoints ? { landing: pos, points: pts } : pos;
  }

  function launchVelocity(yaw, pitch) {
    var v = launchVelocityMath(yaw, pitch);
    return new THREE.Vector3(v.x, v.y, v.z);
  }

  function predictLanding(yaw, pitch) {
    var p = predictLandingMath(yaw, pitch, 0, false);
    return new THREE.Vector3(p.x, p.y, p.z);
  }

  function getPeakPitch() {
    if (peakPitch === undefined) {
      var left = MIN_PITCH, right = MAX_PITCH;
      for (var i = 0; i < 18; i++) {
        var first = (2 * left + right) / 3, second = (left + 2 * right) / 3;
        if (predictLandingMath(0, first, 0).z < predictLandingMath(0, second, 0).z) right = second;
        else left = first;
      }
      peakPitch = (left + right) / 2;
    }
    return peakPitch;
  }

  function clampAim(S) {
    S.yaw = Math.max(-MAX_YAW, Math.min(MAX_YAW, S.yaw));
    S.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, S.pitch));
  }

  function aimAtWorldCoords(S, east, north) {
    var safeNorth = Math.max(2, north);
    var range = Math.hypot(east, safeNorth);
    var low = MIN_PITCH;
    var high = getPeakPitch();
    for (var j = 0; j < 16; j++) {
      var pitch = (low + high) / 2;
      if (launchZ - predictLandingMath(0, pitch, 0).z < range) low = pitch;
      else high = pitch;
    }
    S.yaw = -Math.atan2(east, safeNorth);
    S.pitch = (low + high) / 2;
    clampAim(S);
  }

  function aquaPlanScale() {
    return Math.max(0.01, Math.min((gameWidth - 24) / 50, (gameHeight - 24) / 39));
  }

  function aimOnPlan(S, x, y) {
    var scale = aquaPlanScale();
    var east = (x - gameWidth / 2) / scale;
    var north = Math.max(2, (gameHeight - 12 - y) / scale + launchZ);
    aimAtWorldCoords(S, east, north);
  }

  function aquaConfig(level) {
    var winds = [0, 0, 2.5, 3.4, 4.3, 5.2, 6.0];
    var windMag = winds[Math.max(0, Math.min(winds.length - 1, level - 1))];
    var sign = Math.random() < 0.5 ? -1 : 1;
    var rangeMin = level === 1 ? 20 : level === 2 ? 18 : 17.5;
    var rangeMax = level === 1 ? 26 : level === 2 ? 29 : 32.0;
    return {
      targets: level,
      time: 10 + level * 2.5,
      rangeMin: rangeMin,
      rangeMax: rangeMax,
      spread: Math.min(12.5, 3 + level * 1.4),
      windX: windMag ? windMag * sign : 0
    };
  }

  function fitAquaCamera(camera) {
    camera.position.set(0, 5, 8.6);
    camera.lookAt(0, 0, -13.5);
    // Keep the entire side-to-side rescue lane and the launcher visible.
    // Wide viewports use the same vertical framing at every level.
    var tanY = Math.max(Math.tan(29 * Math.PI / 180), .42 / camera.aspect);
    camera.fov = Math.atan(tanY) * 360 / Math.PI;
    camera.updateProjectionMatrix();
  }

  function initAqua(level) {
    disposeScene(scene);
    clearCallout();
    var cfg = aquaConfig(level);
    var S = {
      type: 'aqua', level: level, cfg: cfg,
      yaw: 0, pitch: 20 * Math.PI / 180,
      targets: [], rings: [], shots: 0, hits: 0, streak: 0,
      saved: 0, timeLeft: cfg.time, elapsed: 0,
      cooldown: 0, cooldownMax: 0.9,
      over: false,
      yawGroup: null, headGroup: null,
      marker: null, windChevron: null, windSock: null, windStreaks: [],
      trajDots: [], traj2d: [],
      locked: false,
      touchDragging: false,
      input: { l: 0, r: 0, u: 0, d: 0 }
    };
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x4aa3e8);
    scene.fog = new THREE.Fog(0x76b6d1, 42, 295);
    camera = new THREE.PerspectiveCamera(58, (gameWidth || 640) / (gameHeight || 420), 0.1, 400);
    fitAquaCamera(camera);
    makeLights(-11, 20, 8);

    var sky = new THREE.Mesh(
      new THREE.SphereGeometry(374, 32, 20),
      new THREE.MeshBasicMaterial({ map: getCachedTexture('sky', skyTexture), side: THREE.BackSide, depthWrite: false, fog: false })
    );
    scene.add(sky);

    var wTex = getCachedTexture('water', waterNormalTexture);
    wTex.repeat.set(18, 32);
    wTex.offset.set(0, 0);
    if (renderer && renderer.shadowMap.enabled && !ENV_TEX) {
      var pmrem = new THREE.PMREMGenerator(renderer);
      var envScene = new THREE.Scene();
      envScene.add(new THREE.Mesh(
        new THREE.SphereGeometry(100, 24, 16),
        new THREE.MeshBasicMaterial({ map: getCachedTexture('sky', skyTexture), side: THREE.BackSide })
      ));
      ENV_TEX = pmrem.fromScene(envScene, 0.04).texture;
      envScene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      pmrem.dispose();
    }
    var lake = getCachedTexture('lake', waterAlbedo);
    lake.repeat.copy(wTex.repeat);
    lake.offset.set(0, 0);
    var waterMat = new THREE.MeshStandardMaterial({
      map: lake, color: 0x97d1dc, roughness: 0.27, metalness: 0.22,
      envMap: ENV_TEX, envMapIntensity: 1.0,
      normalMap: wTex, normalScale: new THREE.Vector2(0.2, 0.28)
    });
    var water = new THREE.Mesh(new THREE.PlaneGeometry(260, 200, 1, 1), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.15, -55);
    water.receiveShadow = true;
    scene.add(water);
    S.water = water;
    S.waterMat = waterMat;
    S.waterTex = wTex;

    if (renderer) addPark(scene);

    var deck = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.4, 3),
      metal(0x3a3f44, 0.6)
    );
    deck.position.set(0, 0.05, 0.6);
    deck.receiveShadow = true; deck.castShadow = true;
    scene.add(deck);

    if (renderer) {
      var edge = shell(0x102740), trim = shell(0xec5411), inset = shell(0x405969);
      for (var side of [-1, 1]) {
        casing(scene, edge, .4, .45, 3.08, side * 2.65, .09, .6);
        casing(scene, trim, .21, .08, 3.08, side * 2.65, .35, .6);
        casing(scene, inset, 1.32, .04, 2.55, side * 1.62, .26, .65);
        for (var i = 0; i < 7; i++) {
          casing(scene, edge, 1.1, .025, .042, side * 1.62, .29, -.36 + i * .33);
        }
      }
      casing(scene, edge, 5.65, .31, .16, 0, .095, 2.09);
    }
    buildLauncher(S);
    buildTargets(S);
    buildWindVisuals(S);

    // Still-air landing ring
    S.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.85, 40),
      new THREE.MeshBasicMaterial({ color: 0xffe600, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false, depthTest: false })
    );
    S.marker.renderOrder = 10;
    S.marker.rotation.x = -Math.PI / 2;
    var markerOutline = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.0, 40),
      new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, depthTest: false })
    );
    markerOutline.renderOrder = 9;
    S.marker.add(markerOutline);

    // Downwind chevron arrow + shaft attached to aim marker on windy levels
    var chev = new THREE.Group();
    var chevMat = new THREE.MeshBasicMaterial({ color: 0xff9a52, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false });
    var cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 3), chevMat);
    cone.renderOrder = 10;
    var shaft = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.22), chevMat);
    shaft.renderOrder = 10;
    chev.add(shaft);
    chev.add(cone);
    chev.renderOrder = 10;
    if (cfg.windX !== 0) {
      cone.rotation.z = cfg.windX > 0 ? -Math.PI / 2 : Math.PI / 2;
      cone.position.x = (cfg.windX > 0 ? 1 : -1) * 0.52;
      chev.position.x = (cfg.windX > 0 ? 1 : -1) * 1.55;
      S.marker.add(chev);
    } else {
      chev.visible = false;
    }
    S.windChevron = chev;
    scene.add(S.marker);

    // 12 subtle trajectory preview dots (visible only as Level 1 tutorial)
    for (var d = 0; d < 12; d++) {
      var dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0x43e8cf, transparent: true, opacity: Math.max(0.2, 0.72 - d * 0.04) })
      );
      dot.visible = level === 1;
      scene.add(dot);
      S.trajDots.push(dot);
    }

    if (!renderer || !renderer.shadowMap.enabled) return S;
    var cubeRT = new THREE.WebGLCubeRenderTarget(256, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter
    });
    var cubeCam = new THREE.CubeCamera(0.5, 600, cubeRT);
    cubeCam.position.set(0, 1.2, -38);
    scene.add(cubeCam);
    S.water.visible = false;
    cubeCam.update(renderer, scene);
    S.water.visible = true;
    S.waterMat.envMap = cubeRT.texture;
    S.waterMat.envMapIntensity = 0.83;
    S.waterMat.metalness = 0.34;
    S.waterMat.roughness = 0.18;
    S.waterMat.needsUpdate = true;
    S.cubeRT = cubeRT;
    return S;
  }

  function buildWindVisuals(S) {
    if (!S.cfg.windX) return;
    var dir = Math.sign(S.cfg.windX);
    var pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, 2.15, 8),
      metal(0x88929b, 0.4)
    );
    pole.position.set(1.85, 1.30, -0.75);
    scene.add(pole);

    var sockGroup = new THREE.Group();
    sockGroup.position.set(1.85, 2.35, -0.75);
    for (var i = 0; i < 4; i++) {
      var seg = new THREE.Mesh(
        new THREE.ConeGeometry(0.18 - i * 0.03, 0.36, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0xf5f5f5 : 0xff6b2b, side: THREE.DoubleSide })
      );
      seg.rotation.z = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      seg.position.x = dir * (0.24 + i * 0.32);
      sockGroup.add(seg);
    }
    scene.add(sockGroup);
    S.windSock = { group: sockGroup, dir: dir };

    // Drifting lake foam/wind streaks
    for (var j = 0; j < 20; j++) {
      var streak = new THREE.Mesh(
        new THREE.BoxGeometry(1.9 + Math.random() * 1.8, 0.03, 0.16),
        new THREE.MeshBasicMaterial({ color: 0xe6f7ff, transparent: true, opacity: 0.52 })
      );
      streak.position.set((Math.random() - 0.5) * 44, -0.08, -10 - Math.random() * 26);
      scene.add(streak);
      S.windStreaks.push(streak);
    }
  }

  function buildLauncher(S) {
    var yawG = new THREE.Group();
    yawG.position.set(0, 0.25, 0.4);
    scene.add(yawG);
    S.yawGroup = yawG;

    var headG = new THREE.Group();
    headG.position.set(0, 1.15, 0);
    yawG.add(headG);
    S.headGroup = headG;

    var rubber = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9, metalness: 0.0 });
    var motorMat = metal(0x576881, 0.35);
    var chuteMat = shell(0x071e32);
    var chuteGeo = new THREE.BoxGeometry(0.62, 0.06, 1.4);
    var chuteTop = new THREE.Mesh(chuteGeo, chuteMat);
    chuteTop.position.set(0, 0.3, -0.5);
    var chuteBot = new THREE.Mesh(chuteGeo, chuteMat);
    chuteBot.position.set(0, -0.3, -0.5);
    headG.add(chuteTop); headG.add(chuteBot);

    var sideGeo = new THREE.BoxGeometry(0.06, 0.6, 1.4);
    var sideL = new THREE.Mesh(sideGeo, chuteMat);
    sideL.position.set(-0.31, 0, -0.5);
    var sideR = new THREE.Mesh(sideGeo, chuteMat);
    sideR.position.set(0.31, 0, -0.5);
    headG.add(sideL); headG.add(sideR);

    var wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.5, 20);
    var wheelT = new THREE.Mesh(wheelGeo, rubber);
    wheelT.rotation.z = Math.PI / 2;
    wheelT.position.set(0, 0.32, 0.05);
    var wheelB = new THREE.Mesh(wheelGeo, rubber);
    wheelB.rotation.z = Math.PI / 2;
    wheelB.position.set(0, -0.32, 0.05);
    headG.add(wheelT); headG.add(wheelB);
    S.wheels = [wheelT, wheelB];

    var motorGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.55, 16);
    var mL = new THREE.Mesh(motorGeo, motorMat);
    mL.rotation.x = Math.PI / 2;
    mL.position.set(-0.42, 0.05, 0.05);
    var mR = new THREE.Mesh(motorGeo, motorMat);
    mR.rotation.x = Math.PI / 2;
    mR.position.set(0.42, 0.05, 0.05);
    headG.add(mL); headG.add(mR);
    for (var i = 0; i < 5; i++) {
      var fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.34, 0.03), metal(0x889099, 0.3));
      fin.position.set(0, 0.05, -0.22 + i * 0.11);
      var finL = fin.clone(); finL.position.x = -0.42;
      var finR = fin.clone(); finR.position.x = 0.42;
      headG.add(finL); headG.add(finR);
    }

    S.ammoRings = [];
    for (var k = 0; k < 3; k++) {
      var r = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.08, 10, 18),
        new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.5 })
      );
      r.position.set(0, 0, -0.25 + k * 0.38);
      headG.add(r);
      S.ammoRings.push(r);
    }

    if (renderer) {
      // Separate pitch and yaw pivots keep the loading wheels, safety
      // guards and optics attached to their actual moving assemblies.
      var ivory = shell(0xe5f4f8), orange = shell(0xff3805), navy = shell(0x041327);
      var steel = shell(0x253848), blue = shell(0x007f9d);
      var lamp = new THREE.MeshBasicMaterial({ color: 0x4dfcff });
      drum(yawG, navy, 1.15, .18, 0, .09, 0);
      drum(yawG, blue, 1.06, .11, 0, .23, 0);
      drum(yawG, ivory, .99, .18, 0, .36, 0);
      casing(yawG, navy, 1.55, .24, 1.27, 0, .54, 0);
      casing(yawG, steel, .82, .22, .24, 0, .53, .67);
      for (var led = -1; led <= 1; led++) casing(yawG, lamp, .14, .055, .02, led * .2, .54, .798);
      for (var side of [-1, 1]) {
        var x = side * .78;
        casing(yawG, orange, .32, .76, .6, x, .84, .045);
        casing(yawG, ivory, .34, .12, .62, x, .78, .045);
        drum(yawG, navy, .36, .35, x, 1.15, 0, 'x');
        drum(headG, ivory, .29, .38, x, 0, 0, 'x');
        drum(headG, blue, .18, .42, x, 0, 0, 'x');
        casing(headG, orange, .21, .41, 1.23, side * .405, .09, -.54);
        casing(headG, ivory, .16, .12, 1.12, side * .395, .34, -.54);
        casing(headG, steel, .12, .1, .7, side * .395, .43, -.59);
        casing(headG, ivory, .29, .31, .52, side * .47, .18, .18);
        drum(headG, navy, .142, .12, side * .47, .18, .45, 'z');
        drum(headG, lamp, .079, .135, side * .47, .18, .455, 'z');
        casing(headG, orange, .13, .62, .55, side * .635, .07, .135);
      }
      casing(headG, ivory, .77, .12, .72, 0, .65, .03);
      casing(headG, navy, .57, .17, .42, 0, .77, .08);
      casing(headG, lamp, .38, .038, .018, 0, .775, .295);
      casing(headG, orange, .76, .1, .24, 0, .36, -1.13);
      yawG.traverse(function (m) { if (m.isMesh) m.receiveShadow = true; });
    }

    headG.traverse(function (m) { if (m.isMesh) m.castShadow = true; });
  }

  function buildTargets(S) {
    var cfg = S.cfg;
    var placed = [];
    for (var i = 0; i < cfg.targets; i++) {
      var dist = 24, x = 0;
      for (var tries = 0; tries < 40; tries++) {
        dist = cfg.rangeMin + Math.random() * (cfg.rangeMax - cfg.rangeMin);
        var maxX = Math.min(cfg.spread, dist * 0.52);
        x = (Math.random() - 0.5) * 2 * maxX;
        var ok = placed.every(function (pt) {
          return Math.hypot(x - pt.x, -dist - pt.z) >= 3.0;
        });
        if (ok || tries === 39) break;
      }
      placed.push({ x: x, z: -dist });

      var g = new THREE.Group();
      var skin = new THREE.MeshStandardMaterial({ color: 0xe6b48f, roughness: 0.7 });
      var vestMat = new THREE.MeshStandardMaterial({ color: 0xff4300, emissive: 0x4a1000, roughness: 0.55 });
      var hairMat = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.85 });

      var torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.72, 12), vestMat);
      torso.position.y = 0.52;
      var stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.265, 0.265, 0.1, 12),
        new THREE.MeshStandardMaterial({ color: 0xfff2c0, roughness: 0.4 })
      );
      stripe.position.y = 0.62;
      var head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), skin);
      head.position.y = 1.12;
      var cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        hairMat
      );
      cap.position.y = 1.15;
      var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 8), skin);
      neck.position.y = 0.96;

      var armL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.6, 8), skin);
      armL.position.set(-0.34, 0.62, 0);
      armL.rotation.z = 0.5;
      var armPivot = new THREE.Group();
      armPivot.position.set(0.3, 0.82, 0);
      armPivot.rotation.z = -2.0;
      var armR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.62, 8), skin);
      armR.position.y = 0.31;
      armPivot.add(armR);

      var ring = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 0.62, 22),
        new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;

      g.add(torso); g.add(stripe); g.add(head); g.add(cap); g.add(neck); g.add(armL); g.add(armPivot); g.add(ring);
      g.position.set(x, 0, -dist);
      g.scale.setScalar(1.4);
      g.userData = {
        saved: false, bob: Math.random() * 6.28, arm: armPivot, armBase: -2.0,
        home: new THREE.Vector3(x, 0, -dist)
      };
      g.traverse(function (m) { if (m.isMesh) m.castShadow = true; });
      scene.add(g);
      S.targets.push(g);
    }
  }

  function fireAqua(S) {
    if (!S || S.over || S.timeLeft <= 0 || S.cooldown > 0 || isPaused()) return;
    clampAim(S);
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.09, 10, 18),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.45 })
    );
    ring.castShadow = true;
    var start = { x: 0, y: 1.4, z: launchZ };
    ring.position.set(start.x, start.y, start.z);
    scene.add(ring);
    S.rings.push({
      mesh: ring,
      pos: start,
      vel: launchVelocityMath(S.yaw, S.pitch),
      remainder: 0,
      dead: false
    });
    S.shots++;
    S.cooldown = S.cooldownMax;
    S.wheels.forEach(function (w) { w.userData.spin = 6; });
    playSound('launch');
  }

  function addRipple(x, z, color) {
    var mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.65, 28),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.06, z);
    scene.add(mesh);
    ripples.push({ mesh: mesh, x: x, z: z, age: 0, life: 0.85, color: color });
  }

  function splash(x, z, count, color) {
    var total = isReducedMotion() ? Math.min(4, count || 10) : (count || 10);
    for (var i = 0; i < total; i++) {
      var p = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 5, 5),
        new THREE.MeshBasicMaterial({ color: color || 0x9fd8ff })
      );
      p.position.set(x, 0.1, z);
      p.userData.v = new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3);
      p.userData.life = 0.7;
      scene.add(p);
      splashes.push(p);
    }
  }

  function stepSplashes(dt) {
    if (!dt) return;
    splashes.forEach(function (p) {
      p.userData.life -= dt;
      p.userData.v.y -= G * dt;
      p.position.addScaledVector(p.userData.v, dt);
      if (p.position.y < 0.02) p.position.y = 0.02;
    });
    splashes = splashes.filter(function (p) {
      if (p.userData.life <= 0) {
        scene.remove(p);
        p.geometry.dispose();
        p.material.dispose();
        return false;
      }
      return true;
    });
    ripples = ripples.filter(function (rp) {
      rp.age += dt;
      var k = rp.age / rp.life;
      if (k >= 1) {
        scene.remove(rp.mesh);
        rp.mesh.geometry.dispose();
        rp.mesh.material.dispose();
        return false;
      }
      rp.mesh.scale.setScalar(1 + k * 2.6);
      rp.mesh.material.opacity = (1 - k) * 0.85;
      return true;
    });
  }

  function stepAqua(S, dt) {
    if (S.over) return;
    S.t = (S.t || 0) + dt;
    if (dt > 0) {
      if (S.timeLeft > 0) {
        S.timeLeft = Math.max(0, S.timeLeft - dt);
        S.elapsed += dt;
      }
      S.cooldown = Math.max(0, S.cooldown - dt);
      if (S.waterTex && !isReducedMotion()) {
        S.waterTex.offset.x += dt * (.02 + S.cfg.windX * .008);
        S.waterTex.offset.y += dt * .012;
        S.waterMat.map.offset.copy(S.waterTex.offset);
      }
    }
    if (shouldAquaTimeout(S.timeLeft, S.rings.length > 0, S.saved, S.cfg.targets)) {
      S.timeLeft = 0; S.over = true;
      releaseAllInputs();
      playSound('fail');
      showAquaTimeout(S);
      return;
    }

    if (S.windSock && dt > 0) {
      S.windSock.group.rotation.y = Math.sin(S.t * (4 + Math.abs(S.cfg.windX))) * 0.16;
    }
    if (S.windStreaks.length && dt > 0) {
      for (var ws = 0; ws < S.windStreaks.length; ws++) {
        var st = S.windStreaks[ws];
        st.position.x += S.cfg.windX * dt * 2.1;
        if (st.position.x > 25) st.position.x = -25;
        if (st.position.x < -25) st.position.x = 25;
      }
    }

    if (dt > 0) {
      var turn = 0.72 * dt, lift = 0.58 * dt;
      if (S.input.l) S.yaw += turn;
      if (S.input.r) S.yaw -= turn;
      if (S.input.u) S.pitch += lift;
      if (S.input.d) S.pitch -= lift;
      clampAim(S);
    }

    S.yawGroup.rotation.y = S.yaw;
    S.headGroup.rotation.x = S.pitch;
    if (dt > 0) {
      S.wheels.forEach(function (w) {
        if (w.userData.spin > 0) { w.userData.spin -= dt; w.rotation.y += 0.5; }
      });
    }

    // Still-air aim marker + optional Level 1 tutorial dots
    if (!S.landing || S.aimYaw !== S.yaw || S.aimPitch !== S.pitch) {
      if (S.level === 1) {
        var sim = predictLandingMath(S.yaw, S.pitch, 0, true);
        S.landing = new THREE.Vector3(sim.landing.x, sim.landing.y, sim.landing.z);
        S.traj2d = [];
        var stepIdx = Math.max(1, Math.floor((sim.points.length - 1) / (S.trajDots.length + 1)));
        for (var di = 0; di < S.trajDots.length; di++) {
          var sample = sim.points[Math.min(sim.points.length - 1, (di + 1) * stepIdx)];
          S.trajDots[di].position.set(sample.x, sample.y, sample.z);
          S.trajDots[di].visible = true;
          S.traj2d.push(sample);
        }
      } else {
        S.landing = predictLanding(S.yaw, S.pitch);
        S.traj2d = [];
        S.trajDots.forEach(function (dot) { dot.visible = false; });
      }
      S.aimYaw = S.yaw;
      S.aimPitch = S.pitch;
    }
    S.marker.position.set(S.landing.x, 0.05, S.landing.z);

    var showLock = S.cfg.windX === 0;
    var locked = false;
    if (showLock) {
      S.targets.forEach(function (tg) {
        if (!tg.userData.saved && S.landing.distanceTo(tg.position) < 2.2) locked = true;
      });
    }
    S.marker.material.color.set(locked ? 0x2dff6a : 0xffe600);
    S.marker.scale.setScalar(locked ? 1.4 : 1.0);
    S.locked = locked;

    var reduced = isReducedMotion();
    if (dt > 0) {
      S.targets.forEach(function (tg) {
        if (tg.userData.saved) {
          tg.position.y += dt * 0.8;
          tg.rotation.z += dt * 2;
          return;
        }
        tg.userData.bob += dt * (reduced ? 1.5 : 4);
        var amp = reduced ? 0.18 : 0.5;
        tg.position.x = tg.userData.home.x + Math.sin(tg.userData.bob * 0.8) * amp;
        tg.position.y = Math.sin(tg.userData.bob) * (reduced ? 0.03 : 0.08);
        tg.userData.arm.rotation.z = tg.userData.armBase + Math.sin(tg.userData.bob * 2) * (reduced ? 0.25 : 0.6);
      });
    }

    if (dt > 0) {
      for (var i = 0; i < S.rings.length; i++) {
        var r = S.rings[i];
        if (r.dead) continue;
        r.remainder += dt;
        var impact = false;
        while (r.remainder >= flightStep && !impact) {
          r.remainder -= flightStep;
          impact = stepPhysics(r.pos, r.vel, S.cfg.windX);
        }
        r.mesh.position.set(r.pos.x, r.pos.y, r.pos.z);
        r.mesh.rotation.x += dt * 6;
        r.mesh.rotation.y += dt * 3;
        if (impact) {
          var savedThisShot = 0;
          var minDist = Infinity;
          S.targets.forEach(function (tg) {
            if (tg.userData.saved) return;
            var dist = Math.hypot(r.pos.x - tg.position.x, r.pos.z - tg.position.z);
            if (dist < 2.2) {
              tg.userData.saved = true;
              tg.traverse(function (c) {
                if (c.material && c.material.color && c !== tg.userData.arm) {
                  c.material.color.set(0x43e8cf);
                }
              });
              S.hits++; S.saved++;
              savedThisShot++;
              if (dist < minDist) minDist = dist;
            }
          });
          r.dead = true;
          if (savedThisShot > 0) {
            S.streak = (S.streak || 0) + 1;
            addRipple(r.pos.x, r.pos.z, 0x43e8cf);
            splash(r.pos.x, r.pos.z, 12, 0x65f3c9);
            playSound('rescue');
            var callout = evaluateAquaCallout({
              postBuzzer: S.timeLeft <= 0,
              minDist: minDist,
              savedThisShot: savedThisShot,
              windX: S.cfg.windX,
              streak: S.streak
            });
            if (callout) showCallout(callout);
          } else {
            S.streak = 0;
            splash(r.pos.x, r.pos.z, 9, 0x9fd8ff);
            playSound('splash');
          }
        }
      }
      S.rings = S.rings.filter(function (r) {
        if (r.dead) {
          scene.remove(r.mesh);
          r.mesh.geometry.dispose();
          r.mesh.material.dispose();
          return false;
        }
        return true;
      });
    }

    if (S.saved >= S.cfg.targets) {
      S.over = true;
      releaseAllInputs();
      playSound('clear');
      showAquaWin(S);
    } else if (shouldAquaTimeout(S.timeLeft, S.rings.length > 0, S.saved, S.cfg.targets)) {
      S.timeLeft = 0; S.over = true;
      releaseAllInputs();
      playSound('fail');
      showAquaTimeout(S);
    }
  }

  /* ================================================================
   * Run & Score Accounting
   * ================================================================ */
  function beginRun(init) {
    pauseReasons.clear();
    lastWindHtml = '';
    lastCountdownSec = 0;
    clearCallout();
    run = { time: 0, budget: 0, saved: 0, targets: 0, steps: 0, bestSteps: 0, retries: 0 };
    state = init(1);
    notifyUi();
  }

  function recordAttempt(S, cleared) {
    var attemptTime = S.type === 'pyro'
      ? Math.max(0.1, S.elapsed - (S.emberBonusEarned || 0))
      : Math.min(S.cfg.time, Math.max(0.1, S.elapsed));
    run.time += attemptTime;
    if (cleared) run.budget += S.cfg.time;
    else run.retries++;
    if (S.type === 'aqua') {
      run.saved += S.saved;
      run.targets += S.cfg.targets;
    } else {
      run.steps += S.userSteps;
      if (cleared) run.bestSteps += S.bestLen;
    }
  }

  function resultRow(label, value) {
    return '<div><span>' + label + '</span><b>' + value + '</b></div>';
  }

  function showLevelClear(S, rows, init) {
    recordAttempt(S, true);
    var complete = S.level === FINAL_LEVEL;
    if (complete) {
      var aqua = S.type === 'aqua';
      var efficiency = aqua ? run.saved / run.targets : Math.min(1, run.bestSteps / Math.max(1, run.steps));
      var timeBonus = Math.max(0, 1 - run.time / Math.max(0.1, run.budget));
      var points = Math.round(700 * efficiency + 300 * timeBonus * (aqua ? efficiency : 1));
      var taskPoints = Math.round(700 * efficiency);
      var measure = aqua ? Math.round(efficiency * 100) : run.steps;
      var best = onResult && onResult({ points: points, time: run.time, measure: measure });
      rows = resultRow(aqua ? L.progress : L.steps, measure + (aqua ? '%' : '')) +
        resultRow(aqua ? L.gameTargetsSaved : L.bestPath, aqua ? run.saved + '/' + run.targets : run.bestSteps) +
        resultRow(L.timeUsed, run.time.toFixed(1) + 's') + resultRow(L.gameRetries, run.retries) +
        resultRow(aqua ? L.gameRescuePoints : L.gameRoutePoints, taskPoints + '/700') +
        resultRow(L.gameTimePoints, (points - taskPoints) + '/300') +
        resultRow(L.gamePoints, points + '/1000') +
        (best ? resultRow(best.newBest ? L.gameNewBest : L.gamePersonalBest, best.points) : '');
    }
    notifyUi();
    var panel = showPanel(
      '<div class="gp-icon">✓</div>' +
      '<div class="gp-title">' + (complete ? L.gameComplete : L.levelClear + ' ' + S.level) + '</div>' +
      '<div class="gp-rows">' + rows + '</div>' +
      '<button class="gp-btn" data-gp="' + (complete ? 'replay' : 'next') + '">' +
        (complete ? L.gameReplay : L.nextLevel) + '</button>'
    );
    panel.querySelector('button').addEventListener('click', function () {
      hidePanel();
      container?.focus({ preventScroll: true });
      if (complete) beginRun(init);
      else {
        state = init(S.level + 1);
        notifyUi();
      }
      syncInitialFrame();
    });
  }

  function showAquaWin(S) {
    var acc = S.shots > 0 ? Math.round(S.hits / S.shots * 100) : 0;
    showLevelClear(S, resultRow(L.timeUsed, S.elapsed.toFixed(1) + 's') +
      resultRow(L.accuracy, acc + '% (' + S.hits + '/' + S.shots + ')'), initAqua);
  }

  function showAquaTimeout(S) {
    notifyUi();
    showRetry(S, resultRow(L.progress, S.saved + '/' + S.cfg.targets), initAqua);
  }

  function showRetry(S, rows, init) {
    recordAttempt(S, false);
    notifyUi();
    var p = showPanel(
      '<div class="gp-icon" style="color:#ff5a5a">✕</div>' +
      '<div class="gp-title">' + L.failed + '</div>' +
      '<div class="gp-rows">' + rows + '</div>' +
      '<button class="gp-btn" data-gp="retry">' + L.retry + '</button>'
    );
    p.querySelector('[data-gp=retry]').addEventListener('click', function () {
      hidePanel();
      container?.focus({ preventScroll: true });
      state = init(S.level);
      notifyUi();
      syncInitialFrame();
    });
  }

  /* ================================================================
   * PyroGuard v4 — Held-Karp exact TSP + Priority Ember Piles
   * ================================================================ */
  function pyroConfig(level) {
    return {
      n: 4 + level,
      piles: Math.min(level + 1, 8),
      obstacle: 0.13 + level * 0.018,
      time: Math.max(18, 34 - (level - 1) * 2)
    };
  }
  var CELL = 2;
  var PYRO_STEP_DUR = 0.24;

  function initPyro(level) {
    disposeScene(scene);
    clearCallout();
    var cfg = pyroConfig(level);
    var S = {
      type: 'pyro', level: level, cfg: cfg,
      n: cfg.n, cell: CELL,
      grid: [], start: null, piles: [],
      tank: null, moving: null, queuedMove: null,
      holdKeyDir: null, holdBtnDir: null, swipeStart: null,
      userSteps: 0, visited: [],
      cleared: 0,
      timeLeft: cfg.time, elapsed: 0,
      emberTimeLeft: 0, emberBonusEarned: 0, bonusFlash: 0,
      over: false,
      bestPath: null, bestLen: null,
      userPathCells: [],
      routeLines: null
    };
    generateGrid(S);
    return S;
  }

  function fitPyroCamera(camera, w, h) {
    var edge = camera.userData.boardHalfExtent;
    var board = 2 * (edge - 1);
    camera.position.set(board * .63, board * 1.62, board * 1.52);
    camera.lookAt(0, 0, 0);
    camera.zoom = 1;
    camera.clearViewOffset();
    camera.updateMatrixWorld(true);
    // A perspective board isn't symmetric on screen. Center its projected
    // extents, including the lower plinth and the tips of the pines. Three's
    // camera offset is also used by Raycaster for tap-to-move.
    var bounds = new THREE.Box3();
    for (var x of [-edge, edge]) {
      for (var z of [-edge, edge]) {
        for (var y of [-1.1, 2.82]) {
          bounds.expandByPoint(new THREE.Vector3(x, y, z).project(camera));
        }
      }
    }
    var span = bounds.getSize(new THREE.Vector3());
    var center = bounds.getCenter(new THREE.Vector3());
    camera.zoom = 1.85 / Math.max(span.x, span.y);
    camera.setViewOffset(w, h, center.x * camera.zoom * w / 2, -center.y * camera.zoom * h / 2, w, h);
  }

  // A misty forest beyond the playable grid, drawn once for all seven stages.
  function forestBackdrop() {
    var backdrop = canvasTexture(768, function (g, size) {
      var sky = g.createLinearGradient(0, 0, 0, size);
      sky.addColorStop(0, '#2c6871');
      sky.addColorStop(.48, '#113439');
      sky.addColorStop(1, '#041619');
      g.fillStyle = sky;
      g.fillRect(0, 0, size, size);
      ['#27565f', '#1b484c', '#0e3539', '#09262a', '#06191c'].forEach(function (tint, layer) {
        g.fillStyle = tint;
        var step = 12 + layer * 5;
        for (var i = -step; i <= size + step; i += step) {
          var y = size * (.18 + .225 * layer + .085 * Math.sin(layer + i / 131) +
            .045 * Math.cos(i / 59 + layer));
          var h = step * (2 + 3 * Math.abs(Math.sin(i * 3.2)));
          g.fillRect(i - step, y - 4, step * 2, size);
          for (var j = 0; j < 3; j++) {
            var w = step * (.36 + j * .16);
            g.beginPath();
            g.moveTo(i, y - h + j * h * .23);
            g.lineTo(i - w, y - h * .54 + j * h * .27);
            g.lineTo(i + w, y - h * .54 + j * h * .27);
            g.fill();
          }
        }
      });
    });
    backdrop.encoding = THREE.sRGBEncoding;
    return backdrop;
  }

  function patrolSurface(S) {
    var texture = canvasTexture(768, function (g, size) {
      var cell = size / S.n;
      for (var r = 0; r < S.n; r++) {
        for (var c = 0; c < S.n; c++) {
          var x = cell * c, y = cell * r;
          g.fillStyle = (r + c) % 2 ? '#518c63' : '#6ba66f';
          g.fillRect(x, y, cell + 1, cell + 1);
          g.fillStyle = '#ffffff1a';
          for (var i = 0; i < 16; i++) {
            var v = (i * 29 + c * 4 + r * 18) % 53;
            g.fillRect(x + v / 55 * cell, y + (i * 37 + r * 9) % 49 / 50 * cell, cell * .035, cell * .016);
          }
          // Baked contact shadows are visible with mobile shadow maps off.
          if (S.grid[r][c]) {
            var cx = x + cell * .54, cy = y + cell * .46;
            var shadow = g.createRadialGradient(cx, cy, 0, cx, cy, cell * .46);
            shadow.addColorStop(0, '#041e1ee6');
            shadow.addColorStop(1, '#041e1e00');
            g.fillStyle = shadow;
            g.fillRect(x, y, cell, cell);
          }
        }
      }
    });
    texture.encoding = THREE.sRGBEncoding;
    texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
    return texture;
  }

  function buildPyroScene(S) {
    scene = new THREE.Scene();
    scene.background = renderer ? getCachedTexture('forest', forestBackdrop) : new THREE.Color(0x0c1a12);
    camera = new THREE.PerspectiveCamera(50, (gameWidth || 640) / (gameHeight || 420), 0.1, 200);
    var n = S.n, c = S.cell;
    var span = n * c;
    camera.userData.boardHalfExtent = span / 2 + 1;
    fitPyroCamera(camera, gameWidth || 640, gameHeight || 420);
    makeLights(-15, 22, 9);

    // Keep every tier inside the measured two-unit board margin.
    casing(scene, shell(0x0b1d24), span + 1.42, .35, span + 1.42, 0, -.9, 0);
    casing(scene, shell(0x3b251e), span + 1.8, .51, span + 1.8, 0, -.53, 0);
    casing(scene, shell(0x0c352b), span + 2, .28, span + 2, 0, -.16, 0);
    if (renderer) {
      var rim = shell(0x72ab77), marker = shell(0xd6ab52);
      for (var side of [-1, 1]) {
        casing(scene, rim, span + .14, .055, .07, 0, 0, side * (span + .07) / 2);
        casing(scene, rim, .07, .055, span, side * (span + .07) / 2, 0, 0);
        for (var end of [-1, 1]) {
          drum(scene, marker, .145, .06, side * (span + 1) / 2, .01, end * (span + 1) / 2);
        }
      }
      var ground = part(scene, new THREE.PlaneGeometry(span, span),
        new THREE.MeshStandardMaterial({ map: patrolSurface(S), roughness: .95 }), 0, 0, 0);
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
    }

    var pts = [];
    for (var i = 0; i <= n; i++) {
      var o = -span / 2 + i * c;
      pts.push(new THREE.Vector3(o, 0.02, -span / 2), new THREE.Vector3(o, 0.02, span / 2));
      pts.push(new THREE.Vector3(-span / 2, 0.02, o), new THREE.Vector3(span / 2, 0.02, o));
    }
    var lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    var gridLines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x011913, transparent: true, opacity: 0.92 }));
    scene.add(gridLines);

    var cellToWorld = S.cellToWorld = function (r, cc) {
      return new THREE.Vector3(
        (cc - (n - 1) / 2) * c, 0,
        (r - (n - 1) / 2) * c
      );
    };
    for (var r = 0; r < n; r++) {
      for (var cc = 0; cc < n; cc++) {
        var v = S.grid[r][cc];
        var wp = cellToWorld(r, cc);
        if (v === 1) addStone(wp);
        else if (v === 2) addTree(wp);
        else if (v === 3) addPit(wp, c);
      }
    }
    S.piles.forEach(function (p) {
      p.mesh = addLeafPile(cellToWorld(p.r, p.c), p.ember);
    });

    var sp = cellToWorld(S.start.r, S.start.c);
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.75, 24),
      new THREE.MeshBasicMaterial({ color: 0x43e8cf, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sp.x, 0.05, sp.z);
    scene.add(ring);

    S.tank = buildTank();
    S.tank.position.copy(sp);
    S.tank.position.y = 0;
    scene.add(S.tank);
  }

  function addStone(wp) {
    var s = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.6 + Math.random() * 0.3, 0),
      new THREE.MeshStandardMaterial({ color: 0x4b5d72, roughness: 0.9, flatShading: true })
    );
    s.position.set(wp.x, 0.35, wp.z);
    s.rotation.set(Math.random(), Math.random(), Math.random());
    s.castShadow = true; s.receiveShadow = true;
    scene.add(s);
  }
  function addTree(wp) {
    var g = new THREE.Group();
    var trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.9 })
    );
    trunk.position.y = 0.45;
    g.add(trunk);
    [0x01231a, 0x025737, 0x148753].forEach(function (tint, i) {
      part(g, new THREE.ConeGeometry(.86 - i * .17, 1.18, 8),
        new THREE.MeshStandardMaterial({ color: tint, flatShading: true }), 0, 1.1 + i * .54, 0);
    });
    g.position.set(wp.x, 0, wp.z);
    g.traverse(function (m) { if (m.isMesh) m.castShadow = true; });
    scene.add(g);
  }
  function addPit(wp, c) {
    var g = new THREE.Group();
    // The original below-ground cylinder was occluded by the board top.
    drum(g, shell(0x342c21), c * .46, .05, 0, .025, 0);
    drum(g, new THREE.MeshBasicMaterial({ color: 0x010606 }), c * .37, .055, 0, .03, 0);
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2 + Math.random() * 0.3;
      var rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.16 + Math.random() * 0.13, 0),
        new THREE.MeshStandardMaterial({ color: 0x6f6a60, roughness: 0.95, flatShading: true })
      );
      rock.position.set(Math.cos(a) * c * 0.42, 0.08, Math.sin(a) * c * 0.42);
      rock.rotation.set(Math.random(), Math.random(), Math.random());
      rock.castShadow = true;
      g.add(rock);
    }
    g.position.set(wp.x, 0, wp.z);
    g.traverse(function (m) { if (m.isMesh) m.castShadow = true; });
    scene.add(g);
  }
  function addLeafPile(wp, isEmber) {
    var g = new THREE.Group();
    var regularColors = [0xff7a00, 0xe65100, 0xffa000];
    var emberColors = [0xff2e00, 0xff5a1f, 0xff9f1a];
    var colors = isEmber ? emberColors : regularColors;
    var leaves = [];
    for (var i = 0; i < 7; i++) {
      var leaf = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.16 + Math.random() * 0.1, 0),
        new THREE.MeshStandardMaterial({
          color: colors[i % 3],
          emissive: isEmber ? 0x6b1800 : 0x2a0d00,
          roughness: 0.6,
          flatShading: true
        })
      );
      leaf.position.set((Math.random() - 0.5) * 0.7, 0.15 + Math.random() * 0.25, (Math.random() - 0.5) * 0.7);
      g.add(leaf);
      leaves.push(leaf);
    }
    var halo = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 28),
      new THREE.MeshBasicMaterial({
        color: isEmber ? 0xff4518 : 0xff7a00, transparent: true, opacity: 0.85,
        side: THREE.DoubleSide, depthWrite: false
      })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.05;
    g.add(halo);
    var marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(isEmber ? 0.2 : 0.16),
      new THREE.MeshBasicMaterial({ color: isEmber ? 0xff6230 : 0xffd166 })
    );
    marker.position.y = 1.3;
    g.add(marker);
    var sparks = [];
    if (isEmber) {
      for (var sp = 0; sp < 4; sp++) {
        var spark = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.08, 0.08),
          new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9 })
        );
        spark.position.set((Math.random() - 0.5) * 0.55, 0.35 + sp * 0.22, (Math.random() - 0.5) * 0.55);
        g.add(spark);
        sparks.push(spark);
      }
    }
    g.userData = { halo: halo, marker: marker, leaves: leaves, sparks: sparks };
    g.position.set(wp.x, 0, wp.z);
    g.traverse(function (m) { if (m.isMesh) m.castShadow = true; });
    scene.add(g);
    return g;
  }

  function coolEmberPile(pile) {
    pile.ember = false;
    if (!pile.mesh || pile.got) return;
    var ud = pile.mesh.userData;
    var regularColors = [0xff7a00, 0xe65100, 0xffa000];
    (ud.leaves || []).forEach(function (leaf, idx) {
      leaf.material.color.set(regularColors[idx % 3]);
      leaf.material.emissive.set(0x2a0d00);
    });
    if (ud.halo) ud.halo.material.color.set(0xff7a00);
    if (ud.marker) {
      ud.marker.material.color.set(0xffd166);
      ud.marker.scale.setScalar(0.8);
    }
    (ud.sparks || []).forEach(function (sp) { sp.visible = false; });
  }

  function spawnBurst(wp, color) {
    var count = isReducedMotion() ? 3 : 8;
    for (var i = 0; i < count; i++) {
      var p = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.11, 0.11),
        new THREE.MeshBasicMaterial({ color: color })
      );
      p.position.set(wp.x, 0.45, wp.z);
      p.userData.v = new THREE.Vector3((Math.random() - 0.5) * 3.5, 2.2 + Math.random() * 2.5, (Math.random() - 0.5) * 3.5);
      p.userData.life = 0.55;
      scene.add(p);
      burstParticles.push(p);
    }
  }

  function stepBurstParticles(dt) {
    if (!dt || !burstParticles.length) return;
    burstParticles = burstParticles.filter(function (p) {
      p.userData.life -= dt;
      if (p.userData.life <= 0) {
        scene.remove(p);
        p.geometry.dispose();
        p.material.dispose();
        return false;
      }
      p.userData.v.y -= G * dt;
      p.position.addScaledVector(p.userData.v, dt);
      p.rotation.x += dt * 4;
      p.rotation.y += dt * 5;
      return true;
    });
  }

  function buildTank() {
    var g = new THREE.Group();
    if (!renderer) return g;
    var ivory = shell(0xe5f3ef), orange = shell(0xff3a05), steel = shell(0x304b61);
    var rubber = shell(0x040b13, .9), glass = shell(0x022339, .2);
    var optic = new THREE.MeshBasicMaterial({ color: 0x36e8ff });
    var light = new THREE.MeshBasicMaterial({ color: 0xffe6b2 });

    // Wide caterpillar tracks and exposed hubs, mirrored across the hull.
    for (var side of [-1, 1]) {
      var x = side * .67;
      casing(g, rubber, .43, .51, 1.6, x, .32, 0);
      for (var k = -1; k < 2; k++) {
        drum(g, steel, .22, .455, x, .3, k * .55, 'x');
        drum(g, orange, .106, .47, x, .3, k * .55, 'x');
      }
      casing(g, steel, .49, .09, 1.6, x, .57, 0);
      for (var j = -3; j <= 3; j++) casing(g, rubber, .47, .06, .145, x, .625, j * .222);
      casing(g, orange, .36, .21, .12, x, .49, .83);
      casing(g, ivory, .37, .14, .09, x, .51, -.825);
    }
    casing(g, rubber, 1.14, .3, 1.66, 0, .45, 0);
    casing(g, orange, 1.17, .41, 1.57, 0, .71, 0);
    casing(g, ivory, 1.2, .14, 1.61, 0, .84, 0);
    casing(g, steel, .98, .18, 1.25, 0, .97, -.04);
    casing(g, glass, 1, .16, .07, 0, .67, .8);
    casing(g, light, .67, .053, .09, 0, .68, .805);
    // An orange sensor hood, two-sided lenses and a short flexible aerial
    // keep the robot readable from above and after a change of direction.
    drum(g, rubber, .34, .27, 0, 1.12, -.13);
    casing(g, ivory, .93, .47, .7, 0, 1.46, -.13);
    casing(g, orange, 1.05, .135, .82, 0, 1.72, -.13);
    casing(g, ivory, .18, .024, .52, 0, 1.798, -.13);
    for (var face of [-1, 1]) {
      casing(g, glass, .83, .33, .07, 0, 1.465, -.13 + face * .354);
      for (var sign of [-1, 1]) {
        drum(g, optic, .088, .067, sign * .2, 1.48, -.13 + face * .39, 'z');
      }
    }
    drum(g, rubber, .041, .74, -.42, 1.32, .48);
    drum(g, light, .067, .155, -.42, 1.76, .48);
    for (var i = 0; i < 3; i++) casing(g, rubber, .56, .045, .05, 0, 1.065, .31 + i * .093);
    g.traverse(function (m) { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    return g;
  }

  function generateGrid(S) {
    var n = S.n;
    var grid, start, piles, tries = 0;
    while (tries++ < 200) {
      grid = [];
      for (var r = 0; r < n; r++) {
        grid[r] = [];
        for (var c = 0; c < n; c++) {
          var safe = r >= n - 3 && c <= 2;
          grid[r][c] = (!safe && Math.random() < S.cfg.obstacle)
            ? [1, 2, 3][Math.floor(Math.random() * 3)]
            : 0;
        }
      }
      start = { r: n - 1, c: 0 };
      grid[start.r][start.c] = 0;
      var obstacleCount = 0;
      for (var oi = 0; oi < n; oi++) {
        for (var oj = 0; oj < n; oj++) {
          if (grid[oi][oj] !== 0) obstacleCount++;
        }
      }
      if (obstacleCount === 0) continue;
      var chosen = {};
      chosen[start.r + ',' + start.c] = true;
      piles = [];
      var ok = true;
      for (var k2 = 0; k2 < S.cfg.piles; k2++) {
        var attempts = 0, placed = false;
        while (attempts++ < 60) {
          var rr = Math.floor(Math.random() * n), cc2 = Math.floor(Math.random() * n);
          var key = rr + ',' + cc2;
          if (rr >= n - 3 && cc2 <= 2) continue;
          if (grid[rr][cc2] === 0 && !chosen[key]) {
            chosen[key] = true;
            piles.push({ r: rr, c: cc2, ember: false });
            placed = true;
            break;
          }
        }
        if (!placed) { ok = false; break; }
      }
      if (!ok) continue;
      var reachable = bfs(grid, start, n);
      var allReach = piles.every(function (p) { return reachable[p.r][p.c] !== Infinity; });
      if (allReach) {
        if (S.level >= 3 && piles.length) {
          var emberCount = Math.min(piles.length, S.level >= 6 ? 2 : 1);
          var sorted = piles.slice().sort(function (a, b) {
            return reachable[a.r][a.c] - reachable[b.r][b.c];
          });
          for (var ei = 0; ei < emberCount; ei++) sorted[ei].ember = true;
          S.emberTimeLeft = Math.round(S.cfg.time * 0.55);
        }
        S.grid = grid; S.start = start; S.piles = piles;
        S.userPathCells = [start];
        computeBestPath(S);
        buildPyroScene(S);
        return;
      }
    }
  }

  function bfs(grid, st, n) {
    var dist = [];
    for (var r = 0; r < n; r++) {
      dist[r] = [];
      for (var c = 0; c < n; c++) dist[r][c] = Infinity;
    }
    dist[st.r][st.c] = 0;
    var q = [st];
    var head = 0;
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < q.length) {
      var cur = q[head++];
      for (var i = 0; i < 4; i++) {
        var nr = cur.r + dirs[i][0], nc = cur.c + dirs[i][1];
        if (nr < 0 || nc < 0 || nr >= n || nc >= n) continue;
        if (grid[nr][nc] !== 0) continue;
        if (dist[nr][nc] > dist[cur.r][cur.c] + 1) {
          dist[nr][nc] = dist[cur.r][cur.c] + 1;
          q.push({ r: nr, c: nc });
        }
      }
    }
    return dist;
  }

  function bfsPath(grid, st, goal, n) {
    var prev = {};
    var seen = {};
    var q = [st];
    seen[st.r + ',' + st.c] = true;
    var head = 0;
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < q.length) {
      var cur = q[head++];
      if (cur.r === goal.r && cur.c === goal.c) {
        var path = [], node = cur;
        while (node) {
          path.push(node);
          node = prev[node.r + ',' + node.c];
        }
        return path.reverse();
      }
      for (var i = 0; i < 4; i++) {
        var nr = cur.r + dirs[i][0], nc = cur.c + dirs[i][1];
        if (nr < 0 || nc < 0 || nr >= n || nc >= n) continue;
        if (grid[nr][nc] !== 0) continue;
        var key = nr + ',' + nc;
        if (!seen[key]) {
          seen[key] = true;
          prev[key] = cur;
          q.push({ r: nr, c: nc });
        }
      }
    }
    return [];
  }

  // Exact bitmask Held-Karp DP over k targets (O(2^k * k^2))
  function solveShortestTour(grid, start, piles) {
    var n = grid.length;
    var k = piles.length;
    if (!k) return { len: 0, order: [0], pathCells: [start] };
    var pts = [start].concat(piles);
    var m = pts.length;
    var dist = [];
    for (var i = 0; i < m; i++) {
      var d = bfs(grid, pts[i], n);
      dist[i] = [];
      for (var j = 0; j < m; j++) dist[i][j] = d[pts[j].r][pts[j].c];
    }
    var states = 1 << k;
    var dp = new Float64Array(states * k);
    var parent = new Int16Array(states * k);
    dp.fill(Infinity);
    parent.fill(-1);
    for (var b = 0; b < k; b++) {
      dp[(1 << b) * k + b] = dist[0][b + 1];
    }
    for (var mask = 1; mask < states; mask++) {
      for (var last = 0; last < k; last++) {
        if (!(mask & (1 << last))) continue;
        var cur = dp[mask * k + last];
        if (!Number.isFinite(cur)) continue;
        for (var nxt = 0; nxt < k; nxt++) {
          if (mask & (1 << nxt)) continue;
          var cand = cur + dist[last + 1][nxt + 1];
          var nMask = mask | (1 << nxt);
          var slot = nMask * k + nxt;
          if (cand < dp[slot]) {
            dp[slot] = cand;
            parent[slot] = last;
          }
        }
      }
    }
    var full = states - 1;
    var bestLen = Infinity, bestLast = -1;
    for (var lastIdx = 0; lastIdx < k; lastIdx++) {
      if (dp[full * k + lastIdx] < bestLen) {
        bestLen = dp[full * k + lastIdx];
        bestLast = lastIdx;
      }
    }
    var revOrder = [];
    var curMask = full, curIdx = bestLast;
    while (curIdx !== -1) {
      revOrder.push(curIdx + 1);
      var prevIdx = parent[curMask * k + curIdx];
      curMask ^= (1 << curIdx);
      curIdx = prevIdx;
    }
    var order = [0].concat(revOrder.reverse());
    var pathCells = [];
    for (var a = 0; a < order.length - 1; a++) {
      var seg = bfsPath(grid, pts[order[a]], pts[order[a + 1]], n);
      if (a > 0) seg = seg.slice(1);
      pathCells = pathCells.concat(seg);
    }
    return { len: bestLen, order: order, pathCells: pathCells };
  }

  function computeBestPath(S) {
    var sol = solveShortestTour(S.grid, S.start, S.piles);
    S.bestPath = sol.pathCells;
    S.bestLen = sol.len;
  }

  var pyroMoves = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
  var pyroKeys = {
    arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
    arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right'
  };

  function tryMovePyro(S, direction) {
    if (!S || S.over || isPaused()) return;
    if (S.moving) {
      S.queuedMove = direction;
      return;
    }
    var step = pyroMoves[direction];
    if (!step) return;
    var last = S.userPathCells[S.userPathCells.length - 1];
    var nr = last.r + step[0], nc = last.c + step[1];
    if (nr < 0 || nc < 0 || nr >= S.n || nc >= S.n) return;
    if (S.grid[nr][nc] !== 0) return;
    var from = S.cellToWorld(last.r, last.c);
    var to = S.cellToWorld(nr, nc);
    S.moving = { from: from, to: to, cell: { r: nr, c: nc }, t: 0, dur: PYRO_STEP_DUR };
    S.tank.rotation.y = Math.atan2(-step[1], -step[0]);
    playSound('step');
  }

  function stepPyro(S, dt) {
    if (S.over) return;
    S.t = (S.t || 0) + dt;
    if (dt > 0) {
      S.timeLeft -= dt;
      S.elapsed += dt;
      if (S.bonusFlash > 0) S.bonusFlash = Math.max(0, S.bonusFlash - dt);
      if (S.emberTimeLeft > 0) {
        var hasEmber = S.piles.some(function (p) { return p.ember && !p.got; });
        if (hasEmber) {
          S.emberTimeLeft = Math.max(0, S.emberTimeLeft - dt);
          if (S.emberTimeLeft === 0) S.piles.forEach(coolEmberPile);
        }
      }
    }

    var reduced = isReducedMotion();
    if (dt > 0) {
      S.piles.forEach(function (p2) {
        if (!p2.mesh || p2.got) return;
        var ud = p2.mesh.userData;
        var rate = p2.ember ? 6.5 : 4;
        if (ud.halo) {
          var k = 0.9 + Math.sin(S.t * rate + p2.r) * (reduced ? 0.08 : 0.22);
          ud.halo.scale.setScalar(k);
          ud.halo.material.opacity = 0.5 + Math.sin(S.t * rate + p2.r) * 0.25;
        }
        if (ud.marker) {
          ud.marker.rotation.y += dt * (p2.ember ? 3.5 : 2);
          ud.marker.position.y = 1.3 + Math.sin(S.t * 3 + p2.c) * (reduced ? 0.04 : 0.12);
        }
        if (p2.ember && ud.sparks && !reduced) {
          ud.sparks.forEach(function (sp, idx) {
            sp.position.y = 0.35 + ((S.t * 0.9 + idx * 0.25) % 1) * 0.95;
            sp.material.opacity = Math.max(0, 0.95 - (sp.position.y - 0.35));
          });
        }
      });
    }

    if (S.timeLeft <= 0) {
      S.timeLeft = 0;
      S.over = true;
      releaseAllInputs();
      playSound('fail');
      showRetry(S, '<div><span>' + L.progress + '</span><b>' + S.cleared + '/' + S.piles.length + '</b></div>', initPyro);
      return;
    }

    if (S.moving && dt > 0) {
      var m = S.moving;
      m.t += dt;
      var p = Math.min(1, m.t / m.dur);
      var ease = p * (2 - p);
      S.tank.position.x = m.from.x + (m.to.x - m.from.x) * ease;
      S.tank.position.z = m.from.z + (m.to.z - m.from.z) * ease;
      S.tank.position.y = reduced ? 0 : Math.sin(p * Math.PI) * 0.05;
      if (p >= 1) {
        S.moving = null;
        S.userSteps++;
        S.userPathCells.push(m.cell);
        paintUserStep(S, m.cell);
        S.piles.forEach(function (pl) {
          if (!pl.got && pl.r === m.cell.r && pl.c === m.cell.c) {
            pl.got = true;
            S.cleared++;
            var wp = S.cellToWorld(pl.r, pl.c);
            if (pl.ember && S.emberTimeLeft > 0) {
              S.timeLeft += 3;
              S.emberBonusEarned += 3;
              S.bonusFlash = 2.2;
              playSound('ember');
              spawnBurst(wp, 0xff5a1f);
              showCallout('awesome');
            } else {
              playSound('leaf');
              spawnBurst(wp, 0xffa500);
            }
            if (pl.mesh) {
              pl.mesh.traverse(function (x) { if (x.material && x.material.color) x.material.color.set(0x43e8cf); });
              pl.mesh.scale.setScalar(0.2);
              if (pl.mesh.userData.halo) pl.mesh.userData.halo.visible = false;
              if (pl.mesh.userData.marker) pl.mesh.userData.marker.visible = false;
              (pl.mesh.userData.sparks || []).forEach(function (sp) { sp.visible = false; });
            }
          }
        });
        if (S.cleared >= S.piles.length) {
          S.over = true;
          releaseAllInputs();
          playSound('clear');
          if (S.userSteps <= S.bestLen) showCallout('awesome');
          showPyroWin(S);
        } else {
          var nextDir = S.queuedMove || S.holdKeyDir || S.holdBtnDir;
          S.queuedMove = null;
          if (nextDir) tryMovePyro(S, nextDir);
        }
      }
    }
  }

  function paintUserStep(S, cell) {
    var wp = S.cellToWorld(cell.r, cell.c);
    var tile = new THREE.Mesh(
      new THREE.PlaneGeometry(S.cell * 0.9, S.cell * 0.9),
      new THREE.MeshBasicMaterial({ color: 0x43e8cf, transparent: true, opacity: 0.35 })
    );
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(wp.x, 0.04, wp.z);
    scene.add(tile);
  }

  function paintBestPath(S) {
    var pts = [];
    S.bestPath.forEach(function (cell) {
      var wp = S.cellToWorld(cell.r, cell.c);
      pts.push(new THREE.Vector3(wp.x, 0.12, wp.z));
      var tile = new THREE.Mesh(
        new THREE.PlaneGeometry(S.cell * 0.6, S.cell * 0.6),
        new THREE.MeshBasicMaterial({ color: 0x76b900, transparent: true, opacity: 0.4 })
      );
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(wp.x, 0.06, wp.z);
      scene.add(tile);
    });
    var line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x76b900, linewidth: 2 })
    );
    scene.add(line);
  }

  function showPyroWin(S) {
    var userM = S.userSteps * S.cell;
    var bestM = S.bestLen * S.cell;
    var extra = userM - bestM;
    paintBestPath(S);
    var rows =
      '<div><span>' + L.yourPath + '</span><b>' + userM + 'm</b></div>' +
      '<div><span>' + L.bestPath + '</span><b style="color:#76b900">' + bestM + 'm</b></div>' +
      (extra === 0
        ? '<div class="gp-perfect">' + L.perfect + '</div>'
        : '<div><span>' + L.vsBest + '</span><b style="color:#ffc24d">+' + extra + 'm</b></div>');
    showLevelClear(S, rows, initPyro);
  }

  /* ---------------- Inputs ---------------- */
  function raycastPlane(clientX, clientY, planeY) {
    if (!_raycaster) _raycaster = new THREE.Raycaster();
    if (!_groundPlane) _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    if (!_hitVec) _hitVec = new THREE.Vector3();
    var r = container.getBoundingClientRect();
    var nx = ((clientX - r.left) / r.width) * 2 - 1;
    var ny = -((clientY - r.top) / r.height) * 2 + 1;
    _groundPlane.constant = -planeY;
    _raycaster.setFromCamera({ x: nx, y: ny }, camera);
    return _raycaster.ray.intersectPlane(_groundPlane, _hitVec) ? _hitVec : null;
  }

  function applyAquaScreenAim(clientX, clientY) {
    var r = container.getBoundingClientRect();
    if (fallbackContext) {
      aimOnPlan(state, (clientX - r.left) / r.width * gameWidth, (clientY - r.top) / r.height * gameHeight);
      return;
    }
    var hit = raycastPlane(clientX, clientY, impactHeight);
    if (hit && hit.z < launchZ - 2) {
      aimAtWorldCoords(state, hit.x, launchZ - hit.z);
    } else {
      var nx = ((clientX - r.left) / r.width) * 2 - 1;
      var ny = -((clientY - r.top) / r.height) * 2 + 1;
      state.yaw = -nx * MAX_YAW;
      state.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, (8 + (ny + 1) / 2 * 36) * Math.PI / 180));
    }
  }

  function stepPyroToTap(clientX, clientY) {
    var r = container.getBoundingClientRect();
    var row = -1, col = -1;
    if (fallbackContext) {
      var lx = (clientX - r.left) / r.width * gameWidth;
      var ly = (clientY - r.top) / r.height * gameHeight;
      var size = Math.floor(Math.min(gameWidth - 16, gameHeight - 16) / state.n);
      var left = (gameWidth - size * state.n) / 2, top = (gameHeight - size * state.n) / 2;
      col = Math.floor((lx - left) / size);
      row = Math.floor((ly - top) / size);
    } else {
      var hit = raycastPlane(clientX, clientY, 0);
      if (hit) {
        col = Math.round(hit.x / state.cell + (state.n - 1) / 2);
        row = Math.round(hit.z / state.cell + (state.n - 1) / 2);
      }
    }
    if (row < 0 || col < 0 || row >= state.n || col >= state.n) return;
    var cur = state.moving ? state.moving.cell : state.userPathCells[state.userPathCells.length - 1];
    var dr = row - cur.r, dc = col - cur.c;
    if ((dr === 0 && dc === 0) || (dr !== 0 && dc !== 0) || Math.abs(dr) + Math.abs(dc) > 2) return;
    var dir = dr < 0 ? 'up' : dr > 0 ? 'down' : dc < 0 ? 'left' : 'right';
    tryMovePyro(state, dir);
  }

  function onControlPointerDown(e) {
    if (!running || !state || state.over || isPaused()) return;
    var button = e.target.closest('[data-pyro-move], [data-aqua-control]');
    if (!button) return;
    if (state.type === 'aqua') {
      var action = button.dataset.aquaControl;
      if (action === 'left' || action === 'right' || action === 'up' || action === 'down') {
        var mapKey = action === 'left' ? 'l' : action === 'right' ? 'r' : action === 'up' ? 'u' : 'd';
        state.input[mapKey] = true;
        var nudge = 1.2 * Math.PI / 180;
        if (action === 'left') state.yaw += nudge;
        else if (action === 'right') state.yaw -= nudge;
        else if (action === 'up') state.pitch += nudge;
        else if (action === 'down') state.pitch -= nudge;
        clampAim(state);
      }
      return;
    }
    var dir = button.dataset.pyroMove;
    if (!Object.hasOwn(pyroMoves, dir)) return;
    state.holdBtnDir = dir;
    tryMovePyro(state, dir);
  }

  function onControlPointerEnd() {
    if (!state) return;
    if (state.type === 'aqua') {
      state.input.l = state.input.r = state.input.u = state.input.d = false;
    } else if (state.type === 'pyro') {
      state.holdBtnDir = null;
    }
  }

  function onGameControl(e) {
    if (!running || !state || state.over || isPaused()) return;
    var button = e.target.closest('[data-pyro-move], [data-aqua-control]');
    if (!button) return;
    if (state.type === 'aqua') {
      var action = button.dataset.aquaControl;
      if (action === 'fire') { fireAqua(state); return; }
      if (e.detail === 0) {
        var step = 2 * Math.PI / 180;
        if (action === 'left') state.yaw += step;
        else if (action === 'right') state.yaw -= step;
        else if (action === 'up') state.pitch += step;
        else if (action === 'down') state.pitch -= step;
        clampAim(state);
      }
      return;
    }
    if (e.detail === 0) {
      var direction = button.dataset.pyroMove;
      if (Object.hasOwn(pyroMoves, direction)) tryMovePyro(state, direction);
    }
  }

  function onKey(e, down) {
    if (!running || !state) return;
    if (down && e.target instanceof Element && e.target.closest('button:not([data-pyro-move]):not([data-aqua-control]), a, select, input, textarea, summary')) return;
    var k = e.key;
    if (down && (k === 'p' || k === 'P' || k === 'Escape') && !state.over) {
      var helpPanel = document.getElementById('gameHelpPanel');
      if (helpPanel && !helpPanel.hidden) {
        if (k === 'Escape') document.getElementById('gameHelpClose')?.click();
        return;
      }
      e.preventDefault();
      togglePause();
      return;
    }
    if (isPaused() || state.over) return;
    if (state.type === 'aqua') {
      if (k === 'a' || k === 'A' || k === 'ArrowLeft') { state.input.l = down; e.preventDefault(); }
      if (k === 'd' || k === 'D' || k === 'ArrowRight') { state.input.r = down; e.preventDefault(); }
      if (k === 'w' || k === 'W' || k === 'ArrowUp') { state.input.u = down; e.preventDefault(); }
      if (k === 's' || k === 'S' || k === 'ArrowDown') { state.input.d = down; e.preventDefault(); }
      if (down && k === ' ' && !(e.target instanceof Element && e.target.closest('[data-aqua-control]'))) {
        fireAqua(state);
        e.preventDefault();
      }
    } else if (state.type === 'pyro') {
      var key = k.toLowerCase();
      if (!Object.hasOwn(pyroKeys, key)) return;
      var dir = pyroKeys[key];
      e.preventDefault();
      if (!down) {
        if (state.holdKeyDir === dir) state.holdKeyDir = null;
        return;
      }
      if (e.repeat && state.holdKeyDir === dir) return;
      state.holdKeyDir = dir;
      tryMovePyro(state, dir);
    }
  }
  function onKeyDn(e) { onKey(e, true); }
  function onKeyUp(e) { onKey(e, false); }

  function onGameFocusOut(event) {
    if (!(event.relatedTarget instanceof Node) || !frameEl.contains(event.relatedTarget)) releaseAllInputs();
  }

  function onCanvasPointerDown(e) {
    if (!running || !state || state.over || isPaused()) return;
    if (e.target !== container) return;
    touchAim = e.pointerType === 'touch';
    if (state.type === 'aqua') {
      if (touchAim) {
        state.touchDragging = true;
        applyAquaScreenAim(e.clientX, e.clientY);
      }
    } else if (state.type === 'pyro') {
      state.swipeStart = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    }
  }

  function onCanvasPointerMove(e) {
    if (!running || !state || state.over || isPaused()) return;
    if (e.target !== container) return;
    if (state.type !== 'aqua') return;
    if (e.pointerType === 'touch') {
      if (!state.touchDragging) return;
      e.preventDefault();
      applyAquaScreenAim(e.clientX, e.clientY);
      return;
    }
    touchAim = false;
    applyAquaScreenAim(e.clientX, e.clientY);
  }

  function onWindowPointerUp(e) {
    onControlPointerEnd();
    if (!running || !state) return;
    if (state.type === 'aqua') {
      state.touchDragging = false;
    } else if (state.type === 'pyro' && state.swipeStart && state.swipeStart.pointerId === e.pointerId) {
      var start = state.swipeStart;
      state.swipeStart = null;
      if (!state.over && !isPaused()) {
        var dx = e.clientX - start.x;
        var dy = e.clientY - start.y;
        if (Math.hypot(dx, dy) >= 26) {
          var dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
          tryMovePyro(state, dir);
        } else if (e.target === container) {
          stepPyroToTap(e.clientX, e.clientY);
        }
      }
    }
  }

  function onCanvasClick(e) {
    if (!running || !state || state.type !== 'aqua' || state.over || isPaused()) return;
    if (e.target !== container) return;
    if (e.detail && !touchAim && e.pointerType !== 'touch') {
      applyAquaScreenAim(e.clientX, e.clientY);
      fireAqua(state);
    }
  }

  function onVisibilityChange() {
    if (!running) return;
    setPaused('hidden', Boolean(document.hidden));
  }

  /* ---------------- Wind Banner, Countdown & HUD ---------------- */
  function updateWindBanner() {
    if (typeof document === 'undefined') return;
    var el = document.getElementById('gameWindBanner');
    if (!el) return;
    if (!running || !state || state.type !== 'aqua') {
      if (!el.hidden || lastWindHtml) {
        el.hidden = true;
        el.setAttribute('aria-hidden', 'true');
        el.className = 'game-wind-banner';
        el.dataset.windDir = '';
        el.textContent = '';
        lastWindHtml = '';
      }
      return;
    }
    var wx = state.cfg.windX || 0;
    var mag = Math.abs(wx);
    var windName = L.gameWind || 'Wind';
    var key, cls, dirAttr, html;
    if (!wx) {
      dirAttr = 'calm';
      cls = 'game-wind-banner is-calm';
      html = '<span class="game-wind-label">' + windName + '</span>' +
        '<span class="game-wind-speed">' + (L.gameWindCalm || 'Calm') + '</span>';
      key = 'calm|' + windName + '|' + (L.gameWindCalm || 'Calm');
    } else {
      dirAttr = wx > 0 ? 'right' : 'left';
      cls = 'game-wind-banner is-windy is-' + dirAttr;
      var arrowSvg = wx > 0
        ? '<svg viewBox="0 0 28 22" width="28" height="22" aria-hidden="true"><path d="M2 11h21M16 4l8 7-8 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        : '<svg viewBox="0 0 28 22" width="28" height="22" aria-hidden="true"><path d="M26 11H5M12 4l-8 7 8 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      var barsCount = Math.max(1, Math.min(5, Math.ceil(mag / 1.3)));
      var barsHtml = '<span class="game-wind-bars" aria-hidden="true">';
      for (var b = 0; b < 5; b++) barsHtml += '<i' + (b < barsCount ? ' class="is-on"' : '') + '></i>';
      barsHtml += '</span>';
      html = '<span class="game-wind-arrow" aria-hidden="true">' + arrowSvg + '</span>' +
        '<span class="game-wind-label">' + windName + '</span>' +
        '<span class="game-wind-speed">' + mag.toFixed(1) + ' m/s</span>' +
        barsHtml;
      key = dirAttr + '|' + mag.toFixed(1) + '|' + windName;
    }
    el.hidden = false;
    el.removeAttribute('aria-hidden');
    if (key !== lastWindHtml) {
      el.className = cls;
      el.dataset.windDir = dirAttr;
      el.innerHTML = html;
      lastWindHtml = key;
    }
  }

  function updateCountdown(allowSound) {
    if (typeof document === 'undefined') return;
    var el = document.getElementById('gameCountdown');
    var active = Boolean(running && state && !state.over && !isPaused() && state.timeLeft > 0 && state.timeLeft <= 5);
    if (!active) {
      if (!running || !state || state.over || state.timeLeft > 5 || state.timeLeft <= 0) lastCountdownSec = 0;
      if (el && !el.hidden) {
        el.hidden = true;
        el.setAttribute('aria-hidden', 'true');
        el.textContent = '';
      }
      return;
    }
    var sec = Math.max(1, Math.min(5, Math.ceil(state.timeLeft)));
    var criticalClass = sec <= 3 ? ' is-critical' : '';
    if (el && (el.hidden || sec !== lastCountdownSec)) {
      el.hidden = false;
      el.removeAttribute('aria-hidden');
      el.innerHTML = '<div class="game-countdown-num' + criticalClass + '">' + sec + '</div>';
    }
    if (sec !== lastCountdownSec) {
      lastCountdownSec = sec;
      if (allowSound) playSound(sec <= 3 ? 'tickFinal' : 'tick');
    }
  }

  function evaluateAquaCallout(opts) {
    if (!opts) return '';
    if (opts.postBuzzer) return 'buzzer';
    if (typeof opts.minDist === 'number' && opts.minDist <= 0.75) return 'deadeye';
    if ((opts.savedThisShot && opts.savedThisShot >= 2) ||
        (opts.windX && Math.abs(opts.windX) > 0) ||
        (opts.streak && opts.streak >= 2)) {
      return 'awesome';
    }
    return '';
  }

  function shouldAquaTimeout(timeLeft, ringsInFlight, saved, targets) {
    return timeLeft <= 0 && !ringsInFlight && saved < targets;
  }

  function clearCallout() {
    calloutKind = '';
    calloutTimer = 0;
    lastCalloutHtml = '';
    if (typeof document === 'undefined') return;
    var el = document.getElementById('gameCallout');
    if (el && (!el.hidden || el.textContent)) {
      el.hidden = true;
      el.setAttribute('aria-hidden', 'true');
      el.dataset.calloutKind = '';
      el.textContent = '';
    }
  }

  function showCallout(kind, duration) {
    if (!kind) return;
    calloutKind = kind;
    calloutTimer = duration || 1.65;
    updateCalloutDom();
  }

  function stepCallout(dt) {
    if (calloutTimer <= 0 || !dt) return;
    calloutTimer -= dt;
    if (calloutTimer <= 0) clearCallout();
  }

  function updateCalloutDom() {
    if (typeof document === 'undefined') return;
    var el = document.getElementById('gameCallout');
    if (!el) return;
    if (!running || !state || !calloutKind || calloutTimer <= 0 || isPaused()) {
      if (!el.hidden) {
        el.hidden = true;
        el.setAttribute('aria-hidden', 'true');
      }
      return;
    }
    var label = calloutKind === 'buzzer'
      ? (L.gameCalloutBuzzer || 'Buzzer Beater!')
      : calloutKind === 'deadeye'
        ? (L.gameCalloutDeadeye || 'Deadeye!')
        : (L.gameCalloutAwesome || 'Awesome!');
    var key = calloutKind + '|' + label;
    el.hidden = false;
    el.removeAttribute('aria-hidden');
    if (key !== lastCalloutHtml) {
      el.dataset.calloutKind = calloutKind;
      el.innerHTML = '<span class="game-callout-badge is-' + calloutKind + '">' + label + '</span>';
      lastCalloutHtml = key;
    }
  }

  function updateHUD(allowSound) {
    var el = document.getElementById('gameHUD');
    if (!el || !state) return;
    var urgentCls = (state.timeLeft <= 5 && (state.timeLeft > 0 || !state.over)) ? ' class="hud-urgent"' : '';
    var html;
    if (state.type === 'aqua') {
      var yawDeg = Math.round(-state.yaw * 180 / Math.PI);
      var pitDeg = Math.round(state.pitch * 180 / Math.PI);
      var windLabel = state.cfg.windX
        ? (state.cfg.windX > 0 ? '→ ' : '← ') + Math.abs(state.cfg.windX).toFixed(1) + ' m/s'
        : (L.gameWindCalm || 'Calm');
      var statusText = state.timeLeft <= 0 && !state.over && state.rings && state.rings.length
        ? '◉ …'
        : state.cooldown > 0
          ? '● ' + state.cooldown.toFixed(1) + 's'
          : (state.locked ? '◉ ' + (L.lock || 'LOCK') : '● ' + (L.ready || 'Ready'));
      html =
        '<span>' + L.level + ' <b>' + state.level + '</b>/' + FINAL_LEVEL + '</span>' +
        '<span>' + L.target + ' <b>' + state.saved + '/' + state.cfg.targets + '</b></span>' +
        '<span' + urgentCls + '>⏱ <b>' + Math.ceil(state.timeLeft) + '</b>s</span>' +
        '<span class="hud-wind">' + (L.gameWind || 'Wind') + ' <b>' + windLabel + '</b></span>' +
        '<span>' + L.angle + ' <b>' + (yawDeg >= 0 ? '+' : '') + yawDeg + '°/' + pitDeg + '°</b></span>' +
        '<span>' + statusText + '</span>';
    } else {
      var activeEmbers = state.emberTimeLeft > 0
        ? state.piles.filter(function (p) { return p.ember && !p.got; }).length
        : 0;
      html =
        '<span>' + L.level + ' <b>' + state.level + '</b>/' + FINAL_LEVEL + '</span>' +
        '<span>🍂 <b>' + state.cleared + '/' + state.piles.length + '</b></span>' +
        (activeEmbers ? '<span class="hud-ember">🔥 <b>' + activeEmbers + '</b> (' + Math.ceil(state.emberTimeLeft) + 's)</span>' : '') +
        '<span>' + L.steps + ' <b>' + state.userSteps + '</b> / ' + (L.gamePar || 'Par') + ' <b>' + state.bestLen + '</b></span>' +
        '<span' + urgentCls + '>⏱ <b>' + Math.ceil(state.timeLeft) + '</b>s</span>' +
        (state.bonusFlash > 0 ? '<span class="hud-bonus">' + (L.gameEmberBonus || '+3s') + '</span>' : '');
    }
    if (html !== lastHud) {
      el.innerHTML = html;
      lastHud = html;
    }
    updateWindBanner();
    updateCountdown(allowSound);
    updateCalloutDom();
  }

  /* ---------------- 2D Fallback Renderer ---------------- */
  function drawFallback(S) {
    var context = fallbackContext;
    var width = gameWidth, height = gameHeight;
    context.setTransform(gamePixelRatio, 0, 0, gamePixelRatio, 0, 0);
    context.fillStyle = S.type === 'aqua' ? '#124765' : '#162c27';
    context.fillRect(0, 0, width, height);

    function circle(x, y, radius, color, outline) {
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.lineWidth = 2;
      context[outline ? 'strokeStyle' : 'fillStyle'] = color;
      if (outline) context.stroke();
      else context.fill();
    }

    if (S.type === 'aqua') {
      var scale = aquaPlanScale();
      function px(x) { return width / 2 + x * scale; }
      function py(z) { return height - 12 + z * scale; }

      // Shoreline & deck
      context.fillStyle = '#1f5938';
      context.fillRect(0, 0, 12, height);
      context.fillRect(width - 12, 0, 12, height);
      context.fillStyle = '#0b293c';
      context.fillRect(width / 2 - 23, height - 20, 46, 20);
      context.fillStyle = '#f88936';
      context.fillRect(width / 2 - 20, height - 20, 5, 18);
      context.fillRect(width / 2 + 15, height - 20, 5, 18);
      circle(width / 2, height - 12, 10, '#e7f2fb');
      circle(width / 2, height - 12, 7, '#166b7a');
      // Launcher barrel pointing along S.yaw
      context.strokeStyle = '#ffd166';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(width / 2, height - 12);
      context.lineTo(width / 2 - Math.sin(S.yaw) * 18, height - 12 - Math.cos(S.yaw) * 18);
      context.stroke();

      // Drifting crosswind streaks across 2D water
      if (S.cfg.windX) {
        var streakDir = S.cfg.windX > 0 ? 1 : -1;
        var waterWidth = Math.max(40, width - 24);
        var shift = S.t * S.cfg.windX * 18;
        context.save();
        context.beginPath();
        context.rect(12, 0, waterWidth, height);
        context.clip();
        context.strokeStyle = 'rgba(220, 244, 255, 0.45)';
        context.lineWidth = 1.6;
        for (var st = 0; st < 8; st++) {
          var sy = 28 + st * ((height - 64) / 7);
          var rawX = (st * 53 + shift) % waterWidth;
          if (rawX < 0) rawX += waterWidth;
          var sx = 12 + rawX;
          var len = 18 + Math.min(20, Math.abs(S.cfg.windX) * 3);
          var x2 = sx + streakDir * len;
          context.beginPath();
          context.moveTo(sx, sy);
          context.lineTo(x2, sy);
          context.lineTo(x2 - streakDir * 5, sy - 3);
          context.moveTo(x2, sy);
          context.lineTo(x2 - streakDir * 5, sy + 3);
          context.stroke();
        }
        context.restore();
      }

      // Level-1 tutorial arc dots
      if (S.level === 1 && S.traj2d) {
        for (var td = 0; td < S.traj2d.length; td++) {
          circle(px(S.traj2d[td].x), py(S.traj2d[td].z), 2.5, 'rgba(67,232,207,0.75)');
        }
      }

      for (var ti = 0; ti < S.targets.length; ti++) {
        var tg = S.targets[ti];
        circle(px(tg.position.x), py(tg.position.z), 6, tg.userData.saved ? '#65f3c9' : '#ffab66');
      }
      for (var ri = 0; ri < ripples.length; ri++) {
        var rp = ripples[ri];
        circle(px(rp.x), py(rp.z), 6 + (rp.age / rp.life) * 14, '#65f3c9', true);
      }
      for (var rg = 0; rg < S.rings.length; rg++) {
        circle(px(S.rings[rg].pos.x), py(S.rings[rg].pos.z), 4, '#fff4ad', true);
      }

      var mx = px(S.landing.x), my = py(S.landing.z);
      circle(mx, my, 8, S.locked ? '#65f3c9' : '#fff4ad', true);
      if (S.cfg.windX) {
        var sgn = S.cfg.windX > 0 ? 1 : -1;
        context.strokeStyle = '#ff9a52';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(mx + sgn * 11, my);
        context.lineTo(mx + sgn * 28, my);
        context.lineTo(mx + sgn * 21, my - 6);
        context.moveTo(mx + sgn * 28, my);
        context.lineTo(mx + sgn * 21, my + 6);
        context.stroke();
      }
      return;
    }

    var size = Math.floor(Math.min(width - 16, height - 16) / S.n);
    var left = (width - size * S.n) / 2, top = (height - size * S.n) / 2;
    for (var r = 0; r < S.n; r++) {
      for (var c = 0; c < S.n; c++) {
        context.fillStyle = ['#47754d', '#929a97', '#2d5145', '#0f201a'][S.grid[r][c]];
        context.fillRect(left + c * size, top + r * size, size - 1, size - 1);
      }
    }
    for (var ci = 0; ci < S.userPathCells.length; ci++) {
      var cell = S.userPathCells[ci];
      context.fillStyle = '#61a695';
      context.fillRect(left + cell.c * size + 2, top + cell.r * size + 2, size - 5, size - 5);
    }
    if (S.over && S.cleared >= S.piles.length && S.bestPath && S.bestPath.length) {
      context.strokeStyle = '#76b900';
      context.lineWidth = Math.max(2, size * 0.14);
      context.beginPath();
      for (var bi = 0; bi < S.bestPath.length; bi++) {
        var bp = S.bestPath[bi];
        var bx = left + (bp.c + 0.5) * size, by = top + (bp.r + 0.5) * size;
        if (bi === 0) context.moveTo(bx, by);
        else context.lineTo(bx, by);
      }
      context.stroke();
    }
    for (var pi = 0; pi < S.piles.length; pi++) {
      var pile = S.piles[pi];
      if (!pile.got) {
        var cx = left + (pile.c + 0.5) * size, cy = top + (pile.r + 0.5) * size;
        if (pile.ember) {
          circle(cx, cy, size * 0.34, '#ff5a1f', true);
          circle(cx, cy, size * 0.23, '#ff7744');
        } else {
          circle(cx, cy, size * 0.23, '#ffbf62');
        }
      }
    }
    context.save();
    context.translate(left + (S.tank.position.x / S.cell + S.n / 2) * size,
      top + (S.tank.position.z / S.cell + S.n / 2) * size);
    context.scale(size, size);
    context.rotate(-S.tank.rotation.y);
    context.fillStyle = '#05171e';
    context.fillRect(-.43, -.37, .86, .74);
    context.fillStyle = '#fb7825';
    context.fillRect(-.29, -.42, .58, .84);
    context.fillStyle = '#e3f4ff';
    context.fillRect(-.24, -.35, .48, .32);
    context.fillStyle = '#06354b';
    context.fillRect(-.2, -.3, .4, .17);
    circle(-.11, -.21, .05, '#63efff');
    circle(.11, -.21, .05, '#63efff');
    context.restore();
  }

  function loop() {
    if (!running) return;
    var rawDt = clock.getDelta();
    var dt = isPaused() ? 0 : Math.min(0.05, rawDt);
    if (state.type === 'aqua') {
      stepAqua(state, dt);
      stepSplashes(dt);
    } else {
      stepPyro(state, dt);
      stepBurstParticles(dt);
    }
    stepCallout(dt);
    if (fallbackContext) drawFallback(state);
    else renderer.render(scene, camera);
    updateHUD(dt > 0);
    rafId = requestAnimationFrame(loop);
  }

  function syncInitialFrame() {
    if (!state) return;
    if (state.type === 'aqua') stepAqua(state, 0);
    if (fallbackContext) drawFallback(state);
    updateHUD(false);
  }

  function restartGame() {
    if (!running || !state) return;
    var kind = state.type;
    hidePanel();
    releaseAllInputs();
    lastHud = '';
    lastWindHtml = '';
    lastCountdownSec = 0;
    clearCallout();
    beginRun(kind === 'aqua' ? initAqua : initPyro);
    syncInitialFrame();
    container?.focus({ preventScroll: true });
  }

  function setMuted(flag) {
    muted = Boolean(flag);
    try {
      if (root.localStorage) root.localStorage.setItem('ndw-game-muted', muted ? '1' : '0');
    } catch (_) { /* Storage may be unavailable. */ }
    if (muted && audioCtx && audioCtx.state === 'running') {
      audioCtx.suspend().catch(function () {});
    }
    notifyUi();
  }

  var api = {
    start: function (canvas, type, labels, reportResult, uiCallback) {
      this.stop();
      onResult = reportResult || null;
      onUiState = uiCallback || null;
      ENV_TEX = null;
      L = labels || {};
      if (!root.THREE) {
        cv = canvas;
        frameEl = cv.closest('.game-frame') || cv.parentElement;
        showUnavailable();
        return;
      }
      if (!setupRenderer(canvas)) { showUnavailable(); return; }
      clock = new THREE.Clock();
      beginRun(type === 'aqua' ? initAqua : initPyro);
      running = true;
      frameEl.addEventListener('pointerdown', onControlPointerDown);
      frameEl.addEventListener('pointerdown', onCanvasPointerDown);
      frameEl.addEventListener('pointermove', onCanvasPointerMove);
      frameEl.addEventListener('click', onCanvasClick);
      frameEl.addEventListener('click', onGameControl);
      frameEl.addEventListener('keydown', onKeyDn);
      frameEl.addEventListener('focusout', onGameFocusOut);
      root.addEventListener('keyup', onKeyUp);
      root.addEventListener('blur', releaseAllInputs);
      root.addEventListener('pointerup', onWindowPointerUp);
      root.addEventListener('pointercancel', onWindowPointerUp);
      root.addEventListener('resize', resizeGame);
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibilityChange);
      if (root.ResizeObserver) {
        gameResizeObserver = new ResizeObserver(resizeGame);
        gameResizeObserver.observe(frameEl.querySelector('.game-stage') || frameEl);
      }
      syncInitialFrame();
      container.focus({ preventScroll: true });
      notifyUi();
      rafId = requestAnimationFrame(loop);
    },
    stop: function () {
      running = false;
      onResult = null;
      onUiState = null;
      pauseReasons.clear();
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      frameEl?.removeEventListener('pointerdown', onControlPointerDown);
      frameEl?.removeEventListener('pointerdown', onCanvasPointerDown);
      frameEl?.removeEventListener('pointermove', onCanvasPointerMove);
      frameEl?.removeEventListener('click', onCanvasClick);
      frameEl?.removeEventListener('click', onGameControl);
      frameEl?.removeEventListener('keydown', onKeyDn);
      frameEl?.removeEventListener('focusout', onGameFocusOut);
      root.removeEventListener('keyup', onKeyUp);
      root.removeEventListener('blur', releaseAllInputs);
      root.removeEventListener('pointerup', onWindowPointerUp);
      root.removeEventListener('pointercancel', onWindowPointerUp);
      root.removeEventListener('resize', resizeGame);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibilityChange);
      gameResizeObserver?.disconnect();
      gameResizeObserver = null;
      hidePanel();
      disposeScene(scene);
      if (ENV_TEX) { try { ENV_TEX.dispose(); } catch (_) {} ENV_TEX = null; }
      disposeTextureCache();
      disposeRenderer();
      if (cv) cv.hidden = false;
      container = null; fallbackContext = null; camera = null; state = null; cv = null; frameEl = null;
      gameWidth = gameHeight = gamePixelRatio = 0;
      touchAim = false;
      lastHud = '';
      lastWindHtml = '';
      lastCountdownSec = 0;
      clearCallout();
      if (typeof document !== 'undefined') {
        var wb = document.getElementById('gameWindBanner');
        if (wb) {
          wb.hidden = true;
          wb.setAttribute('aria-hidden', 'true');
          wb.className = 'game-wind-banner';
          wb.dataset.windDir = '';
          wb.textContent = '';
        }
        var cd = document.getElementById('gameCountdown');
        if (cd) {
          cd.hidden = true;
          cd.setAttribute('aria-hidden', 'true');
          cd.textContent = '';
        }
      }
    },
    togglePause: togglePause,
    setPaused: setPaused,
    isPaused: isPaused,
    restart: restartGame,
    setMuted: setMuted,
    isMuted: function () { return muted; },
    solveShortestTour: solveShortestTour,
    simulateAquaLanding: predictLandingMath,
    evaluateAquaCallout: evaluateAquaCallout,
    shouldAquaTimeout: shouldAquaTimeout
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ...api, fitPyroCamera, fitAquaCamera, aquaConfig, pyroConfig };
  }
  root.NDGames = api;
})(typeof window !== 'undefined' ? window : globalThis);
