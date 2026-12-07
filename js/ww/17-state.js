// Game state creation + platform generation (pure data)
WW.makeRng = function (seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
WW.pickKind = function (st) {   // lily pads dominate early; the everyday-object mix grows with score
  const A = WW.PAD_ART, q = Math.min(1, st.score / 60); let tot = 0;
  const ks = Object.keys(A).filter(k => !WW.Prog || WW.Prog.padUnlocked(k, st.level)), w = ks.map(k => { const v = A[k].w0 + (A[k].w1 - A[k].w0) * q; tot += v; return v; });
  let x = st.rng() * tot; for (let i = 0; i < ks.length; i++) { x -= w[i]; if (x <= 0) return ks[i]; } return 'lily';
};
WW.makePad = function (st, x, y, diam, kind) {
  const C = WW.CONFIG, r = st.rng; kind = kind || WW.pickKind(st); const A = WW.PAD_ART[kind], D = A.diam || [C.PAD_DIAM_MIN, C.PAD_DIAM_MAX];
  diam = diam || D[0] + (D[1] - D[0]) * r();
  const R = diam / 2, w = R / A.rx, h = w * A.ar;          // sprite drawn size
  const bottom = (1 - A.cy) * h, vr = w / 2, wry = vr * 0.58; // waterline ellipse (for ripples / shadow / spacing)
  return { x, y, r: R, ry: R * A.ry_k, kind, shape: A.shape, vr, wy: bottom - wry, wry,
    sink: 0, sinkV: 0, ripple: -1, age: 99, surfaced: true, id: st.padSeq++ };
};
// The path is generated several steps ahead (st.future) so decorations can be kept off it.
// v10 difficulty: continuous, monotonic in the gap index g (WW.DIFFICULTY.CURVE) → [gapMin, gapMax, padMin, padMax, centreR]
WW.difficulty = function (g) {
  const T = WW.DIFFICULTY.CURVE;
  if (g <= T[0][0]) return T[0].slice(1); if (g >= T[T.length - 1][0]) return T[T.length - 1].slice(1);
  for (let i = 1; i < T.length; i++) if (g <= T[i][0]) { const a = T[i - 1], b = T[i], u = (g - a[0]) / (b[0] - a[0]); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * u); }
};
function genAfter(st, cur) {
  const C = WW.CONFIG, r = st.rng, side = r() < 0.5 ? -1 : 1, a = C.DIR_ANGLE * Math.PI / 180;
  const n = (st.genCount = (st.genCount || 0) + 1), early = n <= C.EARLY_GAPS;   // n = 1 → gap 2 (gap 1 is START_GAP)
  const dif = WW.difficulty(n + 1);   // this platform closes gap n+1 (crossed on jump n+1) — independent of score, so no look-ahead lag
  // v12 reward moments: every 15–20 gaps, a brief stretch of REWARD_LEN slightly larger platforms (gaps unchanged)
  const J = WW.JUICE, g = n + 1; if (st.nextReward == null) st.nextReward = J.REWARD_EVERY[0] + Math.floor(r() * (J.REWARD_EVERY[1] - J.REWARD_EVERY[0] + 1));
  let bonus = false; if (!early && g >= st.nextReward) { bonus = true; if (g >= st.nextReward + J.REWARD_LEN - 1) st.nextReward += J.REWARD_EVERY[0] + Math.floor(r() * (J.REWARD_EVERY[1] - J.REWARD_EVERY[0] + 1)); }
  const p = WW.makePad(st, 0, 0, early ? null : Math.min(dif[3] * J.REWARD_SIZE, (dif[2] + (dif[3] - dif[2]) * r()) * (bonus ? J.REWARD_SIZE : 1))); p.bonus = bonus;
  const g0 = early ? C.EARLY_GAP_MIN : dif[0], g1 = early ? C.EARLY_GAP_MAX : dif[1]; p.cr = dif[4]; if (WW.Late) WW.Late.decorate(st, p, g);
  const gap = Math.max(g0 + (g1 - g0) * r(), (cur.vr + p.vr) * 0.92 + C.GAP_CLEAR);
  p.x = cur.x + side * Math.cos(a) * gap; p.y = cur.y - Math.sin(a) * gap; return p;
}
WW.spawnNext = function (st, animate) {
  const p = st.future.shift(); st.future.push(genAfter(st, st.future[st.future.length - 1] || p));
  if (animate) { p.age = -WW.RISE.START_DELAY; p.surfaced = false; (st.fbq || (st.fbq = [])).push({ type: 'spawn', pad: p }); }
  st.pads.push(p); if (st.pads.length > 7) { st.trail.push(st.pads.shift()); if (st.trail.length > 20) st.trail.shift(); }
  return p;
};
WW.pathPads = st => st.trail.concat(st.pads, st.future);
WW.curPad = st => st.pads[st.pads.length - 2];
WW.nextPad = st => st.pads[st.pads.length - 1];
// Camera target: midpoint of current + next platform, zoom chosen so both sprites (and the frog) fit with margin.
WW.camTarget = function (st) {
  const C = WW.CONFIG, a = WW.curPad(st), b = WW.nextPad(st), x = (a.x + b.x) / 2;
  const top = (p) => p.y - p.vr * 1.0 - 70, bot = (p) => p.y + p.wy + p.wry + 10;    // sprite top incl. frog / waterline bottom
  const x0 = Math.min(a.x - a.vr, b.x - b.vr), x1 = Math.max(a.x + a.vr, b.x + b.vr);
  const y0 = Math.min(top(a), top(b)), y1 = Math.max(bot(a), bot(b)), y = (y0 + y1) / 2;
  const zx = (C.W - 2 * C.CAM_MARGIN_X) / (x1 - x0), zy = (C.H - C.CAM_MARGIN_TOP - C.CAM_MARGIN_BOTTOM) / (y1 - y0);
  const z = Math.max(C.CAM_ZMIN, Math.min(C.CAM_ZMAX, zx, zy));
  // keep the frame centred between the HUD margins (score at top, hint at bottom)
  const yc = y - ((C.CAM_MARGIN_TOP - C.CAM_MARGIN_BOTTOM) / 2) / z;
  return { x, y: yc, z };
};
WW.createState = function (seed) {
  const C = WW.CONFIG;
  if (seed == null) seed = ((Math.random() * 4294967296) ^ Date.now()) >>> 0;   // fresh random layout every game / restart
  const st = { rng: WW.makeRng(seed), padSeq: 0, jumps: 0, perfects: 0, fbq: [], revive: null, revivesUsed: 0, level: WW.Prog ? WW.Prog.level() : 30, pads: [], future: [], trail: [], score: 0, combo: 0,
    best: +(localStorage.getItem('ww_best') || 0), best0: +(localStorage.getItem('ww_best') || 0),
    frog: { x: 0, y: 0, h: 0, flip: false, mode: 'idle', t: 0, frame: 'idle', sx: 1, sy: 1, rot: 0, charge: 0, jump: null },
    cam: { x: 0, y: 0, z: 1, pan: null }, time: 0, popups: [], particles: [], waterRipples: [], rings: [], drops: [], events: [], splash: null, over: false, overT: 0 };
  st.seed = seed;
  // original start: two equal large blocks, next one up-right
  const first = WW.makePad(st, 0, 0, 300, 'lily'); st.pads.push(first);
  const a = C.DIR_ANGLE * Math.PI / 180, g = C.START_GAP, second = WW.makePad(st, Math.cos(a) * g, -Math.sin(a) * g, 300, 'lily'); st.pads.push(second);
  let last = second; for (let i = 0; i < 7; i++) { last = genAfter(st, last); st.future.push(last); }
  st.frog.x = first.x; st.frog.y = first.y; st.frog.flip = false;
  const f = WW.camTarget(st); st.cam.x = f.x; st.cam.y = f.y; st.cam.z = f.z;
  WW.Deco.init(st);
  return st;
};

