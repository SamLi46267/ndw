/* ================================================================
 * shim.js —— 浏览器环境适配层
 * 把小程序 wx.* API 映射为浏览器能力，使移植过来的 utils 逻辑层
 * （config/data/cities/i18n/risk/api）无需改动即可运行：
 *   wx.request          → fetch（华风接口已开放 CORS，可直连）
 *   wx.*StorageSync     → localStorage（JSON 序列化，语义对齐小程序）
 *   wx.getStorageInfoSync → 遍历 localStorage
 *   wx.makePhoneCall    → tel: 链接
 *   wx.showModal/showToast → 由 app.js 注册的 DOM 实现
 * ================================================================ */
(function () {
  // Older Safari and embedded browsers have AbortController without these static helpers.
  if (window.AbortSignal && window.AbortController) {
    if (!AbortSignal.timeout) {
      AbortSignal.timeout = function (ms) {
        var controller = new AbortController();
        setTimeout(function () { controller.abort(); }, ms);
        return controller.signal;
      };
    }
    if (!AbortSignal.any) {
      AbortSignal.any = function (signals) {
        var controller = new AbortController();
        var sources = Array.from(signals);
        function abort(event) {
          sources.forEach(function (signal) { signal.removeEventListener('abort', abort); });
          controller.abort(event.target.reason);
        }
        var stopped = sources.find(function (signal) { return signal.aborted; });
        if (stopped) controller.abort(stopped.reason);
        else sources.forEach(function (signal) { signal.addEventListener('abort', abort); });
        return controller.signal;
      };
    }
  }
  if (!Object.hasOwn) {
    Object.defineProperty(Object, 'hasOwn', {
      configurable: true, writable: true,
      value: function (object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
    });
  }

  var modules = {};
  window.__modules = modules;

  // 简易 CommonJS：require('./config') / require('../../utils/i18n') 都按文件名解析
  window.__require = function (name) {
    var key = String(name).split('/').pop().replace(/\.js$/, '');
    return modules[key];
  };

  /* ---------- 存储 ---------- */
  var sessionStorageFallback = Object.create(null);

  function getStorageSync(key) {
    try {
      var raw = Object.hasOwn(sessionStorageFallback, key) ? sessionStorageFallback[key] : localStorage.getItem(key);
      if (raw === null || raw === undefined) {
        return ''; // 与小程序一致：取不到返回空字符串
      }
      return JSON.parse(raw);
    } catch (e) {
      return '';
    }
  }

  function setStorageSync(key, value) {
    var raw;
    try {
      raw = JSON.stringify(value);
      localStorage.setItem(key, raw);
      delete sessionStorageFallback[key];
    } catch (e) {
      if (raw !== undefined) sessionStorageFallback[key] = raw;
    }
  }

  function removeStorageSync(key) {
    try {
      localStorage.removeItem(key);
      delete sessionStorageFallback[key];
    } catch (e) {
      sessionStorageFallback[key] = null;
    }
  }

  function getStorageInfoSync() {
    var keys = [];
    try {
      keys = Object.keys(localStorage);
    } catch (e) {
      keys = [];
    }
    var visible = new Set(keys);
    Object.keys(sessionStorageFallback).forEach(function (key) {
      if (sessionStorageFallback[key] === null) visible.delete(key);
      else visible.add(key);
    });
    return { keys: Array.from(visible), currentSize: 0, limitSize: 0 };
  }

  /* ---------- 网络 ---------- */

  function bumpRequestCount() {
    try {
      var n = parseInt(localStorage.getItem('request_count'), 10);
      localStorage.setItem('request_count', String(isNaN(n) ? 1 : n + 1));
    } catch (e) { /* 忽略 */ }
  }

  function request(opt) {
    bumpRequestCount();
    fetch(opt.url, {
      method: opt.method || 'GET',
      headers: opt.header || { Accept: 'application/json' }
    })
      .then(function (res) {
        // 只要服务器有响应就走 success（含 4xx/5xx），与小程序 wx.request 语义一致；
        // 网络层错误（断网、CORS、超时）才走 fail
        return res.text().then(function (txt) {
          var data = null;
          try {
            data = txt ? JSON.parse(txt) : null;
          } catch (e) {
            data = txt;
          }
          return { statusCode: res.status, data: data };
        });
      })
      .then(function (r) {
        if (opt.success) { opt.success(r); }
        if (opt.complete) { opt.complete(r); }
      })
      .catch(function () {
        var err = { errMsg: 'request:fail' };
        if (opt.fail) { opt.fail(err); }
        if (opt.complete) { opt.complete(err); }
      });
  }

  /* ---------- UI（具体 DOM 实现由 app.js 注册到 window.__ui） ---------- */

  window.wx = {
    getStorageSync: getStorageSync,
    setStorageSync: setStorageSync,
    removeStorageSync: removeStorageSync,
    getStorageInfoSync: getStorageInfoSync,
    request: request,
    showModal: function (o) { if (window.__ui) { window.__ui.showModal(o); } },
    showToast: function (o) { if (window.__ui) { window.__ui.showToast(o); } },
    setNavigationBarTitle: function () { /* 网页无导航栏，忽略 */ },
    stopPullDownRefresh: function () { /* 网页无下拉刷新，忽略 */ },
    makePhoneCall: function (o) {
      if (o && o.phoneNumber) {
        window.location.href = 'tel:' + o.phoneNumber;
      }
    }
  };
})();
