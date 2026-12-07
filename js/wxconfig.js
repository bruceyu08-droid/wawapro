// Switches for the mini-game build. The web page does not load this file.
// The AppID is NOT here. Replace `wxYOURAPPID` in project.config.json — see the repo README.
module.exports = {
  features: {
    // wx.shareAppMessage + the top-right share menu. If the API is missing, the game keeps the web mock and does not throw.
    share: true,
    // Rewarded video. false: the revive panel uses the built-in placeholder countdown so DevTools can preview without an ad unit.
    // true: also fill rewardedAdUnitId. A failed load, a missing API, or closing early does not grant a revive.
    rewardedAd: false,
  },
  // 流量主 → 广告管理 → 激励式视频, looks like adunit-0123456789abcdef
  rewardedAdUnitId: '',
};
