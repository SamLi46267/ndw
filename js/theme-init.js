(function () {
  try {
    if (localStorage.getItem('ndw-theme') === 'light') {
      document.documentElement.dataset.theme = 'light';
      var themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) themeMeta.content = '#f4f6f2';
    }
  } catch (error) { /* Use the default theme when storage is unavailable. */ }

  var hash = location.hash;
  if ((!hash || hash === '#' || hash === '#/' || /^#\/home(?:[?#]|$)/.test(hash)) &&
      navigator.onLine !== false && typeof fetch === 'function') {
    var preload = window.__ndwPreload = Object.create(null);
    ['public-data/history-catalog/quake.json', 'public-data/history-catalog/gdacs.json', 'assets/world-countries.geojson']
      .forEach(function (path) {
        preload[path] = fetch(path).then(function (r) {
          return r.ok ? r.json() : null;
        }).catch(function () { return null; });
      });
  }
})();
