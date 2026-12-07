// WeChat mini-game host for the shared WW scripts.
// Gives them a screen canvas, offscreen canvases, storage, images, WebAudio, touch and show/hide.
var g = (typeof GameGlobal !== 'undefined') ? GameGlobal : globalThis;

function readSys() {
  var s = wx.getSystemInfoSync();
  return {
    w: s.windowWidth || s.screenWidth || 375,
    h: s.windowHeight || s.screenHeight || 667,
    dpr: s.pixelRatio || 2,
    sw: s.screenWidth || s.windowWidth || 375,
    sh: s.screenHeight || s.windowHeight || 667,
  };
}
var metrics = readSys();

function ensureStyle(c) {
  try { if (!c.style) c.style = {}; }
  catch (e) { try { Object.defineProperty(c, 'style', { value: {}, configurable: true, writable: true }); } catch (e2) {} }
  return c;
}

var screen = wx.createCanvas();
ensureStyle(screen);
g.canvas = screen;
screen.width = Math.max(1, Math.round(metrics.w * Math.min(metrics.dpr, 2)));
screen.height = Math.max(1, Math.round(metrics.h * Math.min(metrics.dpr, 2)));
// iOS replaces the on-screen buffer if getContext('2d') is called again. Keep the first one.
var screenCtx = null;
var rawGetContext = screen.getContext && screen.getContext.bind(screen);
screen.getContext = function (kind) {
  if (kind && kind !== '2d') return rawGetContext ? rawGetContext(kind) : null;
  if (!screenCtx && rawGetContext) screenCtx = rawGetContext('2d');
  return screenCtx;
};
if (!screen.getBoundingClientRect) {
  screen.getBoundingClientRect = function () {
    return { left: 0, top: 0, width: metrics.w, height: metrics.h, right: metrics.w, bottom: metrics.h };
  };
}

function paintLoading(text) {
  try {
    var ctx = screen.getContext('2d');
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#8fcfc4';
    ctx.fillRect(0, 0, screen.width, screen.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text || '蛙蛙加载中…', screen.width / 2, screen.height / 2);
    ctx.restore();
  } catch (e) {}
}
paintLoading('蛙蛙加载中…');

function offscreen(w, h) {
  // A second wx.createCanvas() becomes the thing iOS shows, so the game keeps drawing
  // on the old canvas and the phone goes white after the first flash.
  var c = null;
  if (typeof wx.createOffscreenCanvas === 'function') {
    try { c = wx.createOffscreenCanvas({ type: '2d', width: Math.max(1, w || 1), height: Math.max(1, h || 1) }); } catch (e) {}
    if (!c) { try { c = wx.createOffscreenCanvas(Math.max(1, w || 1), Math.max(1, h || 1)); } catch (e2) {} }
  }
  if (!c || c === screen) return null;
  return ensureStyle(c);
}

function offscreenGL(w, h) {
  // WebGL stays off the on-screen canvas. iOS replaces the visible buffer if a second
  // wx.createCanvas() is created, so the 3D view is an offscreen target composited by drawImage.
  var c = null, width = Math.max(1, w || 1), height = Math.max(1, h || 1);
  if (typeof wx.createOffscreenCanvas === 'function') {
    try { c = wx.createOffscreenCanvas({ type: 'webgl', width: width, height: height }); } catch (e) {}
    if (!c) { try { c = wx.createOffscreenCanvas({ type: 'webgl2', width: width, height: height }); } catch (e2) {} }
    if (!c) { try { c = wx.createOffscreenCanvas(width, height); } catch (e3) {} }
  }
  if (!c || c === screen) return null;
  return ensureStyle(c);
}

var listeners = {};
function addEventListener(type, fn) { (listeners[type] || (listeners[type] = [])).push(fn); }
function removeEventListener(type, fn) {
  var a = listeners[type] || [], i = a.indexOf(fn);
  if (i >= 0) a.splice(i, 1);
}
function dispatch(type, event) {
  event.type = type;
  if (!event.preventDefault) event.preventDefault = function () {};
  if (!event.stopPropagation) event.stopPropagation = function () {};
  (listeners[type] || []).slice().forEach(function (fn) { try { fn(event); } catch (err) { console.error(err); } });
}
g.__wwEmit = dispatch;

