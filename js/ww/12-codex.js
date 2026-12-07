// v14 池塘图鉴 (v14.3: rarity tiers, set bonuses, card-flip reveal, in-game sparkle). Data in WW.Meta.raw.codex.
WW.Codex = (function () {
  const K = () => WW.CODEX, d = () => { const m = WW.Meta.raw; m.codex = m.codex || {}; m.codex.got = m.codex.got || {}; m.codex.fresh = m.codex.fresh || {}; m.codex.sets = m.codex.sets || {}; return m.codex; };
  const entry = id => K().ENTRIES.find(e => e[0] === id), tierOf = id => { const e = entry(id); return e ? e[5] : -1; };
  let batch = null, reveals = [];
  function award(st, n, y) { const FX = WW.FX; if (!FX) { WW.Eco.add(n); return; } if (st) { const [x, yy] = FX.scr(st, st.frog.x, st.frog.y); FX.award(st, n, x, y || yy - 120, 5); } else WW.Eco.add(n); }
  function checkSets(st) { const D = d(), T = K().TIERS;
    T.forEach((t, i) => { const all = K().ENTRIES.filter(e => e[5] === i); if (!D.sets[i] && all.every(e => D.got[e[0]])) { D.sets[i] = 1; award(st, t.set);
      WW.FX && WW.FX.pushToast('集齐' + t.name + '图鉴！+' + WW.fmtCoins(t.set) + ' 蛙蛙币', 'trophy', 'record', { big: true }); } });
    if (!D.sets.all && K().ENTRIES.every(e => D.got[e[0]])) { D.sets.all = 1; WW.Meta.raw.owned[K().ALL_SKIN] = 1; WW.FX && WW.FX.pushToast('图鉴全收集！获得皮肤「图鉴大师」', 'star', 'record', { big: true }); }
    WW.Meta.save(); }
  function unlock(st, id) { const D = d(), e = entry(id); if (D.got[id] || !e) return false; D.got[id] = 1; D.fresh[id] = 1; WW.Meta.save();
    if (st) { st.runCodex = (st.runCodex || 0) + 1; award(st, K().TIERS[e[5]].reward); reveals.push({ e, t: -reveals.length * 0.25 });
      if (WW.Audio) WW.Audio.codex ? WW.Audio.codex() : WW.Audio.record();
      if (batch) batch.push(e); else toast([e]); }
    checkSets(st); return true; }
  function toast(es) { const n = es.reduce((a, e) => a + K().TIERS[e[5]].reward, 0), top = es.reduce((a, e) => Math.max(a, e[5]), 0);
    const shown = es.slice(0, 2).map(e => e[2]).join('、') + (es.length > 2 ? ' 等' + es.length + '种' : '');
    WW.FX && WW.FX.pushToast('图鉴新收录：' + shown + ' +' + WW.fmtCoins(n), 'star', top >= 2 ? 'record' : 'plat', { dur: 1.1 }); }
  // card flip reveal (screen space, non-blocking, ≤1.4 s): silhouette → flip → art + tier burst
  function drawReveal(ctx, imgs) { if (!reveals.length) return; const r = reveals[0], T = 1.4; if (r.t < 0) return; const u = r.t / T, e = r.e, tier = K().TIERS[e[5]], big = e[5] >= 2;
    const W = WW.CONFIG.W, cx = W / 2, cy = WW.HUD.REVEAL_Y, cw = big ? 190 : 160, ch = cw * 1.25, inA = Math.min(1, u / 0.12), outA = u > 0.85 ? (1 - u) / 0.15 : 1;
    ctx.save(); ctx.globalAlpha = inA * outA;
    if (u > 0.4) { const q = (u - 0.4) / 0.6, n = big ? 18 : 10; ctx.save(); ctx.translate(cx, cy); ctx.rotate(r.t * 0.6); ctx.fillStyle = tier.col; ctx.globalAlpha *= 0.35 * (1 - q);   // rays
      for (let i = 0; i < n; i++) { ctx.rotate(Math.PI * 2 / n); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, -(cw * (0.8 + q * (big ? 1.4 : 0.9)))); ctx.lineTo(14, -(cw * (0.8 + q * (big ? 1.4 : 0.9)))); ctx.fill(); } ctx.restore();
      for (let i = 0; i < (big ? 14 : 7); i++) { const a = i * 2.4, dd = cw * (0.5 + q * 0.9); ctx.save(); ctx.globalAlpha *= 1 - q; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * dd, cy + Math.sin(a) * dd * 0.9, 4, 0, 6.283); ctx.fill(); ctx.restore(); } }
    const flip = u < 0.25 ? 1 : u < 0.4 ? Math.abs(Math.cos((u - 0.25) / 0.15 * Math.PI)) : 1, art = u >= 0.325, pop = u > 0.4 && u < 0.55 ? 1 + 0.08 * Math.sin((u - 0.4) / 0.15 * Math.PI) : 1;
    ctx.translate(cx, cy); ctx.scale(Math.max(0.02, flip) * pop, pop);
    card(ctx, imgs, e, -cw / 2, -ch / 2, cw, ch, art, r.t, true); ctx.restore(); }
  function sil(im, key, col) { const S = sil.c || (sil.c = {}), kk = key + col; if (S[kk]) return S[kk]; const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d');
    g.drawImage(im, 0, 0); const D = g.getImageData(0, 0, cv.width, cv.height), p = D.data; for (let i = 3; i < p.length; i += 4) p[i] = p[i] > 60 ? 255 : 0; g.putImageData(D, 0, 0);   // hard mask: no sprite detail leaks
    g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, cv.width, cv.height); return (S[kk] = cv); }
  const mix = (hex, k) => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, m = (v, t) => Math.round(v * k + t * (1 - k)); return 'rgb(' + m(r, 14) + ',' + m(g, 46) + ',' + m(b, 50) + ')'; };
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function dragonfly(c, x, y, s, dark) { c.save(); c.translate(x, y); c.fillStyle = dark ? '#123f3c' : 'rgba(220,245,255,0.9)';
    for (const [a, l] of [[-0.35, 1], [0.35, 1], [-0.75, 0.8], [0.75, 0.8]]) { c.save(); c.rotate(a + (a < 0 ? Math.PI : 0)); c.beginPath(); c.ellipse(s * 0.32 * l, 0, s * 0.34 * l, s * 0.09, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
    c.fillStyle = dark ? '#123f3c' : '#3fae8c'; c.beginPath(); c.ellipse(0, s * 0.18, s * 0.06, s * 0.42, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(0, -s * 0.24, s * 0.1, 0, Math.PI * 2); c.fill(); c.restore(); }
  function twinkle(c, x, y, s) { c.beginPath(); c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s); c.fill(); }
  // one codex card (used by the page and the reveal). got = show art; t = time for shine/sparkle
  function card(c, imgs, e, x, y, w, h, got, t, reveal, pulse) { const tier = K().TIERS[e[5]], ti = e[5];
    c.save(); const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, got ? 'rgba(255,255,255,0.20)' : 'rgba(10,40,40,0.55)'); g.addColorStop(1, got ? 'rgba(255,255,255,0.06)' : 'rgba(10,40,40,0.35)');
    c.fillStyle = reveal ? '#1d5b57' : g; rr(c, x, y, w, h, 20); c.fill(); if (reveal) { c.fillStyle = g; c.fill(); }
    c.lineWidth = ti >= 2 ? 5 : 4; const fg = c.createLinearGradient(x, y, x + w, y + h); fg.addColorStop(0, tier.col); fg.addColorStop(1, tier.col2); c.strokeStyle = fg;
    if (pulse) { c.shadowColor = tier.col; c.shadowBlur = 10 + 10 * Math.sin(t * 4); } c.stroke(); c.shadowBlur = 0;
    c.save(); rr(c, x, y, w, h, 20); c.clip();
    // tier pill
    c.fillStyle = fg; rr(c, x + 8, y + 8, 50, 24, 12); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tier.name, x + 33, y + 21);
    const im = e[3] && imgs[e[3]], cx = x + w / 2, cy = y + h * 0.40, S = w * 0.56;
    if (im) { const sc = S / Math.max(im.width, im.height), dw = im.width * sc, dh = im.height * sc;
      if (got) { c.drawImage(im, cx - dw / 2, cy - dh / 2, dw, dh); const A = WW.PAD_ART[e[0]], Li = A && A.label && A.shape === 'circle' && imgs[A.label.img];   // v15.9: printed label on codex card too
        if (Li) { const lw = dw * 2 * A.rx * A.label.size; c.drawImage(Li, cx - lw / 2, cy - dh / 2 + dh * A.cy - lw * A.ry_k / 2, lw, lw * A.ry_k); } }
      else { const ol = sil(im, e[3], tier.col), body = sil(im, e[3], mix(tier.col, 0.22));   // tier-coloured rim + glow, dark tinted body, shimmer band
        c.save(); c.shadowColor = tier.col; c.shadowBlur = 14 + (pulse ? 8 * Math.sin(t * 4) : 0); c.globalAlpha = 0.9;
        for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) c.drawImage(ol, cx - dw / 2 + ox, cy - dh / 2 + oy, dw, dh); c.restore();
        c.drawImage(body, cx - dw / 2, cy - dh / 2, dw, dh);
        const sw = (t * 0.45 + e[0].length * 0.21) % 1.8 - 0.4, sx = cx - dw / 2 + sw * dw; const tmp = sil.tmp || (sil.tmp = document.createElement('canvas')); tmp.width = Math.ceil(dw); tmp.height = Math.ceil(dh);
        const tg = tmp.getContext('2d'); tg.drawImage(body, 0, 0, dw, dh); tg.globalCompositeOperation = 'source-in'; const gg = tg.createLinearGradient(sx - cx + dw / 2 - 25, 0, sx - cx + dw / 2 + 25, dh * 0.4);
        gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.28)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); tg.fillStyle = gg; tg.fillRect(0, 0, dw, dh); c.drawImage(tmp, cx - dw / 2, cy - dh / 2); } }
    else { if (!got) { c.save(); c.shadowColor = tier.col; c.shadowBlur = 14; } dragonfly(c, cx, cy, S * 0.8, !got); if (!got) c.restore(); }
    if (got && ti >= 2) { const sw = ((t * 0.5 + e[0].length * 0.13) % 1.6) - 0.3, sx = x + sw * w * 1.6; const sg = c.createLinearGradient(sx - 30, y, sx + 30, y + 40);   // shine sweep
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,' + (ti === 3 ? 0.35 : 0.22) + ')'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(x, y, w, h); }
    if (ti === 3 || (ti === 2 && !got)) { c.fillStyle = ti === 3 ? '#fff6c8' : '#efdcff'; for (let i = 0; i < 4; i++) { const p = (t * 0.7 + i * 0.25) % 1; c.globalAlpha = Math.sin(p * Math.PI) * (got ? 0.9 : 0.6); twinkle(c, x + w * (0.18 + 0.64 * ((i * 0.37) % 1)), y + h * (0.15 + 0.5 * ((i * 0.61) % 1)), 4 + 4 * Math.sin(p * Math.PI)); } c.globalAlpha = 1; }
    c.restore();
    const txt = (s, yy, sz, col, wt) => { c.font = (wt || 'bold') + ' ' + sz + 'px sans-serif'; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, cx, yy); };
    txt(got ? e[2] : '???', y + h * 0.70, 22, got ? '#ffffff' : tier.col);
    const wrap = (s, sz) => { c.font = 'normal ' + sz + 'px sans-serif'; const L = []; let cur = ''; for (const ch of s) { if (c.measureText(cur + ch).width > w - 16) { L.push(cur); cur = ch; } else cur += ch; } L.push(cur);
      if (L.length > 2) { L.length = 2; let a = L[1]; while (a && c.measureText(a + '…').width > w - 16) a = a.slice(0, -1); L[1] = a + '…'; } return L; };
    if (got) { const L = wrap(e[4], 13); L.forEach((s, i) => txt(s, y + h * (L.length > 1 ? 0.81 + i * 0.1 : 0.85), 13, '#d8efe9', 'normal')); }
    else { txt(wrap(e[6], 13)[0], y + h * 0.82, 13, '#d8efe9', 'normal'); txt('+' + WW.fmtCoins(tier.reward) + ' 币', y + h * 0.92, 15, '#ffe28a'); }
    c.restore(); }
  return {
    unlock, has: id => !!d().got[id], get count() { return Object.keys(d().got).filter(entry).length; }, get total() { return K().ENTRIES.length; }, tierOf, card, sets: () => d().sets,
    get dot() { return Object.keys(d().fresh).length > 0; }, markSeen() { d().fresh = {}; WW.Meta.save(); },
    next() { const lv = WW.Prog ? WW.Prog.level() : 1, L = K().ENTRIES.filter(e => !d().got[e[0]]); if (!L.length) return null;   // closest to unlock: lowest-level requirement, then lowest tier
      const need = e => (WW.UNLOCKS.pads[e[0]] || WW.UNLOCKS.deco[e[0] === 'lotus_flower' ? 'lotus' : e[0]] || 1); L.sort((a, b) => (need(a) > lv) - (need(b) > lv) || need(a) - need(b) || a[5] - b[5]); return L[0][0]; },
    update(dt) { if (reveals.length && !(WW.FX && WW.FX.state.ribbon)) { for (const r of reveals) r.t += dt; if (reveals[0].t > 1.4) reveals.shift(); } },
    drawReveal,
    onLand(st, pad) { batch = []; unlock(st, pad.kind); const R = K().SEE_R, F = st.frog;
      for (const o of st.deco || []) if (o.kind || o.name === 'lotus_flower') { const id = o.name; if (entry(id) && Math.hypot(o.x - F.x, o.y - F.y) < R) unlock(st, id); }
      for (const f of st.koi || []) { const id = f.name.replace('_up', ''); if (Math.hypot(f.x - F.x, f.y - F.y) < R * 1.3) unlock(st, id); }
      const b = batch; batch = null; if (b.length) toast(b); },
    // in-game polish: faint twinkles over 史诗/传说 platforms (bright) and legendary creatures (dim, stays below the frog's contrast)
    sparkle(ctx, st, S) { const t = st.time; ctx.save();
      for (const pd of st.pads) { const ti = tierOf(pd.kind); if (ti < 2 || !pd.surfaced) continue; const [x, y] = S(st, pd.x, pd.y);
        ctx.fillStyle = ti === 3 ? '#fff4b8' : '#f0e0ff'; for (let i = 0; i < (ti === 3 ? 4 : 2); i++) { const p = (t * 0.6 + i / 4 + pd.id * 0.17) % 1; ctx.globalAlpha = 0.7 * Math.sin(p * Math.PI);
          const a = i * 1.9 + pd.id; twinkle(ctx, x + Math.cos(a) * pd.r * 0.75, y - pd.ry * 0.3 + Math.sin(a) * pd.ry * 0.6 - p * 20, 5 + 4 * Math.sin(p * Math.PI)); } }
      ctx.fillStyle = '#fff1b0'; for (const o of st.deco || []) { if (tierOf(o.name) !== 3) continue; const [x, y] = S(st, o.x + (o.ox || 0), o.y + (o.oy || 0)), p = (t * 0.5 + o.x * 0.001) % 1;
        ctx.globalAlpha = 0.35 * Math.sin(p * Math.PI); twinkle(ctx, x + 18, y - 16 - p * 10, 4 + 3 * Math.sin(p * Math.PI)); }
      ctx.restore(); },
  };
})();

