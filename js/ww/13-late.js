// v14 late-game variety: drifting platforms, shrinking platforms, rain + fog stretches. Tunables: WW.LATE (config.js).
// Pads get flags at generation (state.js genAfter → WW.Late.decorate); motion in update(); visuals in water()/sky().
WW.Late = (function () {
  const L = () => WW.LATE, C = () => WW.CONFIG;
  const ramp = (g, R, a) => { const u = Math.max(0, Math.min(1, (g - R[0]) / (R[1] - R[0]))); return a[0] + (a[1] - a[0]) * u; };
  const lvOk = (st, M) => (st.level || 1) >= M.MIN_LV;
  function first(st, key) { st.lateSeen = st.lateSeen || {}; if (st.lateSeen[key]) return; st.lateSeen[key] = 1; WW.FX && WW.FX.pushToast(L().MSG[key], key === 'drift' || key === 'shrink' ? 'flag' : 'wave', key === 'drift' || key === 'shrink' ? 'diff' : 'weather'); }
  function schedule(st, M, g, r) { return g + M.EVERY[0] + Math.floor(r() * (M.EVERY[1] - M.EVERY[0] + 1)); }
  return {
    decorate(st, p, g) { const r = st.rng, D = L().DRIFT, S = L().SHRINK;   // rng draws only past FROM, so early layouts per seed are unchanged
      if (g >= D.FROM && lvOk(st, D) && r() < ramp(g, D.RAMP, D.CHANCE)) p.drift = { amp: ramp(g, D.RAMP, D.AMP), w: 2 * Math.PI / ramp(g, D.RAMP, D.PERIOD), ph: r() * 6.28, k: 1 };
      else if (g >= S.FROM && lvOk(st, S) && r() < ramp(g, S.RAMP, S.CHANCE)) p.shrink = { t: -1, s: 1 }; },
    handle(st, ev) {
      if (ev.type === 'spawn' && ev.pad.drift) first(st, 'drift');
      if (ev.type === 'land') { const p = ev.pad; if (p.drift) p.drift.stop = true; if (p.shrink && p.shrink.t < 0) { p.shrink.t = 0; first(st, 'shrink'); }
        this.weather(st); } },
    weather(st) { const j = st.jumps, Wc = WW.WEATHER, W = st.wx || (st.wx = { rain: 0, fog: 0, lv: {}, on: null, t: 0 }), ri = a => a[0] + Math.floor(Math.random() * (a[1] - a[0] + 1));
      if (st.wNext == null) { st.wNext = ri(Wc.FIRST); st.rainFirst = ri(Wc.RAIN_FIRST); }
      if (!st.rainDone && !W.on && j >= st.rainFirst) { st.rainDone = 1; W.on = 'rain'; st.wLast = 'rain'; st.wEnd = j + ri(Wc.RAIN_FIRST_LEN); st.wNext = 999; first(st, 'rain'); return; }   // v15.16 early rain, every run
      if (W.on && j >= st.wEnd) { const was = W.on; W.on = null; st.wNext = j + ri(Wc.GAP); WW.Late.rainbowOn = false; if (was === 'rainbow') st.wLast = 'rainbow';   // v15.19: rain may return right after the rainbow
        if (was === 'rain') { W.on = 'rainbow'; st.wEnd = j + Wc.RAINBOW_LEN; WW.Late.rainbowOn = true; first(st, 'rainbow'); } return; }
      if (W.on || j < st.wNext || !st.rainDone) return;
      const night = WW.Juice && WW.Juice.night ? WW.Juice.night(st).night > 0.5 : false, P = Wc.POOL, last = st.wLast === 'rain';   // v15.19: only fog is blocked right after rain
      const ks = Object.keys(P).filter(k => j >= P[k].from && (!P[k].night || night) && !(last && P[k].heavy) && k !== st.wLast); if (!ks.length) return;
      let tot = ks.reduce((a, k) => a + P[k].w, 0), x = Math.random() * tot, k = ks[0]; for (const q of ks) { x -= P[q].w; if (x <= 0) { k = q; break; } }
      W.on = k; st.wLast = k; st.wEnd = j + ri(k === 'rain' ? Wc.RAIN_LEN : Wc.LEN); first(st, k); },
    update(st, dt) {
      for (const p of st.pads.concat(st.future)) {
        if (p.drift) { const D = p.drift; if (p.x0 == null) p.x0 = p.x; if (D.stop) D.k = Math.max(0, D.k - dt * 1.5);   // eases to a halt once landed on
          const ox = p.x; D.ph += D.w * dt * D.k; p.x = p.x0 + D.amp * Math.sin(D.ph) * (D.k < 1 ? D.k : 1);
          const F = st.frog; if (p === WW.curPad(st) && F.mode !== 'air' && F.mode !== 'tip' && F.mode !== 'water') F.x += p.x - ox; }
        if (p.shrink && p.shrink.t >= 0 && p.shrink.s > L().SHRINK.TO) { const S = L().SHRINK; p.shrink.t += dt; if (p.shrink.t > S.DELAY) {
            if (!p.base) p.base = { r: p.r, ry: p.ry, vr: p.vr, wy: p.wy, wry: p.wry };
            const s = Math.max(S.TO, 1 - (1 - S.TO) * (p.shrink.t - S.DELAY) / S.TIME), q = s / p.shrink.s; p.shrink.s = s;
            for (const k in p.base) p[k] = p.base[k] * s;
            const F = st.frog; if (p === WW.curPad(st) && F.mode !== 'air' && F.mode !== 'tip' && F.mode !== 'water') { F.x = p.x + (F.x - p.x) * q; F.y = p.y + (F.y - p.y) * q; } } } }
      WW.Late.rainOn = !!(st.wx && st.wx.on === 'rain' && !st.over); WW.Late.windOn = !!(st.wx && st.wx.on === 'wind' && !st.over);
      const W = st.wx; if (!W) { WW.Audio && WW.Audio.rainLevel && WW.Audio.rainLevel(0); return; }
      const Wc = WW.WEATHER; W.lv = W.lv || {}; for (const k of ['rain', 'fog', 'wind', 'sun', 'leaves', 'firefly', 'rainbow']) W.lv[k] = Math.max(0, Math.min(1, (W.lv[k] || 0) + (W.on === k ? 1 : -1) * dt / Wc.FADE));
      W.rain = W.lv.rain; W.fog = W.lv.fog; const Z = st.cam.z || 1, vw = C().W, vh = C().H;
      // particles (screen space): petals (wind), leaves, fireflies
      const P = st.wp || (st.wp = []);
      const want = { petal: Math.round(Wc.PETALS * W.lv.wind), leaf: Math.round(Wc.LEAVES * W.lv.leaves), ff: Math.round(Wc.FIREFLIES * W.lv.firefly) };
      for (const ty in want) { const n = P.filter(q => q.ty === ty).length; if (n < want[ty] && Math.random() < dt * 3) P.push(ty === 'petal' ? { ty, x: -20, y: 200 + Math.random() * (vh - 400), vx: 70 + Math.random() * 50, ph: Math.random() * 6, t: 0 }
        : ty === 'leaf' ? { ty, x: 40 + Math.random() * (vw - 80), y: -20, land: 300 + Math.random() * (vh - 450), ph: Math.random() * 6, t: 0, ft: 0, col: Math.random() < 0.5 ? '#e8b04a' : '#e07a3a' }
        : { ty, x: Math.random() * vw, y: 200 + Math.random() * (vh - 350), a: Math.random() * 6.28, p: Math.random() * 6, t: 0, life: 6 + Math.random() * 4 }); }
      for (const q of P) { q.t += dt;
        if (q.ty === 'petal') { q.x += q.vx * dt; q.y += Math.sin(q.t * 2 + q.ph) * 20 * dt; }
        else if (q.ty === 'leaf') { if (q.y < q.land) { q.y += 45 * dt; q.x += Math.sin(q.t * 1.6 + q.ph) * 35 * dt; } else q.ft += dt; }
        else { q.a += (Math.random() - 0.5) * dt * 2; q.x += Math.cos(q.a) * 18 * dt; q.y += Math.sin(q.a) * 12 * dt; } }
      st.wp = P.filter(q => q.ty === 'petal' ? q.x < vw + 30 : q.ty === 'leaf' ? q.ft < 4 : q.t < q.life);
      WW.Late.windT = (WW.Late.windT || 0) + dt; WW.Late.wind = W.lv.wind;
      { const wv = W.lv.wind || 0, F = st.frog, cur = WW.curPad(st);   // v15.19 wind: real lateral drift of platforms (frog rides its pad), ramps with the weather fade
        for (const p of st.pads) { if (p.drift) continue; if (p.wx0 == null) { if (wv <= 0) continue; p.wx0 = p.x; } const nx = p.wx0 + WW.WEATHER.WIND_DRIFT * wv * Math.sin(WW.Late.windT * 1.5 + (p.id || 0) * 1.3), d = nx - p.x;
          p.x = nx; if (p === cur && F.mode !== 'air' && F.mode !== 'tip' && F.mode !== 'water') F.x += d; if (wv <= 0) { p.x = p.wx0; p.wx0 = null; } } }
      if (W.rain > 0.05) { st.rainRip = st.rainRip || []; if (Math.random() < Math.min(1, dt * L().RAIN.RIPPLES_PER_S * W.rain)) { const Z = st.cam.z || 1;
          st.rainRip.push({ x: st.cam.x + (Math.random() - 0.5) * C().W / Z, y: st.cam.y + (Math.random() - 0.5) * C().H / Z, t: 0, T: 0.7 + Math.random() * 0.5, s: 10 + Math.random() * 14 }); } }
      if (W.rain > 0.05 && Math.random() < Math.min(1, dt * L().RAIN.PAD_SPLASH_PER_S * W.rain)) { const ps = st.pads, p = ps[Math.floor(Math.random() * ps.length)];   // v15.16 droplets bouncing on platforms
        if (p) { const a = Math.random() * 6.283, k = Math.sqrt(Math.random()) * 0.8; (st.rainRip = st.rainRip || []).push({ x: p.x + Math.cos(a) * p.r * k, y: p.y + Math.sin(a) * p.ry * k, t: 0, T: 0.35, s: 6, pad: 1 }); } }
      if (st.rainRip) { for (const q of st.rainRip) q.t += dt; st.rainRip = st.rainRip.filter(q => q.t < q.T); }
      W.flash = Math.max(0, (W.flash || 0) - dt * 0.8); if (W.rain > 0.6) { W.thT = (W.thT == null ? 6 : W.thT) - dt; if (W.thT <= 0) { const R = L().RAIN; W.thT = R.THUNDER[0] + Math.random() * (R.THUNDER[1] - R.THUNDER[0]); W.flash = 0.6; WW.Audio && WW.Audio.thunder && WW.Audio.thunder(); } }
      WW.Audio && WW.Audio.rainLevel && WW.Audio.rainLevel(W.rain);
      W.t = (W.t || 0) + dt; },
    water(ctx, st, S) { if (WW.World3D && WW.World3D.active) return; const W = st.wx, Wc = WW.WEATHER;
      if (W && W.lv && (W.lv.wind > 0.01 || W.lv.sun > 0.01)) { const t = W.t, w = C().W, h = C().H; ctx.save();   // screen-anchored strokes on the water layer (under platforms)
        const Z = st.cam.z || 1, x0 = st.cam.x - w / 2 / Z, y0 = st.cam.y - h / 2 / Z, [ox, oy] = S(st, x0, y0);
        if (W.lv.wind > 0.01) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.lineCap = 'round'; for (let i = 0; i < Wc.WIND_STREAKS; i++) { const sp = 90 + i * 9, L2 = 60 + (i * 37) % 60, x = ox + ((i * 173 + t * sp) % (w / Z + 200)) - 100, y = oy + ((i * 241) % (h / Z));
            ctx.globalAlpha = 0.16 * W.lv.wind * (0.6 + 0.4 * Math.sin(t + i)); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + L2 / 2, y - 4, x + L2, y); ctx.stroke(); } }
        if (W.lv.sun > 0.01) { ctx.fillStyle = '#fff1b8'; for (let i = 0; i < Wc.SUN_GLINTS; i++) { const p = (t * 0.45 + i * 0.137) % 1, x = ox + ((i * 197.3) % (w / Z)), y = oy + ((i * 311.7 + Math.floor(t * 0.45 + i * 0.137) * 97) % (h / Z));
            ctx.globalAlpha = 0.5 * W.lv.sun * Math.sin(p * Math.PI); const r = 3 + 4 * Math.sin(p * Math.PI); ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.3, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.3, y); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x, y + r * 0.3); ctx.lineTo(x + r, y); ctx.lineTo(x, y - r * 0.3); ctx.closePath(); ctx.fill(); } }
        ctx.restore(); }
      if (!st.rainRip || !st.rainRip.length) return; ctx.save(); ctx.strokeStyle = '#f2fbff';   // v14.2 raindrop rings: tiny splash dot, then 1–2 expanding fading rings
      for (const q of st.rainRip) { const [x, y] = S(st, q.x, q.y), u = q.t / q.T, R = q.s;
        if (q.pad) { ctx.fillStyle = '#f4fbff'; for (let k = -1; k <= 1; k++) { ctx.globalAlpha = 0.6 * (1 - u); ctx.beginPath(); ctx.arc(x + k * 7 * u, y - 10 * Math.sin(u * Math.PI) - (k ? 0 : 4 * u), 1.6, 0, 6.283); ctx.fill(); } continue; }
        if (u < 0.15) { ctx.globalAlpha = 0.5 * (1 - u / 0.15); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 6.283); ctx.fill(); }
        for (let k = 0; k < 2; k++) { const v = u - k * 0.22; if (v <= 0) continue; const r = R * (1 - Math.pow(1 - v, 2)); ctx.globalAlpha = 0.32 * (1 - v) * (k ? 0.6 : 1); ctx.lineWidth = 1.4 * (1 - v) + 0.4;
          ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, 0, 6.283); ctx.stroke(); } }
      ctx.restore(); },
    sway(pd) { return this.wind ? WW.WEATHER.WIND_SWAY * this.wind * Math.sin(this.windT * 1.7 + pd.id * 1.3) : 0; },
    bob(pd) { return this.wind ? WW.WEATHER.WIND_BOB * this.wind * Math.sin(this.windT * 2.6 + (pd.id || 0) * 2.1) : 0; },   // visual rocking bob (y)
    tint(ctx, st) { const W = st.wx; if (!W || W.rain <= 0.01) return; ctx.save(); ctx.globalAlpha = W.rain; ctx.fillStyle = L().RAIN.TINT; ctx.fillRect(-2000, -2000, C().W + 4000, C().H + 4000); ctx.restore(); },   // under the frog
    sky(ctx, st) { const W = st.wx; if (!W) return; const w = C().W, h = C().H, lv = W.lv || {};
      if (WW.World3D && WW.World3D.active) {
        if (W.flash > 0 && W.rain > 0.01) { ctx.save(); ctx.globalAlpha = 0.1 * W.flash * W.rain; ctx.fillStyle = '#e8f0ff'; ctx.fillRect(0, 0, w, h); ctx.restore(); }
        return;
      }
      if (lv.sun > 0.01) { ctx.save(); ctx.globalAlpha = lv.sun; ctx.fillStyle = WW.WEATHER.SUN_TINT; ctx.fillRect(0, 0, w, h); ctx.restore(); }
      if (lv.rainbow > 0.01) { ctx.save(); ctx.globalAlpha = 0.28 * lv.rainbow; ctx.lineWidth = 14; const cols = ['#ff6b6b', '#ffa94d', '#ffe066', '#8ce99a', '#74c0fc', '#9775fa'];
        cols.forEach((cc, i) => { ctx.strokeStyle = cc; ctx.beginPath(); ctx.arc(w / 2, 520, 560 - i * 14, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke(); }); ctx.restore(); }
      if (st.wp && st.wp.length) { ctx.save(); for (const q of st.wp) {
        if (q.ty === 'petal') { ctx.globalAlpha = 0.55; ctx.fillStyle = '#ffc6d9'; ctx.beginPath(); ctx.ellipse(q.x, q.y, 6, 3.5, q.t * 3 + q.ph, 0, 6.283); ctx.fill(); }
        else if (q.ty === 'leaf') { const fl = q.y >= q.land; ctx.globalAlpha = 0.6 * (fl ? Math.max(0, 1 - q.ft / 4) : 1); ctx.fillStyle = q.col; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(fl ? q.ph : Math.sin(q.t * 2 + q.ph) * 0.8); ctx.scale(1, fl ? 0.55 : 1);
          ctx.beginPath(); ctx.ellipse(0, 0, 11, 5, 0, 0, 6.283); ctx.fill(); ctx.restore();
          if (fl && q.ft < 1.2) { ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.3 * (1 - q.ft / 1.2); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(q.x, q.y, 8 + q.ft * 18, (8 + q.ft * 18) * 0.5, 0, 0, 6.283); ctx.stroke(); } }
        else { const a = Math.min(1, q.t, q.life - q.t) * (0.5 + 0.5 * Math.sin(q.t * 3 + q.p)); const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, 14); g.addColorStop(0, 'rgba(255,255,180,' + (0.8 * a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(200,255,120,0)');
          ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(q.x - 14, q.y - 14, 28, 28); } } ctx.restore(); }
      if (W.fog > 0.02) { const F = L().FOG, g = ctx.createRadialGradient(w / 2, h * 0.55, h * F.CLEAR_R, w / 2, h * 0.55, h * 0.8);
        g.addColorStop(0, 'rgba(230,240,238,0)'); g.addColorStop(1, 'rgba(230,240,238,' + (F.ALPHA * W.fog).toFixed(3) + ')'); ctx.save(); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore(); }
      if (W.rain > 0.01) { const R = L().RAIN, t = W.t, sl = R.SLANT, cx = st.cam.x || 0;
        { const g = ctx.createRadialGradient(w / 2, h * 0.55, h * 0.3, w / 2, h * 0.55, h * 0.85); g.addColorStop(0, 'rgba(20,35,60,0)'); g.addColorStop(1, 'rgba(20,35,60,' + (R.DIM * W.rain).toFixed(3) + ')'); ctx.save(); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);   // moody edges
          if (W.flash > 0) { ctx.globalAlpha = 0.12 * W.flash * W.rain; ctx.fillStyle = '#e8f0ff'; ctx.fillRect(0, 0, w, h); } ctx.restore(); }   // distant thunder: very gentle brighten
        ctx.save(); ctx.strokeStyle = '#eef8ff'; ctx.lineCap = 'round';
        for (let layer = 0; layer < 3; layer++) { const n = Math.round(R.STREAKS * [0.45, 0.33, 0.22][layer] * W.rain), sp = [700, 950, 1250][layer], len = [14, 22, 32][layer], par = [0.15, 0.3, 0.5][layer];
          ctx.globalAlpha = R.ALPHA * [0.55, 0.8, 1][layer]; ctx.lineWidth = [1, 1.3, 1.7][layer]; ctx.beginPath();
          for (let i = 0; i < n; i++) { const hsh = Math.sin(i * 12.9898 + layer * 78.233) * 43758.5453, rnd = hsh - Math.floor(hsh), v = sp * (0.85 + rnd * 0.3), L2 = len * (0.7 + rnd * 0.6);
            const y = ((rnd * 9973 + t * v) % (h + 80)) - 40, x = (((i * 131.7 + layer * 53) - cx * par + y * sl) % (w + 80) + w + 80) % (w + 80) - 40;
            ctx.moveTo(x, y); ctx.lineTo(x - L2 * sl, y - L2); } ctx.stroke(); }
        ctx.restore(); } },
  };
})();

