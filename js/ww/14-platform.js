// v15 platform adapter. Web stays on the timed mocks. The mini-game (WW.WXCFG) calls wx and
// degrades when the API, the ad unit, or the share menu is missing — it must not throw.
WW.Platform = (function () {
  const later = (v, ms) => new Promise(r => setTimeout(() => r(v), ms || 500));
  const wxAPI = () => {
    if (typeof wx !== 'undefined' && wx && (wx.shareAppMessage || wx.createRewardedVideoAd || wx.getSystemInfoSync || wx.createCanvas)) return wx;
    if (typeof window !== 'undefined' && window.wx) return window.wx;
    return null;
  };
  const cfg = () => WW.WXCFG || {};
  let videoAd = null;
  const pending = { title: '来跳《给我哇哇跳》', imageUrl: '' };
  function install(wx_) {
    if (install.done || !wx_) return;
    install.done = true;
    try { wx_.showShareMenu({ withShareTicket: true, menus: ['shareAppMessage', 'shareTimeline'] }); } catch (e) {}
    try { wx_.onShareAppMessage(() => { const p = { title: pending.title }; if (pending.imageUrl) p.imageUrl = pending.imageUrl; return p; }); } catch (e) {}
    try { if (wx_.onShareTimeline) wx_.onShareTimeline(() => { const p = { title: pending.title }; if (pending.imageUrl) p.imageUrl = pending.imageUrl; return p; }); } catch (e) {}
  }
  function exportCanvas(cv) {
    if (!cv) return Promise.resolve('');
    if (typeof cv === 'string') return Promise.resolve(cv);
    try {
      if (typeof cv.toTempFilePathSync === 'function') {
        const r = cv.toTempFilePathSync({ destWidth: cv.width, destHeight: cv.height, fileType: 'png' });
        return Promise.resolve(typeof r === 'string' ? r : (r && r.tempFilePath) || '');
      }
    } catch (e) {}
    if (typeof cv.toTempFilePath === 'function') {
      return new Promise(resolve => {
        try {
          cv.toTempFilePath({ destWidth: cv.width, destHeight: cv.height, fileType: 'png', success: r => resolve((r && r.tempFilePath) || ''), fail: () => resolve('') });
        } catch (e) { resolve(''); }
      });
    }
    return Promise.resolve('');
  }
  function chain(p) { return (p && typeof p.then === 'function') ? p : Promise.resolve(p); }
  try { const w = wxAPI(); if (w && cfg().features && cfg().features.share !== false) install(w); } catch (e) {}
  return {
    get isWx() { return !!wxAPI(); },
    // Friend share is wx.shareAppMessage. Timeline is the menu callback (wx.onShareTimeline); shareTimeline() is used when the base lib has it.
    share(opts) {
      opts = opts || {};
      const c = cfg(), enabled = !c.features || c.features.share !== false, wx_ = wxAPI();
      if (!(enabled && wx_ && wx_.shareAppMessage)) return later(true, 600);   // web mock, or no share API: keep the flow alive
      return exportCanvas(opts.image).then(imageUrl => {
        try {
          install(wx_);
          pending.title = opts.title || pending.title; pending.imageUrl = imageUrl || '';
          const payload = { title: pending.title }; if (imageUrl) payload.imageUrl = imageUrl;
          if (opts.timeline && typeof wx_.shareTimeline === 'function') wx_.shareTimeline(payload);
          else wx_.shareAppMessage(payload);
          return true;
        } catch (e) { console.warn('share', e); return false; }   // call failed: no reward, no crash
      });
    },
    // open data domain is still the web mock. Real friend ranks need a sub-context (wx.getFriendCloudStorage).
    setBest(score) { const wx_ = wxAPI(); if (!(wx_ && wx_.setUserCloudStorage)) return; try { wx_.setUserCloudStorage({ KVDataList: [{ key: 'best', value: String(score) }] }); } catch (e) {} },
    getFriendRanks(tab) { return WW.Social.mockRanks(tab); },
    percentile(coins) { const k = 1e5 / Math.LN2; return Math.max(5, Math.min(99, Math.round(100 * (1 - Math.exp(-Math.max(0, coins) / k))))); },
    // True only when js/wxconfig.js turns the ad on AND a unit id is set AND the runtime has the API.
    adsLive() { const c = cfg(), wx_ = wxAPI(); return !!(c.features && c.features.rewardedAd && c.rewardedAdUnitId && wx_ && wx_.createRewardedVideoAd); },
    showRewardedAd() {
      const c = cfg(), wx_ = wxAPI();
      if (!(c.features && c.features.rewardedAd && c.rewardedAdUnitId && wx_ && wx_.createRewardedVideoAd)) return Promise.resolve(false);
      return new Promise(resolve => {
        let done = false; const finish = ok => { if (done) return; done = true; clearTimeout(timer); resolve(!!ok); };
        const timer = setTimeout(() => finish(false), 45000);
        try {
          if (!videoAd) { videoAd = wx_.createRewardedVideoAd({ adUnitId: c.rewardedAdUnitId }); videoAd.onError(err => console.warn('rewarded ad', err)); }
          const onClose = res => { try { if (videoAd.offClose) videoAd.offClose(onClose); } catch (e) {} finish(!res || res.isEnded !== false); };
          videoAd.onClose(onClose);
          const failed = () => { try { if (videoAd.offClose) videoAd.offClose(onClose); } catch (e) {} finish(false); };
          chain(videoAd.show()).then(() => {}, () => chain(videoAd.load()).then(() => chain(videoAd.show()))).then(() => {}, failed);
        } catch (e) { finish(false); }
      });
    },
  };
})();
