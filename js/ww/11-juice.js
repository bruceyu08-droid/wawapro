// v12 juice & variety: dragonfly/firefly on the jump arc (+500 蛙蛙币), per-run mini-goal + chip, procedural frog emotions,
// day→dusk→night grade with fireflies, reward-moment platform shimmer, koi wake ripples. Rendering hooks are called from render.js.
WW.Juice = (function () {
  const J = () => WW.JUICE, C = () => WW.CONFIG, FX = () => WW.FX;
  const FACE = { idle: [0.654, 0.42], land: [0.695, 0.447] }, EYE_R = 13 / 512;
  const bodyCache = {};
  function bodyColor(img, skin) { if (bodyCache[skin]) return bodyCache[skin];
    try { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); const W0 = img.width || 512, H0 = img.height || 512; g.drawImage(img, W0 * 0.586, H0 * 0.566, 1, 1, 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data;
      bodyCache[skin] = 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')'; } catch (e) { bodyCache[skin] = '#76802c'; } return bodyCache[skin]; }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function pickGoal(st) { const G = J().GOALS.filter(g => g.type !== 'pad' || WW.Prog.padUnlocked(g.pad, st.level));
    const g = G[Math.floor(Math.random() * G.length)]; return Object.assign({ prog: 0, done: false, kinds: {} }, g); }
  function night(st) { const G = J().GRADE, j = st.jumps || 0, k = (a) => Math.max(0, Math.min(1, (j - a[0]) / (a[1] - a[0]))); return { dusk: k(G.DUSK), night: k(G.NIGHT) }; }
  let lastFail = null;
  function failLine(st) { const L = WW.FAIL_LINES, F = st.frog, J = F.jump, n = WW.nextPad(st), d = J ? Math.hypot(n.x - J.x0, n.y - J.y0) : 0, gap = st.best0 - st.score;
    let pool = L.any, tag = null;
    if (st.best0 > 0 && gap >= 0 && gap <= L.PB_NEAR && Math.random() < 0.8) pool = L.pb.map(s => s.replace('{n}', gap + 1));
    else if (J && Math.random() < 0.6) pool = J.d < d ? L.short : L.over;
    let s, k = 0; do { s = pool[Math.floor(Math.random() * pool.length)]; } while (s === lastFail && ++k < 8); lastFail = s; return s; }
  return {
    night, failLine,
    // v15.3 fall gag (world space, after splash): sheepish head pops up with bubbles + speech bubble; dim crab peeks
    fail(ctx, st, S) { const Sp = st.splash; if (!Sp || !st.failText) return; const L = WW.FAIL_LINES, t = Sp.t - L.POP_DELAY; if (t < 0) return;
      const [x, y] = S(st, Sp.x, Sp.y), u = Math.min(1, t / 0.25), bob = Math.sin(t * 6) * 3, hy = y - 14 * u + bob;
      const three = WW.World3D && WW.World3D.active;
      if (!three) {
      ctx.save(); ctx.globalAlpha = 0.25; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y + 4, 34 + t * 20, 12 + t * 7, 0, 0, 6.283); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(x - 60, y - 80, 120, 84); ctx.clip();   // head only above the waterline
      ctx.fillStyle = '#7f9c3a'; ctx.beginPath(); ctx.ellipse(x, hy, 30, 22, 0, Math.PI, 0); ctx.fill();
      for (const s of [-1, 1]) { ctx.fillStyle = '#7f9c3a'; ctx.beginPath(); ctx.arc(x + s * 14, hy - 18, 10, 0, 6.283); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + s * 14, hy - 18, 6.5, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#1b2a1b'; ctx.beginPath(); ctx.arc(x + s * 14 + 1.5, hy - 17, 3, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#4e6a22'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + s * 14, hy - 18, 10, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }   // sleepy lids
      ctx.fillStyle = 'rgba(255,150,150,0.6)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * 20, hy - 4, 5, 3, 0, 0, 6.283); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = '#bfe8ff'; ctx.beginPath(); ctx.moveTo(x + 30, hy - 36); ctx.quadraticCurveTo(x + 38, hy - 24, x + 30, hy - 22); ctx.quadraticCurveTo(x + 22, hy - 24, x + 30, hy - 36); ctx.fill();   // sweat drop
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { const p = (t * 0.9 + i * 0.27) % 1; ctx.globalAlpha = 0.8 * (1 - p); ctx.beginPath(); ctx.arc(x - 26 + i * 16, y - 10 - p * 60, 3 + i % 2 * 2, 0, 6.283); ctx.stroke(); } ctx.restore();
      if (t > 0.15) { ctx.save(); ctx.globalAlpha = 0.45 * Math.min(1, (t - 0.15) / 0.3); const cim = WW.FX && WW.Render; ctx.restore(); }
      }
      // speech bubble
      // v15.7 bubble: ≤ 85 % of the visible width, font shrinks 26→18, wraps to 2 lines, clamped inside the view (world units under camera zoom)
      const s = st.failText, a = Math.min(1, t / 0.2), Z = three ? 1 : (st.cam.z || 1), CX = WW.CONFIG.CAM_SX, vl = three ? 16 : CX - CX / Z + 12, vr = three ? WW.CONFIG.W - 16 : CX + CX / Z - 12, maxW = three ? 0.85 * WW.CONFIG.W : 0.85 * WW.CONFIG.W / Z;
      ctx.save(); ctx.globalAlpha = a; let fs = 26, lines = [s]; ctx.font = 'bold ' + fs + 'px sans-serif';
      while (ctx.measureText(s).width + 36 > maxW && fs > 18) { fs -= 2; ctx.font = 'bold ' + fs + 'px sans-serif'; }
      if (ctx.measureText(s).width + 36 > maxW) { const h = Math.ceil(s.length / 2); lines = [s.slice(0, h), s.slice(h)]; }
      const tw = Math.max(...lines.map(q => ctx.measureText(q).width)), w = Math.min(maxW, tw + 36), lh = fs * 1.3, bh = lines.length * lh + 20;
      const byMin = three ? 200 : st.cam.y - WW.CONFIG.CAM_SY / Z + 260 / Z;
      const bx = Math.max(vl, Math.min(vr - w, x - w / 2)), by = Math.max(byMin, hy - 60 - bh);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, bh, 22) : ctx.rect(bx, by, w, bh); ctx.fill();
      const tx = Math.max(bx + 20, Math.min(bx + w - 20, x)); ctx.beginPath(); ctx.moveTo(tx - 10, by + bh - 1); ctx.lineTo(tx, by + bh + 14); ctx.lineTo(tx + 10, by + bh - 1); ctx.fill();
      ctx.fillStyle = '#2d6b5f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; lines.forEach((q, i) => ctx.fillText(q, bx + w / 2, by + 10 + lh * (i + 0.5), w - 20)); ctx.restore(); },
    night,
    start(st) { st.goal = pickGoal(st); st.goalAt = st.time; st.goalUntil = st.time + 2.2; st.flyNext = J().FLY_FIRST + Math.floor(Math.random() * 3); st.idleT = 0; st.runCatch = 0;
      FX().pushToast('本局目标：' + st.goal.text + '（+' + WW.fmtCoins(st.goal.reward) + '）', 'flag', 'info'); },
    handle(st, ev) {
      if (ev.type !== 'land') return; const G = st.goal, F = st.frog;
      if (ev.mul > 1) {   // v11 bonus platform: toast + coin shower + fizzy bubbles + fanfare
        const BP = WW.BONUS_PADS[ev.pad.kind]; FX().pushToast(BP.name + ' 奖励翻倍 ×' + ev.mul + '！', 'coin', 'record', { snd: 'double' });
        const [sx, sy] = FX().scr(st, F.x, F.y); st.shower = st.shower || [];
        for (let i = 0; i < 16; i++) st.shower.push({ x: sx + (Math.random() - 0.5) * 80, y: sy - 160, vx: (Math.random() - 0.5) * 420, vy: -380 - Math.random() * 320, t: 0, s: 11 + Math.random() * 6, sp: Math.random() * 6 });
        st.fizz = st.fizz || []; for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2; st.fizz.push({ x: ev.pad.x + Math.cos(a) * ev.pad.vr * 0.7 * Math.random(), y: ev.pad.y + Math.sin(a) * ev.pad.wry * 0.7 * Math.random(), h: 10 + Math.random() * 30, vh: 60 + Math.random() * 120, t: 0, T: 0.8 + Math.random() * 0.7, r: 3 + Math.random() * 5 }); }
        WW.Haptic.tap(30); } st.maxCombo = Math.max(st.maxCombo || 0, st.combo);
      st.emo = ev.center ? { type: 'happy', t: 0 } : ev.dn > 0.72 ? { type: 'panic', t: 0 } : st.emo;
      const gp0 = G && G.prog; if (G && !G.done) { if (G.type === 'pad' && ev.pad.kind === G.pad) G.prog++; else if (G.type === 'streak') G.prog = Math.max(G.prog, st.combo);
        else if (G.type === 'centers') G.prog = st.perfects; else if (G.type === 'score') G.prog = st.score; else if (G.type === 'jumps') G.prog = st.jumps;
        else if (G.type === 'variety') { G.kinds[ev.pad.kind] = 1; G.prog = Object.keys(G.kinds).length; }
        this.checkGoal(st); if (G.prog !== gp0 && !G.done) { if (!(st.goalUntil > st.time)) st.goalAt = st.time; st.goalUntil = st.time + 2; } }
    },
    checkGoal(st) { const G = st.goal; if (!G || G.done) return; if (G.type === 'catch') G.prog = st.runCatch;
      if (G.prog >= G.n) { G.done = true; G.prog = G.n; if (!(st.goalUntil > st.time)) st.goalAt = st.time; st.goalUntil = st.time + 2.6; st.goalWin = st.time; const [x, y] = FX().scr(st, st.frog.x, st.frog.y); FX().award(st, G.reward, x, y - 100, 8);
        FX().pushToast('目标达成！+' + WW.fmtCoins(G.reward) + ' 蛙蛙币', 'trophy', 'record'); WW.Audio.record && WW.Audio.record(); WW.Haptic.tap(25); } },
    update(st, dt) {
      const F = st.frog, K = J();
      if (st.emo) { st.emo.t += dt; if (st.emo.t > (st.emo.type === 'yawn' ? 1.4 : st.emo.type === 'panic' ? 0.85 : 0.45)) st.emo = null; }
      if (F.mode === 'idle' && WW.APP && WW.APP.screen === 'play' && !st.over) { st.idleT = (st.idleT || 0) + dt;
        if (st.idleT > K.YAWN_AFTER && !st.emo) { st.emo = { type: 'yawn', t: 0 }; st.idleT = K.YAWN_AFTER - K.YAWN_EVERY; } } else st.idleT = 0;
      // dragonfly / firefly
      let fl = st.fly;
      if (!fl && F.mode === 'idle' && st.jumps >= (st.flyNext || 99) && !st.over) {
        const n = WW.nextPad(st), dx = n.x - F.x, dy = n.y - F.y, d = Math.hypot(dx, dy), H = C().ARC_H_BASE + C().ARC_H_PER_PX * d;
        fl = st.fly = { mx: F.x + dx / 2, my: F.y + dy / 2, H, px: -dy / d, py: dx / d, t: 0, phase: 'in', side: Math.random() < 0.5 ? -1 : 1, nightK: night(st).night > 0.5 };
        WW.Codex && WW.Codex.unlock(st, 'dragonfly'); st.flyNext = st.jumps + K.FLY_EVERY[0] + Math.floor(Math.random() * (K.FLY_EVERY[1] - K.FLY_EVERY[0] + 1)); }
      if (fl) { fl.t += dt; const sway = K.FLY_SWAY * Math.sin(fl.t * 1.3) * fl.side;
        let off = sway, h = fl.H * 0.97 + 8 * Math.sin(fl.t * 5);
        if (fl.phase === 'in') { const u = Math.min(1, fl.t / 0.9), e = 1 - (1 - u) * (1 - u); off = (1 - e) * 420 * fl.side + e * sway; if (u >= 1) fl.phase = 'hover'; }
        if (fl.phase === 'out') { fl.ot += dt; off = sway + fl.ot * fl.ot * 900 * fl.side; h += fl.ot * 300; if (fl.ot > 0.9) st.fly = null; }
        if (fl.phase === 'caught') { fl.ot += dt; if (fl.ot > 0.45) st.fly = null; }
        const x = fl.mx + fl.px * off, y = fl.my + fl.py * off; fl.vx = x - (fl.x || x); fl.vy = y - (fl.y || y); fl.x = x; fl.y = y; fl.h = h;
        if ((fl.phase === 'hover' || fl.phase === 'in') && F.mode === 'air' && Math.hypot(F.x - x, F.y - y, F.h - h) < K.FLY_CATCH_R) {
          fl.phase = 'caught'; fl.ot = 0; st.runCatch++; const [sx, sy] = FX().scr(st, x, y - h); FX().award(st, K.FLY_COINS, sx, sy, 12);
          FX().pushToast((fl.nightK ? '抓到萤火虫！' : '抓到蜻蜓！') + '+' + WW.fmtCoins(K.FLY_COINS) + ' 蛙蛙币', 'coin', 'record', { big: true }); WW.Audio.catch && WW.Audio.catch(); WW.Haptic.tap(40); this.checkGoal(st); }
        if ((fl.phase === 'hover' && (fl.t > K.FLY_LIFE || (F.mode === 'land' && F.t < 0.05))) ) { fl.phase = 'out'; fl.ot = 0; } }
      if (st.shower) { for (const c of st.shower) { c.t += dt; c.vy += 1300 * dt; c.x += c.vx * dt; c.y += c.vy * dt; } st.shower = st.shower.filter(c => c.t < 1.3); }
      if (st.fizz) { for (const b of st.fizz) { b.t += dt; b.h += b.vh * dt; b.x += Math.sin(b.t * 9 + b.r) * 12 * dt; } st.fizz = st.fizz.filter(b => b.t < b.T); }
      // fireflies (screen space ambience at night)
      if (!st.ff) { st.ff = []; for (let i = 0; i < K.FIREFLIES; i++) st.ff.push({ x: Math.random() * C().W, y: 250 + Math.random() * (C().H - 400), a: Math.random() * 6.28, p: Math.random() * 6.28 }); }
      for (const q of st.ff) { q.a += (Math.random() - 0.5) * dt * 2; q.x += Math.cos(q.a) * 22 * dt; q.y += Math.sin(q.a) * 16 * dt; q.p += dt * 3;
        if (q.x < -20) q.x = C().W + 20; if (q.x > C().W + 20) q.x = -20; if (q.y < 220) q.y = C().H - 160; if (q.y > C().H - 140) q.y = 230; }
    },
    // ---- render hooks ----
    under(ctx, st, S) {   // inside the zoomed world, after platforms: reward-moment shimmer + koi wakes
      const three = WW.World3D && WW.World3D.active, zs = three ? (st.cam.z || 1) * (1 + (st.cam.punch || 0)) : 1;
      const BPS = WW.BONUS_PADS || {}; for (const pd of st.pads) { const BP = BPS[pd.kind]; if (!BP || pd.used) continue; const [x, y0] = S(st, pd.x, pd.y), y = y0 + (three ? (pd.sink || 0) * zs * 0.82 : 0), k = 0.5 + 0.5 * Math.sin(st.time * 3 + pd.id);
        if (!three) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, pd.vr * 0.2, x, y, pd.vr * 1.1); g.addColorStop(0, 'rgba(255,220,120,' + (0.10 + 0.10 * k) + ')'); g.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, pd.vr * 1.1 * zs, pd.vr * 0.75 * zs, 0, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 3; i++) { const a = st.time * 1.6 + i * 2.1 + pd.id, sx = x + Math.cos(a) * pd.vr * 0.6 * zs, sy = y - pd.vr * 0.25 * zs + Math.sin(a) * pd.vr * 0.3 * zs, q = 0.5 + 0.5 * Math.sin(st.time * 5 + i * 2);
          ctx.fillStyle = 'rgba(255,246,200,' + (0.5 * q) + ')'; ctx.beginPath(); ctx.moveTo(sx, sy - 7); ctx.lineTo(sx + 2, sy); ctx.lineTo(sx, sy + 7); ctx.lineTo(sx - 2, sy); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(sx - 7, sy); ctx.lineTo(sx, sy + 2); ctx.lineTo(sx + 7, sy); ctx.lineTo(sx, sy - 2); ctx.closePath(); ctx.fill(); }
        ctx.restore(); }
        const by = y - pd.vr * 0.95 * zs - 26 + 4 * Math.sin(st.time * 3 + pd.id); ctx.save(); ctx.fillStyle = 'rgba(214,150,30,0.92)'; ctx.strokeStyle = '#fff3c0'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 30, by - 17, 60, 34, 17) : ctx.rect(x - 30, by - 17, 60, 34); ctx.fill(); ctx.stroke();
        ctx.font = '900 24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('×' + BP.mul, x, by + 1); ctx.restore(); }
      for (const pd of st.pads) if (pd.bonus) { const [x, y0] = S(st, pd.x, pd.y), y = y0 + (three ? (pd.sink || 0) * zs * 0.82 : 0), k = 0.5 + 0.5 * Math.sin(st.time * 4 + pd.id);
        ctx.save(); ctx.globalAlpha = 0.35 + 0.35 * k; ctx.strokeStyle = '#ffe38a'; ctx.shadowColor = '#ffd84a'; ctx.shadowBlur = 18; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(x, y + pd.wy * zs, pd.vr * 1.05 * zs, pd.wry * 1.05 * zs, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    },
    wakes(ctx, st, S) { if (!st.wakes) return; ctx.save(); ctx.strokeStyle = 'rgba(225,250,245,0.9)'; ctx.lineWidth = 2;
      for (const w of st.wakes) { const [x, y] = S(st, w.x, w.y), q = w.t / 0.7; ctx.globalAlpha = 0.28 * (1 - q); ctx.beginPath(); ctx.ellipse(x, y, 10 + 26 * q, 5 + 12 * q, w.a, 0, Math.PI * 2); ctx.stroke(); } ctx.restore(); },
    grade(ctx, st) { const G = J().GRADE, k = night(st); if (!k.dusk && !k.night) return;
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      const mix = (a, b, u) => a.map((v, i) => Math.round(v + (b[i] - v) * u)), col = mix(G.DUSK_RGB, G.NIGHT_RGB, k.night), al = G.DUSK_A * k.dusk * (1 - k.night) + G.NIGHT_A * k.night;
      ctx.globalAlpha = al; ctx.fillStyle = 'rgb(' + col.join(',') + ')'; ctx.fillRect(-4000, -4000, 12000, 12000); ctx.restore(); },
    sky(ctx, st) {   // screen space, after the world: fireflies at night (+ v11 coin shower). The 3D pond draws these as volumes.
      if (WW.World3D && WW.World3D.active) return;
      if (st.shower && st.shower.length) { ctx.save(); for (const c of st.shower) { const w = Math.abs(Math.cos(c.t * 9 + c.sp)); ctx.globalAlpha = Math.min(1, (1.3 - c.t) / 0.3);
        ctx.fillStyle = '#f5c242'; ctx.strokeStyle = '#a8761a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(c.x, c.y, c.s * Math.max(0.2, w), c.s, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.ellipse(c.x - c.s * 0.25 * w, c.y - c.s * 0.3, c.s * 0.3 * w, c.s * 0.25, 0, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
      const k = night(st).night; if (k <= 0 || !st.ff) return; ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const q of st.ff) { const a = k * (0.45 + 0.55 * Math.max(0, Math.sin(q.p))); const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, 16);
        g.addColorStop(0, 'rgba(240,255,170,' + a + ')'); g.addColorStop(1, 'rgba(200,255,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, 16, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore(); },
    flyer(ctx, st, S) { if (st.fizz && st.fizz.length && !(WW.World3D && WW.World3D.active)) { ctx.save(); const liftF = 1; for (const b of st.fizz) { const [x, y] = S(st, b.x, b.y), q = b.t / b.T; ctx.globalAlpha = 0.85 * (1 - q * q);
        ctx.strokeStyle = '#ffffff'; ctx.fillStyle = 'rgba(255,240,200,0.25)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y - b.h * liftF, b.r * (1 + q * 0.4) * liftF, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } ctx.restore(); }
      const fl = st.fly; if (!fl || fl.x == null) return; const [x, y0] = S(st, fl.x, fl.y), lift = (WW.World3D && WW.World3D.active) ? WW.World3D.liftScale(st) : 1, y = y0 - fl.h * lift, t = st.time;
      const sc = fl.phase === 'caught' ? Math.max(0, 1 - fl.ot / 0.45) * (1 + fl.ot) : 1; if (sc <= 0) return;
      if (WW.World3D && WW.World3D.active) {
        if (fl.phase === 'hover') { ctx.save(); ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 6); ctx.strokeStyle = '#fff6c0'; ctx.lineWidth = 2; ctx.setLineDash([5, 7]);
          ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
        return;
      }
      ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#0b3b36'; ctx.beginPath(); ctx.ellipse(x, y0 + 10, 26, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();   // shadow on the water
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.rotate(Math.atan2(fl.vy || 0, fl.vx || 1) * 0.25);
      if (fl.nightK) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 46); g.addColorStop(0, 'rgba(255,255,190,0.95)'); g.addColorStop(0.4, 'rgba(220,255,120,0.5)'); g.addColorStop(1, 'rgba(200,255,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 46 * (0.85 + 0.15 * Math.sin(t * 6)), 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#3d3a20'; ctx.beginPath(); ctx.ellipse(0, 0, 6, 9, 0, 0, Math.PI * 2); ctx.fill(); }
      else { const fx = (fl.vx || 0) < 0 ? -1 : 1; ctx.scale(fx, 1); const flap = Math.sin(t * 60);
        ctx.fillStyle = 'rgba(225,245,255,0.55)'; ctx.strokeStyle = 'rgba(120,170,190,0.6)'; ctx.lineWidth = 1.2;
        for (const [ox, ang, L] of [[-2, -0.35, 34], [-2, 0.35, 34], [6, -0.3, 30], [6, 0.3, 30]]) { ctx.save(); ctx.translate(ox, 0); ctx.rotate(ang + (ang < 0 ? -1 : 1) * flap * 0.25); ctx.scale(1, 0.5 + 0.5 * Math.abs(flap));
          ctx.beginPath(); ctx.ellipse(0, (ang < 0 ? -1 : 1) * L * 0.5, 7, L * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore(); }
        const g = ctx.createLinearGradient(-30, 0, 20, 0); g.addColorStop(0, '#2f8fb3'); g.addColorStop(1, '#5fd0c6'); ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(-12, 0, 24, 3.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(10, 0, 8, 5.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7fd36a'; ctx.beginPath(); ctx.arc(19, -3.5, 4.2, 0, Math.PI * 2); ctx.arc(19, 3.5, 4.2, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      if (fl.phase === 'hover') { ctx.save(); ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 6); ctx.strokeStyle = '#fff6c0'; ctx.lineWidth = 2; ctx.setLineDash([5, 7]);   // hint ring
        ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } },
    // frog emotion: extra rotation / scale (applied to the sprite) and face overlay drawn with the same transform
    frogMod(st) { const e = st.emo; if (!e) return { rot: 0, sx: 1, sy: 1 }; const t = e.t;
      if (e.type === 'panic') return { rot: 0.16 * Math.sin(t * 30) * Math.exp(-3 * t), sx: 1, sy: 1 };
      if (e.type === 'yawn') { const q = Math.sin(Math.PI * Math.min(1, t / 1.4)); return { rot: -0.05 * q, sx: 1 - 0.03 * q, sy: 1 + 0.07 * q }; }
      if (e.type === 'happy') { const q = Math.sin(Math.PI * Math.min(1, t / 0.45)); return { rot: 0, sx: 1 + 0.04 * q, sy: 1 - 0.04 * q }; }
      return { rot: 0, sx: 1, sy: 1 }; },
    face(ctx, st, frame, img, D, piv) { const e = st.emo, P = FACE[frame]; if (!e || !P) return; const ex = (P[0] - piv[0]) * D, ey = (P[1] - piv[1]) * D, r = EYE_R * D, t = e.t;
      if (e.type === 'happy' || e.type === 'yawn') { const body = bodyColor(img, WW.Prog.skin);
        ctx.fillStyle = body; ctx.beginPath(); if (e.type === 'happy') ctx.ellipse(ex, ey, r * 1.25, r * 1.3, 0, 0, Math.PI * 2); else ctx.ellipse(ex, ey - r * 0.25, r * 1.25, r * 0.95, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#2b2a16'; ctx.lineWidth = r * 0.32; ctx.lineCap = 'round'; ctx.beginPath();
        if (e.type === 'happy') ctx.arc(ex, ey + r * 0.35, r * 0.8, Math.PI * 1.15, Math.PI * 1.85); else ctx.arc(ex, ey - r * 0.25, r * 0.95, Math.PI * 0.05, Math.PI * 0.95, false); ctx.stroke();
        if (e.type === 'happy') { ctx.fillStyle = 'rgba(255,140,150,0.55)'; ctx.beginPath(); ctx.ellipse(ex - r * 0.4, ey + r * 1.6, r * 0.8, r * 0.45, 0, 0, Math.PI * 2); ctx.fill(); } }
      if (e.type === 'panic') { ctx.fillStyle = 'rgba(150,215,255,0.9)'; for (const [dx, dy, k] of [[-5.5, -1.5, 1], [-6.5, 0.6, 0.75]]) { const yy = ey + dy * r + t * r * 3;
          ctx.beginPath(); ctx.moveTo(ex + dx * r, yy - r * 0.9 * k); ctx.quadraticCurveTo(ex + dx * r + r * 0.6 * k, yy, ex + dx * r, yy + r * 0.5 * k); ctx.quadraticCurveTo(ex + dx * r - r * 0.6 * k, yy, ex + dx * r, yy - r * 0.9 * k); ctx.fill(); } } },
    faceScreen(ctx, st, x, y) {   // unrotated bits above the head: '!' on panic, '哈～' on yawn
      const e = st.emo; if (!e || (e.type !== 'panic' && e.type !== 'yawn')) return; const q = Math.min(1, e.t / 0.2);
      ctx.save(); ctx.globalAlpha = Math.min(q, e.type === 'yawn' ? Math.max(0, (1.4 - e.t) / 0.3) : 1); ctx.font = '900 ' + (e.type === 'panic' ? 40 : 28) + 'px sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,60,60,0.7)'; ctx.fillStyle = e.type === 'panic' ? '#ffdf5c' : '#ffffff'; const s = e.type === 'panic' ? '!' : '哈～';
      ctx.strokeText(s, x + 34, y - 150 - e.t * 14); ctx.fillText(s, x + 34, y - 150 - e.t * 14); ctx.restore(); },
    chip(ctx, st, otext) { const G = st.goal; if (!G || !(st.goalUntil > st.time)) return;   // v15.2: hidden by default; slides in for ~2 s (start / progress / done)
      const kin = Math.min(1, (st.time - (st.goalAt || 0)) / 0.25), kout = Math.min(1, (st.goalUntil - st.time) / 0.3), k = Math.min(kin, kout), e = 1 - (1 - k) * (1 - k);
      const win = st.goalWin != null ? st.time - st.goalWin : 9, pop = win < 0.5 ? 1 + 0.12 * Math.sin(win / 0.5 * Math.PI) : 1;
      const C_ = C(), w = WW.HUD.GOAL_W, h = 40, x = C_.W / 2 - w / 2, y = WW.HUD.GOAL_Y - 24 * (1 - e); ctx.save(); ctx.globalAlpha *= e; ctx.translate(C_.W / 2, y + h / 2); ctx.scale(pop, pop); ctx.translate(-C_.W / 2, -(y + h / 2));
      if (win < 1.2) { ctx.save(); ctx.fillStyle = '#fff2a0'; for (let i = 0; i < 10; i++) { const a = i * 0.628, d = 40 + win * 140; ctx.globalAlpha = e * Math.max(0, 1 - win / 1.2); ctx.beginPath(); ctx.arc(C_.W / 2 + Math.cos(a) * (w / 2 + d * 0.4), y + h / 2 + Math.sin(a) * d * 0.35, 4, 0, 6.283); ctx.fill(); } ctx.restore(); }
      ctx.save(); ctx.fillStyle = G.done ? 'rgba(80,170,90,0.85)' : 'rgba(16,72,70,0.6)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, 20) : ctx.rect(x, y, w, h); ctx.fill();
      ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + 24, y + 20, 10, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#ff8a7a'; ctx.beginPath(); ctx.arc(x + 24, y + 20, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 22px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'; ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.fillText(G.done ? '目标达成 ✓' : G.chip + '  ' + Math.min(G.prog, G.n) + ' / ' + G.n, x + 44, y + 21);
      const f = Math.min(1, G.prog / G.n); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + 216, y + 17, 66, 7); ctx.fillStyle = '#ffe28a'; ctx.fillRect(x + 216, y + 17, 66 * f, 7); ctx.restore(); ctx.restore(); },
  };
})();

