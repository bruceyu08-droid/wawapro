// Pond decorations: procedural, world-space, kept off the jump path. Data + motion only (drawing in render.js).
WW.Deco = (function () {
  const D = () => WW.DECO;
  function segDist(px, py, a, b) { const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / L2)); return Math.hypot(px - a.x - dx * t, py - a.y - dy * t); }
  function clear(st, x, y, rad, margin, pair) {
    const P = WW.pathPads(st);
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[i + 1] || a;
      if (segDist(x, y, a, b) < Math.max(a.vr || a.r, b.vr || b.r) + rad + margin) return false; }
    if (!pair) for (const d of st.deco) if (d.layer === 'surf' && Math.hypot(d.x - x, d.y - y) < d.size * 0.5 + rad + 10) return false;
    return true;
  }
  function add(st, o) { st.deco.push(o); return o; }
  function genCell(st, cx, cy) {
    const K = D(), r = WW.makeRng((cx * 73856093) ^ (cy * 19349663) ^ st.seed), x = (cx + r()) * K.CELL, y = (cy + r()) * K.CELL, k = r();
    const ph = r() * 6.28, sc = 0.85 + r() * 0.3, has = id => !WW.Prog || WW.Prog.decoUnlocked(id, st.level);   // v9: level-gated pond life
    const U = (name, xx, yy, s, extra) => { const [px, al] = K.UNDER[name], size = px * (s || sc);
      if (!clear(st, xx, yy, size * 0.5, K.PATH_CLEAR_UNDER)) return null;
      return add(st, Object.assign({ layer: 'under', name, x: xx, y: yy, size, alpha: al, ph, rot: (r() - 0.5) * 0.6, flip: r() < 0.5 }, extra || {})); };
    const S = (name, xx, yy, s, pair) => { const [px, al] = K.SURF[name], size = px * (s || sc);
      if (!clear(st, xx, yy, size * 0.55, K.PATH_CLEAR_SURF, pair)) return null;
      return add(st, { layer: 'surf', name, x: xx, y: yy, size, alpha: al, ph, rot: name === 'lotus_flower' ? 0 : r() * 6.28, flip: r() < 0.5 }); };
    const crab = (xx, yy) => U('crab', xx, yy, 0.85 + r() * 0.35, { kind: 'crab', t0: r() * 4, hx: xx, hy: yy, ox: 0, oy: 0, rot: (r() - 0.5) * 1.2,
      next: 0.5 + r() * 2.5, dir: r() < 0.5 ? -1 : 1 });
    const lob = (xx, yy) => U('lobster', xx, yy, 0.85 + r() * 0.3, { kind: 'lobster', hx: xx, hy: yy, rot: r() * 6.28, speed: K.LOBSTER_SPEED * (0.7 + r() * 0.6),
      mode: 'crawl', mt: 1 + r() * 2, flickIn: K.LOBSTER_FLICK[0] + r() * (K.LOBSTER_FLICK[1] - K.LOBSTER_FLICK[0]), flick: 0 });
    // density per 240 px cell (≈18 cells per screen): crabs ≈ 0.15 → 2–3 per screen, lobsters ≈ 0.085 → 1–2 per screen
    if (k < 0.17) { U('waterweed_' + (1 + Math.floor(r() * 3)), x, y, null, { kind: 'weed' }); if (r() < 0.3) U('stone_1', x + 50, y + 30, 0.9); }
    else if (k < 0.25) { const s = U(r() < 0.5 ? 'stone_1' : 'stone_2', x, y); if (s && r() < 0.6) crab(x + 45, y + 20); }
    else if (k < 0.375) { crab(x, y); if (r() < 0.25) crab(x + 40 + r() * 30, y - 20 + r() * 40); }
    else if (k < 0.55) { if (has('lobster')) lob(x, y); }
    else if (k < 0.59) { if (has('shrimp')) U('shrimp', x, y, 1, { kind: 'shrimp', t0: r() * 5 }); }
    else if (k < 0.63) { const n = 3 + Math.floor(r() * 3); for (let i = 0; i < n; i++)
      U('tadpole', x + (r() - 0.5) * 60, y + (r() - 0.5) * 50, 0.9 + r() * 0.3, { kind: 'tadpole', cx: x, cy: y, orb: 15 + r() * 25, ph: r() * 6.28, rot: 0 }); }
    else if (k < 0.70) S('duckweed_cluster', x, y, 0.6 + r() * 0.6);
    else if (k < 0.74) { if (S('small_lily_leaf', x + 28, y + 14) && has('lotus')) S('lotus_flower', x - 18, y - 6, null, true); }
    else if (k < 0.77) S('small_lily_leaf', x, y);
    else if (k < 0.83 && has('lotus_bloom')) { if (S('small_lily_leaf', x + 28, y + 14)) S('lotus_flower', x - 18, y - 6, null, true); }   // Lv17 荷花满塘
  }
  function ensure(st) {
    const K = D(), C = WW.CONFIG, z = st.cam.z || 1, hw = C.W / (2 * z) + K.VIEW_MARGIN, hh = C.H / (2 * z) + K.VIEW_MARGIN;
    const x0 = Math.floor((st.cam.x - hw) / K.CELL), x1 = Math.floor((st.cam.x + hw) / K.CELL);
    const y0 = Math.floor((st.cam.y - hh) / K.CELL), y1 = Math.floor((st.cam.y + hh) / K.CELL);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const key = cx + ',' + cy; if (!st.cells.has(key)) { st.cells.add(key); genCell(st, cx, cy); } }
    const far = 1.6 * C.H / (st.cam.z || 1); st.deco = st.deco.filter(d => Math.abs(d.x - st.cam.x) < far && Math.abs(d.y - st.cam.y) < far);
  }
  return {
    init(st) {
      const K = D(), C = WW.CONFIG; st.deco = []; st.cells = new Set(); st.koi = []; st.bubbles = []; st.bubbleT = 0;
      const has = id => !WW.Prog || WW.Prog.decoUnlocked(id, st.level);
      const KL = K.KOI.filter(q => q[0] === 'carp_up' || has(q[0].replace('_up', ''))), nK = KL.length ? K.KOI_COUNT + (has('koi_school') ? 2 : 0) : 0;
      st.bubbleMul = has('bubbles_more') ? 2 : 1;
      for (let i = 0; i < nK; i++) { const [name, size, alpha] = KL[i % KL.length];
        st.koi.push({ name, size, alpha, tail: st.rng() * 6.28, x: st.cam.x + (st.rng() - 0.5) * C.W * 1.2, y: st.cam.y + (st.rng() - 0.5) * C.H * 1.2,
          a: st.rng() * 6.28, v: K.KOI_SPEED[0] + st.rng() * (K.KOI_SPEED[1] - K.KOI_SPEED[0]), ph: st.rng() * 6.28 }); st.koi[st.koi.length - 1].cruise = st.koi[st.koi.length - 1].v; }
      ensure(st);
    },
    // v12 scare: impact at (x, y) with radius R sends creatures inside fleeing away (strength 0..1 scales the reaction)
    scare(st, x, y, R, strength) { const K = D(), s = strength == null ? 1 : strength;
      for (const f of st.koi) { const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy); if (d > R * 1.15) continue;   // koi sense a bit further
        if (s < 0.5 && d > R * 0.8) continue; f.flee = { t: 0, T: (0.6 + st.rng() * 0.4) * (0.6 + 0.4 * s), a: Math.atan2(dy, dx) + (st.rng() - 0.5) * 0.5 }; f.burst = 0; }
      for (const o of st.deco) { const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy); if (d > R || !o.kind) continue; const k = s * (1 - 0.5 * d / R);
        if (o.kind === 'crab') { const ax = Math.cos(o.rot), ay = Math.sin(o.rot), dir = Math.sign(dx * ax + dy * ay) || 1;
          o.sc = { t: 0, T: 0.3, step: K.CRAB_FLEE * (0.5 + 0.5 * k), dir, flee: true }; }
        else if (o.kind === 'lobster') { o.rot = Math.atan2(y - o.y, x - o.x) + Math.PI / 2; o.esc = { t: 0 }; o.fl = null; }   // face the threat, shoot backward
        else if (o.kind === 'tadpole') { const a = Math.atan2(dy, dx) + (st.rng() - 0.5) * 1.2, v = 160 + 140 * k; o.svx = Math.cos(a) * v; o.svy = Math.sin(a) * v; o.scat = 0.8; }
        else if (o.kind === 'shrimp') o.scareAt = st.time; }
    },
    update(st, dt) {
      const K = D(), C = WW.CONFIG, t = st.time; ensure(st);
      // koi: smooth steering (eased turn rate toward a slowly changing wander heading), eased speed, short bursts, flee darts
      const pads = st.pads;
      for (const f of st.koi) {
        if (f.wantA == null) f.wantA = f.a; f.wantA += (0.75 * Math.sin(t * 0.47 + f.ph) + 0.45 * Math.sin(t * 0.21 + f.ph * 2.3)) * dt;   // v14.3 continuous wander (no heading jumps)
        f.bt = (f.bt == null ? 4 + st.rng() * 8 : f.bt) - dt; if (f.bt <= 0 && !f.flee) { f.burst = 0.45 + st.rng() * 0.3; f.bt = K.KOI_BURST_EVERY[0] + st.rng() * (K.KOI_BURST_EVERY[1] - K.KOI_BURST_EVERY[0]); }
        let want = f.wantA == null ? f.a : f.wantA, vt = f.cruise || f.v, wmax = K.KOI_TURN;
        for (const pd of pads) { const dx = f.x - pd.x, dy = f.y - pd.y, r = (pd.vr || pd.r) * 0.9, d2 = Math.hypot(dx, dy);   // don't linger under platforms
          if (d2 < r) { want = Math.atan2(dy, dx); vt *= 1.3; } }
        if (f.burst > 0) { f.burst -= dt; vt *= K.KOI_BURST_MUL; if (f.burst <= 0) f.glide = K.KOI_GLIDE || 0; } else if (f.glide > 0) { f.glide -= dt; vt *= K.KOI_GLIDE_MUL || 1; }   // dart → glide
        if (f.flee) { f.flee.t += dt; const u = f.flee.t / f.flee.T; want = f.flee.a; wmax = 7; vt = (f.cruise || f.v) * (K.KOI_FLEE_MUL * (1 - u) + 1 * u);
          f.wakeT = (f.wakeT || 0) - dt; if (f.wakeT <= 0) { f.wakeT = 0.09; (st.wakes || (st.wakes = [])).push({ x: f.x, y: f.y, t: 0, a: f.a }); }
          if (u >= 1) { f.flee = null; f.wantA = f.a; } }
        const da = ((want - f.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI, wd = Math.max(-wmax, Math.min(wmax, da * 2.2));
        f.w = (f.w || 0) + (wd - (f.w || 0)) * Math.min(1, dt * (f.flee ? 12 : 3)); f.a += f.w * dt;
        f.sp = (f.sp == null ? f.v : f.sp) + (vt - (f.sp == null ? f.v : f.sp)) * Math.min(1, dt * (f.flee ? 8 : 2.2));
        f.x += Math.cos(f.a) * f.sp * dt; f.y += Math.sin(f.a) * f.sp * dt;
        f.tail += 2 * Math.PI * Math.max(0.9, Math.min(K.KOI_TAIL_HZ_MAX, K.KOI_HZ_PER_SPEED * f.sp)) * dt;   // tail never stops   // tail swish synced to speed
        const z = st.cam.z || 1, hw = C.W * 0.5 / z + 150, hh = C.H * 0.5 / z + 150;
        if (f.x < st.cam.x - hw) f.x += 2 * hw; if (f.x > st.cam.x + hw) f.x -= 2 * hw;
        if (f.y < st.cam.y - hh) f.y += 2 * hh; if (f.y > st.cam.y + hh) f.y -= 2 * hh; }
      if (st.wakes) { for (const w of st.wakes) w.t += dt; st.wakes = st.wakes.filter(w => w.t < 0.7); }
      for (const d of st.deco) {
        if (d.kind === 'crab') {   // sideways scuttle along its own x axis, returning toward home; flee = long fast scuttle away
          d.next -= dt; if (d.next <= 0 && !d.sc) { d.sc = { t: 0, T: 0.22 + st.rng() * 0.16, step: K.CRAB_STEP, dir: (Math.hypot(d.ox, d.oy) > 30 ? -Math.sign(d.ox * Math.cos(d.rot) + d.oy * Math.sin(d.rot)) || 1 : (st.rng() < 0.5 ? -1 : 1)) }; }
          if (d.sc) { const S = d.sc, u = Math.min(1, (S.t += dt) / S.T), v = S.step / S.T * Math.sin(Math.PI * u) * 1.57 * dt * S.dir;
            d.ox += Math.cos(d.rot) * v; d.oy += Math.sin(d.rot) * v; d.leg = Math.sin(S.t * (S.flee ? 70 : 45)); if (u >= 1) { d.sc = null; d.leg = 0; d.next = (S.flee ? 1.2 : 0) + K.CRAB_SCUTTLE[0] + st.rng() * (K.CRAB_SCUTTLE[1] - K.CRAB_SCUTTLE[0]); } }
          d.x = d.hx + d.ox; d.y = d.hy + d.oy; }
        if (d.kind === 'lobster') {  // slow crawl head-first, wander near home, occasional backward tail flick
          d.mt -= dt; d.flickIn -= dt;
          if (d.flickIn <= 0 && !d.fl) { d.fl = { t: 0 }; d.flickIn = K.LOBSTER_FLICK[0] + st.rng() * (K.LOBSTER_FLICK[1] - K.LOBSTER_FLICK[0]); }
          let v = 0; const away = Math.hypot(d.x - d.hx, d.y - d.hy);
          if (d.esc) { d.esc.t += dt; const u = d.esc.t / 0.6; d.flick = Math.abs(Math.sin(Math.PI * Math.min(1, u) * 2.5)); v = -K.LOBSTER_ESCAPE * Math.pow(Math.max(0, 1 - u), 2);   // backward tail-flip escape
            if (u >= 1) { d.esc = null; d.flick = 0; d.hx += (d.x - d.hx) * 0.6; d.hy += (d.y - d.hy) * 0.6; d.mode = 'rest'; d.mt = 1 + st.rng(); } }
          else if (d.fl) { d.fl.t += dt; const u = d.fl.t / 0.35; d.flick = Math.sin(Math.PI * Math.min(1, u)); v = -70 * Math.max(0, 1 - u); if (u >= 1) { d.fl = null; d.flick = 0; } }
          else if (d.mode === 'crawl') { v = d.speed; if (d.mt <= 0) { d.mode = 'rest'; d.mt = 1 + st.rng() * 2.5; } }
          else if (d.mt <= 0) { d.mode = 'crawl'; d.mt = 1.5 + st.rng() * 2.5; d.turn = (st.rng() - 0.5) * 1.2; if (away > K.LOBSTER_RANGE) d.turn = 0; }
          if (away > K.LOBSTER_RANGE && d.mode === 'crawl') { const want = Math.atan2(d.hy - d.y, d.hx - d.x) + Math.PI / 2; let da = ((want - d.rot + 9.42) % 6.28) - 3.14; d.rot += Math.max(-1, Math.min(1, da)) * dt * 1.5; }
          else if (d.mode === 'crawl' && d.turn) d.rot += d.turn * dt * 0.5;
          const hd = d.rot - Math.PI / 2; d.x += Math.cos(hd) * v * dt; d.y += Math.sin(hd) * v * dt; d.walk = (d.walk || 0) + (Math.abs(v) > 1 ? dt * 8 : 0); }
        if (d.kind === 'shrimp') { if (d.scareAt != null) { d.t0 = d.scareAt - t; d.scareAt = null; } const c = (t + d.t0) % 5.5; d.ox = c < 0.25 ? -30 * c / 0.25 : c < 1.5 ? -30 * (1 - (c - 0.25) / 1.25) : 0; }
        if (d.kind === 'tadpole') { d.w = (d.w == null ? d.ph : d.w) + dt * (1.1 + (d.scat ? 3 : 0)); const w = d.w;
          d.sx = d.sx || 0; d.sy = d.sy || 0; d.svx = d.svx || 0; d.svy = d.svy || 0;
          d.svx += (-d.sx * 1.2 - d.svx * 2.2) * dt; d.svy += (-d.sy * 1.2 - d.svy * 2.2) * dt; d.sx += d.svx * dt; d.sy += d.svy * dt; if (d.scat) d.scat = Math.max(0, d.scat - dt);
          d.x = d.cx + d.sx + Math.cos(w) * d.orb; d.y = d.cy + d.sy + Math.sin(w) * d.orb * 0.7; d.rot = (Math.hypot(d.svx, d.svy) > 40 ? Math.atan2(d.svy, d.svx) + Math.PI / 2 : w + Math.PI); }
      }
      // occasional bubbles rising from a koi or weed in view
      st.bubbleT -= dt;
      if (st.bubbleT <= 0) { st.bubbleT = (0.5 + st.rng()) / (K.BUBBLE_RATE * (st.bubbleMul || 1));
        const src = st.rng() < 0.5 && st.koi.length ? st.koi : st.deco.filter(d => d.kind === 'weed'); const o = src[Math.floor(st.rng() * src.length)];
        if (o && Math.abs(o.x - st.cam.x) < C.W / (2 * (st.cam.z || 1)) && Math.abs(o.y - st.cam.y) < C.H / (2 * (st.cam.z || 1)))
          st.bubbles.push({ x: o.x + (st.rng() - 0.5) * 30, y: o.y - 10, t: 0, s: K.BUBBLE_SIZE * (0.6 + st.rng() * 0.6) }); }
      for (const b of st.bubbles) { b.t += dt; b.y -= 22 * dt; b.x += Math.sin(b.t * 4) * 6 * dt; }
      st.bubbles = st.bubbles.filter(b => b.t < K.BUBBLE_TIME);
    },
  };
})();