var de = { clientWidth: metrics.w, clientHeight: metrics.h };
var ld = {
  _text: '蛙蛙加载中…',
  remove: function () {},
};
Object.defineProperty(ld, 'textContent', {
  get: function () { return ld._text; },
  set: function (v) { ld._text = v; paintLoading(v); },
});
var body = {
  style: {},
  _attr: {},
  setAttribute: function (k, v) { this._attr[k] = v; },
  getAttribute: function (k) { return this._attr[k]; },
};
// Named wwDocument on purpose. WeChat's host `document` cannot be shadowed with
// `var document`, and assigning GameGlobal.document does not replace it.
var wwDocument = {
  hidden: false,
  visibilityState: 'visible',
  documentElement: de,
  body: body,
  getElementById: function (id) {
    if (id === 'game') return screen;
    if (id === 'ld') return ld;
    return null;
  },
  createElement: function (tag) {
    if (tag === 'canvas') return offscreen(1, 1) || { width: 1, height: 1, style: {}, getContext: function () { return null; } };
    return { style: {} };
  },
  addEventListener: addEventListener,
  removeEventListener: removeEventListener,
};

function Storage() {}
Storage.prototype.getItem = function (k) {
  try {
    var v = wx.getStorageSync(String(k));
    if (v === undefined || v === null || v === '') return null;
    return typeof v === 'string' ? v : String(v);
  } catch (e) { return null; }
};
Storage.prototype.setItem = function (k, v) { try { wx.setStorageSync(String(k), String(v)); } catch (e) {} };
Storage.prototype.removeItem = function (k) { try { wx.removeStorageSync(String(k)); } catch (e) {} };
Storage.prototype.clear = function () { try { wx.clearStorageSync(); } catch (e) {} };

function Image() {
  // Leave src native. Redefining it breaks every image on iOS WeChat, while the Windows simulator still loads them.
  return wx.createImage();
}

function AudioContext() {
  if (typeof wx.createWebAudioContext !== 'function') throw new Error('wx.createWebAudioContext missing');
  return wx.createWebAudioContext();
}

