// v13 meta systems — data + persistence only: daily tasks (3/day), 7-day check-in, skin ownership (coins / check-in / limited).
// Port: localStorage → wx.setStorageSync; "today" should come from server time in production (local clock is spoofable).
WW.Meta = (function () {
  const M = () => WW.META;
  let d = { tasks: null, ci: { n: 0, last: null }, owned: {}, seenSkins: {} };
  const q = new URLSearchParams(location.search), OFF = +(q.get('day') || 0);   // debug: ?day=N shifts "today" by N days
  function load() { try { const j = JSON.parse(localStorage.getItem(M().STORE_KEY) || 'null'); if (j) d = Object.assign(d, j); } catch (e) {} }
  function save() { try { localStorage.setItem(M().STORE_KEY, JSON.stringify(d)); } catch (e) {} }
  function today() { const t = new Date(Date.now() + OFF * 864e5); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
  function hash(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
  function tasks() { const t = today(); if (!d.tasks || d.tasks.date !== t) {   // deterministic daily pick
      const pool = M().TASKS.map(x => x.id), ids = []; let h = hash(t); while (ids.length < M().TASKS_PER_DAY) { const i = h % pool.length; ids.push(pool.splice(i, 1)[0]); h = hash(h + 'x'); }
      d.tasks = { date: t, ids, prog: {}, claimed: {} }; save(); }
    return d.tasks.ids.map(id => { const T = M().TASKS.find(x => x.id === id), p = Math.min(T.n, d.tasks.prog[id] || 0); return Object.assign({ prog: p, done: p >= T.n, claimed: !!d.tasks.claimed[id] }, T); }); }
  function skinDef(id) { return WW.UNLOCKS.skins.find(s => s.id === id); }
  load();
  return {
    today,
    tasks,
    recordRun(r) { tasks(); const P = d.tasks.prog; for (const T of M().TASKS) { if (!d.tasks.ids.includes(T.id)) continue; const v = r[T.stat] || 0; P[T.id] = T.max ? Math.max(P[T.id] || 0, v) : (P[T.id] || 0) + v; } save();
      return tasks().filter(t => t.done && !t.claimed).length; },
    claimTask(id) { const t = tasks().find(t => t.id === id); if (!t || !t.done || t.claimed) return null; d.tasks.claimed[id] = 1; save(); WW.Eco.add(t.coins); WW.Prog.addXP(t.xp); return t; },
    // check-in: cumulative 7-day cycle, one claim per calendar day
    get checkin() { return { n: d.ci.n % 7, can: d.ci.last !== today(), cycle: Math.floor(d.ci.n / 7) }; },
    doCheckin() { if (d.ci.last === today()) return null; const day = d.ci.n % 7, coins = M().CHECKIN[day]; let skin = null, extra = 0;
      d.ci.n++; d.ci.last = today(); WW.Eco.add(coins);
      if (day === 6) { if (!d.owned[M().CHECKIN_SKIN]) { d.owned[M().CHECKIN_SKIN] = 1; skin = M().CHECKIN_SKIN; } else { extra = M().CHECKIN_SKIN_DUP; WW.Eco.add(extra); } }
      save(); return { day: day + 1, coins: coins + extra, skin }; },
    // skins
    owns(s) { if (typeof s === 'string') s = skinDef(s); if (!s) return false; return s.by ? !!d.owned[s.id] : WW.Prog.level() >= s.lv; },
    skinState(s) {   // 'owned' | 'buy' (affordable) | 'poor' | 'locked' | 'ended'
      if (this.owns(s)) return 'owned'; if (s.by === 'limited' && today() > s.until) return 'ended';
      if (s.by === 'coins' || s.by === 'limited') return WW.Eco.coins >= s.cost ? 'buy' : 'poor'; return 'locked'; },
    buySkin(id) { const s = skinDef(id); if (!s || this.skinState(s) !== 'buy') return false; WW.Eco.add(-s.cost); d.owned[id] = 1; d.seenSkins[id] = 1; save(); return true; },
    markSkinsSeen() { for (const s of WW.UNLOCKS.skins) if (this.owns(s)) d.seenSkins[s.id] = 1; save(); },
    dots() { return { tasks: tasks().some(t => t.done && !t.claimed), checkin: d.ci.last !== today(),
      skins: WW.UNLOCKS.skins.some(s => { const k = this.skinState(s); return k === 'buy' || (k === 'owned' && s.by && !d.seenSkins[s.id]); }) }; },
    reset() { d = { tasks: null, ci: { n: 0, last: null }, owned: {}, seenSkins: {}, codex: { got: {}, fresh: {} } }; save(); },
    get raw() { return d; }, save,
    bump(stat, n) { tasks(); for (const T of M().TASKS) if (T.stat === stat && d.tasks.ids.includes(T.id)) d.tasks.prog[T.id] = (d.tasks.prog[T.id] || 0) + n; save(); },
  };
})();

