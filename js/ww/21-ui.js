// v9 screens drawn on the canvas: start screen (title, level badge + XP bar, skin picker, 开始游戏 / 等级), in-play HUD level badge,
// result panel (score, best, XP fill animation, level-up celebration + unlocks), 等级 roadmap page.
// Pure presentation: reads WW.Prog / WW.APP, returns actions from tap(). Port: one Cocos prefab per screen; buttons → cc.Button.
WW.UI = function (ctx, imgs) {
  const C = WW.CONFIG, P = WW.Prog, A = () => WW.APP;
  const FONT = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  const PANEL = '#175753', PANEL2 = '#24706a', DIM = 'rgba(4,26,28,0.74)',   // v14.6 opaque panels/cards + strong modal dim
    GOLD = '#ffe28a', GREEN = '#7cbf4a', TEAL = '#5fb3a3';
  let btns = [];
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function text(s, x, y, size, color, align, alpha, weight) {
    ctx.save(); ctx.globalAlpha *= alpha == null ? 1 : alpha; ctx.font = (weight || 'bold') + ' ' + size + 'px ' + FONT; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(10,50,50,0.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2; ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.restore(); }
  function dim(a) { ctx.save(); ctx.globalAlpha *= a == null ? 1 : a; ctx.fillStyle = DIM; ctx.fillRect(0, 0, C.W, C.H); ctx.restore(); }
  function modal(x, y, w, h, r) { dim(); panel(x, y, w, h, r); }
  function panel(x, y, w, h, r, fill) { ctx.save(); ctx.shadowColor = 'rgba(0,40,40,0.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6; ctx.fillStyle = fill || PANEL; rr(x, y, w, h, r || 36); ctx.fill(); ctx.restore();
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; rr(x + 1, y + 1, w - 2, h - 2, (r || 36) - 1); ctx.stroke(); ctx.restore(); }
  function button(label, x, y, w, h, act, color, size, enabled) {
    const on = enabled !== false; ctx.save(); ctx.globalAlpha *= on ? 1 : 0.45; ctx.shadowColor = 'rgba(0,40,30,0.35)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
    ctx.fillStyle = color || GREEN; rr(x, y, w, h, h / 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalAlpha *= on ? 0.25 : 0.1; ctx.fillStyle = '#fff'; rr(x + 8, y + 6, w - 16, h * 0.38, h * 0.19); ctx.fill(); ctx.restore();
    text(label, x + w / 2, y + h / 2 + 1, size || 38, '#ffffff'); if (on) btns.push({ x, y, w, h, act }); }
  function bar(x, y, w, h, frac, fill) { ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.25)'; rr(x, y, w, h, h / 2); ctx.fill();
    if (frac > 0) { ctx.fillStyle = fill || GOLD; rr(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fill();
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff'; rr(x + 4, y + 2, Math.max(h, w * Math.min(1, frac)) - 8, h * 0.35, h * 0.17); ctx.fill(); } ctx.restore(); }
  function badge(x, y, r, lv, locked) {   // round level medallion
    ctx.save(); const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    if (locked) { g.addColorStop(0, '#a9b8b4'); g.addColorStop(1, '#6d7f7a'); } else { g.addColorStop(0, '#fff1b0'); g.addColorStop(1, '#e0a93a'); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = locked ? 'rgba(255,255,255,0.35)' : 'rgba(255,250,220,0.9)'; ctx.lineWidth = r * 0.1; ctx.beginPath(); ctx.arc(x, y, r * 0.86, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    text('Lv', x, y - r * 0.38, r * 0.34, locked ? '#eef' : '#8a5a10'); text(String(lv), x, y + r * 0.16, r * 0.78, locked ? '#ffffff' : '#7a4a08'); }
  function lock(x, y, s) { ctx.save(); ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = s * 0.16; ctx.beginPath(); ctx.arc(x, y - s * 0.15, s * 0.3, Math.PI, 0); ctx.stroke(); rr(x - s * 0.45, y - s * 0.15, s * 0.9, s * 0.7, s * 0.12); ctx.fill(); ctx.restore(); }
  function skinColor(sk) { return sk.hue == null ? '#7f9c3a' : 'hsl(' + sk.hue + ',' + Math.round(48 * sk.sat) + '%,' + Math.round(48 * sk.light) + '%)'; }
  function swatch(sk, x, y, r, sel) {   // tint swatch + tinted frog preview
    ctx.save(); ctx.globalAlpha *= sk.unlocked === false ? 0.5 : 1; ctx.fillStyle = skinColor(sk); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.4, r * 0.7, 0, Math.PI * 2); ctx.fill();
    const im = WW.Skins.frame(imgs, 'idle', sk.id), s = r * 3.4; if (im) ctx.drawImage(im, x - s / 2, y - s * 0.5, s, s); ctx.restore();
    ctx.restore();
    if (sel) { ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, r + 6, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    if (sk.unlocked === false) { lock(x, y - 4, r * 0.7); text('Lv.' + sk.lv, x, y + r + 22, 22, '#d8efe9'); } else text(sk.name, x, y + r + 22, 22, sel ? GOLD : '#ffffff'); }
  const kit = { ctx, imgs, rr, text, panel, dim, modal, button, bar, badge, swatch, lock, skinColor, hit: (x, y, w, h, act) => btns.push({ x, y, w, h, act }), PANEL, PANEL2, GOLD, GREEN, TEAL, FONT };
  // ---------------- start screen ----------------
  function drawStart(st) {
    ctx.save(); const g = ctx.createLinearGradient(0, 0, 0, C.H); g.addColorStop(0, 'rgba(10,60,60,0.45)'); g.addColorStop(0.45, 'rgba(10,60,60,0.05)'); g.addColorStop(1, 'rgba(10,60,60,0.40)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, C.W, C.H); ctx.restore();
    const bob = Math.sin(st.time * 2) * 6;
    text('给我哇哇跳', C.W / 2, 200 + bob, 100, '#ffffff'); text('荷塘跳跳 · 原型 v15.22', C.W / 2, 282, 28, '#e4fbf4', 'center', 0.85, 'normal');
    const I = P.info(P.xp); panel(95, 330, 560, 190, 40);
    badge(190, 425, 64, I.lv); text(I.title, 290, 385, 44, '#ffffff', 'left');
    bar(290, 430, 330, 26, I.frac); text(I.max ? '已满级' : P.xp + ' / ' + I.next + ' XP', 290, 482, 26, '#d8efe9', 'left', 1, 'normal');
    WW.MetaUI.startRow(kit, st);   // v13: 每日任务 / 签到 / 皮肤 buttons with red dots
    button('开始游戏', 175, 990, 400, 110, 'start', GREEN, 46);
    if (A().shop) drawShop(st); if (WW.SocialUI.sharing) { btns = []; WW.SocialUI.drawShare(kit); }
  }
  // ---------------- 兑换 shop (100 蛙蛙币 → 1 复活币) ----------------
  function drawShop(st) { const E = WW.ECON, Eco = WW.Eco;
    btns = btns.filter(b => b.act === '__none');   // modal: only shop buttons
    modal(95, 360, 560, 620, 44); text('兑换', C.W / 2, 425, 46, '#ffffff');
    ctx.save(); ctx.fillStyle = PANEL2; rr(135, 470, 480, 150, 28); ctx.fill(); ctx.restore();
    { // measured row: [coin][gap][×10,000][gap][→][gap][revive][gap][×1], centred in the card, font shrinks to fit 440 px
      const meas = (s, sz) => { ctx.save(); ctx.font = 'bold ' + sz + 'px ' + FONT; const w = ctx.measureText(s).width; ctx.restore(); return w; };
      const a = '×' + WW.fmtCoins(E.EXCHANGE_COINS), G = 14, I = 84; let fs = 36, tot;
      for (;;) { tot = I + G + meas(a, fs) + G + meas('→', fs) + G + I + G + meas('×1', fs); if (tot <= 440 || fs <= 22) break; fs -= 2; }
      let x = 375 - tot / 2; const cy = 545;
      ctx.drawImage(imgs.coin_hud, x, cy - I / 2, I, I); x += I + G; text(a, x, cy + 2, fs, GOLD, 'left'); x += meas(a, fs) + G;
      text('→', x, cy, fs, '#ffffff', 'left'); x += meas('→', fs) + G; ctx.drawImage(imgs.revive_icon, x, cy - I / 2, I, I); x += I + G; text('×1', x, cy + 2, fs, '#ffe0ea', 'left'); }
    text('我的蛙蛙币  ' + WW.fmtCoins(Eco.coins), C.W / 2, 665, 32, '#fff7cf');
    text('复活币  ' + Eco.revives + ' / ' + E.REVIVE_MAX_HOLD, C.W / 2, 715, 32, '#ffe0ea');
    const full = Eco.revives >= E.REVIVE_MAX_HOLD, poor = Eco.coins < E.EXCHANGE_COINS;
    button(full ? '复活币已满' : poor ? '蛙蛙币不足' : '兑换 1 个复活币', 155, 770, 440, 96, 'buy', '#e48aa6', 36, Eco.canExchange());
    button('关闭', 275, 890, 200, 64, 'shop_close', TEAL, 28); }
  // ---------------- HUD badge ----------------
  function drawHUD(st) {   // v11 live XP badge: same formula as the result panel (score + centre bonus; PB bonus is added at run end)
    const live = P.xp + st.score + st.perfects * WW.XP.CENTER_BONUS, dt = Math.min(0.05, st.time - (st.hudT || st.time)); st.hudT = st.time;
    if (st.hudXP == null) { st.hudXP = live; st.hudLv = P.info(live).lv; st.hudF = []; }
    if (live > (st.hudLast == null ? live : st.hudLast)) st.hudF.push({ n: live - st.hudLast, t: 0 }); st.hudLast = live;
    st.hudXP += (live - st.hudXP) * Math.min(1, dt * 7); if (live - st.hudXP < 0.5) st.hudXP = live;
    const I = P.info(st.hudXP); if (I.lv !== st.hudLv) st.hudLv = I.lv;   // crossing a level → I.base jumps, so the bar restarts from 0
    const H = WW.HUD, X = H.XR, Y = H.ROW_Y; ctx.save(); ctx.fillStyle = H.FILL; rr(X, Y, H.BW, H.ROW_H, H.R); ctx.fill(); ctx.restore();
    badge(X + 40, Y + 40, 26, I.lv); text(I.title.length > 4 ? I.title.slice(0, 4) + '…' : I.title, X + 76, Y + 22, 20, '#ffffff', 'left'); bar(X + 76, Y + 37, H.BW - 92, 10, I.frac);
    text(I.max ? '已满级' : Math.round(st.hudXP) + ' / ' + I.next, X + 76, Y + 62, 16, '#d8efe9', 'left', 1, 'normal');
    for (const f of st.hudF) { f.t += dt; const q = f.t / 0.9; text('+' + f.n + ' XP', 700, 200 - 26 * q, 24, '#bff3ff', 'right', Math.max(0, 1 - q * q)); }
    st.hudF = st.hudF.filter(f => f.t < 0.9); }
  // ---------------- result panel ----------------
  const CONF = ['#ffe28a', '#ff9db5', '#9be37a', '#8fd9ff', '#ffffff', '#ffb86b'];
  function burst(x, y) { const R = A().result; for (let i = 0; i < 90; i++) { const a = Math.random() * Math.PI * 2, v = 250 + Math.random() * 650;
      R.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 350, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12, s: 8 + Math.random() * 10, c: CONF[i % CONF.length], t: 0, T: 1.6 + Math.random() * 0.9 }); }
    R.rings.push({ x, y, t: 0 }); R.rings.push({ x, y, t: -0.18 }); WW.Audio.perfect && WW.Audio.perfect(); }
  function drawResult(st, dt) {
    const R = A().result; if (!R) return; R.t += dt; const t = R.t, a = Math.min(1, t / 0.35);
    dim(a);
    ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 40);
    panel(70, 215, 610, 910, 44);
    text(st.failText || '扑通！', C.W / 2, 285, Math.min(46, 540 / Math.max(1, (st.failText || '').length)), '#ffffff');
    text('得分', C.W / 2, 350, 28, '#d8efe9', 'center', 1, 'normal'); text(String(R.score), C.W / 2, 420, 100, '#ffffff');
    if (R.newBest) { ctx.save(); ctx.fillStyle = '#ff8a5c'; rr(C.W / 2 + 80, 362, 130, 44, 22); ctx.fill(); ctx.restore(); text('新纪录！', C.W / 2 + 145, 385, 26, '#ffffff'); }
    text('最高  ' + R.best + (R.coins ? '     蛙蛙币 +' + WW.fmtCoins(R.coins) : ''), C.W / 2, 495, 32, '#d8efe9', 'center', 1, 'normal');
    // XP fill: starts at 0.7 s, duration grows with levels crossed
    const D = 1.2 + 0.6 * R.ups.length, u = Math.max(0, Math.min(1, (t - 0.7) / D)), e = 1 - Math.pow(1 - u, 3), xp = R.xp0 + (R.xp1 - R.xp0) * e, I = P.info(xp);
    while (R.shown < R.ups.length && I.lv >= R.ups[R.shown].lv) { R.banner = R.ups[R.shown]; R.bannerT = 0; R.shown++; burst(C.W / 2, 778); }
    ctx.save(); ctx.fillStyle = PANEL2; rr(105, 540, 540, 180, 28); ctx.fill(); ctx.restore();
    badge(165, 610, 42, I.lv); text(I.title, 225, 585, 34, '#ffffff', 'left');
    text('+' + Math.round((R.xp1 - R.xp0) * e) + ' XP', 615, 585, 36, GOLD, 'right');
    bar(225, 620, 390, 24, I.frac); text(I.max ? '已满级' : Math.floor(xp) + ' / ' + I.next, 615, 665, 22, '#d8efe9', 'right', 1, 'normal');
    const pa = R.parts; text('得分 +' + pa.score + '  ·  中心 +' + pa.center + (pa.best ? '  ·  新纪录 +' + pa.best : ''), 225, 698, 22, '#bfe3da', 'left', 1, 'normal');
    // level-up banner / next goal
    if (R.banner) { R.bannerT += dt; const k = Math.min(1, R.bannerT / 0.35), sc = 0.6 + 0.4 * (1 - Math.pow(1 - k, 3)) + 0.06 * Math.sin(Math.min(1, R.bannerT / 0.6) * Math.PI);
      ctx.save(); ctx.translate(C.W / 2, 778); ctx.scale(sc, sc); ctx.globalAlpha *= k;
      text('升级！Lv.' + R.banner.lv + ' ' + R.banner.title, 0, -20, 54, GOLD);
      const rw = R.banner.rewards; text(rw.length ? '解锁：' + rw.map(q => q.name).join('、') : '新称号：' + R.banner.title, 0, 46, 28, '#ffffff', 'center', 1, 'normal');
      const sk = rw.find(q => q.type === 'skin'); if (sk) { const S = WW.UNLOCKS.skins.find(s => s.id === sk.id); swatch(Object.assign({ unlocked: true }, S), 0, 100, 28, false); }
      ctx.restore();
    } else if (u >= 1) { const nx = P.info(R.xp1); text(nx.max ? '已达最高等级 蛙王！' : '距离 Lv.' + (nx.lv + 1) + ' 还差 ' + (nx.next - R.xp1) + ' XP', C.W / 2, 790, 30, '#e4fbf4', 'center', 1, 'normal');
      const nr = nx.max ? [] : P.rewardsAt(nx.lv + 1); if (nr.length) text('下一级解锁：' + nr.map(q => q.name).join('、'), C.W / 2, 840, 26, '#bfe3da', 'center', 1, 'normal'); }
    if (t > 0.4) { button('再玩一局', 135, 945, 480, 96, 'retry', GREEN, 42); button('首页', 135, 1052, 150, 54, 'home', TEAL, 26); button('炫耀一下', 300, 1052, 150, 54, 'share_result', '#e48aa6', 26); button('等级之路', 465, 1052, 150, 54, 'levels', TEAL, 26);
      text(R.rankLine || (R.rankLine = WW.Social.resultLine(R.score)), C.W / 2, 900, 24, '#ffe28a', 'center'); }
    ctx.restore();
    // celebration fx (above the panel)
    for (const g of R.rings) { g.t += dt; if (g.t < 0 || g.t > 0.9) continue; const q = g.t / 0.9; ctx.save(); ctx.strokeStyle = 'rgba(255,240,180,' + (0.9 * (1 - q)).toFixed(3) + ')'; ctx.lineWidth = 10 * (1 - q) + 2;
      ctx.beginPath(); ctx.ellipse(g.x, g.y, 60 + 320 * q, (60 + 320 * q) * 0.55, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    for (const f of R.fx) { f.t += dt; f.vy += 900 * dt; f.vx *= 0.99; f.x += f.vx * dt; f.y += f.vy * dt; f.r += f.vr * dt; if (f.t > f.T) continue;
      ctx.save(); ctx.globalAlpha = Math.min(1, (f.T - f.t) * 2); ctx.translate(f.x, f.y); ctx.rotate(f.r); ctx.fillStyle = f.c; ctx.fillRect(-f.s / 2, -f.s * 0.3, f.s, f.s * 0.6); ctx.restore(); }
    R.fx = R.fx.filter(f => f.t <= f.T && f.y < C.H + 40);
  }
  // ---------------- 等级之路 page ----------------
  const PER = 10;
  function drawLevels(st) {
    const app = A(), I = P.info(P.xp), T = WW.LEVELS, pages = Math.ceil(T.length / PER); if (app.page == null) app.page = Math.floor((I.lv - 1) / PER);
    ctx.save(); ctx.fillStyle = 'rgba(10,50,50,0.45)'; ctx.fillRect(0, 0, C.W, C.H); ctx.restore();
    panel(35, 70, 680, 1150, 44);
    text('等级之路', C.W / 2, 130, 48, '#ffffff');
    text('当前 Lv.' + I.lv + ' ' + I.title + '  ·  ' + P.xp + ' XP', C.W / 2, 185, 26, '#d8efe9', 'center', 1, 'normal');
    for (let i = 0; i < PER; i++) { const L = app.page * PER + i; if (L >= T.length) break; const [lv, xp, title] = T[L], got = I.lv >= lv, y = 225 + i * 88;
      ctx.save(); ctx.fillStyle = lv === I.lv ? 'rgba(255,226,138,0.22)' : PANEL2; rr(60, y, 630, 78, 22); ctx.fill(); if (lv === I.lv) { ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke(); } ctx.restore();
      ctx.save(); ctx.globalAlpha *= got ? 1 : 0.55; badge(105, y + 39, 30, lv, !got);
      text(title, 150, y + 26, 28, '#ffffff', 'left'); text(xp + ' XP', 150, y + 57, 20, '#bfe3da', 'left', 1, 'normal');
      const rw = P.rewardsAt(lv).concat(lv === 1 ? [{ type: 'pad', name: '荷叶·圆木台' }] : []); let x = 680;
      const sk = rw.find(q => q.type === 'skin'); if (sk) { const S = WW.UNLOCKS.skins.find(s => s.id === sk.id); ctx.fillStyle = skinColor(S); ctx.beginPath(); ctx.arc(x - 18, y + 39, 16, 0, Math.PI * 2); ctx.fill(); x -= 44; }
      const label = rw.filter(q => q.type !== 'skin' || true).map(q => q.name).join('、') || '新称号';
      ctx.save(); ctx.font = 'normal 22px ' + FONT; let s = label; while (ctx.measureText(s).width > x - 300 && s.length > 2) s = s.slice(0, -2) + '…'; ctx.restore();
      text(s, x, y + 39, 22, got ? '#ffffff' : '#d8efe9', 'right', 1, 'normal');
      if (!got) { ctx.save(); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(16,72,70,0.9)'; ctx.beginPath(); ctx.arc(128, y + 60, 14, 0, Math.PI * 2); ctx.fill(); ctx.restore(); lock(128, y + 62, 16); }
      ctx.restore(); }
    button('‹ 上一页', 70, 1125, 200, 66, 'page:-1', TEAL, 28, app.page > 0); text((app.page + 1) + ' / ' + pages, C.W / 2, 1158, 28, '#ffffff');
    button('下一页 ›', 480, 1125, 200, 66, 'page:1', TEAL, 28, app.page < pages - 1);
    button('返回', 275, 1240, 200, 70, 'back', GREEN, 32);
  }
  return {
    draw(st, dt) { btns = []; const s = A().screen;
      if (s === 'start') drawStart(st);
      else if (s === 'levels') drawLevels(st);
      else if (s === 'tasks' || s === 'checkin' || s === 'skins' || s === 'codex') WW.MetaUI.page(kit, s, st); else if (s === 'ranks' || s === 'msgs') WW.SocialUI.page(kit, s);
      else { if (!st.over) drawHUD(st); if (st.revive) WW.Revive.draw(kit, st); drawResult(st, dt); if (WW.SocialUI.sharing) { btns = []; WW.SocialUI.drawShare(kit); } } },
    get kit() { return kit; },
    tap(pos) { if (!pos) { const b = btns.find(b => /^(start|retry|back)$/.test(b.act)); return b ? b.act : null; }
      for (let i = btns.length - 1; i >= 0; i--) { const b = btns[i]; if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) return b.act; } return null; },
    get buttons() { return btns.slice(); },
  };
};

