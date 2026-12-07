// v10 revive flow: after the splash → 5 s panel [使用复活币×1] [看广告复活] [重新开始]; v15.20: options are independent (ad 3 / share 1 per run, 复活币 unlimited while held).
// Revive = frog pops back onto its last platform with a splash-out; score kept, combo reset; difficulty untouched (path is index-based).
// WeChat integration point: replace fakeAd() with a rewarded video —
//   const ad = wx.createRewardedVideoAd({ adUnitId: 'adunit-xxxx' });
//   ad.onClose(res => { if (res && res.isEnded) WW.Revive.revive(st); else WW.Revive.cancelAd(st); });  ad.show().catch(() => ad.load().then(() => ad.show()));
WW.Revive = (function () {
  const E = () => WW.ECON;
  return {
    // called by logic.js when the splash has finished; returns true if the panel is shown instead of game over
    opts(st) { const o = []; if (WW.Eco.revives > 0) o.push('rv_coin'); if ((st.adRevives || 0) < E().AD_REVIVES_PER_RUN) o.push('rv_ad'); if ((st.shareRevives || 0) < WW.SOCIAL.SHARE_REVIVES_PER_RUN) o.push('rv_share'); return o; },
    offer(st) { if (!this.opts(st).length) return false; st.revive = { phase: 'panel', t: 0 }; WW.Audio.banner && WW.Audio.banner(); return true; },
    update(st, dt) { const R = st.revive; if (!R) return; R.t += dt;
      if (R.phase === 'panel' && R.t >= E().REVIVE_COUNTDOWN) this.decline(st); if (R.phase === 'share' && R.t > 5) this.cancelAd(st);
      if (R.phase === 'ad' && !R.real && R.t >= E().AD_SECONDS) this.revive(st); },
    act(st, a) { const R = st.revive; if (!R) return;
      if (a === 'rv_coin' && R.phase === 'panel' && WW.Eco.useRevive()) this.revive(st);
      else if (a === 'rv_ad' && R.phase === 'panel' && (st.adRevives || 0) < E().AD_REVIVES_PER_RUN) { R.viaAd = true; R.phase = 'ad'; R.t = 0;   // placeholder countdown, unless a real rewarded ad is configured
        if (WW.Platform.adsLive && WW.Platform.adsLive()) { R.real = 1; const self = this; WW.Platform.showRewardedAd().then(ok => { if (!(st.revive && st.revive.phase === 'ad')) return; if (ok) self.revive(st); else self.cancelAd(st); }); } }
      else if (a === 'rv_share' && R.phase === 'panel' && (st.shareRevives || 0) < WW.SOCIAL.SHARE_REVIVES_PER_RUN) { R.phase = 'share'; R.t = 0;
        WW.Platform.share({ title: '我掉水里了，快来救我！《给我哇哇跳》' }).then(ok => { if (st.revive && st.revive.phase === 'share') { if (ok) { st.shareRevives = (st.shareRevives || 0) + 1; WW.Social.onShared(); this.revive(st); } else this.cancelAd(st); } }); }
      else if (a === 'rv_skip' && R.phase === 'panel') this.decline(st); },
    cancelAd(st) { if (st.revive) { st.revive.phase = 'panel'; st.revive.t = 0; } },
    decline(st) { st.revive = null; st.over = true; st.overT = 0; st.quick = true; },   // v11: bank the run, then main.js restarts at once
    revive(st) {
      const F = st.frog, cur = WW.curPad(st); if (st.revive && st.revive.viaAd) st.adRevives = (st.adRevives || 0) + 1; st.revive = null; st.revivesUsed = (st.revivesUsed || 0) + 1; st.combo = 0;
      F.x = cur.x; F.y = cur.y; F.h = 0; F.rot = 0; F.sx = F.sy = 1; F.flip = WW.nextPad(st).x < F.x; F.mode = 'pop'; F.t = 0; st.splash = null;
      st.rings.push({ pad: cur, t: 0 }); cur.sinkV = 260;
      for (let i = 0; i < 10; i++) { const a = st.rng() * Math.PI * 2; st.drops.push({ x: cur.x + Math.cos(a) * cur.vr * 0.5, y: cur.y + Math.sin(a) * cur.wry * 0.5, z: 0, vx: Math.cos(a) * 90, vy: Math.sin(a) * 50, vz: 260 + st.rng() * 160, s: 4 + st.rng() * 3 }); }
      st.events.push('surface', 'revive'); (st.fbq || (st.fbq = [])).push({ type: 'revive' });
    },
    // drawing via ui.js kit (k): panel + countdown ring, or the fake ad screen
    draw(k, st) { const R = st.revive; if (!R) return; const C = WW.CONFIG, ctx = k.ctx;
      if (R.phase === 'ad') { ctx.save(); ctx.fillStyle = 'rgba(8,40,42,0.94)'; ctx.fillRect(0, 0, C.W, C.H); ctx.restore();
        if (R.real) { k.text('正在打开广告…', C.W / 2, 560, 44, '#ffffff'); k.text('看完即可复活，关掉则回到面板', C.W / 2, 630, 26, '#bfe3da', 'center', 1, 'normal'); return; }
      } else k.dim();
      if (R.phase === 'ad') { k.text('广告占位（测试）', C.W / 2, 560, 48, '#ffffff'); k.text('看完即可复活', C.W / 2, 630, 30, '#bfe3da', 'center', 1, 'normal');
        k.bar(175, 700, 400, 22, R.t / E().AD_SECONDS, '#7cbf4a'); k.text(Math.ceil(E().AD_SECONDS - R.t) + ' s', C.W / 2, 760, 30, '#ffffff');
        k.text('wx.createRewardedVideoAd 接入点', C.W / 2, 1180, 22, '#6f9e96', 'center', 1, 'normal'); return; }
      if (R.phase === 'share') { k.panel(145, 560, 460, 160, 36); k.text('正在打开分享…', C.W / 2, 640, 34, '#ffffff'); return; }
      k.panel(95, 330, 560, 740, 44);
      k.text(st.failText || '扑通！', C.W / 2, 385, Math.min(40, 40 * 500 / Math.max(1, (st.failText || '').length * 40)), '#ffffff'); k.text('要复活吗？', C.W / 2, 432, 26, '#d8efe9', 'center', 1, 'normal');
      const left = Math.max(0, E().REVIVE_COUNTDOWN - R.t), cx = C.W / 2, cy = 545, r = 92;
      ctx.save(); ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffd36b'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / E().REVIVE_COUNTDOWN); ctx.stroke(); ctx.restore();
      const im = k.imgs.revive_icon; if (im) ctx.drawImage(im, cx - 48, cy - 68, 96, 96);
      k.text(Math.ceil(left) + ' 秒', cx, cy + 52, 32, '#ffffff');
      const n = WW.Eco.revives, adL = E().AD_REVIVES_PER_RUN - (st.adRevives || 0), O = this.opts(st);   // v15.20: only available options, stacked; remaining counts in labels
      k.text('本局已复活 ' + (st.revivesUsed || 0) + ' 次', C.W / 2, 672, 26, '#bfe3da', 'center', 1, 'normal');
      const L = { rv_coin: ['使用复活币×1（剩 ' + n + '）', '#e48aa6', 32], rv_ad: ['看广告复活（剩 ' + adL + ' 次）', '#7cbf4a', 32], rv_share: ['分享给好友复活（1 次）', '#e0a93a', 32] };
      O.forEach((id, i) => k.button(L[id][0], 155, 705 + i * 90, 440, 80, id, L[id][1], L[id][2], true));
      k.button('重新开始', 255, 985, 240, 60, 'rv_skip', 'rgba(255,255,255,0.18)', 28);
    },
  };
})();

