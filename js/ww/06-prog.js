// v9 等级系统 — pure data + persistence (no drawing). Port: replace store() with wx.setStorageSync / cc.sys.localStorage.
// XP per run = score + CENTER_BONUS·centre hits + PB_BONUS (new best). Level table / unlocks / skins live in config.js.
WW.Prog = (function () {
  const X = () => WW.XP, L = () => WW.LEVELS, U = () => WW.UNLOCKS;
  let data = { xp: 0, skin: 'classic', runs: 0 };
  function load() { try { const j = JSON.parse(localStorage.getItem(X().STORE_KEY) || 'null'); if (j) data = Object.assign(data, j); } catch (e) {} }
  function save() { try { localStorage.setItem(X().STORE_KEY, JSON.stringify(data)); } catch (e) {} }
  function levelAt(xp) { const T = L(); let i = 0; while (i + 1 < T.length && xp >= T[i + 1][1]) i++; return T[i][0]; }
  function info(xp) {   // { lv, title, base, next, frac, max }
    const T = L(), lv = levelAt(xp), row = T[lv - 1], nx = T[lv];
    return { lv, title: row[2], base: row[1], next: nx ? nx[1] : row[1], frac: nx ? (xp - row[1]) / (nx[1] - row[1]) : 1, max: !nx, xp };
  }
  // everything that unlocks at exactly level lv → [{ type: 'pad'|'deco'|'skin', id, name }]
  function rewardsAt(lv) { const out = [], u = U(), N = WW.UNLOCK_NAMES;
    for (const k in u.pads) if (u.pads[k] === lv && lv > 1) out.push({ type: 'pad', id: k, name: N[k] + '平台' });
    for (const k in u.deco) if (u.deco[k] === lv) out.push({ type: 'deco', id: k, name: N[k] });
    for (const s of u.skins) if (s.lv === lv && lv > 1) out.push({ type: 'skin', id: s.id, name: s.name + '皮肤' });
    return out; }
  function own(s) { return s.by ? !!(WW.Meta && WW.Meta.owns(s)) : levelAt(data.xp) >= s.lv; }   // v13: coins / check-in / limited skins
  load();
  return {
    load, save, info, levelAt, rewardsAt,
    get xp() { return data.xp; }, get runs() { return data.runs; },
    level() { return levelAt(data.xp); },
    padUnlocked(kind, lv) { const n = U().pads[kind]; return n == null || (lv == null ? levelAt(data.xp) : lv) >= n; },
    decoUnlocked(id, lv) { const n = U().deco[id]; return n == null || (lv == null ? levelAt(data.xp) : lv) >= n; },
    skins() { return U().skins.map(s => Object.assign({ unlocked: own(s) }, s)); },
    addXP(n) { data.xp += Math.max(0, n | 0); save(); },
    get skin() { const s = U().skins.find(s => s.id === data.skin); return s && own(s) ? s.id : 'classic'; },
    equip(id) { const s = U().skins.find(s => s.id === id); if (!s || !own(s)) return false; data.skin = id; save(); return true; },
    setXP(xp) { data.xp = Math.max(0, xp | 0); save(); },       // debug (?xp=N)
    reset() { data = { xp: 0, skin: 'classic', runs: 0 }; save(); },
    // called once per finished run → result used by the result panel animation
    finishRun(score, perfects, newBest) {
      const X_ = X(), parts = { score, center: perfects * X_.CENTER_BONUS, best: newBest ? X_.PB_BONUS : 0 }, gain = parts.score + parts.center + parts.best;
      const xp0 = data.xp, lv0 = levelAt(xp0); data.xp += gain; data.runs++; save(); const lv1 = levelAt(data.xp);
      const ups = []; for (let l = lv0 + 1; l <= lv1; l++) ups.push({ lv: l, title: L()[l - 1][2], rewards: rewardsAt(l) });
      return { gain, parts, xp0, xp1: data.xp, lv0, lv1, ups };
    },
  };
})();
// Frog skins: hue-shift only the green body pixels of every frog frame (eyes / cream / dark lines untouched).
// Cocos port: bake these as separate SpriteFrames offline, or use a hue-shift material on the frog sprite.
WW.Skins = (function () {
  const cache = {};
  function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
    if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
  function hsl2rgb(h, s, l) { h = ((h % 360) + 360) % 360 / 360; if (!s) return [l * 255, l * 255, l * 255];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255]; }
  const BODY_HUE = 78;   // canonical olive body hue
  function tint(im, sk) {
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue; const [h, s, l] = rgb2hsl(a[i], a[i + 1], a[i + 2]);
      if (h < 56 || h > 170 || s < 0.12) continue;   // keep yellow eyes, cream, outlines
      const [r, gg, b] = hsl2rgb(h + (sk.hue - BODY_HUE), Math.min(1, s * sk.sat), Math.min(0.95, l * sk.light)); a[i] = r; a[i + 1] = gg; a[i + 2] = b; }
    g.putImageData(d, 0, 0); return c; }
  return {
    // returns the image to draw for frame `name` under skin `id` (lazy, cached)
    frame(imgs, name, id) { if (!id || id === 'classic') return imgs[name]; const key = name + '@' + id;
      if (!cache[key]) { const sk = WW.UNLOCKS.skins.find(s => s.id === id), im = imgs[name]; if (!sk || !im || !im.width) return im;
        try { cache[key] = tint(im, sk); } catch (e) { cache[key] = im; } } return cache[key]; },
  };
})();

