// v15.5 skin effects (drawn after the frog): sheen sweep, golden crown + sparkle trail, rainbow shimmer + landing ring.
WW.SkinFX = (function () {
  let trail = [], rings = [], bits = [], wasAir = false, stepped = -1;   // v15.9 bits: epic jump effects (stars on land / leaves on take-off)
  const cur = () => WW.UNLOCKS.skins.find(q => q.id === WW.Prog.skin);
  function step(st) {
    const now = st.time || 0;
    if (stepped === now) return;
    stepped = now;
    const F = st.frog, air = F.mode === 'air';
    if (air && !wasAir) { const sk = cur(); if (sk && sk.jfx === 'leaf') for (let i = 0; i < 4; i++) bits.push({ k: 'l', x: F.x, y: F.y, vx: (Math.random() - 0.5) * 40, vy: 0, h: 10 + i * 8, vh: -20 - Math.random() * 20, a: Math.random() * 6, t: 0, L: 0.7 }); }
    wasAir = air;
    const sk = cur();
    if (sk && sk.fx === 'crown' && F.mode === 'air' && Math.random() < 0.8) trail.push({ x: F.x, y: F.y, h: F.h + 40, t: 0 });
    for (const p of trail) p.t += 1 / 60;
    trail = trail.filter(p => p.t < 0.6);
    for (const b of bits) { b.t += 1 / 60; b.x += b.vx / 60; b.y += b.vy / 60; if (b.vh) b.h += b.vh / 60; }
    bits = bits.filter(b => b.t < b.L);
    for (const r of rings) r.t += 1 / 60;
    rings = rings.filter(r => r.t < 0.8);
  }
  function star(ctx, x, y, r) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.38 : r; ctx.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } ctx.closePath(); ctx.fill(); }
  function leaf(ctx, x, y, r, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.45, 0, 0, 6.283); ctx.fill(); ctx.restore(); }
  function crown(ctx, x, y, s) { ctx.save(); ctx.fillStyle = '#ffd34d'; ctx.strokeStyle = '#b77812'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x - s, y - s * 0.9); ctx.lineTo(x - s * 0.5, y - s * 0.4);
    ctx.lineTo(x, y - s * 1.1); ctx.lineTo(x + s * 0.5, y - s * 0.4); ctx.lineTo(x + s, y - s * 0.9); ctx.lineTo(x + s, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6b8a'; ctx.beginPath(); ctx.arc(x, y - s * 0.35, s * 0.18, 0, 6.283); ctx.fill(); ctx.restore(); }
  return {
    land(st) { const sk = WW.UNLOCKS.skins.find(q => q.id === WW.Prog.skin); if (sk && sk.fx === 'rainbow') rings.push({ x: st.frog.x, y: st.frog.y, t: 0 });
      if (sk && sk.jfx === 'stars') for (let i = 0; i < 5; i++) { const a = i * 1.257 + Math.random() * 0.5; bits.push({ k: 's', x: st.frog.x, y: st.frog.y, vx: Math.cos(a) * 55, vy: Math.sin(a) * 22 - 18, h: 24, t: 0, L: 0.55 }); } },
    step: step,
    live() { return { trail: trail, bits: bits, rings: rings }; },
    draw(ctx, st, x, fy, W, fx) { const F = st.frog, t = st.time;
      step(st);
      const three = WW.World3D && WW.World3D.active;
      if (three) return;
      if (fx === 'crown') crown(ctx, x + (F.flip ? -2 : 2), fy - W * 0.98, W * 0.16);
      if (fx === 'sheen') { ctx.save(); ctx.globalAlpha = 0.35 * Math.max(0, Math.sin(t * 1.6)); ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.ellipse(x - W * 0.12, fy - W * 0.62, W * 0.12, W * 0.06, -0.5, 0, 6.283); ctx.fill(); ctx.restore(); }
      const S = (wx, wy) => [wx - st.cam.x + WW.CONFIG.CAM_SX, wy - st.cam.y + WW.CONFIG.CAM_SY];
      if (trail.length) { ctx.save(); ctx.fillStyle = '#fff2a0'; for (const p of trail) { const [px, py] = S(p.x, p.y); ctx.globalAlpha = Math.max(0, 1 - p.t / 0.6); ctx.beginPath(); ctx.arc(px + (Math.random() - 0.5) * 8, py - p.h, 3.5, 0, 6.283); ctx.fill(); } ctx.restore(); }
      if (bits.length) { ctx.save(); for (const b of bits) { const [px, py] = S(b.x, b.y), q = b.t / b.L;
          ctx.globalAlpha = Math.max(0, 1 - q);
          if (b.k === 's') { ctx.fillStyle = (b.t * 12 | 0) % 2 ? '#fff6c0' : '#cfe0ff'; star(ctx, px, py - b.h, 5 + 2 * Math.sin(b.t * 20)); }
          else { ctx.fillStyle = '#5fcf7a'; leaf(ctx, px + Math.sin(b.t * 9 + b.a) * 5, py - b.h, 6, b.a + b.t * 3); } }
        ctx.restore(); }
      if (rings.length) { ctx.save(); ctx.lineWidth = 5; for (const r of rings) { const [px, py] = S(r.x, r.y), q = r.t / 0.8, R = 30 + 110 * q;
          ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'].forEach((c, i) => { ctx.strokeStyle = c; ctx.globalAlpha = 0.5 * (1 - q); ctx.beginPath(); ctx.ellipse(px, py, R + i * 6, (R + i * 6) * 0.5, 0, 0, 6.283); ctx.stroke(); }); } ctx.restore(); } },
    crown, star, leaf,
  };
})();

