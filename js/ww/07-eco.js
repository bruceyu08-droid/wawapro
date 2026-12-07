// v10 蛙蛙币 economy — data + persistence only. Port: swap localStorage for wx.setStorageSync; server-side validation later.
WW.Eco = (function () {
  const E = () => WW.ECON; let d = { coins: 0, revives: 0, seen: {} };
  function load() { try { const j = JSON.parse(localStorage.getItem(E().STORE_KEY) || 'null'); if (j) d = Object.assign(d, j); } catch (e) {} }
  function save() { try { localStorage.setItem(E().STORE_KEY, JSON.stringify(d)); } catch (e) {} }
  load();
  if ((d.ver || 1) < E().COIN_VER) { d.coins = (d.coins || 0) * E().COIN_UNIT; d.ver = E().COIN_VER; save(); }   // v11: one-time ×100 migration
  return {
    get coins() { return d.coins; }, get revives() { return d.revives; },
    // coins for one successful landing
    landingCoins(center, combo, mul) { const e = E(); return (center && WW.Late && WW.Late.rainbowOn ? WW.WEATHER.RAINBOW_CENTER_MUL : 1) * (center ? e.COIN_CENTER + e.COMBO_BONUS * Math.floor(combo / e.COMBO_BONUS_EVERY) : e.COIN_LAND) * (mul || 1); },
    add(n) { d.coins += n; save(); },
    rainBoost(n) { const Lt = WW.Late; if (!(Lt && (Lt.rainOn || Lt.windOn)) || n <= 0) return n; const b = n * (Lt.rainOn ? WW.WEATHER.RAIN_COIN_MUL : WW.WEATHER.WIND_COIN_MUL); return Math.max(n + 1, Math.ceil(b / 10) * 10); },   // v15.18 不畏风雨 +20%, rounded up to 10, always ≥ +1
    canExchange() { return d.coins >= E().EXCHANGE_COINS && d.revives < E().REVIVE_MAX_HOLD; },
    exchange() { if (!this.canExchange()) return false; d.coins -= E().EXCHANGE_COINS; d.revives++; save(); return true; },
    useRevive() { if (d.revives <= 0) return false; d.revives--; save(); return true; },
    // first-time platform sightings (for '新载具' toasts)
    seen(kind) { return !!d.seen[kind]; }, markSeen(kind) { d.seen[kind] = 1; save(); },
    set(coins, revives) { if (coins != null) d.coins = Math.max(0, coins | 0); if (revives != null) d.revives = Math.max(0, Math.min(E().REVIVE_MAX_HOLD, revives | 0)); save(); },
    reset() { d = { coins: 0, revives: 0, seen: {}, ver: E().COIN_VER }; save(); },
  };
})();
// Haptics hook. WeChat: wx.vibrateShort({ type: 'light' | 'medium' | 'heavy' }) / wx.vibrateLong().
WW.Haptic = { tap(ms) { try { if (window.wx && wx.vibrateShort) wx.vibrateShort({ type: ms > 20 ? 'medium' : 'light' }); else if (navigator.vibrate) navigator.vibrate(ms || 12); } catch (e) {} } };
// v11 coin formatting: 12,300 below 10 万, then 12.3万 / 1.2亿
WW.fmtCoins = function (n) { n = Math.round(n); const a = Math.abs(n);
  if (a >= 1e8) return (n / 1e8).toFixed(a >= 1e9 ? 0 : 1).replace(/\.0$/, '') + '亿';
  if (a >= 1e5) return (n / 1e4).toFixed(a >= 1e6 ? 0 : 1).replace(/\.0$/, '') + '万';
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

