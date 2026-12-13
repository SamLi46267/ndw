/* ================================================================
 * views/products.js —— 产品目录（互动游戏原型）视图
 * 通过 window.NDViews.products(ctx) 注册，由 app.js 传入依赖。
 * ================================================================ */
(function () {
  window.NDViews = window.NDViews || {};

  window.NDViews.products = function (ctx) {
    var state = ctx.state;
    var esc = ctx.esc;
    var T = ctx.T;
    var unsavedScores = new Map();

    function leaderboard(game, t) {
      var aqua = game === 'aqua';
      var section = document.createElement('section');
      section.className = 'game-leaderboard';
      section.setAttribute('aria-labelledby', 'gameLeaderboardTitle');
      section.innerHTML =
        '<h2 id="gameLeaderboardTitle">' + esc(t.gameLeaderboard) + '</h2>' +
        '<p>' + esc(aqua ? t.gameAquaScoring : t.gamePyroScoring) + '</p>' +
        '<div class="game-leaderboard-results"></div>';
      var key = 'ndw-game-scores-v2-' + game;
      var results = section.querySelector('.game-leaderboard-results');

      function entries() {
        if (unsavedScores.has(key)) return unsavedScores.get(key);
        var saved;
        try { saved = JSON.parse(localStorage.getItem(key)); } catch (_) { /* Storage may be unavailable. */ }
        return Array.isArray(saved) ? saved.filter(function (entry) {
          return entry && Number.isInteger(entry.points) && entry.points >= 0 && entry.points <= 1000 &&
            Number.isInteger(entry.measure) && entry.measure >= 0 && Number.isFinite(entry.time) && entry.time >= 0;
        }).slice(0, 10) : [];
      }

      function renderScores() {
        var rows = entries();
        if (!rows.length) {
          results.textContent = t.gameNoScores;
          return;
        }
        results.innerHTML =
          '<p class="game-personal-best"><span>' + esc(t.gamePersonalBest) + '</span><strong>' + rows[0].points + '/1000</strong></p>' +
          '<table aria-labelledby="gameLeaderboardTitle"><thead><tr>' +
          [t.gameRank, t.gamePoints, aqua ? t.progress : t.steps, t.timeUsed].map(function (label) {
            return '<th scope="col">' + esc(label) + '</th>';
          }).join('') + '</tr></thead><tbody>' +
          rows.map(function (entry, index) {
            return '<tr><th scope="row">' + (index + 1) + '</th><td><strong>' + entry.points + '</strong></td><td>' +
              entry.measure + (aqua ? '%' : '') + '</td><td>' + entry.time.toFixed(1) + 's</td></tr>';
          }).join('') + '</tbody></table>';
      }

      renderScores();
      return {
        element: section,
        record: function (result) {
          var rows = entries();
          var newBest = !rows.length || result.points > rows[0].points;
          rows.push(result);
          rows.sort(function (a, b) {
            return b.points - a.points || (aqua ? b.measure - a.measure : a.measure - b.measure) || a.time - b.time;
          });
          if (rows.length > 10) rows.length = 10;
          try {
            localStorage.setItem(key, JSON.stringify(rows));
            unsavedScores.delete(key);
          } catch (_) {
            unsavedScores.set(key, rows);
          }
          renderScores();
          return { points: rows[0].points, newBest: newBest };
        }
      };
    }

    function pyroControls(t) {
      var labels = t.gamePyroControls;
      var arrows = { up: '↑', left: '←', down: '↓', right: '→' };
      return '<div class="game-controls pyro-controls" role="group" aria-label="' + esc(labels.label) + '">' +
        Object.keys(arrows).map(function (direction) {
          return '<button type="button" data-pyro-move="' + direction + '" aria-label="' +
            esc(labels[direction]) + '">' + arrows[direction] + '</button>';
        }).join('') +
      '</div>';
    }

    function aquaControls(t) {
      var labels = t.gameAquaControls;
      var arrows = { left: '←', right: '→', up: '↑', down: '↓' };
      return '<div class="game-controls aqua-controls" role="group" aria-label="' + esc(labels.label) + '">' +
        Object.keys(arrows).map(function (direction) {
          return '<button type="button" data-aqua-control="' + direction + '" aria-label="' +
            esc(labels[direction]) + '">' + arrows[direction] + '</button>';
        }).join('') +
        '<button type="button" class="btn btn-green" data-aqua-control="fire">' + esc(labels.fire) + '</button></div>';
    }

    function renderGameView() {
      var t = T();
      var g = state.game;
      var name = g === 'aqua' ? t.gameAquaName : t.gamePyroName;
      var how = g === 'aqua' ? t.gameAquaHow : t.gamePyroHow;
      ctx.viewEl.innerHTML =
        '<section class="section"><div class="container">' +
          '<a class="btn btn-outline" href="#/products">' + esc(t.backToProducts) + '</a>' +
          '<div class="game-frame">' +
            '<div class="game-title"><h1>' + esc(name) + '</h1><p>' + esc(how) + '</p></div>' +
            '<div class="game-hud" id="gameHUD"></div>' +
            '<canvas id="gameCanvas" class="game-canvas"></canvas>' +
            (g === 'pyro' ? pyroControls(t) : aquaControls(t)) +
            '<button class="game-help-btn" id="gameHelpBtn" type="button" aria-label="' + esc(how) + '">?</button>' +
            '<div class="game-help-panel" id="gameHelpPanel" hidden>' +
              '<button class="game-help-close" id="gameHelpClose" type="button" aria-label="' + esc(t.close) + '">×</button>' +
              '<div class="game-help-body">' + esc(how) + '</div>' +
            '</div>' +
          '</div>' +
        '</div></section>';
      ctx.setTitle(name);
      ctx.explainView();
      var helpBtn = document.getElementById('gameHelpBtn');
      var helpPanel = document.getElementById('gameHelpPanel');
      var helpClose = document.getElementById('gameHelpClose');
      if (helpBtn && helpPanel) {
        helpBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          helpPanel.hidden = !helpPanel.hidden;
        });
        helpPanel.addEventListener('click', function (e) { e.stopPropagation(); });
      }
      if (helpClose && helpPanel) {
        helpClose.addEventListener('click', function (e) {
          e.stopPropagation();
          helpPanel.hidden = true;
        });
      }
      var cv = document.getElementById('gameCanvas');
      if (cv) {
        var board = leaderboard(g, t);
        cv.parentElement.after(board.element);
        var bootGame = function () {
          if (!cv.isConnected || state.game !== g || !window.NDGames) return;
          window.NDGames.start(cv, g, t, board.record);
        };
        if (window.THREE && window.NDGames) {
          bootGame();
        } else if (window.NDCore && window.NDCore.loadScript) {
          (window.THREE ? Promise.resolve() : window.NDCore.loadScript('js/three.min.js?v=20261114n', { check: function () { return Boolean(window.THREE); }, timeout: 15000 }))
            .then(function () { return window.NDGames ? Promise.resolve() : window.NDCore.loadScript('js/games.js?v=d74a8407e403', { check: function () { return Boolean(window.NDGames); }, timeout: 15000 }); })
            .then(bootGame)
            .catch(function () {
              if (cv.isConnected && state.game === g) {
                var box = document.createElement('div');
                box.className = 'state-box error';
                box.textContent = window.NDCore.web('dataUnavailable');
                cv.replaceWith(box);
              }
            });
        }
      }
    }

    function render() {
      var t = T();
      if (state.game) {
        renderGameView();
        return;
      }
      var cards = [
        {
          type: 'aqua',
          name: t.gameAquaName,
          desc: t.gameAquaDesc
        },
        {
          type: 'pyro',
          name: t.gamePyroName,
          desc: t.gamePyroDesc
        }
      ];
      var html =
        '<section class="section"><div class="container">' +
          '<div class="page-head">' +
            '<h1>' + esc(t.productsTitle) + '</h1>' +
            '<p>' + esc(t.productsSubtitle) + '</p>' +
          '</div>' +
          '<div class="product-grid">';
      cards.forEach(function (c) {
        html +=
          '<a class="product-card detail-card-link" href="#/products?game=' + c.type + '">' +
            '<img class="game-preview" src="assets/game-' + c.type + '.webp" width="683" height="500" alt="">' +
            '<h3>' + esc(c.name) + '</h3>' +
            '<p>' + esc(c.desc) + '</p>' +
            '<span class="btn btn-green">' + esc(t.startDemo) + ' <span aria-hidden="true">→</span></span>' +
          '</a>';
      });
      html += '</div></div></section>';
      ctx.viewEl.innerHTML = html;
      ctx.setTitle(t.productsTitle);
      ctx.explainView();
    }

    return { render: render };
  };
})();