function fetch(url) {
  return new Promise(function (resolve) {
    var path = String(url).replace(/^\.\//, '');
    var done = false;
    var ok = function (buf) { if (done) return; done = true; resolve({ ok: true, status: 200, arrayBuffer: function () { return Promise.resolve(buf); } }); };
    var bad = function () { if (done) return; done = true; resolve({ ok: false, status: 404, arrayBuffer: function () { return Promise.reject(new Error(path)); } }); };
    try {
      wx.getFileSystemManager().readFile({
        filePath: path,
        success: function (res) {
          var data = res.data;
          if (data && data.buffer && !(data instanceof ArrayBuffer)) data = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
          ok(data);
        },
        fail: bad,
      });
    } catch (e) { bad(); }
  });
}

function atobPoly(s) {
  var buf = wx.base64ToArrayBuffer(s), u = new Uint8Array(buf), out = '', i, n = 0x8000;
  for (i = 0; i < u.length; i += n) out += String.fromCharCode.apply(null, u.subarray(i, i + n));
  return out;
}
function URLSearchParamsPoly(q) {
  var map = {};
  String(q || '').replace(/^\?/, '').split('&').forEach(function (p) {
    if (!p) return;
    var i = p.indexOf('='), k = decodeURIComponent(i < 0 ? p : p.slice(0, i)), v = i < 0 ? '' : decodeURIComponent(p.slice(i + 1));
    map[k] = v;
  });
  this.get = function (k) { return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null; };
  this.has = function (k) { return Object.prototype.hasOwnProperty.call(map, k); };
}

function normTouch(t) {
  var x = t.clientX != null ? t.clientX : (t.x != null ? t.x : (t.pageX || 0));
  var y = t.clientY != null ? t.clientY : (t.y != null ? t.y : (t.pageY || 0));
  return { clientX: x, clientY: y, pageX: x, pageY: y, identifier: t.identifier || 0 };
}
function emitTouch(type, e) {
  var changed = (e.changedTouches || e.touches || []).map(normTouch);
  if (!changed.length) return;
  var touches = (e.touches || changed).map(normTouch);
  dispatch(type, { changedTouches: changed, touches: touches, cancelable: true, timeStamp: e.timeStamp || Date.now() });
}
wx.onTouchStart(function (e) { emitTouch('touchstart', e); });
wx.onTouchMove(function (e) { emitTouch('touchmove', e); });
wx.onTouchEnd(function (e) { emitTouch('touchend', e); });
wx.onTouchCancel(function (e) { emitTouch('touchcancel', e); });

function refresh() {
  metrics = readSys();
  de.clientWidth = metrics.w; de.clientHeight = metrics.h;
  g.innerWidth = metrics.w; g.innerHeight = metrics.h;
  g.devicePixelRatio = metrics.dpr;
  g.screen.width = metrics.sw; g.screen.height = metrics.sh;
}
if (typeof wx.onWindowResize === 'function') wx.onWindowResize(function () { refresh(); dispatch('resize', {}); dispatch('orientationchange', {}); });
if (typeof wx.onHide === 'function') wx.onHide(function () { wwDocument.hidden = true; wwDocument.visibilityState = 'hidden'; dispatch('visibilitychange', {}); });
if (typeof wx.onShow === 'function') wx.onShow(function () { wwDocument.hidden = false; wwDocument.visibilityState = 'visible'; refresh(); dispatch('visibilitychange', {}); dispatch('resize', {}); });

var raf = screen.requestAnimationFrame ? screen.requestAnimationFrame.bind(screen) : (typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame : function (fn) { return setTimeout(function () { fn(Date.now()); }, 16); });
var caf = screen.cancelAnimationFrame ? screen.cancelAnimationFrame.bind(screen) : (typeof cancelAnimationFrame !== 'undefined' ? cancelAnimationFrame : clearTimeout);

g.window = g;
g.self = g;
g.addEventListener = addEventListener;
g.removeEventListener = removeEventListener;
g.wwDocument = wwDocument;
g.wwOffscreen = offscreen;
g.wwOffscreenGL = offscreenGL;
g.wwLoading = ld;
try { g['document'] = wwDocument; } catch (e) {}
g.localStorage = new Storage();
g.Storage = Storage;
g.Image = Image;
g.AudioContext = AudioContext;
g.webkitAudioContext = AudioContext;
g.fetch = fetch;
g.atob = (typeof atob !== 'undefined') ? atob : atobPoly;
g.URLSearchParams = (typeof URLSearchParams !== 'undefined') ? URLSearchParams : URLSearchParamsPoly;
g.navigator = (typeof navigator !== 'undefined') ? navigator : { userAgent: 'WeChatMiniGame', vibrate: function () { return false; } };
if (!g.navigator.vibrate) g.navigator.vibrate = function () { return false; };
g.location = { search: '', href: '', hash: '' };
g.screen = { width: metrics.sw, height: metrics.sh };
g.performance = (typeof performance !== 'undefined' && performance.now) ? performance : { now: function () { return Date.now(); } };
g.requestAnimationFrame = raf;
g.cancelAnimationFrame = caf;
g.setTimeout = setTimeout;
g.clearTimeout = clearTimeout;
g.setInterval = setInterval;
g.clearInterval = clearInterval;
g.console = console;
g.wx = wx;
g.innerWidth = metrics.w;
g.innerHeight = metrics.h;
g.devicePixelRatio = metrics.dpr;
if (typeof DOMMatrix !== 'function') {
  function DOMMatrixPoly() { this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0; this.is2D = true; }
  DOMMatrixPoly.prototype.translate = function (x, y) {
    x = x || 0; y = y || 0;
    this.e += this.a * x + this.c * y; this.f += this.b * x + this.d * y;
    return this;
  };
  DOMMatrixPoly.prototype.scale = function (sx, sy) {
    if (sy == null) sy = sx; sx = sx == null ? 1 : sx;
    this.a *= sx; this.b *= sx; this.c *= sy; this.d *= sy;
    return this;
  };
  g.DOMMatrix = DOMMatrixPoly;
} else g.DOMMatrix = DOMMatrix;
g.WW = g.WW || {};
g.WW.MINIGAME = true;
refresh();
