function showError(err) {
  console.error(err && err.stack || err);
  try {
    var canvas = GameGlobal.canvas, ctx = canvas.getContext('2d');
    var lines = String(err && err.stack || err).split('\n').slice(0, 16);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#3a1d1d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i].slice(0, 70), 12, 16 + i * 22);
  } catch (e) {}
}

// One bundled module so `var document = GameGlobal.document` (and the other
// aliases) shadow the host globals. Separate requires saw WeChat's own document.
// Rebuild with: node minigame/tools/build-bundle.js
try {
  require('./js/adapter.js');
  var wwDoc = GameGlobal.wwDocument;
  var gameCanvas = wwDoc && wwDoc.getElementById('game');
  var loadingNode = wwDoc && wwDoc.getElementById('ld');
  if (!gameCanvas || typeof gameCanvas.getContext !== 'function') throw new Error('wwDocument.getElementById("game") did not return the main canvas');
  if (!loadingNode || typeof loadingNode.remove !== 'function') throw new Error('wwDocument.getElementById("ld") did not return the loading node');
  GameGlobal.WW.WXCFG = require('./js/wxconfig.js');
  require('./js/wxfiles.js');
  require('./js/ww-bundle.js');
} catch (err) {
  showError(err);
}
