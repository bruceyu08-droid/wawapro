// Rendering only — reads state, never mutates game rules
WW.Render = function (ctx, imgs) {
  const C = WW.CONFIG, R = WW.RISE, K = WW.DECO;
  const frogW = C.FROG_W_RATIO * C.PAD_DIAM_REF;
  const D = C.FROG_FRAME_PX * frogW / C.FROG_ART_BBOX_W;   // drawn size of a 2048 frame canvas
  let caustic = null, waterPat = null, patsReady = false;
  function repeatPat(im) {
    if (!im || !(im.width > 0) || !(im.height > 0)) return null;
    try { return ctx.createPattern(im, 'repeat'); } catch (e) { return null; }
  }
  function S(st, x, y) {
    if (WW.World3D && WW.World3D.active) return WW.World3D.project(st, x, y, 0);
    return [x - st.cam.x + C.CAM_SX, y - st.cam.y + C.CAM_SY];
  }
  function padGeom(pd) { const A = WW.PAD_ART[pd.kind], im = imgs[A.img];
    const w = 2 * pd.r / (2 * A.rx), h = w * im.height / im.width; return { A, im, w, h }; }
  // rise-from-water keyframes → { silA, padA, scale, oy, sx, sy }
  function rise(st, pd) {
    const t = pd.age, idle = R.IDLE_AMP * Math.sin(st.time * 2 * Math.PI * R.IDLE_HZ + pd.id * 1.7);
    if (t < 0) return { silA: 0, padA: 0, scale: R.SIL_SCALE, oy: R.DEPTH, sx: 1, sy: 1 };
    if (t < R.SIL_END) { const u = t / R.SIL_END; return { silA: R.SIL_ALPHA * (1 - (1 - u) * (1 - u)), padA: 0, scale: R.SIL_SCALE, oy: R.DEPTH, sx: 1, sy: 1 }; }
    if (t < R.SURFACE) { const u = (t - R.SIL_END) / (R.SURFACE - R.SIL_END), e = 1 - (1 - u) * (1 - u);
      return { silA: R.SIL_ALPHA * (1 - e), padA: e, scale: R.SIL_SCALE + (1 - R.SIL_SCALE) * e, oy: R.DEPTH * (1 - e), sx: 1, sy: 1 }; }
    if (t < R.TOTAL) { const b = t - R.SURFACE, env = Math.exp(-R.BOB_DECAY * b), s = Math.sin(2 * Math.PI * b / R.BOB_PERIOD), fade = b / (R.TOTAL - R.SURFACE);
      return { silA: 0, padA: 1, scale: 1, oy: -R.BOB_AMP * env * s + idle * fade, sx: 1 + R.WOBBLE * env * s, sy: 1 - R.WOBBLE * env * s }; }
    return { silA: 0, padA: 1, scale: 1, oy: idle, sx: 1, sy: 1 };
  }
  function padDrop(st, pd) { return pd.sink + rise(st, pd).oy; }
  function drawSil(st, pd) {   // submerged silhouette (drawn in the underwater layer)
    const k = rise(st, pd); if (k.silA <= 0) return; const g = padGeom(pd), sil = imgs[g.A.img + '_sil'], [x, y0] = S(st, pd.x, pd.y), y = y0 + k.oy + (WW.Late && WW.Late.bob ? WW.Late.bob(pd) : 0);
    const pw = g.w * sil.width / g.im.width * k.scale, ph = g.h * sil.height / g.im.height * k.scale;
    const dx = x - pw / 2 + (0.5 - g.A.cx) * g.w * k.scale, dy = y - ph / 2 + (0.5 - g.A.cy) * g.h * k.scale;
    ctx.save(); ctx.globalAlpha = Math.min(0.78, k.silA * 1.45); ctx.drawImage(sil, dx, dy, pw, ph); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k.silA * 0.2; ctx.drawImage(sil, dx, dy, pw, ph); ctx.restore();
  }
  function drawPad(st, pd) {
    const k = rise(st, pd); if (k.padA <= 0) return;
    const g = padGeom(pd), [x0, y0] = S(st, pd.x, pd.y), x = x0 + (WW.Late ? WW.Late.sway(pd) : 0), y = y0 + k.oy;
    if (WW.Stage) WW.Stage.padBase(ctx, st, pd, x, y0 + pd.wy, k.scale);
    else { ctx.save(); ctx.globalAlpha = 0.18 * k.padA; ctx.fillStyle = '#1f5a50'; ctx.beginPath();
      ctx.ellipse(x + 6, y0 + pd.wy + 4, pd.vr * 1.02 * k.scale, pd.wry * 1.05 * k.scale, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    const sil = imgs[g.A.img + '_sil'];
    if (sil && sil.width && k.padA > 0.2) {   // submerged lip, so the pad has thickness in the water
      const sw = g.w * sil.width / g.im.width, sh = g.h * sil.height / g.im.height;
      ctx.save(); ctx.translate(x + 4, y + 9); ctx.scale(k.scale * k.sx * 1.04, k.scale * k.sy * 1.05); ctx.globalAlpha = 0.42 * k.padA;
      ctx.drawImage(sil, -sw / 2 + (0.5 - g.A.cx) * g.w, -sh / 2 + (0.5 - g.A.cy) * g.h + pd.sink, sw, sh); ctx.restore();
    }
    ctx.save(); ctx.translate(x, y); ctx.scale(k.scale * k.sx, k.scale * k.sy); ctx.globalAlpha = k.padA;
    const top = -g.A.cy * g.h, left = -g.A.cx * g.w; ctx.drawImage(g.im, left, top + pd.sink, g.w, g.h - pd.sink);
    if (k.padA < 1) {   // teal tint fading out as it surfaces
      const sil = imgs[g.A.img + '_sil'], sw = g.w * sil.width / g.im.width, sh = g.h * sil.height / g.im.height;
      ctx.globalAlpha = 0.55 * (1 - k.padA); ctx.drawImage(sil, -sw / 2 + (0.5 - g.A.cx) * g.w, -sh / 2 + (0.5 - g.A.cy) * g.h, sw, sh); }
    if (g.A.label) {   // swappable brand decal projected onto the top face
      const L = imgs[g.A.label.img]; ctx.globalAlpha = k.padA; ctx.translate(0, pd.sink * 0.9); ctx.scale(1, g.A.ry_k);
      if (pd.shape === 'diamond') { const sd = pd.r * g.A.label.size; ctx.drawImage(L, -sd / 2, -sd / 2, sd, sd); }   // upright decal inside the diamond (legible)
      else { const sd = 2 * pd.r * g.A.label.size; ctx.drawImage(L, -sd / 2, -sd / 2, sd, sd); } }
    ctx.restore();
    if (WW.Stage && k.padA > 0.85) WW.Stage.padRim(ctx, pd, x, y + pd.sink * 0.4, k.scale);
    const ahead = (C.CAM_SY - y) / C.H, curP = WW.curPad(st), nxt = WW.nextPad(st);
    if (ahead > 0.14 && pd !== curP && pd !== nxt && k.padA > 0.9) {
      const fog = st.wx && st.wx.fog || 0, haze = Math.min(0.36, (ahead - 0.14) * 0.7 + fog * 0.12);
      ctx.save(); ctx.beginPath();
      if (pd.shape === 'diamond') { ctx.moveTo(x - pd.r, y); ctx.lineTo(x, y - pd.ry); ctx.lineTo(x + pd.r, y); ctx.lineTo(x, y + pd.ry); ctx.closePath(); }
      else ctx.ellipse(x, y, pd.r * k.scale, pd.ry * k.scale, 0, 0, Math.PI * 2);
      ctx.clip(); ctx.globalAlpha = haze; ctx.fillStyle = '#c5ddd8'; ctx.fillRect(x - pd.r * 2, y - pd.ry * 2, pd.r * 4, pd.ry * 4); ctx.restore();
    }
    if (WW.SHOW_HIT) { ctx.save(); ctx.strokeStyle = '#ff2050'; ctx.lineWidth = 2; ctx.beginPath(); const yy = y + pd.sink;
      if (pd.shape === 'diamond') { ctx.moveTo(x - pd.r, yy); ctx.lineTo(x, yy - pd.ry); ctx.lineTo(x + pd.r, yy); ctx.lineTo(x, yy + pd.ry); ctx.closePath(); }
      else ctx.ellipse(x, yy, pd.r, pd.ry, 0, 0, Math.PI * 2);
      ctx.stroke(); ctx.strokeStyle = '#2050ff'; ctx.beginPath(); ctx.ellipse(x, y0 + pd.wy, pd.vr, pd.wry, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    if (pd.ripple >= 0) { const q = pd.ripple / 0.8; ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - q)) + ')'; ctx.lineWidth = 4;
      for (const kk of [0, 0.25]) { const qq = Math.max(0, q - kk); if (qq <= 0) continue;
        const f = 0.2 + qq * 0.9; ctx.beginPath();
        if (pd.shape === 'diamond') { const yy = y + pd.sink; ctx.moveTo(x - pd.r * f, yy); ctx.lineTo(x, yy - pd.ry * f); ctx.lineTo(x + pd.r * f, yy); ctx.lineTo(x, yy + pd.ry * f); ctx.closePath(); }
        else ctx.ellipse(x, y + pd.sink, pd.r * f, pd.ry * f, 0, 0, Math.PI * 2);
        ctx.stroke(); }
      ctx.restore(); }
  }
  function drawSprite(name, x, y, piv, sx, sy, flip, alpha, rot) {
    const im = WW.Skins ? WW.Skins.frame(imgs, name, WW.Prog.skin) : imgs[name]; if (!im) return; ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(sx * (flip ? -1 : 1), sy); ctx.drawImage(im, -piv[0] * D, -piv[1] * D, D, D); ctx.restore();
  }
  function drawFrog(st) {
    const F = st.frog; let [x, y] = S(st, F.x, F.y);
    const onPad = (F.mode !== 'air' && F.mode !== 'tip') ? WW.curPad(st) : null; const drop = onPad ? padDrop(st, onPad) : 0;
    const hs = Math.max(0.35, 1 - Math.max(0, F.h) / 260), sw = frogW * 1.25 * hs;
    if (F.mode !== 'tip' && !(WW.Stage && WW.Stage.shadow(ctx, st, x, y + drop, frogW))) {
      ctx.save(); ctx.globalAlpha = 0.55 * hs; ctx.drawImage(imgs.shadow, x - sw / 2, y + drop - sw * 0.22, sw, sw * 0.44); ctx.restore();
    }
    ctx.save(); ctx.fillStyle = F.mode === 'charge' ? '#ffd7a2' : '#ffffff';
    for (const q of st.particles) { const u = q.t / q.T, e = u * u; const [px, py] = S(st, q.x0 + (q.x1 - q.x0) * e, q.y0 + (q.y1 - q.y0) * e);
      ctx.globalAlpha = Math.min(1, u * 4) * (1 - u * 0.5) * 0.9; ctx.beginPath(); ctx.arc(px, py + drop, q.s * (1 - u * 0.5), 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    const M = WW.Juice ? WW.Juice.frogMod(st) : { rot: 0, sx: 1, sy: 1 }, fy = y + drop - F.h - (st.hop || 0) + (F.mode !== 'air' && WW.Late && WW.Late.bob ? WW.Late.bob(WW.curPad(st)) : 0), rot = (F.rot || 0) + M.rot, fsx = F.sx * M.sx, fsy = F.sy * M.sy;
    const SK = WW.UNLOCKS.skins.find(q => q.id === WW.Prog.skin), fx = SK && SK.fx;
    if (fx === 'glow' || fx === 'rainbow') { const g = ctx.createRadialGradient(x, fy - frogW * 0.4, 0, x, fy - frogW * 0.4, frogW * 0.8), col = fx === 'glow' ? 'rgba(150,255,200,0.28)' : 'hsla(' + (st.time * 90 % 360) + ',90%,70%,0.30)';
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - frogW, fy - frogW * 1.3, frogW * 2, frogW * 1.8); }
    if ((F.mode === 'air' || F.mode === 'pop') && F.h > 28) {
      const im = WW.Skins ? WW.Skins.frame(imgs, F.frame, WW.Prog.skin) : imgs[F.frame];
      if (im) { ctx.save(); ctx.beginPath(); ctx.rect(x - D * 0.35, y + drop + 4, D * 0.7, 34); ctx.clip();
        ctx.globalAlpha = 0.16 * (1 - Math.min(1, F.h / 280)); ctx.translate(x, y + drop + 6); if (rot) ctx.rotate(-rot);
        ctx.scale(fsx * (F.flip ? -1 : 1), -0.28 * fsy); ctx.drawImage(im, -WW.PIVOT.ground[0] * D, -WW.PIVOT.ground[1] * D, D, D); ctx.restore(); }
    }
    drawSprite(F.frame, x, fy, WW.PIVOT.ground, fsx, fsy, F.flip, 1, rot);
    if (WW.Stage) WW.Stage.frogLight(ctx, x, fy - frogW * 0.85, frogW, F.mode === 'charge' ? 0.15 : 0.38);
    WW.SkinFX.draw(ctx, st, x, fy, frogW, fx);
    if (WW.Juice && st.emo) { const im = WW.Skins ? WW.Skins.frame(imgs, F.frame, WW.Prog.skin) : imgs[F.frame];
      ctx.save(); ctx.translate(x, fy); if (rot) ctx.rotate(rot); ctx.scale(fsx * (F.flip ? -1 : 1), fsy); WW.Juice.face(ctx, st, F.frame, im, D, WW.PIVOT.ground); ctx.restore();
      WW.Juice.faceScreen(ctx, st, F.flip ? x - 68 : x, fy); }
  }
  function drawSplash(st) { const Sp = st.splash, [x, y] = S(st, Sp.x, Sp.y);
    drawSprite(Sp.frame, x, y, WW.PIVOT.water, C.SPLASH_SCALE, C.SPLASH_SCALE, Sp.flip, Sp.alpha); }
  // generic deco sprite: longest edge = size, centred (weeds pivot at bottom-centre)
  function deco(name, x, y, size, alpha, rot, flip, skew, bottom, sx) {
    const im = imgs[name]; if (!im || !im.width) return; const s = size / Math.max(im.width, im.height), w = im.width * s, h = im.height * s;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); if (rot) ctx.rotate(rot); if (skew) ctx.transform(1, 0, skew, 1, 0, 0);
    ctx.scale((flip ? -1 : 1) * (sx || 1), 1); ctx.drawImage(im, -w / 2, bottom ? -h : -h / 2, w, h); ctx.restore();
  }
  let VB = [0, 0, C.W, C.H];
  // Procedural bend: draw a head-up sprite as N horizontal strips (head = top). fn(s) → [x-offset as fraction of width, height scale].
  // Port note (Cocos): same idea with N sprite slices or a 2×N vertex mesh; offsets are pure functions of time.
  // Procedural bend: head-up sprite drawn as n horizontal strips (head = top); fn(s) → [x-offset (fraction of width), height scale].
  // Port note (Cocos): same idea with n sprite slices or a 2×n vertex mesh; offsets are pure functions of time.
  let OFF = null, octx = null;
  try {
    const made = document.createElement('canvas');
    if (made && made.getContext) { OFF = made; octx = made.getContext('2d'); }
  } catch (e) { OFF = null; octx = null; }
  function strips(name, x, y, size, alpha, rot, n, fn) {
    const im = imgs[name]; if (!im || !im.width) return; const sc = size / Math.max(im.width, im.height);
    if (!OFF || !octx) { deco(name, x, y, size, alpha, rot, false); return; }
    const iw = im.width, ih = im.height, pad = Math.ceil(iw * 0.3), sh = ih / n, rows = []; let tot = 0;
    for (let i = 0; i < n; i++) { const r = fn((i + 0.5) / n); rows.push(r); tot += r[1]; }
    // compose the bent sprite at full opacity in image pixels (overlapping strips → no seams), then draw once with alpha
    if (OFF.width < iw + 2 * pad || OFF.height < ih) { OFF.width = iw + 2 * pad; OFF.height = ih; }
    octx.clearRect(0, 0, OFF.width, OFF.height);
    let yy = (ih - ih * tot / n) / 2;
    for (let i = 0; i < n; i++) { const dh = sh * rows[i][1]; octx.drawImage(im, 0, i * sh, iw, sh, pad + rows[i][0] * iw, yy, iw, dh + 1); yy += dh; }
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
    ctx.drawImage(OFF, 0, 0, iw + 2 * pad, ih, -iw / 2 - pad, -ih / 2, iw + 2 * pad, ih); ctx.restore();
  }
  function onScreen(x, y, m) { m += 20; return x > VB[0] - m && x < VB[0] + VB[2] + m && y > VB[1] - m && y < VB[1] + VB[3] + m; }
  function drawUnder(st) {
    const t = st.time;
    for (const d of st.deco) { if (d.layer !== 'under') continue; const [x, y] = S(st, d.x + (d.ox || 0), d.y); if (!onScreen(x, y, d.size)) continue;
      if (d.kind === 'weed') { if (WW.Stage) WW.Stage.seat(ctx, x, y + d.size * 0.35, d.size * 0.7, d.ph); deco(d.name, x, y + d.size * 0.4, d.size, d.alpha, 0, d.flip, 0.07 * Math.sin(t * 1.1 + d.ph), true); }
      else if (!d.kind && d.name && d.name.indexOf('stone') === 0) { if (WW.Stage) WW.Stage.seat(ctx, x, y, d.size * 0.8, d.ph); deco(d.name, x, y, d.size, d.alpha, d.rot, d.flip); }
      else if (d.kind === 'lobster') { const fl = d.flick || 0, w = d.walk || 0;
        strips('lobster', x, y, d.size, d.alpha, d.rot, 12, s => s < 0.22 ? [0.05 * (0.22 - s) / 0.22 * Math.sin(t * 3 + d.ph + s * 8), 1]   // antennae sway
          : s > 0.62 ? [0.01 * Math.sin(w), 1 - 0.55 * fl * (s - 0.62) / 0.38] : [0.012 * Math.sin(w + s * 6), 1]); }               // tail flick curls under
      else if (d.kind === 'crab') deco(d.name, x, y + (d.leg ? 1.2 * d.leg : 0), d.size, d.alpha, d.rot, d.flip, d.leg ? 0.05 * d.leg : 0);
      else if (d.kind === 'tadpole') deco(d.name, x, y, d.size, d.alpha, d.rot - Math.PI / 2, false, 0.25 * Math.sin(t * 9 + d.ph));
      else deco(d.name, x, y, d.size, d.alpha, d.rot, d.flip); }
    for (const f of st.koi) { const [x, y] = S(st, f.x, f.y); if (!onScreen(x, y, f.size)) continue;
      // head-up sprite: rotate so "up" follows the heading; tail wave grows toward the tail (s²)
      strips(f.name, x, y, f.size, f.alpha, f.a + Math.PI / 2, K.KOI_STRIPS, s => [K.KOI_TAIL_AMP * s * s * Math.sin(f.tail - K.KOI_WAVE * s) - 0.03 * Math.sin(f.tail), 1]); }
    if (WW.Juice) WW.Juice.wakes(ctx, st, S);
    for (const pd of st.pads) drawSil(st, pd);
  }
  function drawSurf(st) {
    const t = st.time;
    for (const d of st.deco) { if (d.layer !== 'surf') continue; const [x, y0] = S(st, d.x, d.y); if (!onScreen(x, y0, d.size)) continue;
      const y = y0 + 1.5 * Math.sin(t * 1.3 + d.ph), q = (t * 0.35 + d.ph) % 1;
      ctx.save(); ctx.strokeStyle = 'rgba(235,255,250,' + (K.SURF_RING_ALPHA * (1 - q)).toFixed(3) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y0 + d.size * 0.08, d.size * (0.5 + 0.25 * q), d.size * (0.32 + 0.16 * q), 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      if (WW.Stage) WW.Stage.seat(ctx, x, y0 + d.size * 0.04, d.size, t * 0.2 + d.ph);
      deco(d.name, x, y, d.size, d.alpha, d.rot + 0.03 * Math.sin(t * 0.5 + d.ph), d.flip);
      ctx.save(); ctx.globalAlpha = 0.13 * d.alpha; ctx.translate(x, y0 + d.size * 0.36); ctx.scale(1, -0.22);
      deco(d.name, 0, 0, d.size, 1, d.rot, d.flip); ctx.restore(); }
    for (const b of st.bubbles) { const [x, y] = S(st, b.x, b.y), u = b.t / K.BUBBLE_TIME;
      deco('bubbles', x, y, b.s, K.BUBBLE_ALPHA * Math.min(1, u * 4) * Math.min(1, (1 - u) * 3), 0, false); }
  }
  function xform(pat, ox, oy, sc) {   // DOMMatrix is missing on some mini-game base libs; a bad matrix must not stop the frame
    if (!pat || typeof pat.setTransform !== 'function' || typeof DOMMatrix !== 'function') return;
    try { pat.setTransform(new DOMMatrix().translate(ox, oy).scale(sc)); } catch (e) {}
  }
  function viewOf(st) {
    const Z = st.cam.z || 1;
    return { ox: C.CAM_SX - st.cam.x, oy: C.CAM_SY - st.cam.y, vx: C.CAM_SX - C.CAM_SX / Z - 2, vy: C.CAM_SY - C.CAM_SY / Z - 2, vw: C.W / Z + 4, vh: C.H / Z + 4 };
  }
  function drawWater(st) {
    const v = viewOf(st);
    if (WW.Stage && WW.Stage.waterBase(ctx, st, v, imgs)) { drawUnder(st); WW.Stage.waterSkin(ctx, st, v, imgs); return; }
    if (!patsReady) { patsReady = true; waterPat = repeatPat(imgs.water); caustic = repeatPat(imgs.caustic); }
    if (waterPat) { xform(waterPat, v.ox, v.oy, C.WATER_TILE_SCALE); ctx.fillStyle = waterPat; } else ctx.fillStyle = '#8fcfc4';
    ctx.fillRect(v.vx, v.vy, v.vw, v.vh);
    drawUnder(st);
    const t = st.time; ctx.save();
    if (caustic) { ctx.fillStyle = caustic;
      for (const [sc, vx, vy, al] of [[1.0, 9, 5, 1], [1.7, -6, 8, 0.6]]) {
        xform(caustic, v.ox + t * vx, v.oy + t * vy, sc); ctx.globalAlpha = C.CAUSTIC_ALPHA * al; ctx.fillRect(v.vx, v.vy, v.vw, v.vh); }
    }
    ctx.restore();
  }
  function drawWaterRipples(st) {
    ctx.save();
    for (const w of st.waterRipples) { if (w.t < 0) continue; const u = w.t / w.T, e = 1 - (1 - u) * (1 - u), pd = w.pad;
      const [x, y] = S(st, pd.x, pd.y), k = 1 + C.RIPPLE_SPREAD * (0.6 + 0.6 * w.str) * e, yy = y + pd.wy;
      const a = (1 - u) * (0.25 + 0.5 * w.str);
      ctx.lineWidth = 2 + 4 * w.str * (1 - u);
      ctx.strokeStyle = 'rgba(235,255,250,' + a.toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(x, yy, pd.vr * k * 1.03, pd.wry * k * 1.03, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(70,150,135,' + (a * 0.45).toFixed(3) + ')'; ctx.lineWidth *= 0.7; ctx.beginPath(); ctx.ellipse(x, yy + 3, pd.vr * k * 1.03 + 4, pd.wry * k * 1.03 + 3, 0, 0, Math.PI * 2); ctx.stroke();
      if (WW.Stage) WW.Stage.crest(ctx, x, yy, pd.vr * k * 2.1, pd.wry * k * 2.1, (1 - u) * 0.28 * (0.4 + w.str)); }
    for (const g of st.rings) { const u = g.t / R.SPLASH_RING, pd = g.pad, [x, y] = S(st, pd.x, pd.y);   // surface-break ring
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * (1 - u)).toFixed(3) + ')'; ctx.lineWidth = 5 * (1 - u) + 1;
      ctx.beginPath(); ctx.ellipse(x, y + pd.wy, pd.vr * (0.95 + 0.25 * u), pd.wry * (0.95 + 0.25 * u), 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore(); }
  function drawDrops(st) { ctx.save(); ctx.fillStyle = 'rgba(245,255,252,0.9)';
    for (const d of st.drops) { const [x, y] = S(st, d.x, d.y); ctx.beginPath(); ctx.ellipse(x, y - d.z, d.s * 0.8, d.s, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore(); }
  function text(s, x, y, size, color, align, alpha) {
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.font = 'bold ' + size + 'px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(20,70,70,0.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
    ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.restore();
  }
  return function render(st) {
    ctx.globalAlpha = 1; ctx.fillStyle = '#0c3c46'; ctx.fillRect(0, 0, C.W, C.H);
    let three = false;
    if (WW.World3D) { try { three = !!WW.World3D.render(ctx, st); } catch (e) { three = false; } }
    if (three) {
      const P = function (s, x, y) { return WW.World3D.project(s, x, y, 0); };
      if (WW.Late) WW.Late.water(ctx, st, P);
      if (WW.Codex) WW.Codex.sparkle(ctx, st, P);
      if (WW.Juice && WW.Juice.fail) WW.Juice.fail(ctx, st, P);
      if (WW.Juice) WW.Juice.under(ctx, st, P);
      if (WW.FX) WW.FX.under(st, P);
      const F = st.frog;
      if (F.mode !== 'water' && WW.SkinFX) {
        const head = WW.World3D.project(st, F.x, F.y, (F.h || 0) + 90);
        const SK = WW.UNLOCKS.skins.find(function (q) { return q.id === WW.Prog.skin; });
        WW.SkinFX.draw(ctx, st, head[0], head[1], 96, SK && SK.fx);
      }
      if (WW.FX) WW.FX.over(st, P);
      if (WW.Juice) WW.Juice.flyer(ctx, st, P);
      if (WW.Juice && st.emo) {
        const feet = WW.World3D.project(st, F.x, F.y, F.h || 0);
        WW.Juice.faceScreen(ctx, st, feet[0], feet[1]);
      }
    } else {
      const feel = WW.Stage ? WW.Stage.begin(st) : { x: 0, y: 0, z: 1 };
      const Z = (st.cam.z || 1) * (1 + (st.cam.punch || 0)) * (feel.z || 1); VB = [C.CAM_SX - C.CAM_SX / Z, C.CAM_SY - C.CAM_SY / Z, C.W / Z, C.H / Z];
      ctx.save(); ctx.translate(feel.x || 0, feel.y || 0); ctx.translate(C.CAM_SX, C.CAM_SY); ctx.scale(Z, Z); ctx.translate(-C.CAM_SX, -C.CAM_SY);
      drawWater(st); drawWaterRipples(st); if (WW.Late) WW.Late.water(ctx, st, S); drawSurf(st);
      const items = st.pads.map(pd => ({ y: pd.y, f: () => drawPad(st, pd) }));
      if (st.splash) items.push({ y: st.splash.y + 1, f: () => drawSplash(st) });
      items.sort((a, b) => a.y - b.y); for (const it of items) it.f(); if (WW.Codex) WW.Codex.sparkle(ctx, st, S); if (WW.Juice && WW.Juice.fail) WW.Juice.fail(ctx, st, S);
      if (WW.Juice) { WW.Juice.under(ctx, st, S); WW.Juice.grade(ctx, st); } if (WW.Late) WW.Late.tint(ctx, st);
      if (WW.FX) WW.FX.under(st, S);
      if (WW.Stage) WW.Stage.focus(ctx, st, S);
      if (st.frog.mode !== 'water') drawFrog(st);
      drawDrops(st);
      if (WW.Stage) WW.Stage.fx(ctx, st, S);
      if (WW.FX) WW.FX.over(st, S);
      if (WW.Juice) WW.Juice.flyer(ctx, st, S);
      ctx.restore();
      if (WW.Stage) { WW.Stage.grade(ctx, st); WW.Stage.frame(ctx, st); }
    }
    if (WW.Juice) WW.Juice.sky(ctx, st); if (WW.Late) WW.Late.sky(ctx, st);
    for (const pp of st.popups) { const [x, y] = S(st, pp.x, pp.y); const q = pp.t / 0.8;
      text(pp.text, x, y - 70 * q, pp.perfect ? 52 : 44, pp.perfect ? '#fff7c2' : pp.rain ? '#d9eeff' : pp.wind ? '#e2ffe8' : '#ffffff', 'center', 1 - q * q); }
    const play = !WW.APP || WW.APP.screen === 'play';   // start / level screens draw their own UI (ui.js)
    if (play) { const s = String(st.score), H = WW.HUD; if (!st.over) { ctx.save(); ctx.fillStyle = H.FILL; rr(ctx, H.XC, H.ROW_Y, H.BW, H.ROW_H, H.R); ctx.fill(); ctx.restore(); }   // centre block (same size as coin / XP blocks)
      ctx.save(); ctx.font = 'bold 84px sans-serif'; const w0 = ctx.measureText(s).width; ctx.restore(); text(s, H.XC + H.BW / 2, H.ROW_Y + H.ROW_H / 2 + 3, Math.min(54, 84 * (H.BW - 40) / w0), '#ffffff', 'center'); }   // v10: score top-centre (coins top-left, level top-right)
    if (play && !st.over) { if (st.hintAt == null && (st.jumps > 0 || st.frog.mode === 'air')) st.hintAt = st.time;   // v15.21: hint until 5 s after the first jump, then 0.5 s fade, hidden for the rest of the run
      const ha = st.hintAt == null ? 1 : Math.max(0, Math.min(1, 1 - (st.time - st.hintAt - 5) / 0.5)); if (ha > 0) text(C.HINT, C.W / 2, C.H - 70, 30, '#ffffff', 'center', 0.85 * ha); }
  };
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
};

