// v15.14 attract / demo intro: 4.4–4.9 s. The last jump's flash finishes before the title covers it.
// 「轻点进入」 stays in the middle. Save data is sandboxed: no coins/XP/codex/tasks/best.
WW.Intro = (function () {
  const W = 750, H = 1334, CX = 375, SEED = 20261105, TITLE = '《给我哇哇跳》', UF = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  const MIN_T = 4.4, MAX_T = 4.9;   // +0.9 s on the 3.5–4 s cut; still leave after the landing flash
  // two beats only: a rim landing, then a perfect hit on the soda cap
  const PLAN = [{ k: 0.82, wait: 0.02 }, { k: 0, wait: 0.02, cap: 1, best: 1 }];
  let bestAt = 0, on = true, t = 0, step = 0, phase = 'idle', hold = 0, pressAt = 0, wait = 0.2, titleAt = -1, endAt = -1, fadeIn = 0, flash = 0, flashPos = null, restore = null, cv = null, done = null;
  const cl = q => Math.min(1, Math.max(0, q)), ob = q => { q = cl(q); const s = 1.9; return 1 + (s + 1) * Math.pow(q - 1, 3) + s * Math.pow(q - 1, 2); };
  // ---- sandbox: block every persistence path while the demo runs ----
  function sandbox() { const S = Storage.prototype, set = S.setItem, rem = S.removeItem, keep = [];
    const stub = (o, k) => { if (o && typeof o[k] === 'function') { keep.push([o, k, o[k]]); o[k] = function () {}; } };
    S.setItem = function () {}; S.removeItem = function () {};
    stub(WW.Eco, 'add'); stub(WW.Eco, 'markSeen'); stub(WW.Eco, 'useRevive'); stub(WW.Codex, 'onLand'); stub(WW.Codex, 'unlock'); stub(WW.Meta, 'save'); stub(WW.Meta, 'recordRun');
    stub(WW.Platform, 'setBest'); stub(WW.Prog, 'finishRun'); stub(WW.Prog, 'addXP');
    const pk = WW.pickKind; let n = 0; WW.pickKind = st => (++n === 6 ? 'cap' : n < 9 ? 'lily' : pk(st));
    restore = () => { S.setItem = set; S.removeItem = rem; keep.forEach(([o, k, f]) => { o[k] = f; }); WW.pickKind = pk; restore = null; }; }
  function aim(st, k) { const F = st.frog, nx = WW.nextPad(st); let dx = nx.x - F.x, dy = nx.y - F.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    const over = k ? k / Math.hypot(dx / nx.r, dy / nx.ry) : 0; return (L + over) / WW.CONFIG.JUMP_PX_PER_S; }
  function title() { if (cv) return cv; const c = document.createElement('canvas'); if (!c || !c.getContext) return null; c.width = 700; c.height = 150; const g = c.getContext('2d'); if (!g) return null; cv = { c, g }; return cv; }
  function drawTitle(ctx, tt) { const T = title(); if (!T) return; const g = T.g, n = TITLE.length, gap = 88, x0 = 350 - (n - 1) * gap / 2; g.clearRect(0, 0, 700, 150);
    g.font = '900 86px ' + UF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    [...TITLE].forEach((ch, i) => { const q = (tt - i * 0.06) / 0.38; if (q <= 0) return; const s = q < 1 ? 1 + (1 - ob(q)) * 1.5 : 1;
      g.save(); g.translate(x0 + i * gap, 75); g.scale(Math.max(0.2, s), Math.max(0.2, s)); g.lineWidth = 22; g.strokeStyle = '#fff'; g.strokeText(ch, 0, 4); g.lineWidth = 13; g.strokeStyle = '#1f5e57'; g.strokeText(ch, 0, 4);
      const gr = g.createLinearGradient(0, -40, 0, 40); gr.addColorStop(0, '#fff7c2'); gr.addColorStop(0.5, '#ffd34d'); gr.addColorStop(1, '#ff9a3c'); g.fillStyle = gr; g.fillText(ch, 0, 0); g.restore(); });
    const sw = (tt - 0.55) / 0.6; if (sw > 0 && sw < 1.2) { g.save(); g.globalCompositeOperation = 'source-atop'; const sx = -100 + sw * 900, gr = g.createLinearGradient(sx - 60, 0, sx + 60, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.setTransform(1, 0, -0.35, 1, 0, 0); g.fillRect(0, 0, 900, 150); g.restore(); }
    const ty = H * 0.3; if (tt > 0.3) { const q = cl((tt - 0.3) / 0.3); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(CX, ty); ctx.rotate(tt * 0.5);
      for (let i = 0; i < 14; i++) { ctx.rotate(6.283 / 14); ctx.fillStyle = 'rgba(255,236,160,' + 0.2 * q + ')'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-24, 360 * q); ctx.lineTo(24, 360 * q); ctx.fill(); }
      ctx.rotate(-tt * 0.5); ctx.fillStyle = '#fff3a0'; for (let i = 0; i < 10; i++) { const a = i * 0.628 + tt, r = 250 + 40 * Math.sin(tt * 3 + i), s = 5 + 3 * Math.sin(tt * 9 + i); ctx.globalAlpha = q * 0.8; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.35, s, 0, 6.283); ctx.fill(); } ctx.restore(); }
    ctx.drawImage(T.c, CX - 350, ty - 75); }
  return {
    get active() { return on; }, get info() { return { t, step, title: titleAt > 0, flash }; },
    // called once by main after assets: api = { make(seed) → st, set(st), finish() }
    begin(api) { if (!on) return; WW.Audio.kick && WW.Audio.kick(); this.api = api; sandbox(); const st = api.make(SEED); WW.Juice.start(st); st.goal = null; st.goalUntil = 0; st.flyNext = 2;
      st.wx = { rain: 0, fog: 0, lv: { sun: 0.6 }, on: 'sun', t: 0 }; st.wNext = 0; st.wEnd = 999; api.set(st); },
    skip() { if (!on) return; if (!this.api) { on = false; return; } if (endAt < 0 || endAt > t + 0.3) endAt = t + 0.3; },
    // scripted input for this frame (real logic consumes it); returns the dt to use
    events(st, dt) { if (!on) return []; t += dt; const F = st.frog, out = [];
      if (titleAt < 0 && step >= PLAN.length && F.mode === 'idle') bestAt += dt;
      // flash starts at 1 on the last landing and fades at 2.2/s, so ~0.5 s. Don't cover it with the title.
      const effectDone = step >= PLAN.length && F.mode === 'idle' && flash <= 0.05 && bestAt > 0.6;
      if (titleAt < 0 && (effectDone || t >= MAX_T - 0.8)) { titleAt = t; WW.Audio.whoosh && WW.Audio.whoosh(); }
      if (titleAt > 0 && endAt < 0 && t > titleAt + 0.45) endAt = Math.min(MAX_T, Math.max(MIN_T, t + 0.35));
      if (endAt < 0 && t >= MAX_T - 0.25) endAt = MAX_T;
      if (step < PLAN.length && !st.over) { const P = PLAN[step];
        if (phase === 'idle' && F.mode === 'idle' && P.cap && !P.done) { P.done = 1; const nx = WW.nextPad(st), A = WW.PAD_ART.cap; nx.kind = 'cap'; nx.shape = A.shape; nx.ry = nx.r * A.ry_k; }   // fun bonus platform (×2)
        if (phase === 'idle' && F.mode === 'idle') { wait -= dt; if (wait <= 0) { hold = aim(st, P.k); pressAt = performance.now(); out.push({ type: 'press', ts: pressAt }); phase = 'charge'; wait = Math.min(0.36, Math.max(0.22, hold * 0.5)); } }
        else if (phase === 'charge') { wait -= dt; if (wait <= 0) { out.push({ type: 'release', ts: pressAt + hold * 1000 }); phase = 'air'; } }
        else if (phase === 'air' && F.mode === 'idle') { if (P.best) { st.slow = 0.45; flash = 1; WW.Audio.levelup && WW.Audio.levelup(); } step++; phase = 'idle'; wait = (PLAN[step] || {}).wait || 0.3; } }
      flash = Math.max(0, flash - dt * 2.2);
      if (endAt > 0 && t >= endAt) { on = false; restore && restore(); fadeIn = 1; this.api.finish(); }
      return out; },
    // overlay on top of the real frame
    draw(ctx) { if (!on) { if (fadeIn > 0) { ctx.save(); ctx.globalAlpha = fadeIn; ctx.fillStyle = '#fffbea'; ctx.fillRect(0, 0, W, H); ctx.restore(); fadeIn = Math.max(0, fadeIn - 1 / 24); } return; }
      ctx.save();
      // vignette + letterbox bars
      const g = ctx.createRadialGradient(CX, H / 2, H * 0.32, CX, H / 2, H * 0.72); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,25,20,0.45)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const bar = 70 * cl(t / 0.5); ctx.fillStyle = '#06201c'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
      if (flash > 0) { ctx.globalAlpha = flash * 0.55; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = flash; ctx.strokeStyle = '#fff3a0'; ctx.lineWidth = 14 * flash;
        const r = 60 + (1 - flash) * 420; ctx.beginPath(); ctx.ellipse(CX, H * 0.6, r, r * 0.45, 0, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; }
      if (titleAt > 0) { const tt = t - titleAt; ctx.fillStyle = 'rgba(6,32,28,' + 0.35 * cl(tt / 0.4) + ')'; ctx.fillRect(0, 0, W, H); drawTitle(ctx, tt); }
      if (t > 0.25) { const label = '轻点进入', pq = 0.5 + 0.5 * Math.sin(t * 6); ctx.save(); ctx.globalAlpha = 0.8 + 0.2 * pq;
        ctx.font = '900 44px ' + UF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        const y = H * 0.5, tw = ctx.measureText(label).width, bw = tw + 72, bh = 78;
        ctx.fillStyle = 'rgba(6,32,28,0.55)'; ctx.beginPath(); ctx.moveTo(CX - bw / 2 + 39, y - bh / 2); ctx.arcTo(CX + bw / 2, y - bh / 2, CX + bw / 2, y + bh / 2, 39); ctx.arcTo(CX + bw / 2, y + bh / 2, CX - bw / 2, y + bh / 2, 39); ctx.arcTo(CX - bw / 2, y + bh / 2, CX - bw / 2, y - bh / 2, 39); ctx.arcTo(CX - bw / 2, y - bh / 2, CX + bw / 2, y - bh / 2, 39); ctx.closePath(); ctx.fill();
        ctx.translate(CX, y); const s = 1 + 0.04 * pq; ctx.scale(s, s); ctx.lineWidth = 9; ctx.strokeStyle = '#1f5e57'; ctx.strokeText(label, 0, 0); ctx.fillStyle = '#fff'; ctx.fillText(label, 0, 0); ctx.restore(); }
      if (endAt > 0) { ctx.globalAlpha = cl(1 - (endAt - t) / 0.45); ctx.fillStyle = '#fffbea'; ctx.fillRect(0, 0, W, H); }
      ctx.restore(); },
  };
})();

