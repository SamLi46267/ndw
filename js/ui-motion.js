/* GPU-composited sliding tab indicator and KPI transition helper (transform/opacity only). */
(function (root) {
  'use strict';

  function reducedMotion() {
    return root.document?.documentElement?.classList.contains('reduce-motion') ||
      Boolean(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function syncIndicator(container, selector) {
    if (!container || !container.isConnected) return;
    var active = container.querySelector(selector);
    var bar = container.querySelector(':scope > .rd-tab-indicator');
    if (!active) {
      if (bar) bar.style.opacity = '0';
      return;
    }
    if (!bar) {
      bar = document.createElement('span');
      bar.className = 'rd-tab-indicator';
      bar.setAttribute('aria-hidden', 'true');
      container.prepend(bar);
    }
    var x = active.offsetLeft;
    var y = active.offsetTop;
    var w = active.offsetWidth;
    var h = active.offsetHeight;
    if (w <= 0 || h <= 0) return;
    bar.style.transition = reducedMotion() ? 'none' : '';
    bar.style.transform = 'translate3d(' + x + 'px, ' + (y + h - 2) + 'px, 0) scaleX(' + (w / 100).toFixed(4) + ')';
    bar.style.opacity = '1';
  }

  function syncAllIndicators() {
    document.querySelectorAll('.hist-tabs').forEach(function (nav) {
      syncIndicator(nav, 'button[aria-pressed="true"]');
    });
    document.querySelectorAll('.global-mode').forEach(function (mode) {
      syncIndicator(mode, 'button.active');
    });
  }

  var prevKpis = new WeakMap();
  function animateCounters() {
    if (reducedMotion()) return;
    document.querySelectorAll('.gkpi b, .stat-num, .hist-month-cards strong, [data-home-kpi]').forEach(function (el) {
      var val = (el.textContent || '').trim();
      var prev = prevKpis.get(el);
      prevKpis.set(el, val);
      if (prev !== undefined && prev !== val) {
        el.classList.remove('rd-kpi-tick');
        void el.offsetWidth;
        el.classList.add('rd-kpi-tick');
      }
    });
  }

  var scheduled = 0;
  function scheduleSync() {
    if (scheduled) return;
    scheduled = requestAnimationFrame(function () {
      scheduled = 0;
      syncAllIndicators();
      animateCounters();
    });
  }

  function observe() {
    if (typeof MutationObserver !== 'function' || !document.body) return;
    var observer = new MutationObserver(scheduleSync);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'class'] });
  }

  if (document.body) observe();
  else document.addEventListener('DOMContentLoaded', observe, { once: true });

  root.addEventListener('resize', scheduleSync, { passive: true });
  root.addEventListener('DOMContentLoaded', scheduleSync, { once: true });
  if (document.fonts?.ready) document.fonts.ready.then(scheduleSync);

  root.NDUIMotion = { syncAllIndicators: syncAllIndicators, scheduleSync: scheduleSync };
})(window);
