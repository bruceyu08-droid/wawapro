// 3D pond. The on-screen canvas stays 2D (a second wx.createCanvas blanks iOS).
// An offscreen WebGL view is composited with drawImage. Gameplay fields are read-only.
WW.World3D = (function () {
  const LIFT = 0.82;
  const ID = { right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], forward: [0, 0, -1] };
  const PH = { lily: 78, wood: 92, cap: 70, tin: 96, box: 100, raft: 66, soap: 74, milk: 118 };
  const PC = {
    lily: [0.64, 0.84, 0.30], wood: [0.78, 0.52, 0.26], cap: [0.93, 0.95, 0.97], tin: [0.32, 0.74, 0.88],
    box: [0.84, 0.58, 0.28], raft: [0.72, 0.78, 0.34], soap: [0.98, 0.72, 0.80], milk: [0.97, 0.95, 0.90],
  };
  // Toy sun: shadows fall down-screen (+z) and a little to the right (+x), same for every object.
  const SHX = 36, SHZ = 78;
  const GREEN = [0.46, 0.74, 0.28], BELLY = [0.94, 0.92, 0.70], EYE = [0.97, 0.98, 0.96], PUPIL = [0.08, 0.1, 0.08];
  let on = false, pack = null, glFailed = false, reason = '', lastT = 0, prevMode = '', smOn = false;
  let pose = null, warned = false;
  const sm = { yaw: 0, yawV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, fold: 0.35, foldV: 0, trail: 0, trailV: 0, blinkT: 1.4, blinking: 0 };
  const feel = { x: 0, y: 0, vx: 0, vy: 0 };
  const motes = [], ripples = [];
  const M = new Float32Array(16), NM = new Float32Array(9), PADU = new Float32Array(32), RIPU = new Float32Array(16);
  const texCache = typeof WeakMap === 'function' ? new WeakMap() : null;

  function zoomOf(st) { const c = st.cam || { z: 1 }; return (c.z || 1) * (1 + (c.punch || 0)); }
  function project(st, x, y, h) {
    const Z = zoomOf(st), C = WW.CONFIG, cam = st.cam || { x: 0, y: 0 };
    return [C.CAM_SX + (x - cam.x) * Z + feel.x, C.CAM_SY + (y - cam.y) * Z - (h || 0) * Z * LIFT + feel.y];
  }
  function liftScale(st) { return zoomOf(st) * LIFT; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function scl(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len(a) { return Math.hypot(a[0], a[1], a[2]); }
  function norm(a) { const L = len(a) || 1; return [a[0] / L, a[1] / L, a[2] / L]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rotAround(v, axis, ang) {
    const c = Math.cos(ang), s = Math.sin(ang), cr = cross(axis, v), dt = dot(axis, v);
    return [v[0] * c + cr[0] * s + axis[0] * dt * (1 - c), v[1] * c + cr[1] * s + axis[1] * dt * (1 - c), v[2] * c + cr[2] * s + axis[2] * dt * (1 - c)];
  }
  function axes(yaw, pitch, roll) {
    const fx = Math.sin(yaw), fz = -Math.cos(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    let right = [Math.cos(yaw), 0, Math.sin(yaw)];
    let up = [fx * sp, cp, fz * sp];
    let back = [-fx * cp, sp, -fz * cp];
    if (roll) { const f = [-back[0], -back[1], -back[2]]; right = rotAround(right, f, roll); up = rotAround(up, f, roll); }
    return { right: right, up: up, back: back, forward: [-back[0], -back[1], -back[2]] };
  }
  function rgbToHsl(r, g, b) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, s, l];
  }
  function hslToRgb(h, s, l) {
    if (s <= 0) return [l, l, l];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = (t + 1) % 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
  }
  function skinInfo() {
    try {
      const id = WW.Prog && WW.Prog.skin, list = WW.UNLOCKS && WW.UNLOCKS.skins;
      const sk = list && list.find(q => q.id === id);
      if (!sk) return { hue: null, sat: 1, light: 1, fx: null };
      return { hue: sk.hue, sat: sk.sat || 1, light: sk.light || 1, fx: sk.fx || null };
    } catch (e) { return { hue: null, sat: 1, light: 1, fx: null }; }
  }
  function tint(rgb, sk, time, amt) {
    if (!sk || (sk.hue == null && sk.fx !== 'rainbow') || amt <= 0) return rgb;
    const hue = sk.fx === 'rainbow' ? ((time * 0.12) % 1) : sk.hue / 360;
    const hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    const h = hue;
    const s = clamp(hsl[1] * sk.sat, 0, 1);
    const l = clamp(hsl[2] * (1 + (sk.light - 1) * amt), 0.12, 0.82);
    const c = hslToRgb(h, s, l);
    return [rgb[0] + (c[0] - rgb[0]) * amt, rgb[1] + (c[1] - rgb[1]) * amt, rgb[2] + (c[2] - rgb[2]) * amt];
  }
  function nightK(st) { try { return (WW.Juice && WW.Juice.night && WW.Juice.night(st).night) || 0; } catch (e) { return 0; } }
  function padH(pd) { return PH[pd.kind] || 18; }
  function riseY(st, pd) {
    const R = WW.RISE; if (!R) return 0;
    const t = pd.age == null ? 99 : pd.age;
    const idle = R.IDLE_AMP * Math.sin((st.time || 0) * 2 * Math.PI * R.IDLE_HZ + (pd.id || 0) * 1.7);
    if (t >= R.TOTAL) return idle;
    if (t < R.SURFACE) {
      const u = t <= R.SIL_END ? 0 : (t - R.SIL_END) / (R.SURFACE - R.SIL_END);
      const e = u <= 0 ? 0 : 1 - (1 - clamp(u, 0, 1)) * (1 - clamp(u, 0, 1));
      return (e - 1) * 86;
    }
    const b = t - R.SURFACE, env = Math.exp(-R.BOB_DECAY * b), s = Math.sin(2 * Math.PI * b / R.BOB_PERIOD);
    return -R.BOB_AMP * env * s * 1.6 + idle * (b / (R.TOTAL - R.SURFACE));
  }
  function wobble(pd) {
    const R = WW.RISE; if (!R || pd.age == null || pd.age < R.SURFACE || pd.age >= R.TOTAL) return 1;
    const b = pd.age - R.SURFACE, env = Math.exp(-R.BOB_DECAY * b), s = Math.sin(2 * Math.PI * b / R.BOB_PERIOD);
    return 1 + R.WOBBLE * env * s * 2.4;
  }
  function topY(st, pd) {
    const bob = WW.Late && WW.Late.bob ? WW.Late.bob(pd) : 0;
    return padH(pd) + riseY(st, pd) - (pd.sink || 0) + bob;
  }
  function groundY(st) {
    const F = st.frog;
    if (!F || F.mode === 'water') return 4;
    if (F.mode === 'tip') return 8;
    if ((F.mode === 'air' || F.mode === 'pop') && F.jump && WW.curPad && WW.nextPad) {
      const a = WW.curPad(st), b = WW.nextPad(st);
      const p = clamp(F.t / (F.jump.T || 0.45), 0, 1);
      const ya = a ? topY(st, a) : 16, yb = b ? topY(st, b) : ya;
      return ya * (1 - p) + yb * p;
    }
    const p = WW.curPad ? WW.curPad(st) : null;
    return p ? topY(st, p) : 16;
  }
  function spring(key, target, dt, freq, ang) {
    let cur = sm[key], vel = sm[key + 'V'] || 0;
    const err = ang ? angDiff(cur, target) : target - cur, w = freq;
    vel += (err * w * w - vel * (1.7 * w)) * dt;
    cur += vel * dt;
    sm[key] = cur; sm[key + 'V'] = vel;
  }
  function targets(st) {
    const F = st.frog, t = st.time || 0, nx = WW.nextPad ? WW.nextPad(st) : null;
    let yaw = sm.yaw;
    if (nx) { const dx = nx.x - F.x, dy = nx.y - F.y; if (dx * dx + dy * dy > 9) yaw = Math.atan2(dx, -dy); }
    let pitch = Math.sin(t * 0.55) * 0.05, roll = (F.rot || 0) * 0.2, fold = 0.34, trail = 0;
    const mode = F.mode, C = WW.CONFIG;
    if (mode === 'charge') {
      const k = clamp((F.charge || 0) / (C.CHARGE_MAX_TIME || 1.2), 0, 1);
      fold = 0.34 + 0.95 * k; pitch = 0.32 * k;
    } else if (mode === 'air' && F.jump) {
      const p = clamp(F.t / (F.jump.T || 0.45), 0, 1);
      pitch = p < 0.42 ? -0.7 * (1 - p / 0.42) : 0.9 * ((p - 0.42) / 0.58);
      fold = 0.12; trail = p < 0.1 ? 0.25 : (p < 0.75 ? 1 : 0.35);
    } else if (mode === 'land') {
      const q = clamp(F.t / (C.LAND_TIME || 0.18), 0, 1), s = Math.sin(Math.PI * q);
      fold = 0.34 + 0.75 * s; pitch = 0.4 * s;
    } else if (mode === 'turn') { fold = 0.5; pitch = -0.12; }
    else if (mode === 'tip') {
      const q = clamp(F.t / (C.TIP_TIME || 0.28), 0, 1);
      pitch = 0.45 + q * 1.15; roll = F.rot || 0; trail = 0.55; fold = 0.2;
    } else if (mode === 'pop') { pitch = -0.4; fold = 0.18; trail = 0.25; }
    else if (mode === 'water') {
      const q = clamp(((st.splash && st.splash.t) || 0) / 0.5, 0, 1);
      pitch = 0.55 + q * 0.9; trail = 0.75; roll = Math.sin(t * 4) * 0.25;
    }
    if (st.emo && WW.Juice && WW.Juice.frogMod) roll += WW.Juice.frogMod(st).rot || 0;
    return { yaw: yaw, pitch: pitch, roll: roll, fold: fold, trail: trail };
  }
  function spray(x, z, y, n, power) {
    for (let i = 0; i < n && motes.length < 40; i++) {
      const a = Math.random() * Math.PI * 2, sp = (46 + Math.random() * 100) * power;
      motes.push({ x: x + Math.cos(a) * 8, y: y + 6, z: z + Math.sin(a) * 8, vx: Math.cos(a) * sp, vy: (80 + Math.random() * 170) * power, vz: Math.sin(a) * sp * 0.75, r: 2.2 + Math.random() * 2.4, t: 0, life: 0.42 + Math.random() * 0.32 });
    }
    if (ripples.length < 14) ripples.push({ x: x, z: z, t: 0, T: 0.55, r0: 10, r1: 34 + 24 * power });
  }
  function burst(st, to) {
    const F = st.frog, y = groundY(st);
    if (to === 'air') { feel.y -= 8; spray(F.x, F.y, y, 10, 0.85); }
    else if (to === 'land') { feel.y += 14; feel.x += (Math.random() - 0.5) * 3; spray(F.x, F.y, y, 14, 1.1); }
    else if (to === 'water') { feel.y += 16; feel.x += (Math.random() - 0.5) * 5; spray(F.x, F.y, 8, 18, 1.4); }
    feel.x = clamp(feel.x, -22, 22); feel.y = clamp(feel.y, -22, 22);
  }
  function step(st) {
    const now = st.time || 0;
    let dt = now - lastT;
    if (!(dt > 0) || dt > 0.08) dt = 1 / 60;
    lastT = now;
    const F = st.frog || { mode: 'idle', x: 0, y: 0 };
    const tgt = targets(st);
    if (!smOn) { sm.yaw = tgt.yaw; sm.pitch = tgt.pitch; sm.roll = tgt.roll; sm.fold = tgt.fold; sm.trail = tgt.trail; prevMode = F.mode; smOn = true; }
    else if (F.mode !== prevMode) { burst(st, F.mode); prevMode = F.mode; }
    spring('yaw', tgt.yaw, dt, 9, true);
    spring('pitch', tgt.pitch, dt, 8, false);
    spring('roll', tgt.roll, dt, 10, false);
    spring('fold', tgt.fold, dt, 9, false);
    spring('trail', tgt.trail, dt, 16, false);
    feel.vx += (-feel.x * 72 - feel.vx * 12) * dt; feel.vy += (-feel.y * 72 - feel.vy * 12) * dt;
    feel.x += feel.vx * dt; feel.y += feel.vy * dt;
    sm.blinkT -= dt;
    if (sm.blinkT <= 0) { sm.blinking = 0.11; sm.blinkT = 2.1 + Math.random() * 2.6; }
    if (sm.blinking > 0) sm.blinking -= dt;
    for (let i = 0; i < motes.length; i++) {
      const d = motes[i]; d.t += dt; d.vy -= 680 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < 2 && d.vy < 0) d.t = d.life;
    }
    for (let i = motes.length - 1; i >= 0; i--) if (motes[i].t >= motes[i].life) motes.splice(i, 1);
    for (let i = 0; i < ripples.length; i++) ripples[i].t += dt;
    for (let i = ripples.length - 1; i >= 0; i--) if (ripples[i].t >= ripples[i].T) ripples.splice(i, 1);
    const surf = groundY(st);
    const mode = F.mode;
    let extra = 0, hipLift = 36 * (F.sy || 1);
    if (mode === 'air' || mode === 'pop' || mode === 'turn' || mode === 'tip') extra = F.h || 0;
    if (mode === 'water') { extra = -clamp(((st.splash && st.splash.t) || 0) / 0.55, 0, 1) * 52; hipLift = 18; }
    const mod = st.emo && WW.Juice && WW.Juice.frogMod ? WW.Juice.frogMod(st) : { sx: 1, sy: 1 };
    const look = (mode === 'idle' || mode === 'land') ? 1 : 0;
    const t = st.time || 0;
    const sk = skinInfo();
    pose = {
      x: F.x, z: F.y, hip: surf + hipLift + extra,
      axes: axes(sm.yaw, sm.pitch, sm.roll),
      head: axes(sm.yaw + Math.sin(t * 0.48) * 0.24 * look, sm.pitch + Math.sin(t * 0.36) * 0.09 * look + (mode === 'charge' ? 0.16 : 0), sm.roll * 0.35),
      surface: surf, flying: mode === 'air' || mode === 'pop' || mode === 'tip' || mode === 'water',
      sx: (F.sx || 1) * (mod.sx || 1), sy: (F.sy || 1) * (mod.sy || 1),
      blink: sm.blinking > 0 ? 1 : (mode === 'charge' ? 0.4 : 0),
      skin: sk, mode: mode, time: t, breath: 1 + Math.sin(t * 2.3) * (mode === 'air' ? 0.01 : 0.03),
    };
  }
  function bpt(lx, ly, lz) {
    const A = pose.axes;
    return [pose.x + A.right[0] * lx + A.up[0] * ly + A.back[0] * lz, pose.hip + A.right[1] * lx + A.up[1] * ly + A.back[1] * lz, pose.z + A.right[2] * lx + A.up[2] * ly + A.back[2] * lz];
  }
  function hpt(lx, ly, lz) {
    const o = bpt(0, 26, -16), H = pose.head;
    return [o[0] + H.right[0] * lx + H.up[0] * ly + H.back[0] * lz, o[1] + H.right[1] * lx + H.up[1] * ly + H.back[1] * lz, o[2] + H.right[2] * lx + H.up[2] * ly + H.back[2] * lz];
  }
  function ik2(hip, foot, L1, L2, pole) {
    let delta = sub(foot, hip);
    let dist = len(delta);
    const maxL = L1 + L2 - 0.6, minL = Math.abs(L1 - L2) + 0.6;
    if (dist < 0.001) delta = [0, -1, 0];
    dist = clamp(dist < 0.001 ? 1 : dist, minL, maxL);
    const alongN = norm(delta);
    const reach = add(hip, scl(alongN, dist));
    const cosA = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const along = scl(alongN, cosA * L1);
    const height = Math.sqrt(Math.max(0, 1 - cosA * cosA)) * L1;
    let n = sub(pole, hip);
    n = sub(n, scl(alongN, dot(n, alongN)));
    if (len(n) < 1e-3) n = Math.abs(alongN[1]) < 0.9 ? cross(alongN, [0, 1, 0]) : cross(alongN, [1, 0, 0]);
    const knee = add(hip, add(along, scl(norm(n), height)));
    return [hip, knee, reach];
  }
  function segBasis(p0, p1) {
    const d = sub(p1, p0), L = len(d) || 0.001, up = [d[0] / L, d[1] / L, d[2] / L];
    const a = Math.abs(up[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
    const right = norm(cross(a, up));
    const back = cross(right, up);
    return { right: right, up: up, back: back, len: L, p0: p0 };
  }

  function gather(st) {
    const parts = [], F = st.frog, t = st.time || 0;
    const sk = pose.skin, body = tint(GREEN, sk, t, 1), belly = tint(BELLY, sk, t, 0.22);
    const specB = sk.fx === 'sheen' ? 0.55 + 0.25 * Math.max(0, Math.sin(t * 1.7)) : 0.08;
    const glow = sk.fx === 'glow' ? 0.22 : (sk.fx === 'rainbow' ? 0.12 : 0);
    function push(p) { p.z = p.pos ? p.pos[2] : (p.p0 ? p.p0[2] : 0); parts.push(p); }
    const cam = st.cam || { x: 0, y: 0 };
    const Z = zoomOf(st), C = WW.CONFIG;
    function vis(x, z, m) { return Math.abs(x - cam.x) < C.W / (2 * Z) + (m || 90) && Math.abs(z - cam.y) < C.H / (2 * Z) + (m || 90); }
    const night = nightK(st);
    const focus = WW.nextPad ? WW.nextPad(st) : null;
    const cur = WW.curPad ? WW.curPad(st) : null;
    (st.pads || []).forEach(pd => {
      if (!vis(pd.x, pd.y, pd.r + 40)) return;
      const kind = pd.kind || 'lily', art = WW.PAD_ART && WW.PAD_ART[kind];
      const diamond = (art && art.shape === 'diamond') || pd.shape === 'diamond';
      const h = padH(pd), top = topY(st, pd), sway = WW.Late && WW.Late.sway ? WW.Late.sway(pd) : 0;
      const x = pd.x + sway, z = pd.y, wb = wobble(pd);
      let tiltP = 0, tiltR = 0;
      if (F && F.mode === 'charge' && pd === cur) {
        const k = clamp((F.charge || 0) / (C.CHARGE_MAX_TIME || 1.2), 0, 1);
        tiltR = ((F.x - pd.x) / (pd.r || 1)) * 0.12 * k;
        tiltP = ((F.y - pd.y) / (pd.ry || pd.r || 1)) * 0.12 * k;
      }
      const A = axes(((pd.id || 0) % 7) * 0.55, tiltP, tiltR);
      const bottom = [x - A.up[0] * (1 - A.up[1]) * h * 0.15, top - A.up[1] * h, z - A.up[2] * (1 - A.up[1]) * h * 0.15];
      // Keep the top centre on (x, top, z) when the pad is level.
      bottom[0] = x - A.up[0] * h; bottom[1] = top - A.up[1] * h; bottom[2] = z - A.up[2] * h;
      const rx = (pd.r || 40) * wb, rz = (pd.ry || rx) * wb;
      let warm = 0;
      if (pd === focus && F.mode !== 'charge') warm = 0.1 * (1 - night * 0.55);
      if (pd === cur && F.mode === 'charge') warm = 0.2 * (1 - night * 0.4);
      // Visual thickness only. topY / PH / pd.r stay the jump surface.
      const VIS = { lily: 16, wood: 22, cap: 14, tin: 20, box: 28, raft: 16, soap: 14, milk: 36 };
      const TOY = { lily: 'lily', wood: 'wood', cap: 'cap', tin: 'tin', box: 'crate', raft: 'raft', soap: 'soap', milk: 'milk' };
      const vh = VIS[kind] || 16;
      bottom[0] = x - A.up[0] * vh; bottom[1] = top - A.up[1] * vh; bottom[2] = z - A.up[2] * vh;
      const gloss = (kind === 'tin' || kind === 'cap') ? 0.55 : (kind === 'soap' ? 0.28 : 0.12);
      push({ kind: 'toy', toy: TOY[kind] || 'lily', pos: bottom, axes: A, radii: [rx, vh, rz], color: [1, 1, 1], spec: gloss, alpha: 1, lit: 1, warm: warm, glow: kind === 'lily' ? 0.03 : 0, night: night });
      if (pd.bonus || (WW.BONUS_PADS && WW.BONUS_PADS[kind] && !pd.used)) {
        push({ kind: 'ring', pos: [x, top + 3.5, z], radii: [rx * 1.08, 2.4, rz * 1.08], color: [1, 0.84, 0.32], spec: 0.3, alpha: 0.62, lit: 1, warm: 0.45, night: 0 });
      }
      if (F && pd === cur && (F.mode === 'idle' || F.mode === 'charge' || F.mode === 'land' || F.mode === 'turn')) {
        push({ kind: 'ell', pos: [F.x + 14, top + 1.6, F.y + 34], axes: ID, radii: [20, 0.4, 36], color: [0.05, 0.1, 0.08], spec: 0, alpha: 0.3, lit: 0, warm: 0, night: 0 });
      }
    });
    // frog
    if (F && F.mode !== 'water' || (F && st.splash && st.splash.t < 0.7)) {
      const plant = clamp(1 - sm.trail, 0, 1);
      for (const side of [-1, 1]) {
        const socket = bpt(side * 18, -4, 6);
        const plantFoot = [
          pose.x + pose.axes.right[0] * side * (28 + sm.fold * 10) + pose.axes.forward[0] * (10 + sm.fold * 4),
          pose.surface + 2.2,
          pose.z + pose.axes.right[2] * side * (28 + sm.fold * 10) + pose.axes.forward[2] * (10 + sm.fold * 4),
        ];
        const trailFoot = bpt(side * 20, 4, 30 + sm.trail * 14);
        const ankle = lerp3(trailFoot, plantFoot, plant);
        const pole = add(socket, add(scl(pose.axes.right, side * 40), scl(pose.axes.up, 14)));
        const chain = ik2(socket, ankle, 28, 26, pole);
        const toeDir = plant > 0.45 ? pose.axes.forward : pose.axes.back;
        let toe = add(chain[2], scl(toeDir, 20));
        if (plant > 0.45) toe[1] = pose.surface + 2;
        const limb = body;
        function pushLimb(p0, p1, rad) {
          if (len(sub(p1, p0)) < 0.5) return;
          const B = segBasis(p0, p1);
          push({ kind: 'toy', toy: 'limb', pos: p0, axes: { right: B.right, up: B.up, back: B.back }, radii: [rad, B.len, rad], color: limb, spec: specB, alpha: 1, lit: 1, glow: glow, night: night * 0.35 });
        }
        pushLimb(chain[0], chain[1], 9.5);
        pushLimb(chain[1], chain[2], 6.4);
        const footA = { right: pose.axes.right, up: pose.axes.up, back: [-pose.axes.forward[0], -pose.axes.forward[1], -pose.axes.forward[2]] };
        push({ kind: 'toy', toy: 'web', pos: chain[2], axes: footA, radii: [11, 5, 18], color: limb, spec: 0.12, alpha: 1, lit: 1, glow: 0.04, night: night * 0.3 });
        const sh = bpt(side * 16, 12, -8), hand = bpt(side * 20, 4 - sm.fold * 10, -18 + sm.trail * 22);
        pushLimb(sh, hand, 4.6);
      }
      push({ kind: 'toy', toy: 'frogBody', pos: bpt(0, -14, 6), axes: pose.axes, radii: [34 * pose.sx, 34 * pose.sy * pose.breath, 28], color: body, spec: specB, alpha: 1, lit: 1, warm: F.mode === 'charge' ? 0.12 : 0, glow: glow, night: night * 0.25 });
      push({ kind: 'ell', pos: bpt(0, -2, -10), axes: pose.axes, radii: [16 * pose.sx, 8 * pose.sy, 10], color: belly, spec: 0.08, alpha: 1, lit: 1, glow: 0, night: night * 0.15 });
      push({ kind: 'toy', toy: 'frogHead', pos: hpt(0, -6, 2), axes: pose.head, radii: [22, 20 * (pose.blink > 0.8 ? 0.92 : 1), 18], color: body, spec: specB, alpha: 1, lit: 1, glow: glow, night: night * 0.2 });
      if (sk.fx === 'sheen') {
        const glint = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.7));
        push({ kind: 'ell', pos: hpt(-6, 8, -16), axes: pose.head, radii: [7, 3.2, 2.4], color: [1, 0.98, 0.9], spec: 0.2, alpha: 0.55 * glint, lit: 0, night: 0 });
      }
      const eyeY = pose.blink > 0.5 ? 1.6 : 10;
      for (const s of [-1, 1]) {
        push({ kind: 'ell', pos: hpt(s * 12, 7, -14), axes: pose.head, radii: [10.5, eyeY, 10], color: EYE, spec: 0.55, alpha: 1, lit: 1, glow: 0, night: 0 });
        if (pose.blink < 0.5) {
          push({ kind: 'ell', pos: hpt(s * 12.4, 6.4, -22), axes: pose.head, radii: [4.2, 4.6, 3.6], color: PUPIL, spec: 0.15, alpha: 1, lit: 1, night: 0 });
          push({ kind: 'ell', pos: hpt(s * 14.6, 10.2, -22), axes: pose.head, radii: [2.1, 2.1, 1.4], color: [1, 1, 1], spec: 0, alpha: 0.95, lit: 0, night: 0 });
        }
        push({ kind: 'ell', pos: hpt(s * 14, 1, -8), axes: pose.head, radii: [5.5, 3.2, 3.4], color: [0.9, 0.42, 0.4], spec: 0.1, alpha: 0.85, lit: 1, night: 0 });
      }
      push({ kind: 'ell', pos: hpt(0, -3, -16), axes: pose.head, radii: [9, 2.2, 3], color: [0.18, 0.12, 0.08], spec: 0.05, alpha: 1, lit: 1, night: 0 });
      if (sk.fx === 'crown') {
        push({ kind: 'toy', toy: 'crown', pos: hpt(0, 14, 2), axes: pose.head, radii: [18, 16, 18], color: [1, 1, 1], spec: 0.7, alpha: 1, lit: 1, warm: 0.2, night: 0 });
      }
    }
    function seat(x, z, rx, rz) {
      push({ kind: 'ell', pos: [x + rx * 1.2, 1.2, z + rz * 2.15], axes: ID, radii: [rx * 0.8, 0.4, rz * 1.7], color: [0.05, 0.12, 0.16], spec: 0, alpha: 0.32, lit: 0, night: 0 });
    }
    // pond life
    let decoN = 0;
    (st.deco || []).forEach(d => {
      if (decoN > 26 || !vis(d.x, d.y, d.size || 40)) return;
      decoN++;
      const sz = d.size || 40, yb = d.layer === 'surf' ? 3 : -2;
      if (d.kind === 'weed' || (d.name && d.name.indexOf('waterweed') === 0)) {
        seat(d.x, d.y, sz * 0.22, sz * 0.16);
        const sway = Math.sin(t * 1.3 + (d.ph || 0)) * 0.18;
        const A = axes(sway, 0, sway * 0.6);
        push({ kind: 'toy', toy: 'weed', pos: [d.x, -2, d.y], axes: A, radii: [sz * 0.55, sz * 0.72, sz * 0.42], color: [1, 1, 1], spec: 0.06, alpha: 1, lit: 1, glow: 0.04, night: night });
      } else if (!d.kind && d.name && d.name.indexOf('stone') === 0) {
        seat(d.x, d.y, sz * 0.55, sz * 0.4);
        push({ kind: 'toy', toy: 'stone', pos: [d.x, 1, d.y], axes: axes((d.ph || 0) * 0.2, 0, 0), radii: [sz * 0.58, sz * 0.4, sz * 0.48], color: [1.05, 1.02, 0.98], spec: 0.1, alpha: 1, lit: 1, night: night });
      } else if (d.kind === 'crab') {
        const A = axes(d.rot || 0, 0, 0), leg = d.leg || 0;
        seat(d.x, d.y, sz * 0.48, sz * 0.32);
        push({ kind: 'toy', toy: 'crab', pos: [d.x, 2, d.y], axes: A, radii: [sz * 0.46, sz * 0.22, sz * 0.36], color: [1, 1, 1], spec: 0.22, alpha: 1, lit: 1, night: night });
        for (const s of [-1, 1]) {
          const clawP = bptSafe(A, d.x, 4, d.y, s * sz * 0.42, 2, -sz * 0.22);
          const CA = axes((d.rot || 0) + s * (0.7 + leg * 0.35), 0.15, s * 0.4);
          push({ kind: 'toy', toy: 'claw', pos: clawP, axes: CA, radii: [sz * 0.22, sz * 0.18, sz * 0.38], color: [1, 1, 1], spec: 0.28, alpha: 1, lit: 1, night: night });
          for (let i = 0; i < 3; i++) {
            const bead = bptSafe(A, d.x, 3, d.y, s * sz * (0.22 + i * 0.14), 1.5, sz * (0.08 + i * 0.08));
            push({ kind: 'ell', pos: bead, axes: ID, radii: [sz * 0.045, sz * 0.045, sz * 0.045], color: [0.92, 0.38, 0.2], spec: 0.2, alpha: 1, lit: 1, night: night });
          }
          const stalk = bptSafe(A, d.x, 8, d.y, s * sz * 0.14, 0, -sz * 0.16);
          const eye = bptSafe(A, d.x, sz * 0.18, d.y, s * sz * 0.16, sz * 0.1, -sz * 0.24);
          const SB = segBasis(stalk, eye);
          push({ kind: 'toy', toy: 'limb', pos: stalk, axes: { right: SB.right, up: SB.up, back: SB.back }, radii: [sz * 0.025, SB.len, sz * 0.025], color: [0.9, 0.36, 0.18], spec: 0.15, alpha: 1, lit: 1, night: night });
          push({ kind: 'ell', pos: eye, axes: ID, radii: [sz * 0.055, sz * 0.055, sz * 0.055], color: EYE, spec: 0.45, alpha: 1, lit: 1, night: 0 });
          push({ kind: 'ell', pos: [eye[0], eye[1] + 0.4, eye[2]], axes: ID, radii: [sz * 0.022, sz * 0.022, sz * 0.022], color: PUPIL, spec: 0.1, alpha: 1, lit: 1, night: 0 });
        }
      } else if (d.kind === 'lobster') {
        const A = axes((d.rot || 0) - Math.PI / 2, 0, 0), flick = d.flick || 0;
        seat(d.x, d.y, sz * 0.36, sz * 0.22);
        const bodyA = { right: A.right, up: A.up, back: A.forward };
        push({ kind: 'toy', toy: 'lobster', pos: [d.x, sz * 0.12, d.y], axes: bodyA, radii: [sz * 0.22, sz * 0.16, sz * 0.42], color: [1, 1, 1], spec: 0.2, alpha: 1, lit: 1, night: night });
        const fanA = axes((d.rot || 0) - Math.PI / 2 + flick * 0.8, flick * 0.4, 0);
        const fan = bptSafe(A, d.x, 4, d.y, 0, 0, sz * 0.36);
        push({ kind: 'toy', toy: 'fantail', pos: fan, axes: { right: fanA.right, up: fanA.up, back: fanA.forward }, radii: [sz * 0.28, sz * 0.08, sz * 0.22], color: [1, 1, 1], spec: 0.12, alpha: 1, lit: 1, glow: 0.03, night: night });
        for (const s of [-1, 1]) {
          const clawP = bptSafe(A, d.x, 5, d.y, s * sz * 0.28, 1, -sz * 0.28);
          const CA = axes((d.rot || 0) + s * 0.9, 0.2, s * 0.3);
          push({ kind: 'toy', toy: 'claw', pos: clawP, axes: CA, radii: [sz * 0.12, sz * 0.1, sz * 0.22], color: [1, 0.92, 0.88], spec: 0.25, alpha: 1, lit: 1, night: night });
        }
      } else if (d.kind === 'tadpole') {
        const wag = Math.sin(t * 8 + (d.ph || 0));
        const A = axes(d.rot || 0, 0, wag * 0.15);
        seat(d.x, d.y, sz * 0.3, sz * 0.16);
        const bodyA = { right: A.right, up: A.up, back: A.forward };
        push({ kind: 'toy', toy: 'tadpole', pos: [d.x, 2, d.y], axes: bodyA, radii: [sz * 0.42, sz * 0.28, sz * 0.48], color: [1, 1, 1], spec: 0.14, alpha: 1, lit: 1, night: night });
        const eye = bptSafe(A, d.x, sz * 0.16, d.y, sz * 0.1, sz * 0.06, -sz * 0.18);
        push({ kind: 'ell', pos: eye, axes: ID, radii: [sz * 0.07, sz * 0.07, sz * 0.07], color: EYE, spec: 0.4, alpha: 1, lit: 1, night: 0 });
        push({ kind: 'ell', pos: eye, axes: ID, radii: [sz * 0.03, sz * 0.03, sz * 0.03], color: PUPIL, spec: 0.1, alpha: 1, lit: 1, night: 0 });
        const tailA = axes((d.rot || 0) + wag * 0.45, 0, 0);
        const tailP = bptSafe(A, d.x, 3, d.y, 0, 0, sz * 0.28);
        push({ kind: 'toy', toy: 'fin', pos: tailP, axes: { right: tailA.right, up: tailA.up, back: tailA.forward }, radii: [sz * 0.04, sz * 0.16, sz * 0.42], color: [0.35, 0.28, 0.2], spec: 0.06, alpha: 0.95, lit: 1, glow: 0.04, night: night });
      } else if (d.kind === 'shrimp') {
        const ox = d.ox || 0;
        const A = axes(t * 0.6 + (d.ph || 0), 0.15, 0);
        seat(d.x + ox, d.y, sz * 0.32, sz * 0.16);
        push({ kind: 'toy', toy: 'shrimp', pos: [d.x + ox, 2, d.y], axes: { right: A.right, up: A.up, back: A.forward }, radii: [sz * 0.34, sz * 0.22, sz * 0.46], color: [1, 1, 1], spec: 0.32, alpha: 1, lit: 1, glow: 0.03, night: night });
      } else if (d.name === 'lotus_flower') {
        seat(d.x, d.y, sz * 0.7, sz * 0.5);
        push({ kind: 'toy', toy: 'lily', pos: [d.x, 1.2, d.y], axes: ID, radii: [sz * 0.55, 6, sz * 0.42], color: [0.85, 1, 0.75], spec: 0.1, alpha: 1, lit: 1, night: night });
        for (let layer = 0; layer < 2; layer++) {
          const n = layer === 0 ? 6 : 5;
          for (let i = 0; i < n; i++) {
            const a = i / n * Math.PI * 2 + layer * 0.4 + t * 0.08;
            const PA = axes(a, 0.85 - layer * 0.25, 0);
            const p = [d.x + Math.cos(a) * sz * (0.08 + layer * 0.04), 8 + layer * 4, d.y + Math.sin(a) * sz * (0.08 + layer * 0.04)];
            push({ kind: 'toy', toy: 'petal', pos: p, axes: PA, radii: [sz * 0.22, sz * 0.16, sz * 0.36], color: layer ? [1, 0.72, 0.82] : [1, 0.45, 0.62], spec: 0.16, alpha: 1, lit: 1, warm: 0.06, glow: 0.05, night: night });
          }
        }
        push({ kind: 'toy', toy: 'pod', pos: [d.x, 12, d.y], axes: ID, radii: [sz * 0.16, sz * 0.1, sz * 0.16], color: [1, 1, 1], spec: 0.2, alpha: 1, lit: 1, warm: 0.12, night: night });
      } else if (d.name === 'duckweed_cluster' || d.name === 'small_lily_leaf') {
        seat(d.x, d.y, sz * 0.4, sz * 0.28);
        const n = d.name === 'duckweed_cluster' ? 4 : 1;
        const tintC = d.name === 'duckweed_cluster' ? [0.75, 1, 0.7] : [0.9, 1, 0.75];
        for (let i = 0; i < n; i++) {
          const a = (d.ph || 0) + i * 1.6;
          const ox = Math.cos(a) * sz * (n > 1 ? 0.2 : 0), oz = Math.sin(a) * sz * (n > 1 ? 0.14 : 0);
          const sc = n > 1 ? 0.22 : 0.34;
          push({ kind: 'toy', toy: 'lily', pos: [d.x + ox, 1.4, d.y + oz], axes: axes(a, 0, 0), radii: [sz * sc, 4, sz * sc * 0.8], color: tintC, spec: 0.1, alpha: 1, lit: 1, night: night });
        }
      } else {
        seat(d.x, d.y, sz * 0.3, sz * 0.2);
        push({ kind: 'toy', toy: 'stone', pos: [d.x, 0, d.y], axes: ID, radii: [sz * 0.32, sz * 0.22, sz * 0.26], color: [0.7, 0.85, 0.65], spec: 0.08, alpha: 1, lit: 1, night: night });
      }
    });
    (st.koi || []).forEach(f => {
      if (!vis(f.x, f.y, f.size || 80)) return;
      const yaw = (f.a || 0) + Math.PI / 2, A = axes(yaw, 0, 0), wag = Math.sin(f.tail || 0) * 0.55;
      const sz = f.size || 80;
      const gold = (f.name || '').indexOf('carp') === 0;
      const tintC = gold ? [1, 0.72, 0.42] : [1, 0.42, 0.32];
      seat(f.x, f.y, sz * 0.28, sz * 0.14);
      const face = { right: A.right, up: A.up, back: A.forward };
      push({ kind: 'toy', toy: 'fish', pos: [f.x, 10, f.y], axes: face, radii: [sz * 0.16, sz * 0.12, sz * 0.3], color: tintC, spec: 0.34, alpha: 1, lit: 1, glow: 0.03, night: night * 0.35 });
      const tailA = axes(yaw + wag, 0, 0);
      const tail = [f.x - A.forward[0] * sz * 0.26, 10, f.y - A.forward[2] * sz * 0.26];
      push({ kind: 'toy', toy: 'tail', pos: tail, axes: { right: tailA.right, up: tailA.up, back: tailA.forward }, radii: [sz * 0.05, sz * 0.16, sz * 0.14], color: tintC, spec: 0.16, alpha: 1, lit: 1, glow: 0.04, night: night * 0.3 });
      for (const s of [-1, 1]) {
        const finP = [f.x + A.right[0] * s * sz * 0.12, 8, f.y + A.right[2] * s * sz * 0.12];
        const FA = { right: A.up, up: [A.right[0] * s, A.right[1] * s, A.right[2] * s], back: A.forward };
        push({ kind: 'toy', toy: 'fin', pos: finP, axes: FA, radii: [sz * 0.025, sz * 0.2, sz * 0.16], color: tintC, spec: 0.1, alpha: 0.95, lit: 1, glow: 0.05, night: night * 0.3 });
      }
      const dorsal = [f.x, 10 + sz * 0.08, f.y];
      push({ kind: 'toy', toy: 'fin', pos: dorsal, axes: { right: A.right, up: A.forward, back: A.up }, radii: [sz * 0.02, sz * 0.1, sz * 0.08], color: tintC, spec: 0.1, alpha: 1, lit: 1, glow: 0.03, night: night * 0.3 });
      const eye = [f.x + A.forward[0] * sz * 0.16 + A.right[0] * sz * 0.07, 12, f.y + A.forward[2] * sz * 0.16 + A.right[2] * sz * 0.07];
      push({ kind: 'ell', pos: eye, axes: ID, radii: [sz * 0.038, sz * 0.038, sz * 0.038], color: EYE, spec: 0.5, alpha: 1, lit: 1, night: 0 });
      push({ kind: 'ell', pos: eye, axes: ID, radii: [sz * 0.016, sz * 0.016, sz * 0.016], color: PUPIL, spec: 0.1, alpha: 1, lit: 1, night: 0 });
    });
    (st.bubbles || []).forEach(b => {
      if (!vis(b.x, b.y, 20)) return;
      const u = b.t / (WW.DECO && WW.DECO.BUBBLE_TIME || 1.5);
      const br = b.s * 0.2;
      push({ kind: 'ell', pos: [b.x, 6 + u * 36, b.y], axes: ID, radii: [br, br, br], color: [0.75, 0.92, 0.96], spec: 0.85, alpha: 0.42 * (1 - u), lit: 1, night: 0 });
      push({ kind: 'ell', pos: [b.x - br * 0.3, 6 + u * 36 + br * 0.3, b.y - br * 0.2], axes: ID, radii: [br * 0.28, br * 0.28, br * 0.28], color: [1, 1, 1], spec: 0, alpha: 0.7 * (1 - u), lit: 0, night: 0 });
    });
    (st.drops || []).forEach(d => {
      const ds = d.s || 3;
      push({ kind: 'toy', toy: 'drop', pos: [d.x, Math.max(2, d.z || 0), d.y], axes: ID, radii: [ds, ds * 1.8, ds], color: [0.86, 0.96, 1], spec: 0.65, alpha: 0.9, lit: 1, night: 0 });
    });
    (st.particles || []).forEach(q => {
      const u = q.t / q.T, e = u * u;
      const x = q.x0 + (q.x1 - q.x0) * e, z = q.y0 + (q.y1 - q.y0) * e;
      push({ kind: 'toy', toy: 'spark', pos: [x, (pose.surface || 16) + 8 + (1 - u) * 16, z], axes: ID, radii: [q.s * 1.6, q.s, q.s * 1.6], color: [1, 0.9, 0.55], spec: 0.35, alpha: 0.85 * (1 - u * 0.4), lit: 1, warm: 0.35, night: 0 });
    });
    motes.forEach(d => {
      const a = 1 - d.t / d.life;
      push({ kind: 'toy', toy: 'drop', pos: [d.x, d.y, d.z], axes: ID, radii: [d.r * 1.4, d.r * 2.2, d.r * 1.4], color: [0.85, 0.96, 1], spec: 0.6, alpha: 0.9 * a, lit: 1, night: 0 });
    });
    function addRing(x, z, rad, alpha) {
      if (alpha <= 0.02) return;
      push({ kind: 'ring', pos: [x, 2.2, z], radii: [rad, 1, rad], color: [0.85, 0.97, 0.94], spec: 0, alpha: alpha, lit: 0, night: 0 });
    }
    ripples.forEach(r => { const u = r.t / r.T; addRing(r.x, r.z, r.r0 + (r.r1 - r.r0) * u, 0.55 * (1 - u)); });
    (st.waterRipples || []).forEach(w => {
      if (!w.pad || w.t < 0) return;
      const u = w.t / w.T; if (u < 0 || u > 1) return;
      const e = 1 - (1 - u) * (1 - u);
      const rad = (w.pad.vr || w.pad.r || 40) * (1 + (C.RIPPLE_SPREAD || 0.75) * (0.55 + 0.5 * (w.str || 0.5)) * e);
      addRing(w.pad.x, w.pad.y, rad, 0.5 * (1 - u) * (0.4 + (w.str || 0.5)));
    });
    (st.rings || []).forEach(g => {
      if (!g.pad) return;
      const u = g.t / (WW.RISE && WW.RISE.SPLASH_RING || 0.35);
      if (u < 0 || u > 1) return;
      addRing(g.pad.x, g.pad.y, (g.pad.vr || g.pad.r || 40) * (0.9 + 0.35 * u), 0.7 * (1 - u));
    });
    (st.rainRip || []).forEach(q => {
      const u = q.t / q.T;
      addRing(q.x, q.y, (q.s || 12) * (0.4 + u), 0.35 * (1 - u));
    });
    // foreground reeds, camera-relative, off the play line
    const hw = C.W * 0.5 / Z, hh = C.H * 0.5 / Z;
    [[-0.92, 0.72], [0.9, 0.55], [-0.2, 0.92]].forEach((s, i) => {
      const x = cam.x + hw * s[0], z = cam.y + hh * s[1];
      seat(x, z, 28, 16);
      const sway = Math.sin(t * 1.2 + i) * 0.12;
      push({ kind: 'toy', toy: 'grass', pos: [x, -4, z], axes: axes(sway, 0, sway), radii: [36, 120, 28], color: [1, 1, 1], spec: 0.05, alpha: 0.98, lit: 1, glow: 0.03, night: night });
    });
    const fl = st.fly;
    if (fl && fl.x != null) {
      const sc = fl.phase === 'caught' ? Math.max(0, 1 - (fl.ot || 0) / 0.45) : 1;
      if (sc > 0.02) {
        const yaw = Math.atan2(fl.vx || 0, -(fl.vy || 1));
        const A = axes(yaw, 0, 0);
        const p = [fl.x, fl.h || 40, fl.y];
        seat(fl.x, fl.y, 16 * sc, 10 * sc);
        if (fl.nightK) {
          push({ kind: 'ell', pos: p, axes: A, radii: [16 * sc, 16 * sc, 16 * sc], color: [1, 0.95, 0.55], spec: 0.2, alpha: 0.35, lit: 1, glow: 0.9, night: 0 });
          push({ kind: 'ell', pos: p, axes: A, radii: [5 * sc, 7 * sc, 5 * sc], color: [0.25, 0.22, 0.1], spec: 0.1, alpha: 1, lit: 1, night: 0 });
        } else {
          push({ kind: 'ell', pos: p, axes: A, radii: [16 * sc, 3.2 * sc, 5 * sc], color: [0.2, 0.55, 0.7], spec: 0.4, alpha: 1, lit: 1, night: 0 });
          const flap = Math.sin(t * 55);
          for (const s of [-1, 1]) {
            const WA = axes(yaw, 0, s * (0.5 + flap * 0.45));
            const c = [p[0] + A.right[0] * s * 8, p[1] + 2, p[2] + A.right[2] * s * 8];
            push({ kind: 'ell', pos: c, axes: WA, radii: [5 * sc, 2 * sc, 22 * sc], color: [0.75, 0.9, 0.95], spec: 0.1, alpha: 0.55, lit: 1, night: 0 });
          }
        }
      }
    }
    // Weather, skin sparkles and reward coins share the same sun, so they are not flat stickers on the picture.
    function unscreen(sx, sy, h) {
      const Z = zoomOf(st);
      return [cam.x + (sx - C.CAM_SX - feel.x) / Z, cam.y + (sy - C.CAM_SY - feel.y) / Z + (h || 0) * LIFT];
    }
    function hex(c, fb) {
      if (!c || c[0] !== '#') return fb;
      const n = parseInt(c.slice(1), 16);
      if (n !== n) return fb;
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }
    const WX = st.wx || {}, lv = WX.lv || {};
    const rain = WX.rain || lv.rain || 0;
    if (rain > 0.03) {
      const n = Math.min(24, Math.round(22 * rain));
      const spanX = C.W / Z, spanZ = C.H / Z;
      for (let i = 0; i < n; i++) {
        const rnd = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
        const cycle = (t * (380 + rnd * 160) + i * 37) % 300;
        const h = 280 - cycle;
        const wx = cam.x + ((i * 131.7 + rnd * 40) % spanX) - spanX * 0.5;
        const wz = cam.y + ((i * 87.3 + cycle * 0.12) % spanZ) - spanZ * 0.5;
        const p0 = [wx, Math.max(4, h), wz], p1 = [wx + 12, h + 38, wz + 4];
        const B = segBasis(p0, p1);
        push({ kind: 'toy', toy: 'drop', pos: p0, axes: { right: B.right, up: B.up, back: B.back }, radii: [2.4, B.len, 2.4], color: [0.86, 0.95, 1], spec: 0.5, alpha: 0.8, lit: 1, night: night * 0.3 });
      }
    }
    if ((lv.wind || 0) > 0.04) {
      for (let i = 0; i < 8; i++) {
        const x = cam.x + ((i * 160 + t * (70 + i * 8)) % (C.W / Z + 80)) - C.W / Z * 0.5;
        const z = cam.y + ((i * 210) % (C.H / Z)) - C.H / Z * 0.45;
        push({ kind: 'cap', p0: [x, 6, z], p1: [x + 46, 8, z - 4], rad: 1.3, color: [0.9, 0.97, 0.98], spec: 0, alpha: 0.28 * lv.wind, lit: 0, night: 0 });
      }
    }
    if ((lv.sun || 0) > 0.04) {
      for (let i = 0; i < 8; i++) {
        const p = (t * 0.45 + i * 0.17) % 1;
        const x = cam.x + ((i * 190) % (C.W / Z)) - C.W / Z * 0.4;
        const z = cam.y + ((i * 140) % (C.H / Z)) - C.H / Z * 0.4;
        push({ kind: 'toy', toy: 'spark', pos: [x, 6, z], axes: ID, radii: [6, 3, 6], color: [1, 0.92, 0.55], spec: 0.2, alpha: 0.45 * lv.sun * Math.sin(p * Math.PI), lit: 1, warm: 0.5, glow: 0.15, night: 0 });
      }
    }
    (st.wp || []).forEach(q => {
      if (q.ty === 'leaf' || q.ty === 'petal') {
        const landed = q.ty === 'leaf' && q.y >= q.land;
        const h = landed ? 4 : (q.ty === 'petal' ? 28 + Math.sin(q.t * 2 + q.ph) * 10 : Math.max(10, (q.land - q.y) * 0.35));
        const w = unscreen(q.x, q.y, h);
        const col = q.ty === 'petal' ? [1, 0.72, 0.8] : hex(q.col, [0.9, 0.55, 0.22]);
        const spin = axes((q.ph || 0) + q.t * (landed ? 0 : 2), landed ? 1.15 : Math.sin(q.t * 3) * 0.5, 0);
        push({ kind: 'toy', toy: q.ty === 'petal' ? 'petal' : 'leaf', pos: [w[0], h, w[1]], axes: spin, radii: q.ty === 'petal' ? [10, 6, 14] : [14, 8, 18], color: col, spec: 0.12, alpha: landed ? Math.max(0, 1 - (q.ft || 0) / 4) : 0.95, lit: 1, warm: 0.08, glow: 0.03, night: night * 0.4 });
        if (landed) seat(w[0], w[1], 10, 6);
      } else {
        const h = 48 + Math.sin((q.p || 0) + t * 3) * 16;
        const w = unscreen(q.x, q.y, h);
        push({ kind: 'ell', pos: [w[0], h, w[1]], axes: ID, radii: [7, 7, 7], color: [1, 0.95, 0.55], spec: 0.2, alpha: 0.35, lit: 1, glow: 0.85, night: 0 });
        push({ kind: 'ell', pos: [w[0], h, w[1]], axes: ID, radii: [2.4, 3, 2.4], color: [0.28, 0.24, 0.1], spec: 0.1, alpha: 1, lit: 1, night: 0 });
      }
    });
    if (night > 0.15 && st.ff) {
      st.ff.forEach(q => {
        const bob = 0.45 + 0.55 * Math.max(0, Math.sin(q.p || 0));
        const h = 42 + Math.sin((q.a || 0) * 2) * 14;
        const w = unscreen(q.x, q.y, h);
        push({ kind: 'ell', pos: [w[0], h, w[1]], axes: ID, radii: [8, 8, 8], color: [0.95, 1, 0.6], spec: 0.1, alpha: 0.28 * night * bob, lit: 1, glow: 0.9, night: 0 });
        push({ kind: 'ell', pos: [w[0], h, w[1]], axes: ID, radii: [2.2, 2.6, 2.2], color: [0.25, 0.22, 0.08], spec: 0.1, alpha: night, lit: 1, night: 0 });
      });
    }
    if ((lv.rainbow || 0) > 0.04) {
      const cols = [[0.95, 0.35, 0.35], [1, 0.62, 0.28], [1, 0.88, 0.35], [0.45, 0.82, 0.45], [0.4, 0.72, 0.95], [0.55, 0.45, 0.95]];
      const cx = cam.x, cz = cam.y - hh * 0.15;
      cols.forEach((col, i) => {
        const R = 260 - i * 18;
        push({ kind: 'toy', toy: 'arc', pos: [cx, 30, cz - 20 - i * 6], axes: ID, radii: [R, R * 0.72, 8], color: col, spec: 0.1, alpha: 0.5 * lv.rainbow, lit: 1, glow: 0.08, night: 0 });
      });
    }
    if (WW.SkinFX && WW.SkinFX.step) WW.SkinFX.step(st);
    const live = WW.SkinFX && WW.SkinFX.live ? WW.SkinFX.live() : null;
    if (live) {
      (live.trail || []).forEach(p => {
        push({ kind: 'toy', toy: 'spark', pos: [p.x, p.h || 20, p.y], axes: ID, radii: [7, 6, 7], color: [1, 0.92, 0.45], spec: 0.3, alpha: Math.max(0, 1 - p.t / 0.6), lit: 1, warm: 0.35, glow: 0.2, night: 0 });
      });
      (live.bits || []).forEach(b => {
        const q = b.t / b.L, al = Math.max(0, 1 - q);
        if (b.k === 's') push({ kind: 'toy', toy: 'spark', pos: [b.x, b.h || 16, b.y], axes: axes(b.t * 4, 0, 0), radii: [8, 5, 8], color: (b.t * 12 | 0) % 2 ? [1, 0.95, 0.6] : [0.75, 0.86, 1], spec: 0.35, alpha: al, lit: 1, warm: 0.15, night: 0 });
        else push({ kind: 'toy', toy: 'leaf', pos: [b.x, b.h || 12, b.y], axes: axes(b.a || 0, 0.5, 0), radii: [8, 5, 12], color: [0.45, 0.82, 0.38], spec: 0.08, alpha: al, lit: 1, night: night * 0.3 });
      });
      (live.rings || []).forEach(r => {
        const q = r.t / 0.8, rad = 30 + 90 * q;
        [[0.95, 0.4, 0.4], [1, 0.82, 0.3], [0.4, 0.8, 0.5], [0.35, 0.65, 0.95]].forEach((col, i) => {
          push({ kind: 'ring', pos: [r.x, 4 + i * 1.5, r.y], radii: [rad + i * 8, 1.2, rad + i * 8], color: col, spec: 0, alpha: 0.45 * (1 - q), lit: 1, night: 0 });
        });
      });
    }
    (st.shower || []).forEach(c => {
      const h = Math.max(8, 150 - c.t * 120);
      const w = unscreen(c.x, c.y, h);
      const spin = Math.abs(Math.cos(c.t * 9 + (c.sp || 0)));
      push({ kind: 'toy', toy: 'coin', pos: [w[0], h, w[1]], axes: axes(c.t * 6, 0, 0), radii: [(c.s || 10) * Math.max(0.28, spin), (c.s || 10) * 0.28, c.s || 10], color: [1, 1, 1], spec: 0.55, alpha: Math.min(1, (1.3 - c.t) / 0.3), lit: 1, warm: 0.25, night: 0 });
    });
    (st.fizz || []).forEach(b => {
      const q = b.t / b.T;
      push({ kind: 'ring', pos: [b.x, b.h || 12, b.y], radii: [b.r * (1 + q * 0.4), 1.2, b.r * (1 + q * 0.4)], color: [1, 0.95, 0.8], spec: 0, alpha: 0.55 * (1 - q), lit: 1, warm: 0.2, night: 0 });
    });
    (st.wakes || []).forEach(w => {
      const q = w.t / 0.7;
      push({ kind: 'ring', pos: [w.x, 3, w.y], radii: [10 + 26 * q, 1, 6 + 14 * q], color: [0.85, 0.97, 0.95], spec: 0, alpha: 0.35 * (1 - q), lit: 0, night: 0 });
    });
    return parts;
  }
  function bptSafe(A, ox, oy, oz, lx, ly, lz) {
    return [ox + A.right[0] * lx + A.up[0] * ly + A.back[0] * lz, oy + A.right[1] * lx + A.up[1] * ly + A.back[1] * lz, oz + A.right[2] * lx + A.up[2] * ly + A.back[2] * lz];
  }

  function setM(right, up, back, sc, pos) {
    const sx = sc[0] || 0.001, sy = sc[1] || 0.001, sz = sc[2] || 0.001;
    M[0] = right[0] * sx; M[1] = right[1] * sx; M[2] = right[2] * sx; M[3] = 0;
    M[4] = up[0] * sy; M[5] = up[1] * sy; M[6] = up[2] * sy; M[7] = 0;
    M[8] = back[0] * sz; M[9] = back[1] * sz; M[10] = back[2] * sz; M[11] = 0;
    M[12] = pos[0]; M[13] = pos[1]; M[14] = pos[2]; M[15] = 1;
    NM[0] = right[0] / sx; NM[1] = right[1] / sx; NM[2] = right[2] / sx;
    NM[3] = up[0] / sy; NM[4] = up[1] / sy; NM[5] = up[2] / sy;
    NM[6] = back[0] / sz; NM[7] = back[1] / sz; NM[8] = back[2] / sz;
  }
  function compile(gl, vs, fs, attribs) {
    function sh(type, src) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { reason = gl.getShaderInfoLog(s) || 'shader'; return null; }
      return s;
    }
    const a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
    if (!a || !b) return null;
    const p = gl.createProgram(); gl.attachShader(p, a); gl.attachShader(p, b);
    attribs.forEach((name, i) => gl.bindAttribLocation(p, i, name));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { reason = gl.getProgramInfoLog(p) || 'link'; return null; }
    return p;
  }
  function meshUpload(gl, built) {
    const m = { count: built.idx.length };
    m.p = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.p); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(built.pos), gl.STATIC_DRAW);
    m.n = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.n); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(built.nrm), gl.STATIC_DRAW);
    let col = built.col;
    if (!col || col.length !== built.pos.length) {
      col = new Float32Array(built.pos.length);
      for (let i = 0; i < col.length; i++) col[i] = 1;
    }
    m.c = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.c); gl.bufferData(gl.ARRAY_BUFFER, col instanceof Float32Array ? col : new Float32Array(col), gl.STATIC_DRAW);
    m.i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(built.idx), gl.STATIC_DRAW);
    if (built.uv) { m.uv = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.uv); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(built.uv), gl.STATIC_DRAW); }
    return m;
  }
  function buildSphere(lat, lon) {
    const pos = [], nrm = [], idx = [];
    for (let y = 0; y <= lat; y++) {
      const th = y / lat * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let x = 0; x <= lon; x++) {
        const ph = x / lon * Math.PI * 2, px = st * Math.cos(ph), py = ct, pz = st * Math.sin(ph);
        pos.push(px, py, pz); nrm.push(px, py, pz);
      }
    }
    const stride = lon + 1;
    for (let y = 0; y < lat; y++) for (let x = 0; x < lon; x++) {
      const a = y * stride + x, b = a + stride;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    return { pos: pos, nrm: nrm, idx: idx };
  }
  function buildCylinder(seg) {
    const pos = [], nrm = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(c, 0, s, c, 1, s); nrm.push(c, 0, s, c, 0, s);
    }
    for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const base = pos.length / 3;
    pos.push(0, 0, 0, 0, 1, 0); nrm.push(0, -1, 0, 0, 1, 0);
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(c, 0, s, c, 1, s); nrm.push(0, -1, 0, 0, 1, 0);
    }
    const bc = base, tc = base + 1, ring = base + 2;
    for (let i = 0; i < seg; i++) {
      const b0 = ring + i * 2, b1 = ring + (i + 1) * 2;
      idx.push(bc, b1, b0, tc, b0 + 1, b1 + 1);
    }
    return { pos: pos, nrm: nrm, idx: idx };
  }
  function buildDiamond() {
    const vx = [[1, 0], [0, 1], [-1, 0], [0, -1]], pos = [], nrm = [], idx = [];
    for (let i = 0; i < 4; i++) {
      const a = vx[i], b = vx[(i + 1) % 4], nx = a[0] + b[0], nz = a[1] + b[1], nl = Math.hypot(nx, nz) || 1, ox = nx / nl, oz = nz / nl;
      const s = pos.length / 3;
      pos.push(a[0], 0, a[1], b[0], 0, b[1], b[0], 1, b[1], a[0], 1, a[1]);
      for (let k = 0; k < 4; k++) nrm.push(ox, 0.25, oz);
      idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
    }
    let s = pos.length / 3;
    pos.push(0, 1, 0); nrm.push(0, 1, 0);
    for (let i = 0; i < 4; i++) { pos.push(vx[i][0], 1, vx[i][1]); nrm.push(0, 1, 0); }
    for (let i = 0; i < 4; i++) idx.push(s, s + 1 + i, s + 1 + ((i + 1) % 4));
    s = pos.length / 3;
    pos.push(0, 0, 0); nrm.push(0, -1, 0);
    for (let i = 0; i < 4; i++) { pos.push(vx[i][0], 0, vx[i][1]); nrm.push(0, -1, 0); }
    for (let i = 0; i < 4; i++) idx.push(s, s + 1 + ((i + 1) % 4), s + 1 + i);
    return { pos: pos, nrm: nrm, idx: idx };
  }
  function buildRing(seg) {
    const pos = [], nrm = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(c, 0.15, s, c * 0.78, 0.15, s * 0.78); nrm.push(0, 1, 0, 0, 1, 0);
    }
    for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    return { pos: pos, nrm: nrm, idx: idx };
  }
  function buildGrid(n) {
    const pos = [], idx = [];
    for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) pos.push(x / n * 2 - 1, y / n * 2 - 1);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const a = y * (n + 1) + x, b = a + n + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    return { pos: pos, idx: idx };
  }
  function buildQuad() {
    return {
      pos: [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5],
      nrm: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      uv: [0, 0, 1, 0, 1, 1, 0, 1],
      idx: [0, 1, 2, 0, 2, 3],
    };
  }

  const VS = [
    'precision mediump float;',
    'attribute vec3 aPos;',
    'attribute vec3 aNrm;',
    'attribute vec3 aCol;',
    'uniform mat4 uModel;',
    'uniform mat3 uNMat;',
    'uniform float uCamX, uCamY, uZoom, uLift, uW, uH, uShakeX, uShakeY;',
    'varying vec3 vN; varying vec3 vP; varying vec3 vCol;',
    'void main(){',
    '  vec3 p = (uModel * vec4(aPos, 1.0)).xyz;',
    '  float sx = (p.x - uCamX) * uZoom + uShakeX;',
    '  float sy = (p.z - uCamY) * uZoom - p.y * uZoom * uLift + uShakeY;',
    '  float nz = clamp((uCamY - p.z) * 0.00042 - p.y * 0.0011, -0.92, 0.92);',
    '  gl_Position = vec4(sx / (uW * 0.5), -sy / (uH * 0.5), nz, 1.0);',
    '  vN = uNMat * aNrm; vP = p; vCol = aCol;',
    '}',
  ].join('\n');
  // One warm sun, high-key fill, gloss only where the mesh asks for it.
  // Shade carries a little warm plastic so thin fins and petals are not dead black.
  const FS = [
    'precision mediump float;',
    'varying vec3 vN; varying vec3 vP; varying vec3 vCol;',
    'uniform vec3 uColor, uLight, uView;',
    'uniform float uSpec, uNight, uGlow, uWarm, uAlpha, uLit;',
    'void main(){',
    '  vec3 N = normalize(vN);',
    '  vec3 L = normalize(uLight);',
    '  vec3 V = normalize(uView);',
    '  float nd = dot(N, L);',
    '  float wrap = smoothstep(-0.55, 0.15, nd) * 0.48 + smoothstep(0.15, 0.85, nd) * 0.52;',
    '  vec3 albedo = uColor * vCol;',
    '  float up = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);',
    '  vec3 sky = mix(vec3(0.78, 0.93, 1.0), vec3(0.28, 0.38, 0.62), uNight);',
    '  vec3 amb = mix(vec3(0.62, 0.5, 0.38), sky, up);',
    '  vec3 key = mix(vec3(1.0, 0.97, 0.88), vec3(0.7, 0.78, 0.98), uNight);',
    '  vec3 lit = albedo * (amb * 0.46 + key * wrap * 0.82);',
    '  lit += albedo * vec3(1.0, 0.46, 0.34) * (1.0 - wrap) * 0.1;',
    '  float spec = pow(max(dot(N, normalize(L + V)), 0.0), 28.0) * uSpec;',
    '  lit += vec3(1.0, 0.98, 0.92) * spec * 0.5;',
    '  lit += vec3(1.0, 0.62, 0.28) * uWarm * up;',
    '  lit += albedo * uGlow;',
    '  gl_FragColor = vec4(mix(albedo, lit, uLit), uAlpha);',
    '}',
  ].join('\n');
  const WVS = [
    'precision mediump float;',
    'attribute vec2 aXZ;',
    'uniform float uSpan, uCamX, uCamY, uZoom, uLift, uW, uH, uShakeX, uShakeY, uTime;',
    'varying vec3 vW;',
    'void main(){',
    '  float x = uCamX + aXZ.x * uSpan;',
    '  float z = uCamY + aXZ.y * uSpan;',
    '  float h = sin(x * 0.02 + uTime * 1.35) * 1.7 + cos(z * 0.017 - uTime * 1.1) * 1.35 + sin((x + z) * 0.015 + uTime * 0.75) * 1.05;',
    '  vec3 p = vec3(x, h, z);',
    '  float sx = (p.x - uCamX) * uZoom + uShakeX;',
    '  float sy = (p.z - uCamY) * uZoom - p.y * uZoom * uLift + uShakeY;',
    '  float nz = clamp((uCamY - p.z) * 0.00042 - p.y * 0.0011, -0.92, 0.92);',
    '  gl_Position = vec4(sx / (uW * 0.5), -sy / (uH * 0.5), nz, 1.0);',
    '  vW = p;',
    '}',
  ].join('\n');
  const WFS = [
    'precision mediump float;',
    'varying vec3 vW;',
    'uniform float uTime, uNight, uRain, uFog, uCamX, uCamY;',
    'uniform vec4 uPad[8]; uniform vec4 uRip[4]; uniform vec4 uSh;',
    'uniform vec3 uLight, uView;',
    'void main(){',
    '  vec2 w = vW.xz;',
    '  float dhdx = cos(w.x * 0.02 + uTime * 1.35) * 0.034 + cos((w.x + w.y) * 0.015 + uTime * 0.75) * 0.01575;',
    '  float dhdz = -sin(w.y * 0.017 - uTime * 1.1) * 0.02295 + cos((w.x + w.y) * 0.015 + uTime * 0.75) * 0.01575;',
    '  vec3 N = normalize(vec3(-dhdx, 1.0, -dhdz));',
    '  vec3 shallowC = mix(vec3(0.64, 0.95, 0.90), vec3(0.22, 0.48, 0.62), uNight);',
    '  vec3 deepC = mix(vec3(0.02, 0.26, 0.55), vec3(0.015, 0.07, 0.20), uNight);',
    '  vec3 sand = vec3(0.82, 0.74, 0.48);',
    '  float shore = 1.0; float foam = 0.0; float shade = 0.0; float peb = 0.0; float wet = 0.0;',
    '  vec2 dir = normalize(vec2(0.42, 1.0));',
    '  for (int i = 0; i < 8; i++) {',
    '    float r = uPad[i].z;',
    '    if (r > 1.0) {',
    '      vec2 c = uPad[i].xy;',
    '      float dist = length(w - c);',
    '      shore = min(shore, smoothstep(r * 1.02, r * 4.4, dist));',
    '      float ring = smoothstep(r * 1.22, r * 1.04, dist) * (1.0 - smoothstep(r * 1.04, r * 0.9, dist));',
    '      foam = max(foam, ring);',
    '      float ring2 = smoothstep(r * 1.55, r * 1.38, dist) * (1.0 - smoothstep(r * 1.38, r * 1.24, dist));',
    '      foam = max(foam, ring2 * 0.55);',
    '      wet = max(wet, smoothstep(r * 1.7, r * 1.15, dist) * (1.0 - smoothstep(r * 1.15, r * 0.98, dist)));',
    '      vec2 sc = c + dir * r * 1.45;',
    '      float sd = length((w - sc) / (r * vec2(0.42, 1.9)));',
    '      shade = max(shade, (1.0 - smoothstep(0.0, 1.15, sd)) * 0.72);',
    '      float stone = sin(w.x * 0.055 + float(i) * 1.9) * sin(w.y * 0.05 + 0.6);',
    '      peb = max(peb, wet * smoothstep(0.62, 0.9, stone));',
    '    }',
    '  }',
    '  vec3 col = mix(shallowC, deepC, shore);',
    '  col = mix(col, sand, wet * 0.62);',
    '  col = mix(col, sand * 0.7, peb * 0.45);',
    '  float warp = sin(w.y * 0.007 + uTime * 0.28) * 90.0 + sin(w.x * 0.004 - uTime * 0.17) * 36.0;',
    '  float rip = sin((w.x * 0.72 + w.y * 0.28 + warp) * 0.011 + uTime * 0.42);',
    '  float line = smoothstep(0.58, 0.84, rip) * (1.0 - smoothstep(0.84, 0.97, rip));',
    '  col = mix(col, vec3(0.92, 0.99, 1.0), line * 0.62);',
    '  col = mix(col, col * vec3(0.22, 0.32, 0.36), shade);',
    '  for (int i = 0; i < 4; i++) {',
    '    if (uRip[i].w > 0.01) {',
    '      float dist = length(w - uRip[i].xy); float rr = uRip[i].z;',
    '      float band = smoothstep(rr * 0.78, rr, dist) * (1.0 - smoothstep(rr, rr + 10.0, dist));',
    '      foam = max(foam, band * uRip[i].w);',
    '    }',
    '  }',
    '  float fsd = length((w - uSh.xy) / vec2(max(uSh.z, 1.0) * 0.55, max(uSh.z, 1.0) * 1.2));',
    '  col = mix(col, col * vec3(0.16, 0.26, 0.3), (1.0 - smoothstep(0.0, 1.08, fsd)) * uSh.w);',
    '  vec3 L = normalize(uLight); vec3 V = normalize(uView);',
    '  float spec = pow(max(dot(N, normalize(L + V)), 0.0), 8.0);',
    '  col += vec3(1.0, 1.0, 1.0) * spec * 0.1;',
    '  col = mix(col, col * vec3(0.78, 0.86, 0.92), uRain * 0.28);',
    '  float distC = length(w - vec2(uCamX, uCamY));',
    '  vec3 fogc = mix(vec3(0.72, 0.9, 0.9), vec3(0.35, 0.42, 0.55), uNight);',
    '  col = mix(col, fogc, smoothstep(520.0, 1600.0, distC) * (0.18 + uFog * 0.45));',
    '  col = mix(col, vec3(0.94, 0.99, 1.0), clamp(foam, 0.0, 1.0));',
    '  gl_FragColor = vec4(col, 1.0);',
    '}',
  ].join('\n');

  function boot(gl, surface, W, H) {
    const prog = compile(gl, VS, FS, ['aPos', 'aNrm', 'aCol']);
    const water = compile(gl, WVS, WFS, ['aXZ']);
    if (!prog || !water) return null;
    const loc = (p, n) => gl.getUniformLocation(p, n);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    const toys = {};
    if (WW.Toy && WW.Toy.build) {
      const src = WW.Toy.build();
      Object.keys(src).forEach(function (k) { toys[k] = meshUpload(gl, src[k]); });
    }
    return {
      gl: gl, surface: surface, W: W, H: H, prog: prog, water: water, toys: toys,
      sphere: meshUpload(gl, buildSphere(8, 12)),
      cyl: meshUpload(gl, buildCylinder(16)),
      dia: meshUpload(gl, buildDiamond()),
      ring: meshUpload(gl, buildRing(20)),
      grid: (function () {
        const g = buildGrid(36), m = { count: g.idx.length };
        m.p = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.p); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.pos), gl.STATIC_DRAW);
        m.i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.idx), gl.STATIC_DRAW);
        return m;
      })(),
      U: {
        model: loc(prog, 'uModel'), nmat: loc(prog, 'uNMat'), color: loc(prog, 'uColor'),
        light: loc(prog, 'uLight'), view: loc(prog, 'uView'), spec: loc(prog, 'uSpec'),
        night: loc(prog, 'uNight'), glow: loc(prog, 'uGlow'), warm: loc(prog, 'uWarm'),
        alpha: loc(prog, 'uAlpha'), lit: loc(prog, 'uLit'),
        camX: loc(prog, 'uCamX'), camY: loc(prog, 'uCamY'), zoom: loc(prog, 'uZoom'), lift: loc(prog, 'uLift'),
        w: loc(prog, 'uW'), h: loc(prog, 'uH'), sx: loc(prog, 'uShakeX'), sy: loc(prog, 'uShakeY'),
      },
      WU: {
        span: loc(water, 'uSpan'), camX: loc(water, 'uCamX'), camY: loc(water, 'uCamY'), zoom: loc(water, 'uZoom'),
        lift: loc(water, 'uLift'), w: loc(water, 'uW'), h: loc(water, 'uH'), sx: loc(water, 'uShakeX'), sy: loc(water, 'uShakeY'),
        time: loc(water, 'uTime'), night: loc(water, 'uNight'), rain: loc(water, 'uRain'), fog: loc(water, 'uFog'),
        pad: loc(water, 'uPad[0]') || loc(water, 'uPad'), rip: loc(water, 'uRip[0]') || loc(water, 'uRip'), sh: loc(water, 'uSh'), light: loc(water, 'uLight'), view: loc(water, 'uView'),
      },
    };
  }
  function obtain() {
    if (glFailed) return null;
    if (pack) return pack;
    const C = WW.CONFIG, W = C.W, H = C.H;
    const G = typeof GameGlobal !== 'undefined' ? GameGlobal : (typeof globalThis !== 'undefined' ? globalThis : null);
    let c = null;
    if (G && typeof G.wwOffscreenGL === 'function') { try { c = G.wwOffscreenGL(W, H); } catch (e) { c = null; } }
    let gl = null, surface = null;
    if (c && typeof c.getContext === 'function') {
      surface = c;
      try { if (surface.width < 2) { surface.width = W; surface.height = H; } } catch (e) {}
      const opt = { alpha: false, depth: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: false };
      try { gl = surface.getContext('webgl', opt) || surface.getContext('experimental-webgl', opt); } catch (e) { gl = null; }
    } else if (c && typeof c.drawArrays === 'function') gl = c;
    if (!gl) { glFailed = true; reason = reason || 'no-webgl'; return null; }
    try { pack = boot(gl, surface, W, H); } catch (e) { pack = null; reason = String(e && e.message || e); }
    if (!pack) glFailed = true;
    return pack;
  }
  function camUniforms(gl, st, o) {
    const cam = st.cam || { x: 0, y: 0 }, Z = zoomOf(st), C = WW.CONFIG;
    gl.uniform1f(o.camX, cam.x); gl.uniform1f(o.camY, cam.y); gl.uniform1f(o.zoom, Z); gl.uniform1f(o.lift, LIFT);
    gl.uniform1f(o.w, C.W); gl.uniform1f(o.h, C.H); gl.uniform1f(o.sx, feel.x); gl.uniform1f(o.sy, feel.y);
  }
  function drawLit(pk, mesh, color, spec, alpha, lit, warm, glow, night) {
    const gl = pk.gl, U = pk.U;
    gl.uniformMatrix4fv(U.model, false, M); gl.uniformMatrix3fv(U.nmat, false, NM);
    gl.uniform3f(U.color, color[0], color[1], color[2]);
    gl.uniform1f(U.spec, spec || 0); gl.uniform1f(U.alpha, alpha == null ? 1 : alpha);
    gl.uniform1f(U.lit, lit == null ? 1 : lit); gl.uniform1f(U.warm, warm || 0);
    gl.uniform1f(U.glow, glow || 0); gl.uniform1f(U.night, night || 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.p); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.n); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    if (mesh.c) { gl.bindBuffer(gl.ARRAY_BUFFER, mesh.c); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.i);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }
  function fillPads(st) {
    PADU.fill(0);
    const pads = st.pads || [];
    const n = Math.min(8, pads.length);
    for (let i = 0; i < n; i++) {
      const pd = pads[i], e = pd.age == null || !WW.RISE ? 1 : (pd.age >= WW.RISE.SURFACE ? 1 : clamp(pd.age / WW.RISE.SURFACE, 0, 1));
      const sway = WW.Late && WW.Late.sway ? WW.Late.sway(pd) : 0;
      PADU[i * 4] = pd.x + sway; PADU[i * 4 + 1] = pd.y; PADU[i * 4 + 2] = pd.r || 0; PADU[i * 4 + 3] = e < 0.98 ? 1 : 0.42;
    }
  }
  function fillRips(st) {
    RIPU.fill(0);
    const slots = [];
    ripples.forEach(r => { const u = r.t / r.T; slots.push([r.x, r.z, r.r0 + (r.r1 - r.r0) * u, 0.8 * (1 - u)]); });
    (st.waterRipples || []).forEach(w => {
      if (!w.pad || w.t < 0) return;
      const u = clamp(w.t / w.T, 0, 1), e = 1 - (1 - u) * (1 - u);
      slots.push([w.pad.x, w.pad.y, (w.pad.vr || w.pad.r || 40) * (1 + 0.7 * e), 0.65 * (1 - u)]);
    });
    (st.rainRip || []).forEach(q => { const u = q.t / q.T; slots.push([q.x, q.y, (q.s || 14) * (0.3 + u * 1.4), 0.45 * (1 - u)]); });
    for (let i = 0; i < 4 && i < slots.length; i++) {
      RIPU[i * 4] = slots[i][0]; RIPU[i * 4 + 1] = slots[i][1]; RIPU[i * 4 + 2] = slots[i][2]; RIPU[i * 4 + 3] = slots[i][3];
    }
  }
  function drawGL(pk, st, parts) {
    const gl = pk.gl, C = WW.CONFIG, cam = st.cam || { x: 0, y: 0 };
    const bw = gl.drawingBufferWidth || pk.W, bh = gl.drawingBufferHeight || pk.H;
    gl.viewport(0, 0, bw, bh);
    gl.clearColor(0.04, 0.32, 0.55, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
    gl.useProgram(pk.water);
    camUniforms(gl, st, pk.WU);
    gl.uniform1f(pk.WU.span, 1700); gl.uniform1f(pk.WU.time, st.time || 0);
    gl.uniform1f(pk.WU.night, nightK(st)); gl.uniform1f(pk.WU.rain, (st.wx && st.wx.rain) || 0); gl.uniform1f(pk.WU.fog, (st.wx && st.wx.fog) || 0);
    fillPads(st); fillRips(st);
    gl.uniform4fv(pk.WU.pad, PADU); gl.uniform4fv(pk.WU.rip, RIPU);
    const F = st.frog, air = F && (F.mode === 'air' || F.mode === 'pop' || F.mode === 'tip');
    const lift = air && F ? (F.h || 0) : 0;
    const rad = air ? Math.max(36, 84 - lift * 0.05) : 30;
    const shA = air ? 0.92 * Math.max(0.42, 1 - lift / 460) : (F && F.mode === 'water' ? 0.5 : 0);
    const sox = (F ? F.x : 0) + 28 + lift * 0.12;
    const soz = (F ? F.y : 0) + 64 + lift * 0.22;
    gl.uniform4f(pk.WU.sh, sox, soz, rad, shA);
    gl.uniform3f(pk.WU.light, -0.38, 0.86, -0.42); gl.uniform3f(pk.WU.view, 0.08, 0.62, 0.78);
    gl.bindBuffer(gl.ARRAY_BUFFER, pk.grid.p); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pk.grid.i);
    gl.drawElements(gl.TRIANGLES, pk.grid.count, gl.UNSIGNED_SHORT, 0);
    gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.useProgram(pk.prog);
    camUniforms(gl, st, pk.U);
    gl.uniform3f(pk.U.light, -0.38, 0.86, -0.42); gl.uniform3f(pk.U.view, 0.05, 0.58, 0.8);
    const opaque = [], glass = [];
    parts.forEach(p => ((p.alpha == null || p.alpha >= 0.98) && p.kind !== 'ring' ? opaque : glass).push(p));
    function one(p) {
      const col = p.color || [1, 1, 1];
      if (p.kind === 'ell') {
        const A = p.axes || ID;
        setM(A.right, A.up, A.back, p.radii, p.pos);
        drawLit(pk, pk.sphere, col, p.spec, p.alpha, p.lit, p.warm, p.glow, p.night);
      } else if (p.kind === 'cyl' || p.kind === 'dia') {
        const A = p.axes || ID;
        setM(A.right, A.up, A.back, p.radii, p.pos);
        drawLit(pk, p.kind === 'dia' ? pk.dia : pk.cyl, col, p.spec, p.alpha, p.lit, p.warm, p.glow, p.night);
      } else if (p.kind === 'cap') {
        if (len(sub(p.p1, p.p0)) < 0.4) return;
        const B = segBasis(p.p0, p.p1);
        setM(B.right, B.up, B.back, [p.rad, B.len, p.rad], p.p0);
        drawLit(pk, pk.cyl, col, p.spec, p.alpha, p.lit, p.warm, p.glow, p.night);
        setM(ID.right, ID.up, ID.back, [p.rad, p.rad, p.rad], p.p0);
        drawLit(pk, pk.sphere, col, p.spec, p.alpha, p.lit, 0, p.glow, p.night);
        setM(ID.right, ID.up, ID.back, [p.rad, p.rad, p.rad], p.p1);
        drawLit(pk, pk.sphere, col, p.spec, p.alpha, p.lit, 0, p.glow, p.night);
      } else if (p.kind === 'toy') {
        const mesh = pk.toys && pk.toys[p.toy];
        if (!mesh) return;
        const A = p.axes || ID;
        setM(A.right, A.up, A.back, p.radii, p.pos);
        drawLit(pk, mesh, col, p.spec, p.alpha, p.lit, p.warm, p.glow, p.night);
      } else if (p.kind === 'ring') {
        setM(ID.right, ID.up, ID.back, [p.radii[0], 2.5, p.radii[2]], p.pos);
        drawLit(pk, pk.ring, col, 0, p.alpha, 0, 0, 0, 0);
      }
    }
    opaque.forEach(one);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    glass.forEach(one);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  function blit(ctx, pk) {
    if (pk.surface && ctx && typeof ctx.drawImage === 'function') {
      try { ctx.drawImage(pk.surface, 0, 0, WW.CONFIG.W, WW.CONFIG.H); return true; } catch (e) { reason = 'blit'; }
    }
    if (ctx && typeof ctx.__readGL === 'function') { ctx.__readGL(pk.gl); return true; }
    return false;
  }
  function css(c, k, a) {
    const f = (v) => clamp((v * k * 255) | 0, 0, 255);
    return 'rgba(' + f(c[0]) + ',' + f(c[1]) + ',' + f(c[2]) + ',' + (a == null ? 1 : a) + ')';
  }
  function drawSolid(ctx, st, parts) {
    const C = WW.CONFIG, cam = st.cam || { x: 0, y: 0 };
    const g = ctx.createLinearGradient(0, 0, 0, C.H);
    g.addColorStop(0, '#1c7c86'); g.addColorStop(0.45, '#0e4e58'); g.addColorStop(1, '#082e36');
    ctx.fillStyle = g; ctx.fillRect(0, 0, C.W, C.H);
    const Z = zoomOf(st);
    for (let i = 0; i < 7; i++) {
      const wx = cam.x + Math.sin(i * 2.1) * 280, wz = cam.y + Math.cos(i * 1.7) * 360;
      const p = project(st, wx, wz, 0), rad = (90 + (i % 3) * 50) * Z;
      const gg = ctx.createRadialGradient(p[0], p[1], 8, p[0], p[1], rad);
      gg.addColorStop(0, i % 2 ? 'rgba(86,140,96,0.45)' : 'rgba(6,28,34,0.55)');
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(p[0], p[1], rad, rad * 0.85, 0, 0, 6.2832); ctx.fill();
    }
    const sorted = parts.slice().sort((a, b) => (a.z || 0) - (b.z || 0));
    sorted.forEach(p => {
      ctx.save(); ctx.globalAlpha = p.alpha == null ? 1 : p.alpha;
      if (p.kind === 'cyl' || p.kind === 'dia') {
        const A = p.axes || ID, h = p.radii[1];
        const top = [p.pos[0] + A.up[0] * h, p.pos[1] + A.up[1] * h, p.pos[2] + A.up[2] * h];
        const a = project(st, p.pos[0], p.pos[2], p.pos[1]), b = project(st, top[0], top[2], top[1]);
        const rw = p.radii[0] * Z, rh = p.radii[2] * Z;
        ctx.fillStyle = css(p.color, 0.5, 1); ctx.beginPath();
        ctx.moveTo(a[0] - rw, a[1]); ctx.lineTo(a[0] + rw, a[1]); ctx.lineTo(b[0] + rw, b[1]); ctx.lineTo(b[0] - rw, b[1]); ctx.closePath(); ctx.fill();
        const grd = ctx.createRadialGradient(b[0] - rw * 0.3, b[1] - rh * 0.35, 4, b[0], b[1], rw);
        grd.addColorStop(0, css(p.color, 1.25, 1)); grd.addColorStop(1, css(p.color, 0.7, 1));
        ctx.fillStyle = grd; ctx.beginPath(); ctx.ellipse(b[0], b[1], Math.max(1, rw), Math.max(1, rh), 0, 0, 6.2832); ctx.fill();
      } else if (p.kind === 'ell' || p.kind === 'cap' || p.kind === 'toy') {
        const pos = p.kind === 'cap' ? [(p.p0[0] + p.p1[0]) / 2, (p.p0[1] + p.p1[1]) / 2, (p.p0[2] + p.p1[2]) / 2] : p.pos;
        const radii = p.kind === 'cap' ? [p.rad, p.rad, Math.max(p.rad, len(sub(p.p1, p.p0)) * 0.5)] : p.radii;
        const s = project(st, pos[0], pos[2], pos[1]);
        const rw = Math.max(1.2, radii[0] * Z), rh = Math.max(1.2, Math.max(radii[1] * Z * LIFT, radii[2] * Z * 0.45));
        const grd = ctx.createRadialGradient(s[0] - rw * 0.32, s[1] - rh * 0.36, rw * 0.08, s[0], s[1], Math.max(rw, rh));
        grd.addColorStop(0, css(p.color, p.lit === 0 ? 1 : 1.35, 1));
        grd.addColorStop(0.65, css(p.color, 0.95, 1));
        grd.addColorStop(1, css(p.color, 0.4, 1));
        ctx.fillStyle = grd; ctx.beginPath(); ctx.ellipse(s[0], s[1], rw, rh, 0, 0, 6.2832); ctx.fill();
      } else if (p.kind === 'ring') {
        const s = project(st, p.pos[0], p.pos[2], p.pos[1]);
        ctx.strokeStyle = css(p.color, 1, 1); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(s[0], s[1], p.radii[0] * Z, p.radii[2] * Z, 0, 0, 6.2832); ctx.stroke();
      }
      ctx.restore();
    });
    return true;
  }

  function render(ctx, st) {
    on = false;
    try {
      step(st);
      const parts = gather(st);
      const pk = obtain();
      if (pk) {
        drawGL(pk, st, parts);
        if (blit(ctx, pk)) { on = true; return true; }
      }
      if (drawSolid(ctx, st, parts)) { on = true; return true; }
    } catch (e) {
      if (!warned) { warned = true; reason = String(e && e.message || e); try { console.error(e); } catch (e2) {} }
    }
    on = false;
    return false;
  }

  return {
    get active() { return on; },
    render: render,
    project: project,
    liftScale: liftScale,
    get reason() { return reason; },
    debug: function () { return pose; },
  };
})();
