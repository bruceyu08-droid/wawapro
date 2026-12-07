// v15 social data (mock): leaderboards, messages, likes, share rewards. Persisted in WW.Meta.raw.social.
WW.Social = (function () {
  const S = () => WW.SOCIAL, d = () => { const m = WW.Meta.raw; m.social = m.social || { read: {}, liked: {}, replied: {}, shareDay: null, extra: [] }; return m.social; };
  function rng(seed) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
  function week() { const n = new Date(), s = new Date(n); s.setHours(0, 0, 0, 0); s.setDate(s.getDate() + ((8 - s.getDay()) % 7 || 7)); return s - n; }   // ms to next Monday 0:00
  function title(lv) { return (WW.LEVELS.find(l => l[0] === lv) || WW.LEVELS[0])[2]; }
  function players(tab) { const N = S().NAMES, r = rng(tab === 'friends' ? 11 : tab === 'group' ? 23 : 37 + Math.floor((Date.now() - week()) / 6048e5));
    const n = tab === 'friends' ? 12 : tab === 'group' ? 15 : 20, top = tab === 'world' ? 900 : 260, out = [];
    for (let i = 0; i < n; i++) { const lv = 2 + Math.floor(r() * 27), sc = Math.round(top * Math.pow(r(), 1.6)) + 5; out.push({ id: tab + i, name: N[(i * 7 + (tab === 'world' ? 3 : tab === 'group' ? 5 : 0)) % N.length], lv, title: title(lv), best: sc, hue: Math.floor(r() * 360) }); }
    return out; }
  const best = () => +(localStorage.getItem('ww_best') || 0);
  return {
    mockRanks(tab) { const L = players(tab); const me = { id: 'me', me: true, name: '我', lv: WW.Prog.level(), title: title(WW.Prog.level()), best: best(), hue: 95 }; L.push(me);
      L.sort((a, b) => b.best - a.best); L.forEach((p, i) => p.rank = i + 1); return L; },
    weekLeft() { const ms = week(), dd = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 36e5); return dd + ' 天 ' + hh + ' 小时'; },
    resultLine(score) { const L = this.mockRanks('friends'), me = L.find(p => p.me), beaten = L.filter(p => !p.me && p.best < score).sort((a, b) => b.best - a.best)[0];
      return (beaten ? '超越了好友 ' + beaten.name + '，' : '') + '好友排名第 ' + me.rank; },
    like(id, name) { const D = d(); if (D.liked[id]) return false; D.liked[id] = 1; WW.Meta.save(); return true; }, liked: id => !!d().liked[id],
    messages() { const N = S().NAMES, b = best(), D = d(); const base = [
        { id: 'm1', type: 'beat', from: N[2], text: N[2] + ' 超越了你的最高分！（' + (b + 3) + ' 分）' },
        { id: 'm2', type: 'like', from: N[5], text: N[5] + ' 给你点了赞 👍' },
        { id: 'm3', type: 'sys', text: '新皮肤「星夜」限时上架，11/30 截止' },
        { id: 'm4', type: 'like', from: N[9], text: N[9] + ' 给你点了赞 👍' },
        { id: 'm5', type: 'sys', text: '池塘图鉴上线！集齐全部送「图鉴大师」皮肤' },
        { id: 'm6', type: 'beat', from: N[11], text: N[11] + ' 跳了 ' + (b + 12) + ' 分，来比一比？' } ];
      return D.extra.concat(base).map(m => Object.assign({ read: !!D.read[m.id], replied: D.replied[m.id] }, m)); },
    get unread() { return this.messages().filter(m => !m.read).length; },
    markRead() { const D = d(); for (const m of this.messages()) D.read[m.id] = 1; WW.Meta.save(); },
    reply(id, txt) { const D = d(); if (D.replied[id]) return false; D.replied[id] = txt; WW.Meta.save(); return true; },
    // share: first share of the day → +SHARE_REWARD, daily task stat 'share'
    onShared() { const D = d(), t = WW.Meta.today(); WW.Meta.bump && WW.Meta.bump('share', 1); if (D.shareDay === t) return 0; D.shareDay = t; WW.Meta.save(); WW.Eco.add(S().SHARE_REWARD); return S().SHARE_REWARD; },
  };
})();

