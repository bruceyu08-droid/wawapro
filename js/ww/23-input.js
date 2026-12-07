// Pointer (mouse + touch) → queued logical events. In Cocos: node.on(TOUCH_START/TOUCH_END)
// Listens on the whole document so taps in the letterbox bars also count; blocks scrolling, pinch/double-tap zoom and callouts.
WW.Input = function (canvas, toLogical) {
  const q = []; let down = false, downId = null;
  function p(e) { const r = canvas.getBoundingClientRect(); return toLogical(e.clientX - r.left, e.clientY - r.top, r); }
  function press(e, id) { WW.Audio.unlock(); if (down) return; down = true; downId = id; q.push({ type: 'press', pos: p(e), ts: performance.now() }); }
  function release(e, id) { WW.Audio.unlock(); if (!down || (id != null && downId != null && id !== downId)) return; down = false; downId = null; q.push({ type: 'release', pos: p(e), ts: performance.now() }); }
  const opt = { passive: false };
  if (window.PointerEvent) {
    document.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); press(e, e.pointerId); }, opt);
    document.addEventListener('pointerup', e => release(e, e.pointerId), opt);
    document.addEventListener('pointercancel', e => release(e, e.pointerId), opt);
  } else {   // very old WebViews: touch + mouse fallback
    document.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; press(t, t.identifier); }, opt);
    document.addEventListener('touchend', e => { e.preventDefault(); const t = e.changedTouches[0]; release(t, t.identifier); }, opt);
    document.addEventListener('touchcancel', e => { const t = e.changedTouches[0]; release(t, t.identifier); }, opt);
    document.addEventListener('mousedown', e => press(e, 'm')); document.addEventListener('mouseup', e => release(e, 'm'));
  }
  // no scroll / rubber-band / pinch / double-tap zoom / long-press menu
  for (const ev of ['touchstart', 'touchmove', 'touchend']) document.addEventListener(ev, e => { if (e.cancelable) e.preventDefault(); }, opt);
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'contextmenu', 'selectstart']) document.addEventListener(ev, e => e.preventDefault(), opt);
  window.addEventListener('keydown', e => { if (e.code === 'Space' && !down && !e.repeat) { e.preventDefault(); down = true; q.push({ type: 'press', pos: null, ts: performance.now() }); } });
  window.addEventListener('keyup', e => { if (e.code === 'Space' && down) { down = false; q.push({ type: 'release', pos: null, ts: performance.now() }); } });
  return { drain() { return q.splice(0, q.length); } };
};

