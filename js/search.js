/* 顶部全局搜索：页面 / 防御指南 / 工具 / 设置 / 产品 / 城市 */
(function () {
  var providers = [], catalog = null, catalogAt = 0, historyCatalog = null;
  function fold(text) { return window.NDDirectorySearch.fold(text); }
  window.NDSearch = {
    registerSource: function(provider) { providers.push(provider); },
    create: function (ctx) {
      var esc = ctx.esc;
      var overlay = null;
      var opener = null;
      var input = null;
      var listEl = null;
      var entries = [];
      var historyEntries = [];
      var filtered = [];
      var active = 0;
      var includeHistory = false;
      var inputTimer = null;

      function buildIndex() {
        var l = ctx.lang();
        var t = ctx.T(l);
        var i18n = ctx.i18n;
        var out = [];
        function add(label, sub, run, kw) {
          out.push({
            label: label || '',
            sub: sub || '',
            run: run,
            kw: ((label || '') + ' ' + (sub || '') + ' ' + (kw || '')).toLowerCase()
          });
        }

        (ctx.navItems ? ctx.navItems(l) : []).forEach(function(item) { add(item.label, window.NDLocale.text('Pages',ctx.lang()), function(){ctx.navigate(item.hash);}, item.hash); });
        add(t.tabIndex, ctx.web('overviewTitle'), function () { ctx.navigate('#/home'); }, 'home index overview 首页 总览 预警');
        add(t.nationalSituation, ctx.web('expandMap'), function () { ctx.navigate('#/map'); }, 'map national 地图 全国 态势');
        add(t.tabGuide, t.tabGuide, function () { ctx.navigate('#/guide'); }, 'guide disaster 指南 防御 灾害');
        add(t.tabTools, t.footerTools || t.tabTools, function () { ctx.navigate('#/tools'); }, 'tools emergency 工具 应急 急救');
        add(t.productsTitle, t.productsTitle, function () { ctx.navigate('#/products'); }, 'products games 产品 游戏');
        add(t.tabSettings, t.tabSettings, function () { ctx.navigate('#/settings'); }, 'settings config 设置 配置');

        ctx.data.getGuides().forEach(function (c) {
          var name = i18n.disasterName(c.name, l);
          add(name, t.tabGuide, function () { ctx.navigate('#/guide?topic=' + encodeURIComponent(c.id)); }, JSON.stringify(window.__modules['guide-locales'].getGuide(c,l)) + ' ' + c.name + ' warning 预警 ' + name);
        });

        [
          [t.firstAid, 'first-aid', 'first aid cpr 急救 心肺复苏'],
          [t.emergencyPhone, 'contacts', 'phone call 电话 110 119 120'],
          [t.packWizard, 'kit', 'emergency kit 应急包'],
          [t.materialList, 'checklist', 'materials checklist 物资 清单'],
          [t.familyPlan, 'plan', 'household plan 家庭应急计划'],
          [t.evacuationTips, 'evacuation', 'evacuation tips 避险 要点']
        ].forEach(function (row) {
          add(row[0], t.tabTools, function () { ctx.navigate('#/tools?section=' + row[1]); }, row[2]);
        });

        var sourcesPath = '#/settings?section=sources';
        add(ctx.web('sourcesNav'), t.tabSettings, function () { ctx.navigate(sourcesPath); }, 'sources coverage');
        var reference = document.createElement('template');
        reference.innerHTML = window.NDSourceGuide.render(l);
        reference.content.querySelectorAll('details[id^="source-"]').forEach(function (section) {
          add(section.querySelector('summary').textContent, ctx.web('sourcesNav'), function () {
            ctx.navigate(sourcesPath + '&source=' + encodeURIComponent(section.id.slice('source-'.length)));
          }, section.textContent);
        });

        [
          [t.language, 'language 语言'],
          [t.accessibility, 'accessibility contrast motion text font size 高对比 减少动画 字号 辅助 功能'],
          [t.notifications, 'notifications alerts 提醒 通知'],
          [t.dataSource, 'source api 数据 来源'],
          [t.cache, 'cache 缓存'],
          [t.about, 'about 关于']
        ].forEach(function (row) {
          if (!row[0]) { return; }
          add(row[0], t.tabSettings, function () { ctx.navigate('#/settings'); }, row[1]);
        });

        add(t.gameAquaName, t.productsTitle, function () { ctx.navigate('#/products?game=aqua'); }, 'aqua water rescue 水上 救援 游戏');
        add(t.gamePyroName, t.productsTitle, function () { ctx.navigate('#/products?game=pyro'); }, 'pyro forest patrol 森林 巡逻 游戏');

        ctx.districts.allCityGeo().forEach(function (c) {
          var name = i18n.placeName(c.name, l);
          var prov = i18n.placeName(c.province, l);
          add(name, prov, function () { ctx.selectCity(c); }, c.name + ' ' + c.province + ' city 城市');
        });

        i18n.firstaid(l).forEach(function(a){add(a.name,t.firstAid,function(){ctx.navigate('#/tools?section=first-aid&topic='+encodeURIComponent(a.id));},JSON.stringify(a));});
        i18n.materials(l).forEach(function(name){add(name,t.materialList,function(){ctx.navigate('#/tools?section=checklist');},name);});
        i18n.phones(l).forEach(function(phone){add(phone.name,t.emergencyPhone,function(){ctx.navigate('#/tools?section=contacts');},JSON.stringify(phone));});
        document.querySelectorAll('#view h1,#view h2,#view h3,#view summary').forEach(function(node){
          if (node.closest('.source-guide')) return;
          var label=node.textContent.trim();
          if(!label)return;
          var container=node.closest('article,details,section')||node.parentElement;
          add(label,document.title,function(){if(node.isConnected){var details=node.closest('details');if(details)details.open=true;node.scrollIntoView({block:'center',behavior:'smooth'});}},container.textContent);
        });
        return out;
      }

      function renderList() {
        var q = fold(input.value);
        var tokens = q ? q.split(/\s+/) : [];
        var pool = includeHistory && historyEntries.length ? entries.concat(historyEntries) : entries;
        filtered = q
          ? pool.filter(function (e) {
              return tokens.every(function (tk) { return e.kw.indexOf(tk) >= 0; });
            })
          : pool.slice(0, 8);
        if (q) {
          var escaped=q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
          var whole=new RegExp('(^|[^\\p{L}\\p{N}])'+escaped+'($|[^\\p{L}\\p{N}])','u');
          filtered.forEach(function(e){var name=e.labelKey||fold(e.label);e.score=name===q?0:name.startsWith(q)?1:whole.test(e.kw)?2:name.includes(q)?3:4;});
          filtered.sort(function(a,b){return a.score-b.score;});
        }
        overlay.querySelector('.search-status').textContent = (window.NDLocale.phrase('匹配结果：','Matches: ',ctx.lang())) + filtered.length + (loading ? (window.NDLocale.phrase(' · 正在加载全站内容…',' · Loading site content…',ctx.lang())) : '');
        if (q && !filtered.length) {
          listEl.innerHTML = '<div class="search-empty">' + esc(loading ? (window.NDLocale.phrase('正在搜索全站内容…','Searching site content…',ctx.lang())) : ctx.web('searchEmpty')) + '</div>';
          return;
        }
        filtered = filtered.slice(0, 40);
        active = Math.max(0, Math.min(active, filtered.length - 1));
        listEl.innerHTML = filtered.map(function (e, i) {
          return '<button type="button" class="search-item' + (i === active ? ' active' : '') + '" data-i="' + i + '">' +
            '<span class="search-item-label">' + esc(e.label) + '</span>' +
            '<span class="search-item-sub">' + esc(e.sub) + '</span>' +
            '</button>';
        }).join('');
        Array.prototype.forEach.call(listEl.querySelectorAll('.search-item'), function (btn) {
          btn.addEventListener('click', function () {
            choose(parseInt(btn.getAttribute('data-i'), 10));
          });
        });
      }

      function choose(i) {
        var entry = filtered[i];
        if (!entry) { return; }
        close();
        entry.run();
      }

      function onKey(e) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          active = Math.min(active + 1, filtered.length - 1);
          renderList();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          active = Math.max(active - 1, 0);
          renderList();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (inputTimer) { clearTimeout(inputTimer); inputTimer = null; renderList(); }
          choose(active);
        }
      }

      var loading = false, session = 0, historyAdded = false;
      function ingest(documents, target) {
        if(!overlay)return;
        var dest = target || entries;
        documents.forEach(function(doc){
          if(!doc.label || !/^(?:#\/|\.?\/?[\w-]+\.html)/.test(doc.href||''))return;
          dest.push({label:doc.category==='Countries & regions'?window.NDLocale.country(new URLSearchParams((doc.href.split('?')[1]||'')).get('iso'),doc.label,ctx.lang()):doc.label,labelKey:fold(doc.label),sub:window.NDLocale.text(doc.category||'Site content',ctx.lang()),kw:fold([doc.label,doc.category,doc.keywords].join(' ')),run:function(){if(doc.href.startsWith('#/'))ctx.navigate(doc.href);else location.assign(doc.href);}});
        });
        renderList();
      }
      function loadHistory(token) {
        if(!overlay || !includeHistory || historyAdded || !catalog || !catalog.shards)return;
        historyAdded=true;loading=true;renderList();
        var request=historyCatalog ? Promise.resolve(historyCatalog) : Promise.all(catalog.shards.map(function(url){return fetch(url,{cache:'no-cache'}).then(function(r){if(!r.ok)throw Error(r.status);return r.json();});})).then(function(data){historyCatalog=[].concat.apply([],data.map(function(d){return d.documents;}));return historyCatalog;});
        request.then(function(docs){if(token!==session||!overlay)return;loading=false;ingest(docs, historyEntries);}).catch(function(){if(token!==session||!overlay)return;loading=false;historyAdded=false;renderList();overlay.querySelector('.search-status').textContent=window.NDLocale.phrase('历史内容暂不可用；显示其他匹配。','History is unavailable; showing other matches.',ctx.lang());});
      }
      function loadContent(token) {
        loading=true;renderList();
        var request=catalog && Date.now()-catalogAt<60000 ? Promise.resolve(catalog) : fetch('public-data/search-index.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw Error(r.status);return r.json();}).then(function(data){catalog=data;historyCatalog=null;catalogAt=Date.now();return catalog;});
        request.then(function(docs){if(token!==session||!overlay)return;loading=false;ingest(docs.documents, entries);if(includeHistory)loadHistory(token);}).catch(function(){if(token!==session||!overlay)return;loading=false;renderList();overlay.querySelector('.search-status').textContent=window.NDLocale.phrase('部分搜索内容暂不可用，请稍后重试。','Some searchable content is unavailable. Please retry shortly.',ctx.lang());});
        providers.forEach(function(provider){Promise.resolve().then(provider).then(function(docs){if(token===session)ingest(docs, entries);}).catch(function(){});});
      }
      var stopSizing;
      function open() {
        if (overlay) {
          input.focus();
          return;
        }
        opener = document.activeElement;
        entries = buildIndex();entries.forEach(function(e){e.kw=fold(e.kw);e.labelKey=fold(e.label);});
        historyEntries = [];
        includeHistory = false;
        var token=++session;historyAdded=false;
        active = 0;
        overlay = document.createElement('div');
        overlay.className = 'search-overlay';
        overlay.innerHTML =
          '<div class="search-dialog" role="dialog" aria-modal="true" aria-label="' + esc(ctx.web('searchTitle')) + '">' +
            '<div class="search-bar">' + ctx.SVG.iSearch +
              '<input class="search-input" id="ndSearchInput" type="search" aria-label="' + esc(ctx.web('searchTitle')) + '" autocomplete="off" spellcheck="false" placeholder="' + esc(ctx.web('searchPlaceholder')) + '">' +
              '<button type="button" class="search-close" aria-label="' + esc(ctx.T().close) + '">×</button>' +
            '</div>' +
            '<div class="search-options"><label class="search-history-toggle"><input type="checkbox" id="ndSearchHistoryToggle"><span>' + esc(window.NDLocale.phrase('包含历史档案', 'Include historical archives', ctx.lang())) + '</span></label></div>' +
            '<div class="search-status" role="status"></div>' +
            '<div class="search-list" id="ndSearchList"></div>' +
          '</div>';
        document.body.appendChild(overlay);
        input = overlay.querySelector('#ndSearchInput');
        listEl = overlay.querySelector('#ndSearchList');
        var historyToggle = overlay.querySelector('#ndSearchHistoryToggle');
        var closeButton = overlay.querySelector('.search-close');
        closeButton.addEventListener('click', close);
        overlay.addEventListener('click', function (e) {
          if (e.target === overlay) { close(); }
        });
        historyToggle.addEventListener('change', function () {
          includeHistory = historyToggle.checked;
          active = 0;
          renderList();
          if (includeHistory) loadHistory(token);
        });
        input.addEventListener('input', function () {
          active = 0;
          clearTimeout(inputTimer);
          inputTimer = setTimeout(function () {
            inputTimer = null;
            renderList();
            if (includeHistory) loadHistory(token);
          }, 150);
        });
        overlay.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') { e.preventDefault(); close(); return; }
          if (e.key === 'Tab') {
            var focusables = Array.prototype.filter.call(
              overlay.querySelectorAll('input:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'),
              function (el) { return el.getClientRects().length > 0; }
            );
            var first = focusables[0] || input;
            var last = focusables[focusables.length - 1] || historyToggle || closeButton;
            if (e.shiftKey && (e.target === first || e.target === overlay)) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && (e.target === last || e.target === overlay)) { e.preventDefault(); first.focus(); }
          }
        });
        input.addEventListener('keydown', onKey);
        renderList();
        loadContent(token);
        input.focus();
        var viewport = window.visualViewport;
        if (viewport) {
          function sizeSearch() {
            if (!overlay) return;
            overlay.style.setProperty('--search-height', viewport.height + 'px');
            overlay.style.setProperty('--search-width', viewport.width + 'px');
            overlay.style.setProperty('--search-top', viewport.offsetTop + 'px');
            overlay.style.setProperty('--search-left', viewport.offsetLeft + 'px');
            overlay.classList.toggle('is-compact', viewport.width < 240 || viewport.height < 220);
          }
          viewport.addEventListener('resize', sizeSearch);
          viewport.addEventListener('scroll', sizeSearch);
          stopSizing = function () {
            viewport.removeEventListener('resize', sizeSearch);
            viewport.removeEventListener('scroll', sizeSearch);
          };
          sizeSearch();
        }
      }

      function close() {
        session++; loading=false;
        clearTimeout(inputTimer);
        inputTimer = null;
        if (stopSizing) stopSizing();
        stopSizing = null;
        if (overlay && overlay.parentNode) { overlay.parentNode.removeChild(overlay); }
        overlay = null;
        if (opener && opener.isConnected) { opener.focus({ preventScroll: true }); }
        opener = null;
        input = null;
        listEl = null;
        entries = [];
        historyEntries = [];
        filtered = [];
        active = 0;
        includeHistory = false;
      }

      window.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
          e.preventDefault();
          if (!document.body.classList.contains('playing-game') && !document.getElementById('navDrawer')?.open) open();
        }
      });

      return { open: open, close: close, isOpen: function () { return !!overlay; } };
    }
  };
})();
