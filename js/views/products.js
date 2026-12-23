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
      var help = {zh:'游戏说明',en:'How to play',es:'Cómo jugar',fr:'Comment jouer',it:'Come giocare',ja:'遊び方'}[document.documentElement.lang.split('-')[0]] || 'How to play';
      function toolbarIcon(icon) {
        const strokes = {
          pause: 'M8 5v14M16 5v14', play: 'M6 4v16l13-8z',
          restart: 'M4 4v6h6M4 10a8.2 8.2 0 1 1 1.4 7',
          sound: 'M4 9h3l5-4v14l-5-4H4zM16 8q4 4 0 8M19 5q7 7 0 14',
          muted: 'M4 9h3l5-4v14l-5-4H4zM16 10l5 5M21 10l-5 5',
          help: 'M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.01M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0'
        };
        return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
          'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
          strokes[icon] + '"/></svg>';
      }
      function iconButton(id, icon, label, attrs) {
        return '<button type="button" class="game-tool-btn" id="' + id + '" aria-label="' + esc(label) +
          '" title="' + esc(label) + '"' + (attrs || '') + '>' + toolbarIcon(icon) + '</button>';
      }
      ctx.viewEl.innerHTML =
        '<section class="game-viewport"><div class="game-frame">' +
          '<header class="game-head">' +
            '<a class="game-tool-btn game-back" href="#/products" aria-label="' + esc(t.backToProducts) + '" title="' + esc(t.backToProducts) + '">←</a>' +
            '<div class="game-title"><h1 aria-label="' + esc(name) + '">' + esc(name.split(' ')[0]) +
              '<span> ' + esc(name.slice(name.indexOf(' ') + 1)) + '</span></h1></div>' +
            '<div class="game-toolbar" role="group" aria-label="' + esc(name) + '">' +
              iconButton('gamePauseBtn', 'pause', t.gamePause, ' data-game-action="pause" aria-pressed="false"') +
              iconButton('gameRestartBtn', 'restart', t.gameRestart, ' data-game-action="restart"') +
              iconButton('gameMuteBtn', 'sound', t.gameSoundOn, ' data-game-action="mute" aria-pressed="false"') +
              iconButton('gameHelpBtn', 'help', help, ' aria-expanded="false" aria-controls="gameHelpPanel"') +
            '</div>' +
          '</header>' +
          '<div class="game-hud" id="gameHUD"></div>' +
          '<div class="game-stage">' +
            '<canvas id="gameCanvas" class="game-canvas"></canvas>' +
            '<div class="game-wind-banner" id="gameWindBanner" hidden aria-hidden="true"></div>' +
            '<div class="game-callout" id="gameCallout" hidden aria-hidden="true"></div>' +
            '<div class="game-countdown" id="gameCountdown" hidden aria-hidden="true"></div>' +
          '</div>' +
          '<aside class="game-side">' + (g === 'pyro' ? pyroControls(t) : aquaControls(t)) + '</aside>' +
          '<section class="game-help-panel" id="gameHelpPanel" aria-labelledby="gameHelpTitle" hidden>' +
            '<header><h2 id="gameHelpTitle">' + esc(help) + '</h2>' +
            '<button class="game-tool-btn" id="gameHelpClose" type="button" aria-label="' + esc(t.close) + '">×</button></header>' +
            '<p class="game-help-body">' + esc(how) + '</p>' +
            '<button class="btn btn-outline game-mobile-scores" id="gameScoresBtn" type="button" aria-expanded="false" aria-controls="gameHelpScores">' +
            esc(t.gameLeaderboard) + '</button><div id="gameHelpScores" hidden></div>' +
          '</section>' +
        '</div></section>';
      ctx.setTitle(name);
      var helpBtn = document.getElementById('gameHelpBtn');
      var helpPanel = document.getElementById('gameHelpPanel');
      var helpClose = document.getElementById('gameHelpClose');
      var pauseBtn = document.getElementById('gamePauseBtn');
      var restartBtn = document.getElementById('gameRestartBtn');
      var muteBtn = document.getElementById('gameMuteBtn');
      var side = ctx.viewEl.querySelector('.game-side');
      var scoresBtn = document.getElementById('gameScoresBtn');
      var scoresPanel = document.getElementById('gameHelpScores');
      var board = leaderboard(g, t);
      var siteInfo = g === 'aqua'
        ? { url: 'https://aquasentry.cn', host: 'aquasentry.cn' }
        : { url: 'https://pyroguard.tech', host: 'pyroguard.tech' };
      var siteLink = document.createElement('a');
      siteLink.className = 'product-site-link game-site-link';
      siteLink.href = siteInfo.url;
      siteLink.target = '_blank';
      siteLink.rel = 'noopener noreferrer';
      siteLink.innerHTML = esc(siteInfo.host) + ' <span aria-hidden="true">↗</span>';
      side.append(board.element, siteLink);
      function setScoresOpen(open) {
        scoresBtn.setAttribute('aria-expanded', String(open));
        scoresPanel.hidden = !open;
        if (open) scoresPanel.append(board.element);
        else side.insertBefore(board.element, siteLink);
      }
      scoresBtn.addEventListener('click', function () { setScoresOpen(scoresPanel.hidden); });
      function setButtonIcon(button, icon, label) {
        button.innerHTML = toolbarIcon(icon);
        button.setAttribute('aria-label', label);
        button.title = label;
      }
      function syncToolbar(ui) {
        var paused = ui ? ui.paused : Boolean(window.NDGames && window.NDGames.isPaused && window.NDGames.isPaused());
        var muted = ui ? ui.muted : Boolean(window.NDGames && window.NDGames.isMuted && window.NDGames.isMuted());
        var over = Boolean(ui && ui.over);
        if (pauseBtn) {
          setButtonIcon(pauseBtn, paused ? 'play' : 'pause', paused ? t.gameResume : t.gamePause);
          pauseBtn.setAttribute('aria-pressed', String(paused));
          pauseBtn.disabled = over;
        }
        if (muteBtn) {
          setButtonIcon(muteBtn, muted ? 'muted' : 'sound', muted ? t.gameSoundOff : t.gameSoundOn);
          muteBtn.setAttribute('aria-pressed', String(muted));
        }
      }
      function setHelpOpen(open) {
        if (!helpPanel || !helpBtn) return;
        helpPanel.hidden = !open;
        helpBtn.setAttribute('aria-expanded', String(open));
        if (open) helpClose.focus({ preventScroll: true });
        else setScoresOpen(false);
        if (window.NDGames && window.NDGames.setPaused) window.NDGames.setPaused('help', open);
        syncToolbar();
      }
      if (helpBtn && helpPanel) {
        helpBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          setHelpOpen(helpPanel.hidden);
        });
        helpPanel.addEventListener('click', function (e) { e.stopPropagation(); });
        helpPanel.addEventListener('keydown', function (e) {
          if (e.key !== 'Escape') return;
          e.stopPropagation();
          setHelpOpen(false);
          helpBtn.focus({ preventScroll: true });
        });
      }
      if (helpClose && helpPanel) {
        helpClose.addEventListener('click', function (e) {
          e.stopPropagation();
          setHelpOpen(false);
          helpBtn?.focus({ preventScroll: true });
        });
      }
      pauseBtn?.addEventListener('click', function () {
        if (helpPanel && !helpPanel.hidden) setHelpOpen(false);
        window.NDGames?.togglePause?.();
      });
      restartBtn?.addEventListener('click', function () {
        if (helpPanel && !helpPanel.hidden) setHelpOpen(false);
        window.NDGames?.restart?.();
      });
      muteBtn?.addEventListener('click', function () {
        if (!window.NDGames?.setMuted) return;
        window.NDGames.setMuted(!window.NDGames.isMuted());
      });
      var cv = document.getElementById('gameCanvas');
      if (cv) {
        var bootGame = function () {
          if (!cv.isConnected || state.game !== g || !window.NDGames) return;
          window.NDGames.start(cv, g, t, board.record, syncToolbar);
          if (!helpPanel.hidden) setHelpOpen(true);
          syncToolbar();
        };
        if (window.THREE && window.NDGames) {
          bootGame();
        } else if (window.NDCore && window.NDCore.loadScript) {
          (window.THREE ? Promise.resolve() : window.NDCore.loadScript('js/three.min.js?v=20261114n', { check: function () { return Boolean(window.THREE); }, timeout: 15000 }))
            .then(function () { return window.NDGames ? Promise.resolve() : window.NDCore.loadScript('js/games.js?v=orbit1', { check: function () { return Boolean(window.NDGames); }, timeout: 15000 }); })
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
          desc: t.gameAquaDesc,
          url: 'https://aquasentry.cn',
          host: 'aquasentry.cn'
        },
        {
          type: 'pyro',
          name: t.gamePyroName,
          desc: t.gamePyroDesc,
          url: 'https://pyroguard.tech',
          host: 'pyroguard.tech'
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
          '<div class="product-item">' +
            '<a class="product-card detail-card-link" href="#/products?game=' + c.type + '">' +
              '<img class="game-preview" src="assets/game-' + c.type + '.webp?v=cover3" width="960" height="540" decoding="async" alt="">' +
              '<h3>' + esc(c.name) + '</h3>' +
              '<p>' + esc(c.desc) + '</p>' +
              '<span class="btn btn-green">' + esc(t.startDemo) + ' <span aria-hidden="true">→</span></span>' +
            '</a>' +
            '<a class="product-site-link" href="' + esc(c.url) + '" target="_blank" rel="noopener noreferrer">' +
              esc(c.host) + ' <span aria-hidden="true">↗</span>' +
            '</a>' +
          '</div>';
      });
      html += '</div></div></section>';
      ctx.viewEl.innerHTML = html;
      ctx.setTitle(t.productsTitle);
      ctx.explainView();
    }

    return { render: render };
  };
})();
