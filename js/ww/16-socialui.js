// v15 social screens (drawing only): 排行榜, 消息, share-card preview modal. Uses the ui.js kit (opaque modal + dim).
WW.SocialUI = (function () {
  const C = () => WW.CONFIG, SO = () => WW.SOCIAL;
  let tab = 'friends', card = null;
  function fit(k, s, max, size) { const c = k.ctx; c.save(); c.font = 'bold ' + size + 'px ' + k.FONT; let t = s; while (t.length > 1 && c.measureText(t).width > max) t = t.slice(0, -1); c.restore(); return t === s ? s : t.slice(0, -1) + '…'; }
  function avatar(c, x, y, r, hue) { c.save(); c.fillStyle = 'hsl(' + hue + ',45%,55%)'; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
    c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * 0.38, y - r * 0.35, r * 0.28, 0, 6.283); c.fill(); }
    c.fillStyle = '#123'; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * 0.38, y - r * 0.33, r * 0.12, 0, 6.283); c.fill(); }
    c.strokeStyle = '#123'; c.lineWidth = r * 0.09; c.beginPath(); c.arc(x, y + r * 0.1, r * 0.4, 0.25, Math.PI - 0.25); c.stroke(); c.restore(); }
  function frame(k, title) { k.modal(35, 70, 680, 1150, 44); k.text(title, C().W / 2, 130, 46, '#ffffff'); k.button('返回', 275, 1240, 200, 70, 'back', k.GREEN, 32); }
  function row(k, p, y, pinned) { const c = k.ctx; c.save(); c.fillStyle = p.me ? '#3d8a5a' : k.PANEL2; k.rr(60, y, 630, 62, 18); c.fill(); if (pinned) { c.strokeStyle = k.GOLD; c.lineWidth = 3; c.stroke(); } c.restore();
    const M = ['#ffd34d', '#d9e2ea', '#e0a070']; if (p.rank <= 3) { c.save(); c.fillStyle = M[p.rank - 1]; c.beginPath(); c.arc(98, y + 31, 20, 0, 6.283); c.fill(); c.restore(); k.text(String(p.rank), 98, y + 32, 22, '#5a3a10'); }
    else k.text(String(p.rank), 98, y + 32, 24, '#d8efe9');
    avatar(c, 152, y + 31, 22, p.hue); k.text(fit(k, p.name, 170, 24), 186, y + 22, 24, '#ffffff', 'left'); k.text(fit(k, p.title, 170, 18), 186, y + 46, 18, '#bfe3da', 'left', 1, 'normal');
    k.text(String(p.best), tab === 'friends' && !p.me ? 560 : 665, y + 32, 30, k.GOLD, 'right');
    if (tab === 'friends' && !p.me) { const on = WW.Social.liked(p.id); k.button(on ? '已赞' : '👍', 582, y + 10, 92, 42, 'like:' + p.id + ':' + p.name, on ? 'rgba(255,255,255,0.18)' : '#e48aa6', 22, !on); } }
  function pageRanks(k) { frame(k, '排行榜'); const T = [['friends', '好友'], ['group', '群'], ['world', '全服周榜']];
    T.forEach(([id, l], i) => k.button(l, 70 + i * 208, 180, 196, 60, 'tab:' + id, tab === id ? '#e0a93a' : k.TEAL, 26));
    const L = WW.Platform.getFriendRanks(tab), me = L.find(p => p.me), SHOW = 12;
    k.text(tab === 'world' ? '每周一 0 点重置 · 还剩 ' + WW.Social.weekLeft() : tab === 'group' ? '群排行（分享到群后可查看）' : '和好友比一比，点赞为 TA 加油', C().W / 2, 270, 22, '#d8efe9', 'center', 1, 'normal');
    L.slice(0, SHOW).forEach((p, i) => row(k, p, 300 + i * 66));
    if (me.rank > SHOW) row(k, me, 300 + SHOW * 66 + 14, true); }
  function pageMsgs(k) { frame(k, '消息'); const L = WW.Social.messages().slice(0, 7);
    L.forEach((m, i) => { const y = 190 + i * 140, c = k.ctx; c.save(); c.fillStyle = k.PANEL2; k.rr(60, y, 630, 128, 20); c.fill(); c.restore();
      if (!m.read) { c.save(); c.fillStyle = '#ff4d4f'; c.beginPath(); c.arc(78, y + 18, 7, 0, 6.283); c.fill(); c.restore(); }
      k.text(m.type === 'sys' ? '系统通知' : '好友', 90, y + 30, 20, m.type === 'sys' ? k.GOLD : '#bfe3da', 'left'); k.text(fit(k, m.text, 590, 24), 90, y + 64, 24, '#ffffff', 'left');
      if (m.type !== 'sys') { if (m.replied) k.text('已回复：' + m.replied, 90, y + 104, 20, '#c8ff9a', 'left', 1, 'normal');
        else SO().REPLIES.forEach((r, j) => k.button(r, 90 + j * 150, y + 84, 138, 38, 'reply:' + m.id + ':' + r, k.TEAL, 20)); } }); }
  // v15.6 share card (also the shareAppMessage image): procedural plump front frog in the equipped skin colour, pond decor from existing sprites
  function frontFrog(c, x, y, R, col, t) { c.save();
    c.fillStyle = 'rgba(0,40,40,0.18)'; c.beginPath(); c.ellipse(x, y + R * 0.95, R * 1.05, R * 0.22, 0, 0, 6.283); c.fill();
    const body = c.createRadialGradient(x - R * 0.3, y - R * 0.3, R * 0.2, x, y, R * 1.2); body.addColorStop(0, '#ffffff'); body.addColorStop(0.12, col); body.addColorStop(1, 'rgba(0,0,0,0.25)');
    for (const s of [-1, 1]) { c.fillStyle = col; c.beginPath(); c.ellipse(x + s * R * 0.62, y + R * 0.78, R * 0.38, R * 0.2, s * 0.3, 0, 6.283); c.fill(); }   // feet
    c.fillStyle = col; c.beginPath(); c.ellipse(x, y + R * 0.1, R, R * 0.88, 0, 0, 6.283); c.fill(); c.fillStyle = body; c.globalAlpha = 0.55; c.fill(); c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,250,215,0.9)'; c.beginPath(); c.ellipse(x, y + R * 0.38, R * 0.58, R * 0.46, 0, 0, 6.283); c.fill();   // belly
    for (const s of [-1, 1]) { c.fillStyle = col; c.beginPath(); c.arc(x + s * R * 0.48, y - R * 0.62, R * 0.36, 0, 6.283); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x + s * R * 0.48, y - R * 0.64, R * 0.27, 0, 6.283); c.fill();
      c.fillStyle = '#20302a'; c.beginPath(); c.arc(x + s * R * 0.45, y - R * 0.6, R * 0.16, 0, 6.283); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x + s * R * 0.4, y - R * 0.67, R * 0.06, 0, 6.283); c.fill();
      c.fillStyle = 'rgba(255,140,150,0.55)'; c.beginPath(); c.ellipse(x + s * R * 0.6, y - R * 0.05, R * 0.15, R * 0.09, 0, 0, 6.283); c.fill(); }
    c.strokeStyle = '#3e5a1e'; c.lineWidth = R * 0.05; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - R * 0.16, R * 0.22, 0.25, Math.PI - 0.25); c.stroke();
    for (const s of [-1, 1]) { c.fillStyle = col; c.beginPath(); c.ellipse(x + s * R * 0.55, y + R * 0.42, R * 0.16, R * 0.28, s * -0.4, 0, 6.283); c.fill(); }   // little hands
    c.restore(); }
  function makeCard(k, info) { const W = 600, H = 860, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), I = k.imgs, F = k.FONT;
    const T = (s, x, y, sz, col, al, stroke) => { c.font = 'bold ' + sz + 'px ' + F; c.textAlign = al || 'center'; c.textBaseline = 'middle'; if (stroke) { c.lineWidth = sz * 0.16; c.strokeStyle = stroke; c.lineJoin = 'round'; c.strokeText(s, x, y); } c.fillStyle = col; c.fillText(s, x, y); };
    const im = (key, x, y, w, a, rot) => { const m = I[key]; if (!m || !m.width) return; const h = w * m.height / m.width; c.save(); c.globalAlpha = a == null ? 1 : a; c.translate(x, y); if (rot) c.rotate(rot); c.drawImage(m, -w / 2, -h / 2, w, h); c.restore(); };
    const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    rr(0, 0, W, H, 40); c.save(); c.clip();
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#a6e3d6'); g.addColorStop(0.55, '#5fb8a6'); g.addColorStop(1, '#2f8576'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.save(); c.globalAlpha = 0.16; c.fillStyle = '#ffffff'; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(300, -40); c.lineTo(-120 + i * 140, H * 0.7); c.lineTo(-60 + i * 140, H * 0.7); c.closePath(); c.fill(); } c.restore();   // light rays
    c.save(); c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2; for (const [x, y, r] of [[120, 610, 60], [480, 640, 70], [300, 520, 220]]) { c.beginPath(); c.ellipse(x, y, r, r * 0.35, 0, 0, 6.283); c.stroke(); } c.restore();
    // v15.7 grid: decor only in the outer margins (x < 130 or x > 470, ≥ 26 px from the border), never under text/badges/chips
    im('lotus_flower', 62, 168, 76); im('carp_up', 66, 300, 70, 0.8, 0.35); im('tadpole', 56, 405, 26, 0.85, 0.8); im('tadpole', 92, 428, 22, 0.85, 1.2);
    im('small_lily_leaf', 536, 168, 76, 0.9, -0.5); im('lobster', 534, 300, 66, 0.85, -0.3); im('shrimp', 536, 410, 48, 0.9, -0.3);
    im('crab', 64, 560, 58, 0.9); im('lotus_flower', 536, 560, 60, 0.9);
    c.save(); c.translate(540, 62); c.scale(0.8, 0.8); c.fillStyle = 'rgba(220,245,255,0.9)'; for (const [a, l] of [[-0.35, 1], [0.35, 1], [-0.75, 0.8], [0.75, 0.8]]) { c.save(); c.rotate(a + (a < 0 ? Math.PI : 0)); c.beginPath(); c.ellipse(20 * l, 0, 22 * l, 6, 0, 0, 6.283); c.fill(); c.restore(); }
    c.fillStyle = '#3fae8c'; c.beginPath(); c.ellipse(0, 12, 4, 26, 0, 0, 6.283); c.fill(); c.restore();   // dragonfly (top-right corner)
    c.save(); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2; for (const [x, y, r] of [[112, 230, 6], [120, 205, 4], [488, 232, 6], [480, 208, 4], [60, 760, 5], [540, 760, 5]]) { c.beginPath(); c.arc(x, y, r, 0, 6.283); c.stroke(); } c.restore();
    T('《给我哇哇跳》', 300, 58, 44, '#ffffff', 'center', '#2b7a6a');
    // official front art with halo + sparkles (frog box 160…440 × 112…430)
    const hg = c.createRadialGradient(300, 280, 20, 300, 280, 180); hg.addColorStop(0, 'rgba(255,250,200,0.8)'); hg.addColorStop(1, 'rgba(255,250,200,0)'); c.fillStyle = hg; c.fillRect(120, 100, 360, 340);
    c.fillStyle = 'rgba(0,50,45,0.18)'; c.beginPath(); c.ellipse(300, 424, 120, 14, 0, 0, 6.283); c.fill();
    { const m = I.frog_front; if (m && m.width) { const h = 310, w = h * m.width / m.height; c.drawImage(m, 300 - w / 2, 118, w, h); } else frontFrog(c, 300, 300, 110, info.color, 0); }
    c.fillStyle = '#fff6c0'; for (const [x, y, s] of [[150, 140, 10], [452, 130, 12], [456, 300, 8], [144, 330, 7]]) { c.beginPath(); c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s); c.fill(); }
    c.fillStyle = 'rgba(16,72,70,0.6)'; rr(215, 446, 170, 32, 16); c.fill(); T('皮肤 · ' + info.skin, 300, 463, 18, '#e8fff8');
    // score + level + percentile
    T('本局得分', 300, 506, 22, '#e8fff8'); T(String(info.score), 300, 568, 84, '#fff3a6', 'center', '#a8651a');
    const lv = 'Lv.' + info.lv + ' ' + info.title; c.font = 'bold 24px ' + F; const lw = c.measureText(lv).width + 40;
    c.fillStyle = '#e0a93a'; rr(300 - lw / 2, 616, lw, 40, 20); c.fill(); T(lv, 300, 637, 24, '#ffffff');
    // v15.8: coin wealth + percentile line (medal | gap | text), centered
    const wan = n => n >= 1e4 ? (n / 1e4).toFixed(1).replace(/\.0$/, '') + '万' : String(Math.round(n));
    const pl = '蛙蛙币 ' + wan(info.coins) + ' · 超越了 ' + info.pct + '% 的玩家'; c.font = 'bold 26px ' + F; const pw = c.measureText(pl).width, mx = 300 - (pw + 46) / 2 + 16;
    c.fillStyle = '#ffd34d'; c.beginPath(); c.arc(mx, 688, 16, 0, 6.283); c.fill(); c.fillStyle = '#e07a3a'; c.beginPath(); c.moveTo(mx - 10, 700); c.lineTo(mx - 16, 716); c.lineTo(mx - 2, 709); c.lineTo(mx + 10, 716); c.lineTo(mx + 8, 700); c.fill(); T('★', mx, 689, 18, '#b77812');
    T(pl, mx + 30 + pw / 2, 690, 26, '#ffffff', 'center', 'rgba(20,70,60,0.5)');
    // stats chips: 4 equal (最高分 | 蛙蛙币 | 完美落点 | 图鉴)
    [['最高分', info.best], ['蛙蛙币', wan(info.coins), 1], [info.combo ? '最高连击' : '完美落点', info.combo || info.perfects], ['图鉴', info.codex]].forEach(([l, v, coin], i) => { const x = 88 + i * 108, y = 722;
      c.fillStyle = 'rgba(16,72,70,0.55)'; rr(x, y, 100, 58, 16); c.fill();
      if (coin && I.coin_hud) { c.font = 'bold 22px ' + F; const vw = c.measureText(String(v)).width; c.drawImage(I.coin_hud, x + 50 - (vw + 24) / 2, y + 12, 20, 20); T(String(v), x + 50 + 12, y + 22, 22, '#fff3a6'); }
      else T(String(v), x + 50, y + 22, 22, '#fff3a6');
      T(l, x + 50, y + 45, 15, '#d8efe9'); });
    T('来挑战我吧！', 300, 820, 38, '#ffe28a', 'center', '#b5651d');
    c.restore(); c.strokeStyle = '#ffe9a8'; c.lineWidth = 8; rr(4, 4, W - 8, H - 8, 36); c.stroke(); return cv; }
  function drawShare(k) { if (!card) return; k.modal(45, 100, 660, 1048, 40);
    k.ctx.drawImage(card.cv, 95, 125, 560, 803);
    k.button('发送给好友', 95, 950, 270, 84, 'share_friend', k.GREEN, 30); k.button('分享到朋友圈', 385, 950, 270, 84, 'share_tl', '#e0a93a', 30);
    k.button('关闭', 275, 1060, 200, 64, 'share_close', k.TEAL, 26); }
  return {
    page(k, s) { if (s === 'ranks') pageRanks(k); else pageMsgs(k); }, drawShare, avatar,
    openShare(k, score, run) { const P = WW.Prog, I = P.info(P.xp), sk = WW.UNLOCKS.skins.find(q => q.id === P.skin) || {};
      const info = { score, lv: I.lv, title: I.title, skin: sk.name || '原色', color: k.skinColor(sk), coins: WW.Eco.coins, pct: WW.Platform.percentile(WW.Eco.coins), best: Math.max(score, +(localStorage.getItem('ww_best') || 0)),
        combo: run && run.combo, perfects: run ? run.perfects : 0, codex: WW.Codex.count + '/' + WW.Codex.total };
      card = { cv: makeCard(k, info), score }; }, closeShare() { card = null; }, get sharing() { return !!card; },
    get cardCanvas() { return card ? card.cv : null; },
    setTab(t) { tab = t; },
  };
})();

