// v13 meta screens (drawing only; data in meta.js): start-screen row, 每日任务, 7 日签到, 皮肤中心.
WW.MetaUI = (function () {
  const C = () => WW.CONFIG, M = () => WW.META;
  function dot(k, x, y) { const c = k.ctx; c.save(); c.fillStyle = '#ff4d4f'; c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 13, 0, Math.PI * 2); c.fill(); c.stroke(); c.restore(); }
  function icoTasks(c, x, y) { c.save(); c.fillStyle = '#fff7e0'; c.strokeStyle = '#d9a640'; c.lineWidth = 5; k_rr(c, x - 28, y - 34, 56, 68, 10); c.fill(); c.stroke();
    c.fillStyle = '#d9a640'; k_rr(c, x - 14, y - 42, 28, 14, 6); c.fill(); c.strokeStyle = '#6fb04a'; c.lineWidth = 5; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const yy = y - 14 + i * 18; c.beginPath(); c.moveTo(x - 17, yy); c.lineTo(x - 12, yy + 5); c.lineTo(x - 4, yy - 5); c.stroke(); c.strokeStyle = '#c9b58a'; c.beginPath(); c.moveTo(x + 2, yy); c.lineTo(x + 18, yy); c.stroke(); c.strokeStyle = '#6fb04a'; } c.restore(); }
  function icoCal(c, x, y) { c.save(); c.fillStyle = '#ffffff'; k_rr(c, x - 32, y - 28, 64, 60, 10); c.fill(); c.fillStyle = '#ff8a7a'; k_rr(c, x - 32, y - 28, 64, 20, 10); c.fill(); c.fillRect(x - 32, y - 16, 64, 8);
    c.fillStyle = '#5fb3a3'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('7', x, y + 13); c.fillStyle = '#7a5a3a'; c.fillRect(x - 18, y - 36, 6, 14); c.fillRect(x + 12, y - 36, 6, 14); c.restore(); }
  function k_rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function startRow(k, st) { const D = WW.Meta.dots(), c = k.ctx; k.panel(55, 558, 640, 376, 36);
    const items = [['tasks', '每日任务', D.tasks], ['checkin', '签到', D.checkin], ['skins', '皮肤', D.skins], ['codex', '图鉴', WW.Codex.dot],
      ['levels', '等级之路', false], ['ranks', '排行榜', false], ['msgs', '消息', WW.Social.unread > 0], ['shop', '兑换', false]];
    items.forEach(([id, label, red], i) => { const x = 75 + (i % 4) * 153, y = 578 + Math.floor(i / 4) * 178, w = 140, h = 160; c.save(); c.fillStyle = k.PANEL2; k.rr(x, y, w, h, 28); c.fill(); c.restore();
      const cx = x + w / 2, cy = y + 60; if (id === 'tasks') icoTasks(c, cx, cy); else if (id === 'checkin') icoCal(c, cx, cy); else if (id === 'codex') icoBook(c, cx, cy); else if (id === 'levels') k.badge(cx, cy, 34, WW.Prog.level()); else if (id === 'ranks') icoRank(c, cx, cy); else if (id === 'msgs') icoMsg(c, cx, cy); else if (id === 'shop') c.drawImage(k.imgs.coin_hud, cx - 36, cy - 36, 72, 72);
      else { const sk = WW.UNLOCKS.skins.find(s => s.id === WW.Prog.skin); k.swatch(Object.assign({}, sk, { unlocked: true, name: '' }), cx, cy, 38, false); }
      k.text(label, cx, y + 130, 26, '#ffffff'); if (red) dot(k, x + w - 14, y + 14); k.hit(x, y, w, h, id); }); }
  function icoRank(c, x, y) { c.save(); [['#d9e2ea', -24, 22], ['#ffd34d', 0, 40], ['#e0a070', 24, 14]].forEach(([col, dx, h]) => { c.fillStyle = col; k_rr(c, x + dx - 11, y + 26 - h, 22, h, 4); c.fill(); }); c.fillStyle = '#ffd34d'; c.beginPath(); c.arc(x, y - 26, 8, 0, 6.283); c.fill(); c.restore(); }
  function icoMsg(c, x, y) { c.save(); c.fillStyle = '#ffffff'; k_rr(c, x - 32, y - 26, 64, 44, 14); c.fill(); c.beginPath(); c.moveTo(x - 12, y + 16); c.lineTo(x - 18, y + 30); c.lineTo(x + 2, y + 16); c.fill();
    c.fillStyle = '#5fb3a3'; for (const dx of [-14, 0, 14]) { c.beginPath(); c.arc(x + dx, y - 4, 4.5, 0, 6.283); c.fill(); } c.restore(); }
  function icoBook(c, x, y) { c.save(); c.fillStyle = '#7cbf4a'; k_rr(c, x - 34, y - 30, 68, 62, 8); c.fill(); c.fillStyle = '#fff7e0'; k_rr(c, x - 28, y - 26, 26, 54, 4); c.fill(); k_rr(c, x + 2, y - 26, 26, 54, 4); c.fill();
    c.fillStyle = '#5fb3a3'; c.beginPath(); c.ellipse(x + 15, y - 2, 9, 6, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#e0a93a'; c.beginPath(); c.arc(x - 15, y - 4, 7, 0, Math.PI * 2); c.fill(); c.restore(); }
  const silCache = {};
  function sil(im, key) { if (silCache[key]) return silCache[key]; const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d');
    g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0e3a38'; g.fillRect(0, 0, cv.width, cv.height); return (silCache[key] = cv); }
  function dragonfly(c, x, y, s, dark) { c.save(); c.translate(x, y); c.fillStyle = dark ? '#0e3a38' : 'rgba(220,245,255,0.85)';
    for (const [a, l] of [[-0.35, 1], [0.35, 1], [-0.75, 0.8], [0.75, 0.8]]) { c.save(); c.rotate(a + (a < 0 ? Math.PI : 0)); c.beginPath(); c.ellipse(s * 0.32 * l, 0, s * 0.34 * l, s * 0.09, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
    c.fillStyle = dark ? '#0e3a38' : '#3fae8c'; c.beginPath(); c.ellipse(0, s * 0.18, s * 0.06, s * 0.42, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(0, -s * 0.24, s * 0.1, 0, Math.PI * 2); c.fill(); c.restore(); }
  function pageCodex(k) { const E = WW.CODEX.ENTRIES, T = WW.CODEX.TIERS, c = k.ctx, t = performance.now() / 1000, nx = WW.Codex.next(), sets = WW.Codex.sets(); k.modal(35, 96, 680, 1124, 44); k.text('池塘图鉴', 375, 150, 44, '#ffffff'); k.button('返回', 275, 1238, 200, 66, 'back', k.GREEN, 30);   // v15.1 fixed layout inside 96…1220
    const n = WW.Codex.count, N = WW.Codex.total; k.bar(110, 192, 390, 22, n / N, '#ffe28a'); k.text('已收录 ' + n + ' / ' + N, 515, 203, 24, '#ffffff', 'left');
    E.forEach((e, i) => { const col = i % 4, row = Math.floor(i / 4), x = 58 + col * 160, y = 232 + row * 194; WW.Codex.card(c, k.imgs, e, x, y, 152, 184, WW.Codex.has(e[0]), t, false, e[0] === nx); });
    k.text('集齐奖励', 66, 1014, 24, k.GOLD, 'left');
    T.forEach((tr, i) => { const all = E.filter(e => e[5] === i), got = all.filter(e => WW.Codex.has(e[0])).length, x = 58 + i * 160, y = 1034;
      c.save(); c.fillStyle = sets[i] ? '#3d8a5a' : k.PANEL2; k.rr(x, y, 152, 82, 18); c.fill(); c.strokeStyle = tr.col; c.lineWidth = 3; c.stroke(); c.restore();
      k.text(tr.name + ' ' + got + '/' + all.length, x + 76, y + 24, 22, tr.col); k.text(sets[i] ? '已领取 ✓' : '+' + WW.fmtCoins(tr.set), x + 76, y + 57, 22, sets[i] ? '#c8ff9a' : k.GOLD); });
    k.text(sets.all ? '已获得皮肤「图鉴大师」' : '全部收集：送皮肤「图鉴大师」', 375, 1160, 24, '#ffe0a0', 'center', 1, 'normal'); }
  function frame(k, title, sub) { const c = k.ctx; k.dim();
    k.panel(35, 70, 680, 1150, 44); k.text(title, C().W / 2, 130, 48, '#ffffff'); if (sub) k.text(sub, C().W / 2, 185, 26, '#d8efe9', 'center', 1, 'normal');
    k.button('返回', 275, 1240, 200, 70, 'back', k.GREEN, 32); }
  function coinTxt(k, n, x, y, size) { k.ctx.drawImage(k.imgs.coin_hud, x, y - size * 0.6, size * 1.2, size * 1.2); k.text(typeof n === 'number' ? WW.fmtCoins(n) : n, x + size * 1.35, y, size, k.GOLD, 'left'); }
  function pageTasks(k) { const T = WW.Meta.tasks(), c = k.ctx; frame(k, '每日任务', '每天 0 点刷新 · 完成后领取奖励');
    T.forEach((t, i) => { const y = 240 + i * 230; c.save(); c.fillStyle = t.claimed ? 'rgba(255,255,255,0.05)' : k.PANEL2; k.rr(65, y, 620, 200, 30); c.fill(); c.restore();
      k.text(t.text, 100, y + 48, 34, t.claimed ? '#bfe3da' : '#ffffff', 'left'); k.bar(100, y + 92, 330, 22, t.prog / t.n, '#ffe28a'); k.text(t.prog + ' / ' + t.n, 450, y + 103, 24, '#d8efe9', 'left', 1, 'normal');
      coinTxt(k, '+' + WW.fmtCoins(t.coins), 100, y + 156, 28); k.text('+' + t.xp + ' XP', 270, y + 156, 28, '#bff3ff', 'left');
      if (t.claimed) k.text('已领取 ✓', 600, y + 150, 30, '#bfe3da'); else { k.button(t.done ? '领取' : '未完成', 515, y + 120, 150, 64, 'task:' + t.id, t.done ? '#e0a93a' : k.TEAL, 28, t.done); if (t.done) dot(k, 660, y + 124); } });
    k.text('今日任务进度在每局结束时更新', C().W / 2, 960, 24, '#d8efe9', 'center', 0.8, 'normal'); }
  function pageCheckin(k) { const ci = WW.Meta.checkin, R = M().CHECKIN, c = k.ctx; frame(k, '7 日签到', '累计签到 7 天，第 7 天送「荷花仙」皮肤');
    for (let i = 0; i < 7; i++) { const big = i === 6, col = i % 4, row = Math.floor(i / 4), w = big ? 300 : 140, h = 220;
      const x = big ? 380 : 65 + col * 158, y = 240 + row * 250, got = i < ci.n, now = i === ci.n && ci.can;
      c.save(); c.fillStyle = got ? 'rgba(124,191,74,0.35)' : now ? 'rgba(255,226,138,0.25)' : k.PANEL2; k.rr(x, y, w, h, 26); c.fill(); if (now) { c.strokeStyle = k.GOLD; c.lineWidth = 4; c.stroke(); } c.restore();
      k.text('第 ' + (i + 1) + ' 天', x + w / 2, y + 34, 26, now ? k.GOLD : '#ffffff');
      if (big) { const sk = WW.UNLOCKS.skins.find(s => s.id === M().CHECKIN_SKIN); k.swatch(Object.assign({}, sk, { unlocked: true, name: '' }), x + 80, y + 118, 46, false); k.text('荷花仙', x + 80, y + 192, 24, '#ffe0ea');   // v15.10: avatar | coin stacked in right half, fits the card
        k.ctx.drawImage(k.imgs.coin_hud, x + 196, y + 66, 68, 68); k.text(R[i] >= 1e4 ? +(R[i] / 1e4).toFixed(1) + '万' : WW.fmtCoins(R[i]), x + 230, y + 168, 30, k.GOLD); }
      else { k.ctx.drawImage(k.imgs.coin_hud, x + w / 2 - 34, y + 66, 68, 68); k.text(WW.fmtCoins(R[i]), x + w / 2, y + 168, 30, k.GOLD); }
      if (got) { c.save(); c.fillStyle = 'rgba(16,72,70,0.55)'; k.rr(x, y, w, h, 26); c.fill(); c.restore(); k.text('✓', x + w / 2, y + h / 2 + 8, 70, '#c8ff9a'); } }
    k.text('已签到 ' + ci.n + ' / 7 天' + (ci.cycle ? '（第 ' + (ci.cycle + 1) + ' 轮）' : ''), C().W / 2, 790, 28, '#d8efe9', 'center', 1, 'normal');
    k.button(ci.can ? '签到领取' : '今日已签到，明天再来', 135, 850, 480, 100, 'checkin_do', '#e0a93a', ci.can ? 40 : 30, ci.can); if (ci.can) dot(k, 605, 856); }
  function pageSkins(k) { const S = WW.UNLOCKS.skins, cur = WW.Prog.skin, c = k.ctx, t = performance.now() / 1000; frame(k, '皮肤中心', '点击已拥有的皮肤即可换装');   // v15.5: 4 columns, tier frames
    S.forEach((s, i) => { const col = i % 4, row = Math.floor(i / 4), x = 58 + col * 160, y = 212 + row * 196, w = 152, h = 186, st = WW.Meta.skinState(s), sel = s.id === cur;
      const T = s.tier && WW.SKIN_TIERS[s.tier], c1 = T ? T[1] : '#d8efe9', c2 = T ? T[2] : '#6fa59c';
      c.save(); c.fillStyle = sel ? '#3d7f5a' : k.PANEL2; k.rr(x, y, w, h, 20); c.fill(); const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, c1); g.addColorStop(1, c2);
      c.strokeStyle = sel ? k.GOLD : g; c.lineWidth = sel ? 5 : (T ? 4 : 2); c.stroke(); c.restore();
      const tag = T ? T[0] : s.by === 'checkin' ? '签到' : s.by === 'codex' ? '图鉴' : '等级';
      c.save(); c.fillStyle = g; k.rr(x + 8, y + 8, 50, 24, 12); c.fill(); c.restore(); k.text(tag, x + 33, y + 21, 15, '#ffffff');
      if (s.by === 'limited' && st !== 'owned' && st !== 'ended') { c.save(); c.fillStyle = '#ff6f91'; k.rr(x + w - 58, y + 8, 50, 24, 12); c.fill(); c.restore(); k.text('限时', x + w - 33, y + 21, 15, '#fff'); }
      c.save(); if (st !== 'owned') c.globalAlpha = 0.6; k.swatch(Object.assign({}, s, { unlocked: true, name: '' }), x + w / 2, y + 78, 38, false); c.restore();
      if (s.fx === 'crown') WW.SkinFX.crown(c, x + w / 2, y + 44, 10);
      if (s.fx === 'rainbow') { c.save(); c.lineWidth = 3; ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'].forEach((cc, j) => { c.strokeStyle = cc; c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3 + j); c.beginPath(); c.ellipse(x + w / 2, y + 112, 34 + j * 4, 9 + j, 0, 0, 6.283); c.stroke(); }); c.restore(); }
      if (s.fx === 'crown' || s.fx === 'glow' || s.fx === 'sheen') { c.save(); c.fillStyle = s.fx === 'crown' ? '#fff2a0' : '#e0fff0'; for (let j = 0; j < 3; j++) { const p = (t * 0.6 + j / 3) % 1; c.globalAlpha = Math.sin(p * Math.PI) * 0.8; c.beginPath(); c.arc(x + w / 2 + Math.cos(j * 2.1) * 44, y + 78 + Math.sin(j * 2.1) * 30 - p * 14, 3, 0, 6.283); c.fill(); } c.restore(); }
      if (s.jfx) { c.save(); for (let j = 0; j < 3; j++) { const p = (t * 0.7 + j / 3) % 1, a = j * 2.1 + 0.6; c.globalAlpha = Math.sin(p * Math.PI) * 0.9;   // v15.9 epic jump fx preview (small)
          if (s.jfx === 'stars') { c.fillStyle = j % 2 ? '#fff6c0' : '#cfe0ff'; WW.SkinFX.star(c, x + w / 2 + Math.cos(a) * (26 + 18 * p), y + 104 + Math.sin(a) * 6 - p * 10, 5); }
          else { c.fillStyle = '#5fcf7a'; WW.SkinFX.leaf(c, x + w / 2 - 30 + j * 30, y + 108 - p * 30, 5, a + p * 3); } } c.restore(); }
      if (st !== 'owned') k.lock(x + w / 2, y + 80, 28);
      k.text(s.name, x + w / 2, y + 136, 22, '#ffffff');
      let cond, color = '#d8efe9'; if (st === 'owned') { cond = sel ? '使用中' : '已拥有'; color = sel ? k.GOLD : '#c8ff9a'; }
      else if (s.by === 'checkin') cond = '签到第 7 天领取'; else if (s.by === 'codex') cond = '集齐图鉴领取';
      else if (s.by === 'coins' || s.by === 'limited') { cond = st === 'ended' ? '活动已结束' : WW.fmtCoins(s.cost) + ' 蛙蛙币'; color = st === 'buy' ? k.GOLD : '#ffe0a0'; } else cond = 'Lv.' + s.lv + ' 免费解锁';
      k.text(cond, x + w / 2, y + 166, 17, color, 'center', 1, 'normal');
      if (st === 'buy') dot(k, x + w - 10, y + 10);
      k.hit(x, y, w, h, 'skinc:' + s.id); }); }
  return { startRow, page(k, s, st) { if (s === 'tasks') pageTasks(k); else if (s === 'checkin') pageCheckin(k); else if (s === 'codex') pageCodex(k); else pageSkins(k); } };
})();

