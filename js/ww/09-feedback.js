// v10 in-game feedback ("juice"): coin fly-to-HUD + counter, combo callouts, pad glow, camera punch, sparkles,
// queued toasts (difficulty / percentile / PB / new platform), mid-run level-up ribbon with light burst, PB confetti.
// Input: game events pushed by logic.js into st.fbq ({type:'land'|'spawn'|'fall'|'revive', …}); never blocks input.
// Port: each effect is a self-contained timer + draw → one Cocos component / tween each.
WW.Feedback = function (ctx, imgs) {
  const HUD = WW.HUD;
  const C = WW.CONFIG, FB = WW.FEEDBACK, E = WW.ECON, FONT = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  const COIN_X = 52, COIN_Y = 120;                       // HUD coin icon centre (top-left)
  let toasts = [], toast = null, ribbonQ = [], ribbon = null, flies = [], conf = [], sparks = [], glows = [], callouts = [], tint = null, burst = null;
  let shown = WW.Eco.coins, disp = WW.Eco.coins, bump = 0, plus = null, punch = 0;
  const A = () => WW.Audio, H = (ms) => WW.Haptic.tap(ms);
  // ---------- helpers ----------
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function otext(s, x, y, size, fill, stroke, align, lw) {   // bold white text with outline + soft shadow
    ctx.save(); ctx.font = '900 ' + size + 'px ' + FONT; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,40,40,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3; ctx.strokeStyle = stroke || 'rgba(20,70,60,0.85)'; ctx.lineWidth = lw || Math.max(4, size * 0.16);
    ctx.strokeText(s, x, y); ctx.shadowColor = 'transparent'; ctx.fillStyle = fill || '#fff'; ctx.fillText(s, x, y); ctx.restore(); }
  function tw(s, size) { ctx.save(); ctx.font = '900 ' + size + 'px ' + FONT; const w = ctx.measureText(s).width; ctx.restore(); return w; }
  const scr = (st, x, y) => { const Z = st.cam.z * (1 + punch); return [C.CAM_SX + (x - st.cam.x) * Z, C.CAM_SY + (y - st.cam.y) * Z]; };
  const easeOut = u => 1 - (1 - u) * (1 - u) * (1 - u), easeBack = u => { const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  function star(x, y, r, rot) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); }
  // ---------- icons for toasts ----------
  const ICON = {
    wave(x, y, s) { ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.13; ctx.lineCap = 'round';
      for (let k = 0; k < 2; k++) { ctx.beginPath(); for (let i = 0; i <= 20; i++) { const u = i / 20, xx = x - s * 0.55 + u * s * 1.1, yy = y + (k - 0.5) * s * 0.42 + Math.sin(u * Math.PI * 2 + k + performance.now() / 180) * s * 0.12; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke(); }
      ctx.restore(); },
    swirl(x, y, s) { ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.12; ctx.lineCap = 'round'; ctx.beginPath(); const r0 = performance.now() / 300;
      for (let i = 0; i <= 40; i++) { const u = i / 40, a = r0 + u * Math.PI * 3.2, r = s * 0.08 + u * s * 0.45; i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8); } ctx.stroke(); ctx.restore(); },
    star(x, y, s) { ctx.save(); ctx.fillStyle = '#fff6b0'; ctx.strokeStyle = '#d99a1c'; ctx.lineWidth = 3; star(x, y, s * 0.55, -Math.PI / 2); ctx.fill(); ctx.stroke(); ctx.restore(); },
    trophy(x, y, s) { ctx.save(); ctx.fillStyle = '#ffe07a'; ctx.strokeStyle = '#b77812'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - s * 0.35, y - s * 0.42); ctx.lineTo(x + s * 0.35, y - s * 0.42); ctx.quadraticCurveTo(x + s * 0.32, y + s * 0.1, x, y + s * 0.14); ctx.quadraticCurveTo(x - s * 0.32, y + s * 0.1, x - s * 0.35, y - s * 0.42); ctx.fill(); ctx.stroke();
      ctx.fillRect(x - s * 0.07, y + s * 0.12, s * 0.14, s * 0.18); rr(x - s * 0.25, y + s * 0.3, s * 0.5, s * 0.13, 4); ctx.fill(); ctx.stroke(); ctx.restore(); },
    flag(x, y, s) { ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.09; ctx.beginPath(); ctx.moveTo(x - s * 0.3, y + s * 0.45); ctx.lineTo(x - s * 0.3, y - s * 0.45); ctx.stroke();
      ctx.fillStyle = '#ff8a7a'; ctx.beginPath(); ctx.moveTo(x - s * 0.3, y - s * 0.45); ctx.lineTo(x + s * 0.4, y - s * 0.25); ctx.lineTo(x - s * 0.3, y - s * 0.02); ctx.fill(); ctx.restore(); },
    coin(x, y, s) { const im = imgs.coin_hud; if (im) ctx.drawImage(im, x - s / 2, y - s / 2, s, s); },
    revive(x, y, s) { const im = imgs.revive_icon; if (im) ctx.drawImage(im, x - s / 2, y - s / 2, s, s); },
    pad(x, y, s, kind) { const A_ = WW.PAD_ART[kind], im = A_ && imgs[A_.img]; if (im) { const w = s * 1.25, h = w * im.height / im.width; ctx.drawImage(im, x - w / 2, y - h / 2, w, h); } },
  };
  const THEME = { diff: ['#4fa3d9', '#4fc7b3'], pct: ['#6fc35a', '#3fae8c'], pb: ['#ff9a6b', '#ffcb5c'], record: ['#ffb43f', '#ff7a59'], plat: ['#a07ad8', '#5ea3e0'], shop: ['#e4b33c', '#d98a2a'], info: ['#3d8f86', '#57b3a1'] };
  // v14.5 toast lane: one at a time; same text merged, same low kind replaced, ≤2 waiting (lowest priority dropped), highest priority first
  const PRI = { shop: 5, record: 4, plat: 3, weather: 3, diff: 2, pb: 2, pct: 1, info: 1 };
  function pushToast(text, icon, theme, extra) { if (theme === 'pct' || theme === 'diff') toasts = toasts.filter(q => q.theme !== theme);
    if ((toast && toast.text === text) || toasts.some(q => q.text === text)) return;
    const q = Object.assign({ text, icon, theme, t: 0, pri: PRI[theme] || 1, seq: (pushToast.n = (pushToast.n || 0) + 1) }, extra || {}); toasts.push(q);
    toasts.sort((a, b) => b.pri - a.pri || a.seq - b.seq); while (toasts.length > 2) toasts.pop(); }
  // ---------- event handling ----------
  function pct(score) { const P = WW.PERCENTILE, z = (Math.log(Math.max(1, score)) - Math.log(P.MEDIAN)) / P.SIGMA;   // placeholder log-normal CDF
    const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
    const cdf = 0.5 * (1 + (z >= 0 ? y : -y)); return Math.max(1, Math.min(99, Math.round(cdf * 100))); }
  function handle(st, ev) {
    if (ev.type === 'land') {
      const F = st.frog, [fx, fy] = scr(st, F.x, F.y);
      // coins
      const n = WW.Eco.landingCoins(ev.center, st.combo, ev.mul); award(st, n, fx, fy - 70, n / E.COIN_UNIT);
      // centre hit juice
      if (ev.center) { const c = st.combo, pd = ev.pad;
        glows.push({ pad: pd, t: 0, c: c >= 5 ? FB.COMBO_MAX_COLOR : (FB.COMBO[Math.min(c, 4)] || [0, '#ffffff'])[1], k: Math.min(1, 0.4 + c * 0.15) });
        for (let i = 0; i < 10 + Math.min(c, 6) * 4; i++) { const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 220;
          sparks.push({ x: F.x, y: F.y - 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 160, t: 0, T: 0.6 + Math.random() * 0.4, s: 5 + Math.random() * 6, star: Math.random() < 0.5, c: c >= 3 ? '#fff2a0' : '#ffffff' }); }
        if (c >= 2) { const row = c >= 5 ? ['完美连击 ×' + c, FB.COMBO_MAX_COLOR] : FB.COMBO[c]; const size = 52 + Math.min(c, 7) * 6, hw = tw(row[0], size) * 0.6 + 20;   // screen-anchored at the landing spot, kept inside the screen
          callouts.push({ text: row[0], color: row[1], t: 0, sx: Math.max(hw, Math.min(C.W - hw, fx)), sy: Math.max(390, fy - 210), size });
          punch = FB.PUNCH * Math.min(1.6, 0.6 + c * 0.2); A().combo && A().combo(c); H(c >= 4 ? 30 : 15); } else H(10);
        st.happy = 0; }
      else H(8);
      // percentile milestones (placeholder distribution)
      const P = WW.PERCENTILE; for (const m of P.MILESTONES) if (ev.prev < m && st.score >= m) pushToast('真棒！你已经超过了 ' + pct(st.score) + '% 的玩家', 'star', 'pct');
      // personal best
      const b0 = st.best0; if (b0 > 0) {
        if (!st.pbNear && st.score <= b0 && st.score >= b0 - FB.PB_NEAR) { st.pbNear = 1; pushToast('再得 ' + (b0 - st.score + 1) + ' 分就破纪录啦！', 'flag', 'pb'); }
        if (!st.pbDone && st.score > b0) { st.pbDone = 1; toasts = toasts.filter(q => q.theme !== 'pb'); if (toast && toast.theme === 'pb') toast.t = Math.max(toast.t, FB.TOAST_IN + FB.TOAST_TIME); pushToast('新纪录！', 'trophy', 'record', { big: true }); confetti(C.W / 2, 240); A().record && A().record(); H(40); } }
      // difficulty tiers
      if (WW.DIFFICULTY.TIERS.indexOf(st.jumps) >= 0) { pushToast('难度提升啦！', 'swirl', 'diff', { snd: 'whoosh' }); tint = { t: 0 }; }
      // live XP → mid-run level-up
      const xp = WW.Prog.xp + st.score + st.perfects * WW.XP.CENTER_BONUS, lv = WW.Prog.levelAt(xp);
      if (st.liveLv == null) st.liveLv = st.level;
      while (lv > st.liveLv) { st.liveLv++; const L = WW.LEVELS[st.liveLv - 1]; ribbonQ.push({ lv: st.liveLv, title: L[2], rewards: WW.Prog.rewardsAt(st.liveLv), t: 0 }); st.level = st.liveLv; }
      if (ev.pad && ev.pad.bonus) { const nb = WW.JUICE.REWARD_COINS; award(st, nb, fx, fy - 90, 3); if (!st.rewardToast || st.rewardToast < st.jumps - 3) pushToast('奖励时刻！额外蛙蛙币', 'coin', 'shop'); st.rewardToast = st.jumps; }
    } else if (ev.type === 'miss') {
      if (ev.px >= 0 && ev.px / Math.max(1, ev.px + 1) >= 0 && ev.px <= 999) { const J = WW.JUICE; if (ev.ratio == null || ev.ratio <= J.NEAR_MISS)
        { /* v15.7: no distance toast — the fall bubble carries a cheerful line */ } }
    } else if (ev.type === 'spawn') {
      const k = ev.pad.kind; if (k === 'lily' || k === 'wood') { WW.Eco.markSeen(k); return; }
      if (!WW.Eco.seen(k)) { WW.Eco.markSeen(k); pushToast('新载具：' + WW.UNLOCK_NAMES[k], 'pad', 'plat', { kind: k }); }
    } else if (ev.type === 'revive') { const F = st.frog; for (let i = 0; i < 16; i++) { const a = Math.random() * Math.PI * 2, v = 100 + Math.random() * 160;
        sparks.push({ x: F.x, y: F.y - 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 200, t: 0, T: 0.8, s: 6, star: true, c: '#ffd0e0' }); } pushToast('复活成功！继续跳', 'revive', 'pb'); }
  }
  function confetti(x, y) { const CC = ['#ffe28a', '#ff9db5', '#9be37a', '#8fd9ff', '#ffffff', '#ffb86b'];
    for (let i = 0; i < 80; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = 300 + Math.random() * 600;
      conf.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, s: 9 + Math.random() * 9, c: CC[i % CC.length], t: 0, T: 1.6 + Math.random() * 0.8 }); } }
  // ---------- update ----------
  function update(st, dt) {
    punch = Math.max(0, punch - dt * FB.PUNCH / FB.PUNCH_TIME * 1.4); st.cam.punch = punch;
    if (!toast && toasts.length && !ribbon) { toast = toasts.shift(); const sn = A()[toast.snd || 'banner']; sn && sn(); }
    if (toast) { toast.t += dt; if (toast.t > FB.TOAST_IN + (toast.dur || FB.TOAST_TIME) + FB.TOAST_OUT + FB.TOAST_GAP) toast = null; }
    if (!ribbon && ribbonQ.length && !(toast && toast.t < FB.TOAST_IN + 0.4)) { ribbon = ribbonQ.shift(); toast = null; burst = { t: 0 }; st.happy = 0; A().levelup && A().levelup(); H(50); confetti(C.W / 2, 230); }
    if (ribbon) { ribbon.t += dt; if (ribbon.t > FB.LEVELUP_TIME) ribbon = null; }
    if (burst) { burst.t += dt; if (burst.t > 1.6) burst = null; }
    if (tint) { tint.t += dt; if (tint.t > 0.7) tint = null; }
    if (st.happy != null) { st.happy += dt; const q = st.happy / 0.45; st.hop = q < 1 && st.frog.mode !== 'air' ? Math.sin(Math.PI * q) * (ribbon ? 34 : 14) : 0; if (q >= 1) st.happy = null; }
    for (const f of flies) { f.t += dt; if (f.t >= 0) { const p = pos(f); f.trail.push(p); if (f.trail.length > 7) f.trail.shift(); }
      if (f.t >= E.FLY_TIME && !f.done) { f.done = true; disp += f.share || 0; bump = 1; A().coin && A().coin();
        if (f.n) plus = { n: f.n, t: 0 }; for (let i = 0; i < 6; i++) { const a = Math.random() * Math.PI * 2; sparks.push({ screen: 1, x: COIN_X, y: COIN_Y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, t: 0, T: 0.35, s: 5, star: true, c: '#fff4b0' }); } } }
    flies = flies.filter(f => !f.done || f.t < E.FLY_TIME + 0.05);
    if (!flies.length) disp = WW.Eco.coins;   // resync (shop / debug)
    shown += (disp - shown) * Math.min(1, dt * 9); if (Math.abs(disp - shown) < 1) shown = disp;   // v11 roll-up
    bump = Math.max(0, bump - dt * 4); if (plus) { plus.t += dt; if (plus.t > 0.9) plus = null; }
    for (const s of sparks) { s.t += dt; s.vy += (s.screen ? 0 : 420) * dt; s.x += s.vx * dt; s.y += s.vy * dt; } sparks = sparks.filter(s => s.t < s.T);
    for (const g of glows) g.t += dt; glows = glows.filter(g => g.t < 0.7);
    for (const c of callouts) c.t += dt; callouts = callouts.filter(c => c.t < 1.0);
    for (const f of conf) { f.t += dt; f.vy += 900 * dt; f.vx *= 0.99; f.x += f.vx * dt; f.y += f.vy * dt; f.r += f.vr * dt; } conf = conf.filter(f => f.t < f.T && f.y < C.H + 40);
  }
  function pos(f) { const u = Math.max(0, Math.min(1, f.t / E.FLY_TIME)), e = u * u;   // ease-in along a quadratic arc (pops up, then accelerates to the counter)
    const cx = f.x0 - 40, cy = f.y0 - 240, x = (1 - e) * (1 - e) * f.x0 + 2 * (1 - e) * e * cx + e * e * COIN_X, y = (1 - e) * (1 - e) * f.y0 + 2 * (1 - e) * e * cy + e * e * COIN_Y;
    return [x, y - Math.sin(Math.min(1, u * 3) * Math.PI) * 30 * (1 - u)]; }
  // ---------- drawing: world space (inside the camera zoom) ----------
  function under(st, S) {   // behind the frog: level-up light burst, centre-hit pad glow
    if (burst) { const F = st.frog, [x, y] = S(st, F.x, F.y), q = burst.t / 1.6, a = Math.sin(Math.PI * Math.min(1, q * 1.4)) * 0.85;
      ctx.save(); ctx.translate(x, y - 60); ctx.rotate(burst.t * 0.6); ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 260); g.addColorStop(0, 'rgba(255,248,200,0.95)'); g.addColorStop(1, 'rgba(255,220,120,0)'); ctx.fillStyle = g;
      for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(260, -26); ctx.lineTo(260, 26); ctx.closePath(); ctx.fill(); }
      ctx.beginPath(); ctx.arc(0, 0, 90, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    for (const gl of glows) { const pd = gl.pad, [x, y] = S(st, pd.x, pd.y), q = gl.t / 0.7, k = 1 + 0.35 * easeOut(q);
      ctx.save(); ctx.globalAlpha = (1 - q) * gl.k; ctx.strokeStyle = gl.c; ctx.shadowColor = gl.c; ctx.shadowBlur = 24; ctx.lineWidth = 9 * (1 - q) + 2;
      ctx.beginPath(); ctx.ellipse(x, y + pd.sink, pd.r * k, pd.ry * k, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    if (st.hop) { const F = st.frog, [x, y] = S(st, F.x, F.y); ctx.save(); ctx.globalAlpha = 0.5 * st.hop / 34; const g = ctx.createRadialGradient(x, y - 50, 5, x, y - 50, 110);
      g.addColorStop(0, 'rgba(255,255,220,0.9)'); g.addColorStop(1, 'rgba(255,255,220,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 50, 110, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  }
  function over(st, S) {   // above the frog: sparkles from centre hits / revive
    for (const s of sparks) { if (s.screen) continue; const [x, y] = S(st, s.x, s.y), q = s.t / s.T; ctx.save(); ctx.globalAlpha = 1 - q * q; ctx.fillStyle = s.c;
      if (s.star) { star(x, y, s.s * (1 - q * 0.4), s.t * 6); ctx.fill(); } else { ctx.beginPath(); ctx.arc(x, y, s.s * 0.5 * (1 - q * 0.5), 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
  }
  // ---------- drawing: HUD / screen space ----------
  function drawCoins(st, showRevive) {
    const k = 1 + 0.28 * Math.sin(Math.PI * Math.min(1, (1 - bump))) * bump, s = 62 * k;
    ctx.save(); const cs = WW.fmtCoins(shown), fs = Math.min(30, 30 * (HUD.BW - 128) / Math.max(1, tw(cs, 30))), bw = HUD.BW; ctx.fillStyle = HUD.FILL; rr(HUD.XL, HUD.ROW_Y, HUD.BW, HUD.ROW_H, HUD.R); ctx.fill(); ctx.restore();
    ICON.coin(COIN_X, COIN_Y, s * 0.7); otext(cs, HUD.XL + 56, COIN_Y + 2, fs * (1 + 0.1 * bump), '#fff7cf', 'rgba(110,70,10,0.8)', 'left', 6);
    if (plus) { const q = plus.t / 0.9; ctx.save(); ctx.globalAlpha = 1 - q * q; otext('+' + WW.fmtCoins(plus.n), HUD.XL + 56, COIN_Y + 62 - 24 * q, 26, '#ffe27a', 'rgba(110,70,10,0.8)', 'left', 6); ctx.restore(); }
    if (showRevive) { const bx = HUD.XL + HUD.BW - 64; ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.22)'; rr(bx, COIN_Y - 18, 56, 36, 18); ctx.fill(); ctx.restore();   // v15.2 inline revive badge
      ICON.revive(bx + 16, COIN_Y, 24); otext('×' + WW.Eco.revives, bx + 30, COIN_Y + 2, 20, '#ffe0ea', 'rgba(110,30,50,0.8)', 'left', 4); }
  }
  function drawToast() {
    if (!toast) return; const t = toast.t, I = FB.TOAST_IN, T = toast.dur || FB.TOAST_TIME, O = FB.TOAST_OUT;
    const a = t < I ? easeOut(t / I) : t < I + T ? 1 : Math.max(0, 1 - (t - I - T) / O), dy = t < I ? -50 * (1 - easeBack(t / I)) : t > I + T ? -16 * (t - I - T) / O : 0;
    const s0 = toast.big ? 48 : 34, size = Math.min(s0, s0 * (C.W - 80 - 120) / tw(toast.text, s0)), w = tw(toast.text, size) + 120, h = toast.big ? 88 : 72, x = C.W / 2 - w / 2, y = FB.TOAST_Y - h / 2 + dy, [c0, c1] = THEME[toast.theme] || THEME.info;
    ctx.save(); ctx.globalAlpha = a; ctx.shadowColor = 'rgba(0,40,40,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; rr(x, y, w, h, h / 2); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.globalAlpha = a * 0.3; ctx.fillStyle = '#fff'; rr(x + 10, y + 6, w - 20, h * 0.36, h * 0.18); ctx.fill();
    ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3; rr(x + 1.5, y + 1.5, w - 3, h - 3, h / 2 - 1.5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(x + h / 2 + 4, y + h / 2, h / 2 - 9, 0, Math.PI * 2); ctx.fill();
    ICON[toast.icon] && ICON[toast.icon](x + h / 2 + 4, y + h / 2, h * 0.62, toast.kind);
    otext(toast.text, x + h + 8 + (w - h - 30) / 2, y + h / 2 + 2, size, '#ffffff', 'rgba(20,60,60,0.55)', 'center', 6);
    ctx.restore(); }
  function drawRibbon() {
    if (!ribbon) return; const t = ribbon.t, T = FB.LEVELUP_TIME, a = t < 0.3 ? easeOut(t / 0.3) : t > T - 0.4 ? Math.max(0, (T - t) / 0.4) : 1, sc = t < 0.45 ? 0.5 + 0.5 * easeBack(Math.min(1, t / 0.45)) : 1;
    const cx = C.W / 2, cy = HUD.TOAST_Y, txt = '升级！Lv.' + ribbon.lv + ' ' + ribbon.title, w = Math.max(430, tw(txt, 46) + 110), h = 86;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.scale(sc, sc);
    // ribbon tails
    ctx.fillStyle = '#c9861e'; for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sgn * (w / 2 - 20), -h / 2 + 16); ctx.lineTo(sgn * (w / 2 + 50), -h / 2 + 16); ctx.lineTo(sgn * (w / 2 + 28), 6); ctx.lineTo(sgn * (w / 2 + 50), h / 2 + 10); ctx.lineTo(sgn * (w / 2 - 20), h / 2 + 10); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#9c6210'; for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sgn * (w / 2 - 20), h / 2 + 10); ctx.lineTo(sgn * (w / 2), h / 2 - 4); ctx.lineTo(sgn * (w / 2), h / 2 + 10); ctx.fill(); }
    // body
    ctx.shadowColor = 'rgba(90,50,0,0.45)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#fff0a8'); g.addColorStop(0.45, '#ffcf4a'); g.addColorStop(1, '#e79a1e'); ctx.fillStyle = g; rr(-w / 2, -h / 2, w, h, 26); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.strokeStyle = 'rgba(255,255,235,0.9)'; ctx.lineWidth = 3; rr(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 20); ctx.stroke();
    // shine sweep
    ctx.save(); rr(-w / 2, -h / 2, w, h, 26); ctx.clip(); const sx = -w / 2 - 120 + ((t * 1.3) % 1.6) / 1.6 * (w + 240);
    const sg = ctx.createLinearGradient(sx - 60, 0, sx + 60, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.75)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.transform(1, 0, -0.4, 1, 0, 0); ctx.fillRect(sx - 60, -h / 2, 120, h); ctx.restore();
    otext(txt, 0, 2, 46, '#ffffff', '#a0600c', 'center', 9);
    // sparkles around the ribbon
    ctx.fillStyle = '#fffbe0'; for (let i = 0; i < 6; i++) { const ang = i * 1.05 + t * 1.5, q = (Math.sin(t * 5 + i * 2) + 1) / 2; star(Math.cos(ang) * (w / 2 + 30), Math.sin(ang) * 70, 6 + q * 6, t * 3 + i); ctx.globalAlpha = a * (0.4 + 0.6 * q); ctx.fill(); }
    ctx.globalAlpha = a;
    // unlock chips under the ribbon
    const rw = ribbon.rewards; if (rw.length) { const cw = rw.map(q => tw(q.name, 24) + 76), tot = cw.reduce((x, y) => x + y, 0) + (rw.length - 1) * 12; let x0 = -tot / 2;
      rw.forEach((q, i) => { const y0 = h / 2 + 22; ctx.fillStyle = 'rgba(16,72,70,0.82)'; rr(x0, y0, cw[i], 50, 25); ctx.fill(); ctx.strokeStyle = 'rgba(255,226,138,0.8)'; ctx.lineWidth = 2; ctx.stroke();
        if (q.type === 'pad') ICON.pad(x0 + 30, y0 + 25, 40, q.id); else if (q.type === 'skin') { const S = WW.UNLOCKS.skins.find(s => s.id === q.id); ctx.fillStyle = 'hsl(' + S.hue + ',55%,55%)'; ctx.beginPath(); ctx.arc(x0 + 28, y0 + 25, 16, 0, Math.PI * 2); ctx.fill(); }
        else ICON.star(x0 + 28, y0 + 25, 34);
        otext(q.name, x0 + 54, y0 + 26, 24, '#ffffff', 'rgba(10,40,40,0.6)', 'left', 4); x0 += cw[i] + 12; }); }
    else { ctx.fillStyle = 'rgba(16,72,70,0.82)'; rr(-120, h / 2 + 22, 240, 46, 23); ctx.fill(); otext('新称号：' + ribbon.title, 0, h / 2 + 46, 24, '#ffffff', 'rgba(10,40,40,0.6)', 'center', 4); }
    ctx.restore(); }
  function drawHUD(st, playing) {
    if (tint) { const q = tint.t / 0.7; ctx.save(); ctx.globalAlpha = 0.16 * Math.sin(Math.PI * q); ctx.fillStyle = '#2a6fb0'; ctx.fillRect(0, 0, C.W, C.H); ctx.restore(); }
    if (playing) for (const c of callouts) { const x = c.sx, y = c.sy + 40, q = c.t / 1.0, s = q < 0.18 ? 0.4 + 0.75 * easeBack(q / 0.18) : 1.15 - 0.15 * Math.min(1, (q - 0.18) / 0.3);
      ctx.save(); ctx.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1; ctx.translate(x, y - 40 * q); ctx.scale(s, s); otext(c.text, 0, 0, c.size, c.color, 'rgba(20,60,60,0.8)', 'center', 9); ctx.restore(); }
    drawCoins(st, true);
    if (playing && WW.Late && (WW.Late.rainOn || WW.Late.windOn)) { const rn = WW.Late.rainOn; const H = WW.HUD, x = H.XL + 10, y = H.ROW_Y + H.ROW_H + 8, a = 0.85 + 0.15 * Math.sin(st.time * 3);   // v15.18 rain bonus tag under the coin block
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = rn ? 'rgba(40,90,150,0.85)' : 'rgba(50,130,90,0.85)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, 120, 32, 16) : ctx.rect(x, y, 120, 32); ctx.fill(); ctx.restore();
      otext((rn ? '☔' : '🌬') + ' 金币+20%', x + 60, y + 17, 19, '#e8f4ff', 'rgba(10,40,80,0.6)', 'center', 4); }
    drawToast(); drawRibbon();
    for (const f of flies) { if (f.t < 0) continue; const [x, y] = pos(f), u = f.t / E.FLY_TIME, s = 40 + 14 * Math.sin(Math.PI * Math.min(1, u));
      ctx.save(); f.trail.forEach((p, i) => { ctx.globalAlpha = 0.12 + i * 0.06; ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(p[0], p[1], 4 + i * 2.2, 0, Math.PI * 2); ctx.fill(); }); ctx.restore();
      ctx.drawImage(imgs.coin_fly, x - s / 2, y - s / 2, s, s);
      ctx.save(); ctx.globalAlpha = 0.8 * Math.abs(Math.sin(f.t * 18)); ctx.fillStyle = '#fff'; star(x + s * 0.3, y - s * 0.3, 7, f.t * 8); ctx.fill(); ctx.restore(); }
    for (const s of sparks) { if (!s.screen) continue; const q = s.t / s.T; ctx.save(); ctx.globalAlpha = 1 - q; ctx.fillStyle = s.c; star(s.x, s.y, s.s, s.t * 9); ctx.fill(); ctx.restore(); }
    for (const f of conf) { ctx.save(); ctx.globalAlpha = Math.min(1, (f.T - f.t) * 2); ctx.translate(f.x, f.y); ctx.rotate(f.r); ctx.fillStyle = f.c; ctx.fillRect(-f.s / 2, -f.s * 0.3, f.s, f.s * 0.6); ctx.restore(); }
  }
  // generic coin award with fly-to-HUD from a screen point (dragonfly, goals, reward moments)
  function award(st, n, sx, sy, visual) { n = WW.Eco.rainBoost(n); WW.Eco.add(n); st.runCoins = (st.runCoins || 0) + n; const k = Math.max(1, Math.min(Math.round(visual || 1), 12)), per = Math.floor(n / k);
    for (let i = 0; i < k; i++) flies.push({ t: -i * E.FLY_STAGGER * 0.7, x0: sx + (Math.random() - 0.5) * 60, y0: sy + (Math.random() - 0.5) * 30, trail: [], n: i === 0 ? n : 0, share: i === 0 ? n - per * (k - 1) : per }); }
  return { handle, update, under, over, drawHUD, drawCoins, pushToast, confetti, pct, award, scr: (st, x, y) => scr(st, x, y), get busy() { return !!(toast || ribbon || toasts.length || ribbonQ.length); },
    reset() { toasts = []; toast = null; ribbonQ = []; ribbon = null; flies = []; glows = []; callouts = []; sparks = []; tint = null; burst = null; punch = 0; disp = shown = WW.Eco.coins; },
    get state() { return { toast: toast && toast.text, queue: toasts.map(t => t.text), ribbon: ribbon && ribbon.lv, flies: flies.length, disp }; } };
};

