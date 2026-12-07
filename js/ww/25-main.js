(function () {
  const C = WW.CONFIG, canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  // iOS WeChat throws IndexSizeError when ellipse() sees a negative radius, including a positive
  // radius flipped by a negative scale, and that exception ends the frame loop (sound keeps playing).
  if (ctx.ellipse && !ctx.__wwEllipse) { const orig = ctx.ellipse.bind(ctx); ctx.__wwEllipse = 1;
    ctx.ellipse = function (x, y, rx, ry, rot, a0, a1, acw) {
      rx = Math.abs(+rx); ry = Math.abs(+ry);
      if (!(rx > 0) || !(ry > 0) || rx > 1e5 || ry > 1e5 || !isFinite(x) || !isFinite(y)) return;
      try { return orig(x, y, rx, ry, +rot || 0, +a0 || 0, a1 == null ? 6.283185307179586 : +a1, !!acw); }
      catch (e) {}
    }; }
  const params = new URLSearchParams(location.search); WW.SHOW_HIT = params.has('hit'); const seed = params.has('seed') ? +params.get('seed') : null;
  if (params.has('resetprog')) { WW.Prog.reset(); WW.Eco.reset(); WW.Meta.reset(); try { localStorage.removeItem('ww_best'); } catch (e) {} }
  if (params.has('xp')) WW.Prog.setXP(+params.get('xp'));          // debug: ?xp=N sets the stored XP
  if (params.has('coins') || params.has('revives')) WW.Eco.set(params.has('coins') ? +params.get('coins') : null, params.has('revives') ? +params.get('revives') : null);   // debug
  if (params.has('best')) try { localStorage.setItem('ww_best', +params.get('best')); } catch (e) {}                                           // debug
  // app flow: start → play → (result panel) → retry / home / levels
  const app = WW.APP = { screen: params.has('play') ? 'play' : 'start', result: null, page: null, back: 'start' };
  let st, render, input, ui, fb, scale = 1, scaleX = 1, scaleY = 1, ox = 0, oy = 0, dpr = 1;
  function resize() {
    if (WW.MINIGAME && window.wx && window.wx.getSystemInfoSync) {
      const s = window.wx.getSystemInfoSync();
      let vw = s.windowWidth || s.screenWidth || 375, vh = s.windowHeight || s.screenHeight || 667;
      if (!(vw > 0)) vw = 375; if (!(vh > 0)) vh = 667;
      dpr = Math.min(s.pixelRatio || 1, 2);
      // Stretch the 750×1334 layout onto the whole screen. A single contain-scale leaves bars on taller phones.
      scaleX = vw / C.W; scaleY = vh / C.H; scale = scaleX; ox = 0; oy = 0;
      const pw = Math.max(1, Math.round(vw * dpr)), ph = Math.max(1, Math.round(vh * dpr));
      // Assigning width again clears the iOS canvas and drops the buffer the first frames already drew.
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;
      ctx.setTransform(scaleX * dpr, 0, 0, scaleY * dpr, 0, 0);
      try { ctx.imageSmoothingQuality = 'high'; } catch (e) {}
      return;
    }
    ox = 0; oy = 0;
    const VV = window.visualViewport, de = document.documentElement, mn = (...a) => Math.min(...a.filter(v => v > 0));   // v15.10: smallest reported size so the canvas never runs past the screen
    const vw = mn(VV && VV.width, window.innerWidth, de.clientWidth, screen.width), vh = mn(VV && VV.height, window.innerHeight, de.clientHeight, screen.height); scale = Math.min(vw / C.W, vh / C.H);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = Math.round(C.W * scale) + 'px'; canvas.style.height = Math.round(C.H * scale) + 'px';
    canvas.width = Math.round(C.W * scale * dpr); canvas.height = Math.round(C.H * scale * dpr);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0); ctx.imageSmoothingQuality = 'high';
  }
  const toLogical = (x, y, r) => WW.MINIGAME ? { x: x / scaleX, y: y / scaleY } : { x: x / r.width * C.W, y: y / r.height * C.H };
  function restart() { st = WW.createState(seed); app.result = null; if (fb) fb.reset(); }
  function act(a) {
    if (!a) return;
    if (a === 'start' || a === 'retry') { if (a === 'retry' || st.over) restart(); app.screen = 'play'; WW.Juice.start(st); }
    else if (a === 'home') { restart(); app.screen = 'start'; }
    else if (a === 'levels') { app.back = st.over ? 'result' : 'start'; app.page = null; app.screen = 'levels'; }
    else if (a === 'back') { if (app.back === 'result') app.screen = 'play'; else app.screen = 'start'; }
    else if (a.startsWith('page:')) app.page = Math.max(0, Math.min(Math.ceil(WW.LEVELS.length / 10) - 1, app.page + +a.slice(5)));
    else if (a.startsWith('skin:')) { WW.Prog.equip(a.slice(5)); }
    else if (a === 'mute') { WW.Audio.toggleMute(); } else if (a === 'music') WW.Audio.toggleMusic(); else if (a === 'sfx') WW.Audio.toggleSfx();
    else if (a === 'ranks' || a === 'msgs') { app.back = 'start'; app.screen = a; if (a === 'msgs') setTimeout(() => WW.Social.markRead(), 1500); }
    else if (a.startsWith('tab:')) WW.SocialUI.setTab(a.slice(4));
    else if (a.startsWith('like:')) { const [, id, name] = a.split(':'); if (WW.Social.like(id)) fb.pushToast('已为 ' + name + ' 点赞', 'star', 'shop'); }
    else if (a.startsWith('reply:')) { const [, id, r] = a.split(':'); if (WW.Social.reply(id, r)) fb.pushToast('已回复：' + r, 'star', 'shop'); }
    else if (a === 'share_home' || a === 'share_result') WW.SocialUI.openShare(ui.kit, a === 'share_result' && app.result ? app.result.score : st.best, { combo: st.maxCombo || 0, perfects: st.perfects || 0 });
    else if (a === 'share_close') WW.SocialUI.closeShare();
    else if (a === 'share_friend' || a === 'share_tl') { const img = WW.SocialUI.cardCanvas; WW.SocialUI.closeShare(); WW.Platform.share({ title: '我在《给我哇哇跳》跳了 ' + st.best + ' 分，来挑战我吧！', image: img, timeline: a === 'share_tl' }).then(ok => { if (!ok) return; const n = WW.Social.onShared();
        fb.pushToast(n ? '分享成功！今日首次分享 +' + WW.fmtCoins(n) + ' 蛙蛙币' : '分享成功！', 'coin', 'shop'); WW.Audio.coin(); }); }
    else if (a === 'shop') app.shop = true; else if (a === 'shop_close') app.shop = false;
    else if (a === 'buy') { if (WW.Eco.exchange()) { fb.pushToast('兑换成功！复活币 +1', 'revive', 'shop'); WW.Audio.coin(); WW.Haptic.tap(20); } }
    else if (a.startsWith('rv_')) WW.Revive.act(st, a);
    // v13 meta pages
    else if (a === 'tasks' || a === 'checkin' || a === 'skins' || a === 'codex') { app.back = 'start'; app.screen = a; if (a === 'skins') WW.Meta.markSkinsSeen(); if (a === 'codex') { app.codexDot = WW.Codex.dot; WW.Codex.markSeen(); } }
    else if (a.startsWith('task:')) { const t = WW.Meta.claimTask(a.slice(5)); if (t) { fb.pushToast('领取成功！+' + WW.fmtCoins(t.coins) + ' 蛙蛙币 · +' + t.xp + ' XP', 'coin', 'shop'); WW.Audio.coin(); WW.Haptic.tap(20); } }
    else if (a === 'checkin_do') { const r = WW.Meta.doCheckin(); if (r) { fb.pushToast('签到第 ' + r.day + ' 天 +' + WW.fmtCoins(r.coins) + ' 蛙蛙币' + (r.skin ? ' · 获得皮肤「荷花仙」' : ''), r.skin ? 'star' : 'coin', 'shop'); WW.Audio.reward(); WW.Haptic.tap(25); } }
    else if (a.startsWith('skinc:')) { const id = a.slice(6); if (WW.Meta.owns(id)) WW.Prog.equip(id);
      else if (WW.Meta.buySkin(id)) { WW.Prog.equip(id); fb.pushToast('获得新皮肤！', 'star', 'shop'); WW.Audio.buy(); }
      else fb.pushToast(({ poor: '蛙蛙币不足', locked: '还未解锁', ended: '活动已结束' })[WW.Meta.skinState(WW.UNLOCKS.skins.find(s => s.id === id))] || '还未解锁', 'flag', 'info'); }
    WW.Audio.turn && WW.Audio.turn();
  }
  WW.loadAssets(imgs => {
    resize(); window.addEventListener('resize', resize); window.addEventListener('orientationchange', () => setTimeout(resize, 200)); setTimeout(resize, 300); setTimeout(resize, 1000);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
    render = WW.Render(ctx, imgs); ui = WW.UI(ctx, imgs); fb = WW.FX = WW.Feedback(ctx, imgs); input = WW.Input(canvas, toLogical); restart();
    let last = performance.now();
    function frame(now) { try {
      // iOS preview fires a spurious hide and then clears the surface. Keep painting anyway.
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
      let dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (st && st.slow > 0) { st.slow -= dt; dt *= WW.JUICE.SLOWMO_SCALE; }   // v12 perfect-hit slow-mo
      let evs = input.drain();
      if (WW.Intro.active) { if (evs.some(e => e.type === 'release')) WW.Intro.skip(); evs = WW.Intro.events(st, dt); }   // v15.14 demo: real logic, scripted input; player taps only skip
      const menu = !WW.Intro.active && app.screen !== 'play' || st.over || !!st.revive;   // taps go to the UI, not to the frog
      if (menu) { for (const e of evs) if (e.type === 'release' && (!st.over || app.screen !== 'play' || st.overT > 0.6)) act(ui.tap(e.pos)); evs = []; }
      WW.update(st, dt, evs); WW.Late.update(st, dt); WW.Revive.update(st, dt);
      for (const ev of st.fbq.splice(0)) { fb.handle(st, ev); WW.Juice.handle(st, ev); WW.Late.handle(st, ev); if (ev.type === 'land') { WW.Codex.onLand(st, ev.pad); WW.SkinFX.land(st); } }
      fb.update(st, dt); WW.Juice.update(st, dt); WW.Codex.update(dt);
      if (st.over && !app.result) {   // run finished → award XP once
        const newBest = st.score > st.best0 && st.score > 0; if (newBest) WW.Platform.setBest(st.score); const _nb = newBest, r = WW.Prog.finishRun(st.score, st.perfects, newBest);
        WW.Meta.recordRun({ runs: 1, score: st.score, centers: st.perfects, jumps: st.jumps, catch: st.runCatch || 0, goals: st.goal && st.goal.done ? 1 : 0, coins: st.runCoins || 0, combo: st.maxCombo || 0, codex: st.runCodex || 0 });
        app.result = Object.assign(r, { coins: st.runCoins || 0, score: st.score, best: Math.max(st.best, st.score), newBest, t: 0, fx: [], rings: [], shown: 0, banner: null });
        if (st.quick) {   // v11 '重新开始' / countdown expiry: XP, coins, best already banked above → summary toast, new run immediately
          const R = app.result, msg = '+' + R.gain + ' XP · 蛙蛙币 +' + WW.fmtCoins(R.coins) + ' · 最高 ' + R.best + (R.lv1 > R.lv0 ? ' · 升到 Lv.' + R.lv1 : '');
          restart(); app.screen = 'play'; fb.pushToast(msg, R.newBest ? 'trophy' : 'star', 'info', { dur: WW.FEEDBACK.SUMMARY_TIME }); WW.Juice.start(st); WW.Audio.record && WW.Audio.record(); }
      }
      for (const e of st.events.splice(0)) { const A = WW.Audio; if (A[e]) A[e](); }
      render(st);
      if (app.screen === 'play') { if (!st.over && !st.revive) { fb.drawHUD(st, true); WW.Juice.chip(ctx, st); } ui.draw(st, dt); }
      else { ui.draw(st, app.screen === 'levels' ? 0 : dt); if (app.screen === 'start' && !app.shop && !WW.SocialUI.sharing) fb.drawHUD(st, false); }
      WW.Codex.drawReveal(ctx, imgs);
      WW.Intro.draw(ctx);
    } catch (err) { console.error(err); }
      pump();
    }
    let lastDraw = 0, queued = false;
    function pump() {
      if (queued) return; queued = true; lastDraw = Date.now();
      requestAnimationFrame(function (t) { queued = false; frame(t); });
      if (WW.MINIGAME) setTimeout(function () { if (queued && Date.now() - lastDraw > 200) { queued = false; frame(Date.now()); } }, 250);
    }
    pump();
    // test / tuning hooks
    if (params.has('nointro')) WW.Intro.skip();
    else WW.Intro.begin({ make: sd => WW.createState(sd), set: s2 => { st = s2; app.result = null; if (fb) fb.reset(); app.screen = 'play'; }, finish: () => { restart(); app.screen = 'start'; } });
    WW.debug = {
      get state() { return st; }, app, act, get ui() { return ui; }, get fb() { return fb; },
      holdMsForNext(offsetPx) { const F = st.frog, n = WW.nextPad(st), d = Math.hypot(n.x - F.x, n.y - F.y) + (offsetPx || 0);
        return 1000 * d / C.JUMP_PX_PER_S; },
      restart,
    };
    if (app.screen === 'play') WW.Juice.start(st);
    document.body.setAttribute('data-ready', '1');
  });
})();

