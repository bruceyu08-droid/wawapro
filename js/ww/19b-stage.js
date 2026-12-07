// Pond stage: baked water depth, contact shadows, caustics, warm focus, camera thud.
// Stamps are built once on an offscreen canvas. The frame only blits them.
// Game rules, scores and hit tests are not touched — this file only draws and shakes the camera.
WW.Stage = (function () {
  const TAU = 6.283185307179586;
  let baked = false, failed = false;
  const stamps = {}, pats = {};
  let drops = [], rings = [], mode = '', booted = false, lastT = 0;
  let zoom = 1, dip = 0, dipV = 0, amp = 0, kick = 0, tNow = 0;

  function hash(i, j) {
    const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }
  function offscreen(w, h) {
    const G = (typeof GameGlobal !== 'undefined') ? GameGlobal : (typeof globalThis !== 'undefined' ? globalThis : {});
    if (typeof G.wwOffscreen === 'function') {
      try { const c = G.wwOffscreen(w, h); if (c && c.getContext) return c; } catch (e) {}
    }
    try { const c = document.createElement('canvas'); if (c && c.getContext) return c; } catch (e2) {}
    return null;
  }
  function sheet(w, h) {
    const c = offscreen(w, h);
    if (!c) return null;
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (!g) return null;
    try { g.imageSmoothingEnabled = true; } catch (e) {}
    return { c: c, g: g };
  }
  function rad(g, x, y, r, c0, c1) {
    const grd = g.createRadialGradient(x, y, Math.max(0.5, r * 0.06), x, y, Math.max(1, r));
    grd.addColorStop(0, c0); grd.addColorStop(1, c1);
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  function wrapped(w, h, x, y, r, draw) {
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const X = x + ox * w, Y = y + oy * h;
      if (X < -r || Y < -r || X > w + r || Y > h + r) continue;
      draw(X, Y);
    }
  }
  function qstroke(g, w, h, x0, y0, cx, cy, x1, y1, lw, col) {
    const minx = Math.min(x0, cx, x1) - lw, maxx = Math.max(x0, cx, x1) + lw;
    const miny = Math.min(y0, cy, y1) - lw, maxy = Math.max(y0, cy, y1) + lw;
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      if (maxx + ox * w < 0 || minx + ox * w > w || maxy + oy * h < 0 || miny + oy * h > h) continue;
      g.beginPath();
      g.moveTo(x0 + ox * w, y0 + oy * h);
      g.quadraticCurveTo(cx + ox * w, cy + oy * h, x1 + ox * w, y1 + oy * h);
      g.stroke();
    }
  }

  function bakeBed(g, w, h) {
    g.fillStyle = '#15686e';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) {
      const x = hash(i, 1) * w, y = hash(i, 2) * h, r = 78 + hash(i, 3) * 130;
      const shoal = hash(i, 4) > 0.42;
      wrapped(w, h, x, y, r, function (X, Y) {
        if (shoal) rad(g, X, Y, r, 'rgba(228, 214, 176, 0.96)', 'rgba(120, 196, 182, 0)');
        else rad(g, X, Y, r, 'rgba(4, 32, 40, 0.94)', 'rgba(4, 36, 44, 0)');
      });
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 5; i++) {
      const x = hash(i, 21) * w, y = hash(i, 22) * h;
      for (let k = 0; k < 8; k++) {
        const a = hash(i, 30 + k) * TAU, d = 8 + hash(i, 40 + k) * 36;
        const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.72;
        const rx = 4 + hash(i, 50 + k) * 8, ry = rx * (0.62 + hash(i, 60 + k) * 0.28);
        wrapped(w, h, px, py, rx + 2, function (X, Y) {
          g.fillStyle = 'rgba(40, 36, 30, 0.35)';
          g.beginPath(); g.ellipse(X + 1.2, Y + 1.4, rx, ry, a, 0, TAU); g.fill();
          g.fillStyle = hash(i, 70 + k) > 0.45 ? '#6d6558' : '#b7ad9c';
          g.beginPath(); g.ellipse(X, Y, rx, ry, a, 0, TAU); g.fill();
          g.fillStyle = 'rgba(255, 250, 236, 0.55)';
          g.beginPath(); g.ellipse(X - rx * 0.28, Y - ry * 0.32, rx * 0.32, ry * 0.26, a, 0, TAU); g.fill();
        });
      }
    }
    for (let i = 0; i < 70; i++) {
      const x = hash(i, 9) * w, y = hash(i, 8) * h;
      if (hash(Math.floor(x / 48), Math.floor(y / 48)) < 0.48) continue;
      const a = hash(i, 11) * TAU, rx = 2.4 + hash(i, 5) * 5.5, ry = rx * (0.6 + hash(i, 6) * 0.35);
      wrapped(w, h, x, y, rx + 2, function (X, Y) {
        g.fillStyle = hash(i, 7) > 0.5 ? '#7a7264' : '#d4cbb8';
        g.beginPath(); g.ellipse(X, Y, rx, ry, a, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,252,240,0.4)';
        g.beginPath(); g.ellipse(X - rx * 0.25, Y - ry * 0.28, rx * 0.28, ry * 0.22, a, 0, TAU); g.fill();
      });
    }
  }
  function bakePools(g, w, h) {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 10; i++) {
      const x = hash(i, 81) * w, y = hash(i, 82) * h, r = 70 + hash(i, 83) * 90;
      const deep = hash(i, 84) > 0.4;
      wrapped(w, h, x, y, r, function (X, Y) {
        rad(g, X, Y, r, deep ? '#2a5560' : '#8eb8b4', '#ffffff');
      });
    }
    g.globalCompositeOperation = 'source-over';
  }
  function bakeCaustic(g, w, h, phase) {
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    const n = 8;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n, v = y / n;
      const x0 = u * w + Math.sin(v * TAU + phase) * 14;
      const y0 = v * h + Math.cos(u * TAU + phase * 0.8) * 14;
      const x1 = (u + 1 / n) * w + Math.sin((v) * TAU + phase + 0.4) * 14;
      const y1 = v * h + Math.cos((u + 1 / n) * TAU + phase * 0.8) * 12;
      const y2 = (v + 1 / n) * h + Math.cos(u * TAU + phase) * 12;
      const x2 = u * w + Math.sin((v + 1 / n) * TAU + phase) * 12;
      const wob = 0.35 + 0.65 * hash(x + phase, y + 3);
      const col = 'rgba(236,255,250,' + (0.22 + 0.5 * wob).toFixed(3) + ')';
      const mx = (x0 + x1) / 2 + Math.sin(phase + x * 0.7) * 10;
      const my = (y0 + y1) / 2 + Math.cos(phase * 1.2 + y) * 8;
      qstroke(g, w, h, x0, y0, mx, my, x1, y1, 1.1 + wob * 2.6, col);
      const mx2 = (x0 + x2) / 2 + Math.cos(phase + y) * 9;
      const my2 = (y0 + y2) / 2 + Math.sin(phase * 0.9 + x) * 9;
      qstroke(g, w, h, x0, y0, mx2, my2, x2, y2, 1 + wob * 2.2, col);
      if (wob > 0.62) {
        wrapped(w, h, x0, y0, 6, function (X, Y) {
          g.fillStyle = 'rgba(255,255,255,' + (0.28 + wob * 0.45).toFixed(3) + ')';
          g.beginPath(); g.arc(X, Y, 1.6 + wob * 2.8, 0, TAU); g.fill();
        });
      }
    }
    g.globalCompositeOperation = 'source-over';
  }
  function bakeDisc(g, w, h, stops) {
    const grd = g.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    for (let i = 0; i < stops.length; i++) grd.addColorStop(stops[i][0], stops[i][1]);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  }
  function bakeFoam(g, w, h) {
    for (let i = 0; i < 34; i++) {
      const a = hash(i, 3) * TAU;
      if (hash(i, 4) < 0.18) continue;
      const rad = w * (0.34 + hash(i, 5) * 0.1);
      const x = w / 2 + Math.cos(a) * rad, y = h / 2 + Math.sin(a) * rad;
      const rx = 2 + hash(i, 6) * 6, ry = 1.3 + hash(i, 7) * 2.6;
      g.fillStyle = 'rgba(255,255,255,' + (0.35 + hash(i, 8) * 0.6).toFixed(3) + ')';
      g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.setLineDash([5, 9]);
    g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.36, h * 0.36, 0, 0, TAU); g.stroke();
    g.setLineDash([]);
  }
  function bakeRim(g, w, h) {
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(214, 255, 246, 0.28)'; g.lineWidth = 28;
    g.beginPath(); g.arc(w * 0.56, h * 0.6, w * 0.3, Math.PI * 1.05, Math.PI * 1.9); g.stroke();
    g.strokeStyle = 'rgba(240, 255, 252, 0.85)'; g.lineWidth = 8;
    g.beginPath(); g.arc(w * 0.56, h * 0.6, w * 0.3, Math.PI * 1.15, Math.PI * 1.82); g.stroke();
  }
  function bakeDrop(g, w, h) {
    g.fillStyle = 'rgba(236, 252, 255, 0.92)';
    g.beginPath();
    g.moveTo(w / 2, 1);
    g.quadraticCurveTo(w * 0.92, h * 0.46, w / 2, h - 1);
    g.quadraticCurveTo(w * 0.08, h * 0.46, w / 2, 1);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.beginPath(); g.ellipse(w * 0.4, h * 0.42, w * 0.12, h * 0.16, -0.4, 0, TAU); g.fill();
  }
  function bakeStar(g, w, h) {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.25, 'rgba(220,255,245,0.45)');
    grd.addColorStop(1, 'rgba(220,255,245,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(w / 2, 2); g.lineTo(w / 2, h - 2); g.moveTo(2, h / 2); g.lineTo(w - 2, h / 2); g.stroke();
  }
  function bakeStreak(g, w, h) {
    const grd = g.createLinearGradient(0, 0, w, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.8)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, h * 0.35, w, h * 0.3);
  }
  function bakeReeds(g, w, h) {
    g.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const x = 8 + hash(i, 2) * (w * 0.55);
      const lean = (hash(i, 3) - 0.4) * 0.5;
      const hh = h * (0.35 + hash(i, 4) * 0.6);
      g.strokeStyle = hash(i, 5) > 0.5 ? 'rgba(18, 70, 58, 0.55)' : 'rgba(34, 92, 64, 0.4)';
      g.lineWidth = 2 + hash(i, 6) * 3;
      g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + lean * hh, h - hh * 0.5, x + lean * hh * 1.4, h - hh); g.stroke();
      g.fillStyle = 'rgba(46, 110, 72, 0.45)';
      g.beginPath(); g.ellipse(x + lean * hh * 1.2, h - hh * 0.72, 7 + hash(i, 7) * 6, 2.4, lean, 0, TAU); g.fill();
    }
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createLinearGradient(0, 0, w, 0);
    fade.addColorStop(0, 'rgba(0,0,0,0.75)');
    fade.addColorStop(0.4, 'rgba(0,0,0,0.28)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  }
  function bakeGrade(g, w, h) {
    g.clearRect(0, 0, w, h);
    const hz = g.createLinearGradient(0, 0, 0, h * 0.4);
    hz.addColorStop(0, 'rgba(170, 206, 208, 0.22)');
    hz.addColorStop(1, 'rgba(170, 206, 208, 0)');
    g.fillStyle = hz; g.fillRect(0, 0, w, h * 0.4);
    const key = g.createRadialGradient(w * 0.16, h * 0.1, 8, w * 0.16, h * 0.1, w * 0.75);
    key.addColorStop(0, 'rgba(214, 244, 236, 0.18)');
    key.addColorStop(1, 'rgba(214, 244, 236, 0)');
    g.fillStyle = key; g.fillRect(0, 0, w, h);
    const vg = g.createRadialGradient(w / 2, h * 0.5, h * 0.22, w / 2, h * 0.52, h * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.62, 'rgba(3, 18, 24, 0.04)');
    vg.addColorStop(1, 'rgba(2, 10, 16, 0.5)');
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
  }

  function ensure() {
    if (baked || failed) return baked;
    try {
      const bed = sheet(512, 512), pools = sheet(320, 320);
      if (!bed || !pools) { failed = true; return false; }
      bakeBed(bed.g, 512, 512); stamps.bed = bed.c;
      bakePools(pools.g, 320, 320); stamps.pools = pools.c;
      stamps.cau = [];
      for (let i = 0; i < 4; i++) {
        const s = sheet(256, 256); bakeCaustic(s.g, 256, 256, i * 1.15); stamps.cau.push(s.c);
      }
      const disc = function (key, w, h, stops) { const s = sheet(w, h); bakeDisc(s.g, w, h, stops); stamps[key] = s.c; };
      disc('ao', 128, 128, [[0, 'rgba(2,14,18,0.78)'], [0.42, 'rgba(2,16,20,0.32)'], [1, 'rgba(2,16,20,0)']]);
      disc('well', 128, 128, [[0, 'rgba(3,22,28,0.62)'], [0.55, 'rgba(3,24,30,0.22)'], [1, 'rgba(3,24,30,0)']]);
      disc('warm', 128, 128, [[0, 'rgba(255,146,36,0.95)'], [0.35, 'rgba(255,186,70,0.55)'], [1, 'rgba(255,170,60,0)']]);
      disc('soft', 128, 128, [[0, 'rgba(2,18,22,0.4)'], [1, 'rgba(2,18,22,0)']]);
      const foam = sheet(160, 160); bakeFoam(foam.g, 160, 160); stamps.foam = foam.c;
      const rim = sheet(128, 128); bakeRim(rim.g, 128, 128); stamps.rim = rim.c;
      const drop = sheet(24, 36); bakeDrop(drop.g, 24, 36); stamps.drop = drop.c;
      const star = sheet(48, 48); bakeStar(star.g, 48, 48); stamps.star = star.c;
      const streak = sheet(140, 24); bakeStreak(streak.g, 140, 24); stamps.streak = streak.c;
      const reeds = sheet(180, 640); bakeReeds(reeds.g, 180, 640); stamps.reeds = reeds.c;
      const grade = sheet(375, 667); bakeGrade(grade.g, 375, 667); stamps.grade = grade.c;
      baked = true;
    } catch (e) { failed = true; try { console.error(e); } catch (e2) {} }
    return baked;
  }

  function xform(pat, ox, oy, sc) {
    if (!pat || typeof pat.setTransform !== 'function') return;
    const m = { a: sc, b: 0, c: 0, d: sc, e: ox, f: oy };
    try { pat.setTransform(m); } catch (e) {
      try { if (typeof DOMMatrix === 'function') pat.setTransform(new DOMMatrix().translate(ox, oy).scale(sc)); } catch (e2) {}
    }
  }
  function pattern(ctx, key, img) {
    if (pats[key]) return pats[key];
    if (!img || !(img.width > 0)) return null;
    try { pats[key] = ctx.createPattern(img, 'repeat'); } catch (e) { pats[key] = null; }
    return pats[key];
  }
  function fill(ctx, key, img, ox, oy, sc, v, alpha, op) {
    const pat = pattern(ctx, key, img);
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    if (op) ctx.globalCompositeOperation = op;
    if (pat) { xform(pat, ox, oy, sc); ctx.fillStyle = pat; ctx.fillRect(v.vx, v.vy, v.vw, v.vh); }
    else if (img && img.width) {
      const tw = img.width * sc, th = img.height * sc;
      if (tw > 4 && th > 4) {
        let x0 = ox; while (x0 > v.vx) x0 -= tw; while (x0 + tw <= v.vx) x0 += tw;
        let y0 = oy; while (y0 > v.vy) y0 -= th; while (y0 + th <= v.vy) y0 += th;
        for (let y = y0; y < v.vy + v.vh; y += th) for (let x = x0; x < v.vx + v.vw; x += tw) ctx.drawImage(img, x, y, tw, th);
      }
    }
    ctx.restore();
  }
  function blit(ctx, key, x, y, w, h, alpha, rot, op) {
    const im = stamps[key];
    if (!im || !(alpha > 0.012) || !(w > 1) || !(h > 1)) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    if (op) ctx.globalCompositeOperation = op;
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  function weather(st) {
    const W = st.wx || {}, lv = W.lv || {};
    const night = WW.Juice && WW.Juice.night ? WW.Juice.night(st).night : 0;
    return {
      rain: W.rain || lv.rain || 0,
      fog: W.fog || lv.fog || 0,
      wind: lv.wind || 0,
      sun: lv.sun || 0,
      night: night,
    };
  }
  function burst(x, y, n, power) {
    for (let i = 0; i < n && drops.length < 40; i++) {
      const a = Math.random() * TAU, sp = (30 + Math.random() * 150) * power;
      drops.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.62,
        z: 2 + Math.random() * 8, vz: (70 + Math.random() * 200) * power,
        s: 2 + Math.random() * 3.2, t: 0, T: 0.45 + Math.random() * 0.35, a: 0.7 + Math.random() * 0.3,
      });
    }
  }
  function ring(x, y, r, T) {
    if (rings.length < 12) rings.push({ x: x, y: y, r: r, t: 0, T: T || 0.38 });
  }

  return {
    begin(st) {
      const t = st.time || 0;
      const dt = booted ? Math.min(0.05, Math.max(0, t - lastT)) : 0;
      booted = true; lastT = t; tNow = t;
      const F = st.frog || {};
      if (F.mode !== mode) {
        const prev = mode; mode = F.mode || '';
        if (prev) {
          if (mode === 'air' && prev === 'charge') { amp = Math.max(amp, 2.6); kick = -0.02; burst(F.x, F.y, 8, 0.55); ring(F.x, F.y, 18, 0.28); }
          else if (mode === 'land' && (prev === 'air' || prev === 'pop')) {
            const far = F.jump && F.jump.d > 380;
            amp = Math.max(amp, far ? 5.4 : 3.6); dip = far ? 12 : 8; dipV = 0; kick = far ? 0.022 : 0.012;
            burst(F.x, F.y, far ? 14 : 9, far ? 1 : 0.72); ring(F.x, F.y, far ? 28 : 16, 0.42);
          } else if (mode === 'water') { amp = Math.max(amp, 6.2); dip = 14; dipV = 0; kick = 0.018; burst(F.x, F.y, 18, 1.25); ring(F.x, F.y, 36, 0.55); }
        }
      }
      const ch = F.mode === 'charge' ? Math.min(1, (F.charge || 0) / 1.2) : 0;
      const target = 1 + ch * 0.042;
      const k = Math.min(1, dt * 7);
      zoom += (target - zoom) * k;
      dipV += (-dip * 70 - dipV * 13) * dt; dip += dipV * dt;
      amp *= Math.exp(-dt * 8.5); kick *= Math.exp(-dt * 7);
      for (let i = drops.length - 1; i >= 0; i--) {
        const p = drops[i]; p.t += dt; p.vz -= 1500 * dt; p.z += p.vz * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.z <= 0 && p.vz < 0) { ring(p.x, p.y, 5 + p.s, 0.28); drops.splice(i, 1); continue; }
        if (p.t > p.T) drops.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) { rings[i].t += dt; if (rings[i].t > rings[i].T) rings.splice(i, 1); }
      const sh = amp > 0.15 ? amp : 0;
      return {
        x: Math.sin(t * 53) * sh,
        y: Math.cos(t * 41) * sh * 0.62 + dip,
        z: Math.max(0.96, Math.min(1.08, zoom * (1 + kick))),
      };
    },
    // Opaque pond floor: shoals with pebbles, deep cyan pockets, slow depth parallax.
    waterBase(ctx, st, v, imgs) {
      if (!ensure()) return false;
      const sc = 1.15;
      fill(ctx, 'bed', stamps.bed, v.ox, v.oy, sc, v, 1);
      fill(ctx, 'pools', stamps.pools, v.ox * 0.62, v.oy * 0.62, 2.15, v, 0.72, 'multiply');
      if (imgs && imgs.water && imgs.water.width) fill(ctx, 'watertex', imgs.water, v.ox, v.oy, WW.CONFIG.WATER_TILE_SCALE, v, 0.16);
      const w = weather(st);
      if (w.rain > 0.03) {
        ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.28 * w.rain; ctx.fillStyle = '#1a3c58';
        ctx.fillRect(v.vx, v.vy, v.vw, v.vh); ctx.restore();
      }
      return true;
    },
    // Moving caustic net, specular chips, wind-stretched glints. Drawn over the life in the water.
    waterSkin(ctx, st, v, imgs) {
      if (!baked) return;
      const w = weather(st), t = st.time || 0;
      const sp = 1 + w.wind * 1.35 + w.rain * 0.25;
      const cau = (0.5 + w.rain * 0.28) * (1 - w.fog * 0.45) * (1 - w.night * 0.4);
      const ft = t * 0.42, i0 = Math.floor(ft) % 4, i1 = (i0 + 1) % 4, u = ft - Math.floor(ft);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      fill(ctx, 'cau' + i0, stamps.cau[i0], v.ox + t * 22 * sp, v.oy + t * 13 * sp, 1.35, v, cau * (1 - u));
      fill(ctx, 'cau' + i1, stamps.cau[i1], v.ox - t * 14 * sp, v.oy + t * 18 * sp, 1.85, v, cau * u * 0.85);
      if (imgs && imgs.caustic && imgs.caustic.width) {
        const a = (WW.CONFIG.CAUSTIC_ALPHA || 0.16) * (1.8 + w.rain) * (1 - w.night * 0.5);
        fill(ctx, 'caustic', imgs.caustic, v.ox + t * 9 * sp, v.oy + t * 5 * sp, 1.05, v, a);
        fill(ctx, 'causticB', imgs.caustic, v.ox - t * 6 * sp, v.oy + t * 8 * sp, 1.7, v, a * 0.55);
      }
      const gx = Math.floor(st.cam.x / 190), gy = Math.floor(st.cam.y / 230);
      for (let ix = gx - 1; ix <= gx + 5; ix++) for (let iy = gy - 1; iy <= gy + 7; iy++) {
        const wx = ix * 190 + hash(ix, iy) * 120, wy = iy * 230 + hash(iy, ix) * 140;
        const tw = 0.5 + 0.5 * Math.sin(t * 2.4 + hash(ix, iy) * 6);
        if (tw < 0.35) continue;
        const p = Sxy(st, wx, wy);
        blit(ctx, 'star', p[0], p[1], 18 + tw * 16, 18 + tw * 16, tw * 0.55 * (1 - w.fog * 0.5), t * 0.2);
      }
      for (let i = 0; i < 4; i++) {
        const wx = st.cam.x + ((i * 211 + t * (40 + w.wind * 80)) % (WW.CONFIG.W + 160)) - 80;
        const wy = st.cam.y + ((i * 173) % (WW.CONFIG.H + 40)) - 20;
        const p = Sxy(st, wx, wy);
        blit(ctx, 'streak', p[0], p[1], 90 + i * 20, 10, 0.09 + w.sun * 0.08, -0.15);
      }
      ctx.restore();
    },
    // Contact well, wet lip and broken foam so a pad sits in the water instead of on it.
    padBase(ctx, st, pd, x, yLine, scale) {
      if (!baked || !(pd.vr > 2)) return;
      const sc = scale || 1, sink = Math.min(1, (pd.sink || 0) / 30);
      const rw = pd.vr * 2 * sc, rh = pd.wry * 2 * sc;
      blit(ctx, 'well', x + 8, yLine + 8, rw * 1.45, rh * 1.7, 0.62 + sink * 0.2, 0, 'multiply');
      blit(ctx, 'ao', x + 5, yLine + 3, rw * 1.05, rh * 1.15, 0.78 + sink * 0.15, 0, 'multiply');
      blit(ctx, 'foam', x, yLine, rw * 1.12, rh * 1.2, 0.42 + 0.12 * Math.sin(tNow * 1.6 + pd.id), tNow * 0.25 + pd.id);
      ctx.save();
      ctx.globalAlpha *= 0.55;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(244, 255, 252, 0.95)';
      ctx.lineWidth = 2.2;
      waterArc(ctx, pd, x, yLine, sc, true);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(6, 32, 36, 0.45)';
      ctx.lineWidth = 3.5;
      waterArc(ctx, pd, x, yLine + 3, sc * 0.94, true);
      ctx.stroke();
      ctx.restore();
    },
    padRim(ctx, pd, x, y, scale) {
      if (!baked || !(pd.r > 2)) return;
      const sc = scale || 1;
      blit(ctx, 'rim', x - pd.r * 0.22 * sc, y - pd.ry * 0.28 * sc, pd.r * 1.7 * sc, pd.ry * 1.5 * sc, 0.42, 0, 'lighter');
    },
    seat(ctx, x, y, size, spin) {
      if (!baked || !(size > 4)) return;
      blit(ctx, 'ao', x + 2, y + size * 0.06, size * 0.85, size * 0.32, 0.6, 0, 'multiply');
      blit(ctx, 'foam', x, y + size * 0.02, size * 0.9, size * 0.36, 0.32, spin || 0);
    },
    shadow(ctx, st, x, y, frogW) {
      if (!baked) return false;
      const F = st.frog || {}, h = Math.max(0, F.h || 0);
      const lift = Math.min(1, h / 220);
      const ch = F.mode === 'charge' ? Math.min(1, (F.charge || 0) / 1.2) : 0;
      const squat = Math.max(1, F.sx || 1);
      const spread = (1 + ch * 0.2 + lift * 0.12) * squat;
      const sw = frogW * 1.15 * Math.max(0.34, 1 - lift * 0.45) * spread;
      const sh = sw * 0.4;
      blit(ctx, 'soft', x + 2, y + 2, sw * 1.35, sh * 1.45, 0.34 + lift * 0.12, 0, 'multiply');
      blit(ctx, 'ao', x + 6 * (1 - lift), y + 5 + lift * 2, sw * (0.72 + lift * 0.15), sh * 0.85, (0.9 - lift * 0.55) * (0.75 + ch * 0.35), 0, 'multiply');
      if (F.mode === 'air' || F.mode === 'pop') {
        ctx.save();
        ctx.globalAlpha *= 0.35 + 0.4 * (1 - lift);
        ctx.strokeStyle = 'rgba(255,244,220,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(x, y + 2, Math.max(4, sw * 0.28), Math.max(3, sh * 0.45), 0, 0, TAU); ctx.stroke();
        ctx.restore();
      }
      return true;
    },
    frogLight(ctx, x, y, frogW, alpha) {
      if (!baked) return;
      blit(ctx, 'rim', x - frogW * 0.2, y, frogW * 1.15, frogW * 0.85, alpha || 0.4, 0, 'lighter');
    },
    focus(ctx, st, S) {
      if (!baked) return;
      const w = weather(st);
      const warm = Math.max(0.25, (1 - w.rain * 0.45) * (1 - w.night * 0.3) + w.sun * 0.35);
      const F = st.frog || {};
      const nx = WW.nextPad(st);
      if (nx && !(WW.BONUS_PADS && WW.BONUS_PADS[nx.kind] && !nx.used)) {
        const p = S(st, nx.x, nx.y), pulse = 0.62 + 0.38 * Math.sin(tNow * 2.3 + nx.id);
        blit(ctx, 'warm', p[0], p[1] - nx.vr * 0.05, nx.vr * 2.5, nx.vr * 1.7, 0.2 * warm * pulse, 0, 'lighter');
      }
      if (F.mode === 'charge') {
        const k = Math.min(1, (F.charge || 0) / 1.2), p = S(st, F.x, F.y);
        blit(ctx, 'warm', p[0], p[1] - 8, 70 + k * 120, 40 + k * 64, (0.18 + 0.62 * k) * warm, 0, 'lighter');
        const cur = WW.curPad(st);
        if (cur) blit(ctx, 'warm', p[0], p[1] + cur.wy, cur.vr * (1.3 + k), cur.wry * (1.4 + k), 0.28 * k * warm, 0, 'lighter');
      }
    },
    fx(ctx, st, S) {
      if (!baked) return;
      ctx.save();
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i], u = r.t / r.T, p = S(st, r.x, r.y), rad = r.r * (0.4 + u * 1.5);
        ctx.globalAlpha = (1 - u) * 0.75;
        ctx.strokeStyle = 'rgba(244,255,252,0.95)'; ctx.lineWidth = 2.5 * (1 - u) + 0.6;
        ctx.beginPath(); ctx.ellipse(p[0], p[1], Math.max(2, rad), Math.max(1.4, rad * 0.48), 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(8,50,48,0.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(p[0], p[1] + 2, Math.max(2, rad * 0.92), Math.max(1.4, rad * 0.42), 0, 0, TAU); ctx.stroke();
      }
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i], p = S(st, d.x, d.y);
        blit(ctx, 'drop', p[0], p[1] - d.z, d.s * 2.4, d.s * 3.6, d.a * (1 - d.t / d.T));
      }
      ctx.restore();
    },
    crest(ctx, x, y, w, h, alpha) {
      if (!baked) return;
      blit(ctx, 'foam', x, y, w, h, alpha);
    },
    grade(ctx, st) {
      if (!baked) return;
      const w = weather(st), C = WW.CONFIG;
      ctx.save();
      ctx.globalAlpha *= 0.92 * (1 - w.rain * 0.25);
      ctx.drawImage(stamps.grade, 0, 0, C.W, C.H);
      ctx.restore();
      if (w.sun > 0.05) blit(ctx, 'warm', C.W * 0.22, C.H * 0.16, C.W * 0.7, C.H * 0.4, 0.16 * w.sun, 0, 'lighter');
    },
    frame(ctx, st) {
      if (!baked) return;
      const C = WW.CONFIG, slide = ((st.cam && st.cam.x) || 0) * 0.03;
      ctx.save(); ctx.globalAlpha *= 0.85;
      ctx.drawImage(stamps.reeds, -36 - (slide % 28), 380, 150, 760);
      ctx.translate(C.W, 0); ctx.scale(-1, 1);
      ctx.drawImage(stamps.reeds, -28 + (slide % 28), 420, 140, 720);
      ctx.restore();
    },
  };

  function Sxy(st, x, y) {
    const C = WW.CONFIG;
    return [x - st.cam.x + C.CAM_SX, y - st.cam.y + C.CAM_SY];
  }
  function waterArc(ctx, pd, x, y, sc, front) {
    ctx.beginPath();
    if (pd.shape === 'diamond') {
      const rx = pd.r * sc, ry = pd.ry * sc;
      if (front) { ctx.moveTo(x - rx, y); ctx.lineTo(x, y + ry); ctx.lineTo(x + rx, y); }
      else { ctx.moveTo(x - rx, y); ctx.lineTo(x, y - ry); ctx.lineTo(x + rx, y); }
    } else {
      const rx = Math.max(1, pd.vr * sc), ry = Math.max(1, pd.wry * sc);
      if (front) ctx.ellipse(x, y, rx, ry, 0, 0.18, Math.PI - 0.18);
      else ctx.ellipse(x, y, rx, ry, 0, Math.PI + 0.25, TAU - 0.25);
    }
  }
})();
