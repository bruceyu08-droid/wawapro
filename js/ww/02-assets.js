WW.loadAssets = function (cb) {
  // Mini-game reads packaged files (WW.WX_FILES). The web build keeps the inlined data URLs.
  const src = (WW.MINIGAME && WW.WX_FILES) ? Object.assign({}, WW.ASSET_SRC, WW.WX_FILES) : Object.assign({}, WW.ASSET_SRC, WW.INLINE || {});
  const imgs = {}; let left = Object.keys(src).length;
  for (const k in src) {
    const im = new Image();
    const tot = left, done = () => { const el = document.getElementById('ld'); if (el) { if (left) el.textContent = '蛙蛙加载中… ' + Math.round(100 * (1 - left / tot)) + '%'; else el.remove(); } if (left === 0) { WW.imgs = imgs; cb(imgs); } };
    im.onload = () => { --left; done(); };
    im.onerror = () => { console.error('asset failed', k); --left; done(); };
    im.src = src[k]; imgs[k] = im;
  }
};

