// Browser host for the WeChat mini-game build.
// GameGlobal is a separate object, the same role it has inside WeChat, so the
// adapter can install wwDocument / storage / offscreen WebGL without replacing
// the page's document, location, or addEventListener.
// adapter.js, wxfiles.js, and ww-bundle.js are the mini-game files. The bundle
// was written for require(), where `var window = GameGlobal` is function-scoped.
// new Function gives that same scope in a browser. Loading it as a plain script
// would assign those names on the real window.
(function () {
  var pageWindow = window;
  var NativeImage = pageWindow.Image;
  var NativeAudio = pageWindow.AudioContext || pageWindow.webkitAudioContext;
  var nativeFetch = pageWindow.fetch.bind(pageWindow);
  var nativeStorage = pageWindow.localStorage;
  var nativeRAF = pageWindow.requestAnimationFrame.bind(pageWindow);
  var nativeCAF = pageWindow.cancelAnimationFrame.bind(pageWindow);

  var GameGlobal = pageWindow.GameGlobal = {};
  var canvas = document.getElementById('game');

  function showBootError(err) {
    var text = String(err && err.stack || err);
    pageWindow.__wwBootError = text;
    try { console.error(err); } catch (e) {}
    try {
      var ctx = canvas.getContext('2d');
      var lines = text.split('\n').slice(0, 18);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#3a1d1d';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i].slice(0, 90), 12, 16 + i * 22);
    } catch (e2) {}
  }

  function sys() {
    // Viewport size, not the canvas bitmap. The page letterboxes the 750×1334
    // layout; measuring the canvas here would shrink it again on every resize.
    var w = pageWindow.innerWidth || document.documentElement.clientWidth || 375;
    var h = pageWindow.innerHeight || document.documentElement.clientHeight || 667;
    if (!(w > 0)) w = 375;
    if (!(h > 0)) h = 667;
    return {
      windowWidth: w,
      windowHeight: h,
      screenWidth: (pageWindow.screen && pageWindow.screen.width) || w,
      screenHeight: (pageWindow.screen && pageWindow.screen.height) || h,
      pixelRatio: pageWindow.devicePixelRatio || 1,
      platform: 'web',
      language: (navigator.language || 'zh-CN').replace('-', '_'),
      brand: 'browser',
      model: 'desktop',
      system: navigator.platform || 'web',
      SDKVersion: '3.7.1',
      version: 'web',
      statusBarHeight: 0,
      safeArea: { left: 0, top: 0, right: w, bottom: h, width: w, height: h },
    };
  }

  function done(opts, res) {
    if (opts && typeof opts.success === 'function') opts.success(res);
    if (opts && typeof opts.complete === 'function') opts.complete(res);
    return Promise.resolve(res);
  }
  function failed(name) {
    return function (opts) {
      var err = { errMsg: name + ':fail browser stub' };
      if (opts && typeof opts.fail === 'function') opts.fail(err);
      if (opts && typeof opts.complete === 'function') opts.complete(err);
      return Promise.resolve(err);
    };
  }

  var touchStart = [], touchMove = [], touchEnd = [], touchCancel = [];
  var resizeCbs = [], hideCbs = [], showCbs = [];
  function onList(list) { return function (cb) { if (typeof cb === 'function') list.push(cb); }; }
  function fire(list, ev) { for (var i = 0; i < list.length; i++) { try { list[i](ev); } catch (err) { console.error(err); } } }

  function cloudDoc() {
    return {
      get: function () { return Promise.resolve({ data: {} }); },
      update: function () { return Promise.resolve({ stats: { updated: 0 } }); },
      set: function () { return Promise.resolve({}); },
      remove: function () { return Promise.resolve({ stats: { removed: 0 } }); },
    };
  }
  function cloudQuery() {
    var q = {
      where: function () { return q; },
      orderBy: function () { return q; },
      limit: function () { return q; },
      skip: function () { return q; },
      field: function () { return q; },
      doc: function () { return cloudDoc(); },
      get: function () { return Promise.resolve({ data: [] }); },
      add: function () { return Promise.resolve({ _id: 'local' }); },
      count: function () { return Promise.resolve({ total: 0 }); },
      watch: function () { return { close: function () {} }; },
    };
    return q;
  }

  var CLOUD_KEY = 'ww_wx_cloud';
  function readCloud() {
    try { return JSON.parse(nativeStorage.getItem(CLOUD_KEY) || '{}'); } catch (e) { return {}; }
  }

  var wx = pageWindow.wx = {
    env: { USER_DATA_PATH: 'local' },
    getSystemInfoSync: sys,
    getSystemInfo: function (opts) { return done(opts, sys()); },
    getWindowInfo: sys,
    getDeviceInfo: function () { return { brand: 'browser', model: 'desktop', system: navigator.platform || 'web', platform: 'web' }; },
    getAppBaseInfo: function () { return { SDKVersion: '3.7.1', language: navigator.language || 'zh_CN', version: 'web' }; },
    createCanvas: function () { return canvas; },
    createOffscreenCanvas: function (a, b) {
      var c = document.createElement('canvas');
      var w = 1, h = 1;
      if (typeof a === 'number') { w = a; h = b || 1; }
      else if (a && typeof a === 'object') { w = a.width || 1; h = a.height || 1; }
      c.width = Math.max(1, Math.round(w));
      c.height = Math.max(1, Math.round(h));
      return c;
    },
    createImage: function () { return new NativeImage(); },
    createWebAudioContext: function () {
      if (!NativeAudio) throw new Error('AudioContext missing');
      return new NativeAudio();
    },
    getStorageSync: function (k) {
      try {
        var v = nativeStorage.getItem(String(k));
        return v == null ? '' : v;
      } catch (e) { return ''; }
    },
    setStorageSync: function (k, v) { nativeStorage.setItem(String(k), String(v)); },
    removeStorageSync: function (k) { nativeStorage.removeItem(String(k)); },
    clearStorageSync: function () { nativeStorage.clear(); },
    getStorageInfoSync: function () {
      var keys = [];
      try { for (var i = 0; i < nativeStorage.length; i++) keys.push(nativeStorage.key(i)); } catch (e) {}
      return { keys: keys, currentSize: 0, limitSize: 10240 };
    },
    getFileSystemManager: function () {
      return {
        readFile: function (opts) {
          var path = String(opts && opts.filePath || '');
          nativeFetch(path).then(function (r) {
            if (!r.ok) throw new Error(path + ' ' + r.status);
            return r.arrayBuffer();
          }).then(function (buf) {
            done(opts, { data: buf });
          }).catch(function (err) {
            var res = { errMsg: 'readFile:fail ' + err };
            if (opts && opts.fail) opts.fail(res);
            if (opts && opts.complete) opts.complete(res);
          });
        },
      };
    },
    base64ToArrayBuffer: function (b64) {
      var bin = pageWindow.atob(b64), u = new Uint8Array(bin.length), i;
      for (i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return u.buffer;
    },
    arrayBufferToBase64: function (buf) {
      var u = new Uint8Array(buf), s = '', i, n = 0x8000;
      for (i = 0; i < u.length; i += n) s += String.fromCharCode.apply(null, u.subarray(i, i + n));
      return pageWindow.btoa(s);
    },
    onTouchStart: onList(touchStart),
    onTouchMove: onList(touchMove),
    onTouchEnd: onList(touchEnd),
    onTouchCancel: onList(touchCancel),
    offTouchStart: function () {},
    offTouchMove: function () {},
    offTouchEnd: function () {},
    offTouchCancel: function () {},
    onWindowResize: onList(resizeCbs),
    offWindowResize: function () {},
    onHide: onList(hideCbs),
    onShow: onList(showCbs),
    offHide: function () {},
    offShow: function () {},
    onError: function () {},
    onUnhandledRejection: function () {},
    vibrateShort: function (opts) {
      try { if (navigator.vibrate) navigator.vibrate(opts && opts.type === 'heavy' ? 30 : 15); } catch (e) {}
      return done(opts, { errMsg: 'vibrateShort:ok' });
    },
    vibrateLong: function (opts) {
      try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) {}
      return done(opts, { errMsg: 'vibrateLong:ok' });
    },
    showToast: function (opts) { return done(opts, { errMsg: 'showToast:ok' }); },
    hideToast: function (opts) { return done(opts, { errMsg: 'hideToast:ok' }); },
    showModal: function (opts) { return done(opts, { confirm: true, cancel: false, errMsg: 'showModal:ok' }); },
    showActionSheet: function (opts) { return done(opts, { tapIndex: 0, errMsg: 'showActionSheet:ok' }); },
    showLoading: function (opts) { return done(opts, {}); },
    hideLoading: function (opts) { return done(opts, {}); },
    showShareMenu: function (opts) { return done(opts, { errMsg: 'showShareMenu:ok' }); },
    hideShareMenu: function (opts) { return done(opts, {}); },
    shareAppMessage: function (opts) { return done(opts, { errMsg: 'shareAppMessage:ok' }); },
    shareTimeline: function (opts) { return done(opts, { errMsg: 'shareTimeline:ok' }); },
    onShareAppMessage: function () {},
    onShareTimeline: function () {},
    offShareAppMessage: function () {},
    offShareTimeline: function () {},
    updateShareMenu: function (opts) { return done(opts, {}); },
    login: function (opts) { return done(opts, { code: '', anonymous: true, errMsg: 'login:ok' }); },
    checkSession: function (opts) { return done(opts, { errMsg: 'checkSession:ok' }); },
    getUserInfo: function (opts) { return done(opts, { userInfo: { nickName: '玩家', avatarUrl: '' }, errMsg: 'getUserInfo:ok' }); },
    getUserProfile: function (opts) { return done(opts, { userInfo: { nickName: '玩家', avatarUrl: '' }, errMsg: 'getUserProfile:ok' }); },
    getSetting: function (opts) { return done(opts, { authSetting: {}, errMsg: 'getSetting:ok' }); },
    authorize: function (opts) { return done(opts, { errMsg: 'authorize:ok' }); },
    request: failed('request'),
    downloadFile: failed('downloadFile'),
    uploadFile: failed('uploadFile'),
    connectSocket: failed('connectSocket'),
    setUserCloudStorage: function (opts) {
      try {
        var cur = readCloud();
        var list = (opts && opts.KVDataList) || [];
        for (var i = 0; i < list.length; i++) cur[list[i].key] = list[i].value;
        nativeStorage.setItem(CLOUD_KEY, JSON.stringify(cur));
      } catch (e) {}
      return done(opts, { errMsg: 'setUserCloudStorage:ok' });
    },
    getUserCloudStorage: function (opts) {
      var data = [], cur = readCloud(), k;
      for (k in cur) if (Object.prototype.hasOwnProperty.call(cur, k)) data.push({ key: k, value: String(cur[k]) });
      return done(opts, { KVDataList: data, errMsg: 'getUserCloudStorage:ok' });
    },
    getFriendCloudStorage: function (opts) { return done(opts, { data: [], errMsg: 'getFriendCloudStorage:ok' }); },
    removeUserCloudStorage: function (opts) { return done(opts, { errMsg: 'removeUserCloudStorage:ok' }); },
    getOpenDataContext: function () { return { canvas: canvas, postMessage: function () {} }; },
    cloud: {
      init: function (opts) { return done(opts, { errMsg: 'cloud.init:ok' }); },
      callFunction: function (opts) { return done(opts, { result: {}, errMsg: 'cloud.callFunction:ok' }); },
      database: function () { return { collection: function () { return cloudQuery(); }, command: {}, Geo: {}, serverDate: function () { return new Date(); } }; },
      uploadFile: function (opts) { return done(opts, { fileID: '', errMsg: 'cloud.uploadFile:ok' }); },
      downloadFile: function (opts) { return done(opts, { tempFilePath: '', errMsg: 'cloud.downloadFile:ok' }); },
      getTempFileURL: function (opts) { return done(opts, { fileList: [], errMsg: 'cloud.getTempFileURL:ok' }); },
      deleteFile: function (opts) { return done(opts, { fileList: [], errMsg: 'cloud.deleteFile:ok' }); },
      CloudID: function (id) { return id; },
    },
    canIUse: function () { return false; },
    reportEvent: function () {},
    getLaunchOptionsSync: function () { return { query: {}, scene: 1001, path: '' }; },
    getEnterOptionsSync: function () { return { query: {}, scene: 1001, path: '' }; },
    setKeepScreenOn: function (opts) { return done(opts, {}); },
    getMenuButtonBoundingClientRect: function () {
      var s = sys();
      return { width: 88, height: 32, top: 8, right: s.windowWidth - 8, bottom: 40, left: s.windowWidth - 96 };
    },
  };
  pageWindow.wx.cloud.DYNAMIC_CURRENT_ENV = 'web';

  function forward(type, e) {
    if (typeof GameGlobal.__wwEmit !== 'function') return;
    var ev = {
      type: type,
      clientX: e.clientX,
      clientY: e.clientY,
      pageX: e.pageX,
      pageY: e.pageY,
      button: e.button || 0,
      pointerId: e.pointerId,
      identifier: e.identifier || 0,
      code: e.code,
      key: e.key,
      repeat: !!e.repeat,
      cancelable: true,
      timeStamp: e.timeStamp || Date.now(),
      target: e.target,
      preventDefault: function () { try { if (e.cancelable) e.preventDefault(); } catch (err) {} },
      stopPropagation: function () { try { e.stopPropagation(); } catch (err) {} },
      changedTouches: e.changedTouches,
      touches: e.touches,
    };
    GameGlobal.__wwEmit(type, ev);
  }
  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mouseup',
    'touchstart', 'touchmove', 'touchend', 'touchcancel', 'keydown', 'keyup',
    'dblclick', 'contextmenu', 'selectstart', 'gesturestart', 'gesturechange', 'gestureend'
  ].forEach(function (type) {
    pageWindow.addEventListener(type, function (e) { forward(type, e); }, { capture: true, passive: false });
  });
  pageWindow.addEventListener('resize', function () { fire(resizeCbs, { size: sys() }); });
  pageWindow.addEventListener('orientationchange', function () { fire(resizeCbs, { size: sys() }); });
  document.addEventListener('visibilitychange', function () {
    fire(document.hidden ? hideCbs : showCbs, {});
  });

  function runScoped(code, url) {
    var fn = new pageWindow.Function(code + '\n//# sourceURL=' + url);
    return fn.call(GameGlobal);
  }
  function loadText(url) {
    return nativeFetch(url).then(function (r) {
      if (!r.ok) throw new Error('load ' + url + ' HTTP ' + r.status);
      return r.text();
    });
  }

  // Keep a reference so a later minifier pass cannot drop the captured raf names
  // if a host without requestAnimationFrame ever shows up. The adapter reads the
  // real functions itself when it installs GameGlobal.requestAnimationFrame.
  GameGlobal.__nativeRAF = nativeRAF;
  GameGlobal.__nativeCAF = nativeCAF;

  loadText('js/adapter.js').then(function (code) {
    runScoped(code, 'js/adapter.js');
    if (!GameGlobal.location) GameGlobal.location = {};
    // Home screen first, so the start-screen pond is what opens. ?intro=1 still runs the attract demo.
    var search = pageWindow.location.search || '';
    if (search.indexOf('intro=1') < 0 && search.indexOf('nointro') < 0) search += (search ? '&' : '?') + 'nointro=1';
    GameGlobal.location.search = search;
    GameGlobal.location.href = pageWindow.location.href || '';
    GameGlobal.location.hash = pageWindow.location.hash || '';
    GameGlobal.PointerEvent = pageWindow.PointerEvent;
    if (pageWindow.visualViewport) GameGlobal.visualViewport = pageWindow.visualViewport;
    return loadText('js/wxfiles.js');
  }).then(function (code) {
    runScoped(code, 'js/wxfiles.js');
    // Desktop page: letterboxed layout and the normal rAF clock. The mini-game
    // flag also arms a watchdog that calls the frame with Date.now(), which
    // fights performance.now() and sends the camera punch to infinity.
    // Packaged image paths still win over the Cocos-era ASSET_SRC urls.
    GameGlobal.WW.MINIGAME = false;
    GameGlobal.WW.INLINE = GameGlobal.WW.WX_FILES;
    return loadText('js/ww-bundle.js');
  }).then(function (code) {
    runScoped(code, 'js/ww-bundle.js');
    pageWindow.WW = GameGlobal.WW;
  }).catch(showBootError);
})();
