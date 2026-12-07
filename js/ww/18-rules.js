// Rules + frog state machine. WW.update(state, dt, inputEvents). Side effects go to st.events (sfx).
// idle → charge → air → land → (turn) → idle      |  air → (tip) → water → game over
WW.update = function (st, dt, input) {
  const C = WW.CONFIG, F = st.frog; st.time += dt;
  for (const ev of input) {
    if (ev.type === 'press' && F.mode === 'idle' && !st.over) { F.mode = 'charge'; F.t = 0; F.pressAt = ev.ts; st.events.push('chargeStart'); }
    if (ev.type === 'release' && F.mode === 'charge') startJump(st, ev.ts != null && F.pressAt != null ? (ev.ts - F.pressAt) / 1000 : F.t);
  }
  F.t += dt;
  const cur = WW.curPad(st);
  switch (F.mode) {
    case 'idle': F.frame = 'idle'; F.sx = F.sy = 1; F.h = 0; F.rot = 0; break;
    case 'charge': {
      const hold = Math.min(C.CHARGE_MAX_TIME, F.pressAt != null ? (performance.now() - F.pressAt) / 1000 : F.t);
      F.charge = hold; F.frame = hold < 0.12 ? 'charge_1' : 'charge_2';
      const sq = Math.min(C.CHARGE_SQUASH_MAX, C.CHARGE_SQUASH_PER_S * hold); F.sy = 1 - sq; F.sx = 1 + sq * 0.6;
      cur.sink = Math.min(C.PAD_SINK_MAX, C.PAD_SINK_PER_S * hold); cur.sinkV = 0;
      // white particles gathering toward the base
      if (st.rng() < dt * 40) { const a = st.rng() * Math.PI * 2, d = 90 + st.rng() * 60;
        st.particles.push({ x0: F.x + Math.cos(a) * d, y0: F.y + Math.sin(a) * d * 0.6 - 10, x1: F.x, y1: F.y, t: 0, T: 0.45 + st.rng() * 0.2, s: 3 + st.rng() * 3 }); }
      break;
    }
    case 'air': {
      const J = F.jump, p = Math.min(1, F.t / J.T);
      F.x = J.x0 + (J.x1 - J.x0) * p; F.y = J.y0 + (J.y1 - J.y0) * p; F.h = 4 * J.H * p * (1 - p);
      F.frame = p < 0.12 ? 'takeoff' : p < 0.40 ? 'rise' : p < 0.62 ? 'fly' : 'fall';
      // stretch on takeoff, slight squash at apex, stretch before impact
      const k = p < 0.25 ? 0.14 * (1 - p / 0.25) : p > 0.75 ? 0.12 * ((p - 0.75) / 0.25) : -0.05 * Math.sin(Math.PI * (p - 0.25) / 0.5);
      F.sy = 1 + k; F.sx = 1 - k * 0.5;
      if (p >= 1) land(st); break;
    }
    case 'land': {
      const q = Math.min(1, F.t / C.LAND_TIME); F.frame = q < 0.7 ? 'land' : 'idle'; F.h = 0;
      const k = Math.sin(Math.PI * q) * C.LAND_SQUASH; F.sy = 1 - k; F.sx = 1 + k * 0.6;
      if (q >= 1) { const wantFlip = WW.nextPad(st).x < F.x;
        if (wantFlip !== F.flip) { F.mode = 'turn'; F.t = 0; F.turnTo = wantFlip; st.events.push('turn'); } else F.mode = 'idle'; }
      break;
    }
    case 'turn': {
      const q = Math.min(1, F.t / C.TURN_TIME); F.h = C.TURN_HOP * Math.sin(Math.PI * q);
      const sq = q < 0.2 ? Math.sin(Math.PI * q / 0.2) : q > 0.8 ? Math.sin(Math.PI * (q - 0.8) / 0.2) : 0;
      F.sy = 1 - C.TURN_SQUASH * sq; F.sx = 1 + C.TURN_SQUASH * 0.6 * sq; F.frame = sq > 0.3 ? 'charge_1' : 'idle';
      if (q >= 0.5) F.flip = F.turnTo;
      if (q >= 1) { F.mode = 'idle'; F.sx = F.sy = 1; F.h = 0; }
      break;
    }
    case 'tip': {  // feet caught the rim: rotate outward and slide off, then splash
      const q = Math.min(1, F.t / C.TIP_TIME), T = F.tip;
      F.rot = T.dir * q * q * 1.3; F.x = T.x + T.ox * q * 0.6; F.y = T.y + T.oy * q * 0.6; F.h = -q * q * 30; F.frame = 'fall';
      if (q >= 1) toWater(st, F.x + T.ox * 0.4, F.y + T.oy * 0.4);
      break;
    }
    case 'pop': {   // revive: frog bursts out of the water onto its last platform
      const q = Math.min(1, F.t / 0.5); F.h = 95 * Math.sin(Math.PI * q); F.frame = q < 0.5 ? 'rise' : 'fall'; F.sy = 1 + 0.1 * Math.sin(Math.PI * q); F.sx = 1 - 0.05 * Math.sin(Math.PI * q);
      if (q >= 1) { F.mode = 'land'; F.t = 0; F.h = 0; addRipple(st, WW.curPad(st), 0.8); st.events.push('land'); }
      break;
    }
    case 'water': {
      const S = st.splash; S.t += dt; let acc = 0, fr = null;
      for (const [n, d] of WW.WATER_SEQ) { acc += d; if (S.t < acc) { fr = n; break; } }
      S.frame = fr || 'water_4'; S.alpha = fr ? 1 : Math.max(0, 1 - (S.t - acc) / 0.6);
      if (!fr && !st.over && !st.revive && S.t > acc + C.GAMEOVER_DELAY) { if (!(WW.Revive && WW.Revive.offer(st))) { st.over = true; st.overT = 0; } }
      break;
    }
  }
  // pad springs (sink → bounce back with overshoot), spawn drop-in, ripples
  for (const pd of st.pads) {
    if (!(F.mode === 'charge' && pd === cur)) { const a = -260 * pd.sink - 16 * pd.sinkV; pd.sinkV += a * dt; pd.sink += pd.sinkV * dt; }
        if (pd.ripple >= 0) { pd.ripple += dt; if (pd.ripple > 0.9) pd.ripple = -1; }
  }
  // camera pan: delay, then ease-out-quad
  const P = st.cam.pan;
  if (P) { P.t += dt; const u = Math.max(0, Math.min(1, (P.t - C.CAM_DELAY) / C.CAM_PAN_TIME)), e = 1 - (1 - u) * (1 - u);
    st.cam.x = P.x0 + (P.x1 - P.x0) * e; st.cam.y = P.y0 + (P.y1 - P.y0) * e; st.cam.z = P.z0 + (P.z1 - P.z0) * e; if (u >= 1) st.cam.pan = null; }
  for (const w of st.waterRipples) w.t += dt; st.waterRipples = st.waterRipples.filter(w => w.t < w.T);
  for (const pp of st.popups) pp.t += dt; st.popups = st.popups.filter(pp => pp.t < 0.8);
  for (const q of st.particles) q.t += dt; st.particles = st.particles.filter(q => q.t < q.T && (F.mode === 'charge'));
  // platforms rising from under the water: surface-break splash ring, ripple, droplets
  const R = WW.RISE;
  for (const pd of st.pads) { pd.age += dt;
    if (!pd.surfaced && pd.age >= R.SURFACE) { pd.surfaced = true; addRipple(st, pd, R.SPLASH_RIPPLE); st.rings.push({ pad: pd, t: 0 }); st.events.push('surface');
      for (let i = 0; i < R.DROPS; i++) { const a = st.rng() * Math.PI * 2;
        st.drops.push({ x: pd.x + Math.cos(a) * pd.vr * 0.95, y: pd.y + pd.wy + Math.sin(a) * pd.wry * 0.95, z: 0, vx: Math.cos(a) * 60, vy: Math.sin(a) * 40, vz: 160 + st.rng() * 120, s: 3 + st.rng() * 3 }); } } }
  for (const g of st.rings) g.t += dt; st.rings = st.rings.filter(g => g.t < R.SPLASH_RING);
  for (const d of st.drops) { d.x += d.vx * dt; d.y += d.vy * dt; d.vz -= 900 * dt; d.z += d.vz * dt; } st.drops = st.drops.filter(d => d.z > -2);
  WW.Deco.update(st, dt);
  if (st.over) st.overT += dt;
};
WW.jumpDistance = hold => { const C = WW.CONFIG; return Math.max(C.JUMP_MIN, C.JUMP_PX_PER_S * Math.min(C.CHARGE_MAX_TIME, hold)); };
function startJump(st, hold) {
  const C = WW.CONFIG, F = st.frog, nx = WW.nextPad(st), d = WW.jumpDistance(hold);
  let dx = nx.x - F.x, dy = nx.y - F.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  F.jump = { x0: F.x, y0: F.y, x1: F.x + dx * d, y1: F.y + dy * d, T: C.AIR_TIME + (C.AIR_TIME_PER_PX || 0) * d, H: C.ARC_H_BASE + C.ARC_H_PER_PX * d, hold, d };
  F.flip = dx < 0; F.mode = 'air'; F.t = 0; F.charge = 0; st.particles = [];
  addRipple(st, WW.curPad(st), 0.25 + 0.25 * Math.min(1, hold / 0.8));
  { const cp = WW.curPad(st); WW.Deco.scare(st, cp.x, cp.y, cp.vr * WW.DECO.SCARE_TAKEOFF, 0.4); }   // smaller take-off scare
  st.events.push('chargeStop', 'jump');
}
// water rings that spread outward from a pad's rim (landing = strong, take-off push = subtle)
function addRipple(st, pd, str) { const C = WW.CONFIG, n = str > 0.6 ? 3 : 2;
  for (let i = 0; i < n; i++) st.waterRipples.push({ pad: pd, t: -i * 0.16, T: C.RIPPLE_TIME * (0.8 + 0.4 * str), str }); }
function padDist(pd, x, y) { const u = (x - pd.x) / pd.r, v = (y - pd.y) / pd.ry;   // 1 = rim
  return pd.shape === 'diamond' ? Math.abs(u) + Math.abs(v) : Math.sqrt(u * u + v * v); }
WW.padDist = padDist;
function startPan(st) { const t = WW.camTarget(st); st.cam.pan = { t: 0, x0: st.cam.x, y0: st.cam.y, z0: st.cam.z, x1: t.x, y1: t.y, z1: t.z }; }
function toWater(st, x, y) {
  const F = st.frog; F.mode = 'water'; F.t = 0; st.failText = WW.Juice ? WW.Juice.failLine(st) : '扑通！'; st.splash = { x, y, t: 0, frame: 'water_1', alpha: 1, flip: F.flip };
  st.events.push('splash');
  if (st.score > st.best) { st.best = st.score; try { localStorage.setItem('ww_best', st.best); } catch (e) {} }
}
function land(st) {
  const C = WW.CONFIG, F = st.frog, nx = WW.nextPad(st), cur = WW.curPad(st);
  F.h = 0; F.x = F.jump.x1; F.y = F.jump.y1;
  const dn = padDist(nx, F.x, F.y), dc = padDist(cur, F.x, F.y);
  if (dn <= 1) {
    let gain = 1, cen = false; const BP = WW.BONUS_PADS && WW.BONUS_PADS[nx.kind], mul = BP ? BP.mul : 1;
    st.jumps++; if (dn <= (nx.cr || C.CENTER_RADIUS)) { cen = true; st.combo++; st.perfects++; gain = 2 * st.combo; nx.ripple = 0; st.events.push('perfect'); } else st.combo = 0;
    gain *= mul; nx.used = true;   // v11 bonus platform (×mul, stacks with centre)
    const prev = st.score; st.score += gain; (st.fbq || (st.fbq = [])).push({ type: 'land', center: cen, combo: st.combo, gain, mul, prev, pad: nx, dn }); st.popups.push({ x: F.x, y: F.y - 120, t: 0, text: '+' + WW.fmtCoins(WW.Eco ? WW.Eco.rainBoost(WW.Eco.landingCoins(cen, st.combo, mul)) : gain) + (mul > 1 ? ' ×' + mul : '') + (WW.Late && WW.Late.rainOn ? ' ☔' : WW.Late && WW.Late.windOn ? ' 🌬' : ''), rain: !!(WW.Late && WW.Late.rainOn), wind: !!(WW.Late && WW.Late.windOn), perfect: cen || mul > 1 });
    const str = Math.min(1, 0.45 + 0.35 * (F.jump.d / 450) + (cen ? 0.35 : 0));
    const K = WW.DECO; WW.Deco.scare(st, nx.x, nx.y, nx.vr * K.SCARE_LAND * (cen ? K.SCARE_CENTER : 1) * (nx.bonus ? 1.3 : 1), 1);   // v12 scare
    if (cen) st.slow = WW.JUICE.SLOWMO_TIME;   // v12 brief slow-mo on a perfect hit
    nx.sink = 0; nx.sinkV = C.LAND_SINK_V * (0.6 + 0.6 * str); addRipple(st, nx, str); st.events.push('land'); F.mode = 'land'; F.t = 0; F.lastLand = { pad: 'next', dn, gain };
    WW.spawnNext(st, true); startPan(st);
  } else if (dc <= 1) {
    cur.sinkV = C.LAND_SINK_V * 0.5; addRipple(st, cur, 0.3); st.events.push('land'); F.mode = 'land'; F.t = 0; F.lastLand = { pad: 'same', dn: dc, gain: 0 };
  } else {
    const near = dn < dc ? nx : cur, dd = Math.min(dn, dc);
    { const L = Math.hypot(nx.x - F.jump.x0, nx.y - F.jump.y0), over = F.jump.d > L, px = Math.round((dd - 1) * (near === nx ? nx.r : cur.r));   // v12 near-miss
      if (dd - 1 <= WW.JUICE.NEAR_MISS) (st.fbq || (st.fbq = [])).push({ type: 'miss', over, px, near: near === nx, ratio: dd - 1 }); }
    F.lastLand = { pad: dd <= 1 + C.EDGE_TIP ? 'edge' : 'water', dn: dd };
    if (dd <= 1 + C.EDGE_TIP) { const ox = F.x - near.x, oy = F.y - near.y, L = Math.hypot(ox, oy) || 1;
      F.mode = 'tip'; F.t = 0; F.tip = { x: F.x, y: F.y, ox: ox / L * 50, oy: oy / L * 30, dir: ox >= 0 ? 1 : -1 }; st.events.push('land'); }
    else toWater(st, F.x, F.y);
  }
}

