// v15.13 recorded CC0 SFX (inlined, WW.SFX_DATA) + lazy-loaded BGM/ambience files; procedural synth stays as fallback.
WW.Audio = (function () {
  let ctx = null, chargeOsc = null, chargeGain = null, master = null, sfxBus = null, musBus = null, muted = false, coinStep = 0, coinLast = 0, voices = 0, unlocked = false;
  let sfxOn = true, musOn = true;   // no in-game switches; the phone volume is the control, so a saved "off" must not stick
  const MAX_VOICES = 24, MUSIC_VOL = 0.13, SFX_VOL = 0.9, FILE_MUSIC_VOL = 0.55;
  const BUF = {}, AUDIO_DIRS = ['assets/audio/', '../assets/audio/'];   // index.html sits next to assets/audio; proto/ dev page one level down
  let fileMusic = null, innerBgm = null, duckT = 0;
  // v14.1 mobile-robust: context made inside a gesture, resumed on EVERY touch (iOS 'interrupted', WeChat webview, tab switch),
  // silent buffer unlock, all sound through master → sfx / music buses, voice cap.
  function make() { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
      sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? SFX_VOL : 0; sfxBus.connect(master); musBus = ctx.createGain(); musBus.gain.value = musOn ? MUSIC_VOL : 0; musBus.connect(master); decodeSfx(); } catch (e) { ctx = null; } }
  function decodeSfx() { const D = WW.SFX_DATA || {}; for (const k in D) { try { const bin = atob(D[k]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const pr = ctx.decodeAudioData(u.buffer, b => { BUF[k] = b; }, () => {}); pr && pr.catch && pr.catch(() => {}); } catch (e) {} } }
  // play a recorded clip; returns false (→ caller falls back to synth) if it is not decoded yet
  function play(k, vol, rate, delay) { const c = ac(), b = BUF[k]; if (!c || !b) return false; if (!sfxOn) return true; if (voices >= MAX_VOICES) return true;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate || 1; g.gain.value = vol == null ? 1 : vol; s.connect(g).connect(out()); voice(s); s.start(c.currentTime + (delay || 0));
    duck(); return true; }
  function duck() { if (!musBus || !musOn || !fileMusic) return; const t = ctx.currentTime; if (t < duckT) return; duckT = t + 0.25;   // music dips under SFX, eases back
    musBus.gain.cancelScheduledValues(t); musBus.gain.setTargetAtTime(FILE_MUSIC_VOL * 0.6, t, 0.03); musBus.gain.setTargetAtTime(FILE_MUSIC_VOL, t + 0.3, 0.25); }
  // BGM fetched lazily (after load / first tap) and looped. Pond ambience (cricket / cicada bed) is not played. On failure the synth loop keeps playing.
  let fetching = false; const raw = {};
  function fetchOne(name) { const MD = WW.MUSIC_DATA && WW.MUSIC_DATA[name]; if (MD) { try { const bin = atob(MD), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k); return Promise.resolve(u.buffer); } catch (e) {} }   // offline build: inlined music
    let i = 0; const next = () => i >= AUDIO_DIRS.length ? Promise.reject() : fetch(AUDIO_DIRS[i++] + name).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).catch(next); return next(); }
  function prefetch() { if (fetching) return; fetching = true; ['bgm_feel_good_island.mp3'].forEach(n => fetchOne(n).then(a => { raw[n] = a; startFiles(); }, () => {})); }
  function bgmVolume() { return (!musOn || muted) ? 0 : FILE_MUSIC_VOL; }
  function applyBgmVolume() {
    const v = bgmVolume();
    if (innerBgm) { try { innerBgm.volume = v; } catch (e) {} }
    if (!(musBus && ctx)) return;
    if (fileMusic && fileMusic !== 'decoding' && fileMusic !== innerBgm) musBus.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
    else musBus.gain.setTargetAtTime((!musOn || muted || innerBgm) ? 0 : MUSIC_VOL, ctx.currentTime, 0.05);
  }
  // WeChat mini game can start BGM with no tap. The web AudioContext still waits for a gesture.
  function startInnerBgm() {
    if (innerBgm || !musOn || muted) return false;
    if (typeof wx === 'undefined' || !wx.createInnerAudioContext) return false;
    try {
      const a = wx.createInnerAudioContext();
      a.src = 'assets/audio/bgm_feel_good_island.mp3';
      a.loop = true; a.autoplay = true; a.volume = bgmVolume();
      a.onError(() => { if (fileMusic === a) fileMusic = null; if (innerBgm === a) innerBgm = null; wake(); });
      a.play();
      innerBgm = a; fileMusic = a;
      return true;
    } catch (e) { return false; }
  }
  function kick() { prefetch(); if (musOn && !muted) startInnerBgm(); wake(); }
  setTimeout(kick, 0);   // opener should already be playing when the first frame shows
  function dec(n) { return new Promise((res, rej) => { const a = raw[n]; if (!a) return rej(); raw[n] = null; try { const p = ctx.decodeAudioData(a, res, rej); p && p.catch && p.catch(rej); } catch (e) { rej(e); } }); }
  function startFiles() { if (!ctx) return; const M = 'bgm_feel_good_island.mp3';
    if (raw[M] && !fileMusic) { fileMusic = 'decoding'; dec(M).then(b => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(musBus); s.start(); fileMusic = s;
        musBus.gain.setTargetAtTime(musOn ? FILE_MUSIC_VOL : 0, ctx.currentTime, 0.8); }, () => { fileMusic = null; }); } }
  function wake() { if (!ctx) make(); if (!ctx) return null;
    if (ctx.state !== 'running') { try { const r = ctx.resume(); r && r.catch && r.catch(() => {}); } catch (e) {} }
    if (!unlocked || ctx.state !== 'running') { try { const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); unlocked = true; } catch (e) {} }
    prefetch(); startFiles(); Music.ensure(); return ctx; }
  function ac() { if (!ctx) return null; if (ctx.state !== 'running') { try { ctx.resume().catch(() => {}); } catch (e) {} } return ctx; }   // play-time: resume if needed (no context before a gesture)
  ['touchstart', 'touchend', 'pointerdown', 'mousedown', 'keydown'].forEach(ev => window.addEventListener(ev, wake, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { try { ctx.suspend(); } catch (e) {} } else wake(); });
  const out = () => sfxBus || ctx.destination;
  const voice = node => { voices++; node.onended = () => { voices--; }; };
  function beep(f0, f1, dur, type, vol) {
    const c = ac(); if (!c || voices >= MAX_VOICES || !sfxOn) return; const t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(out()); voice(o); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, type, f0, f1) {
    const c = ac(); if (!c || voices >= MAX_VOICES || !sfxOn) return; const n = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = n; f.type = type || 'lowpass'; f.frequency.setValueAtTime(f0 || 1200, c.currentTime); if (f1) f.frequency.exponentialRampToValueAtTime(f1, c.currentTime + dur); g.gain.value = vol || 0.3;
    s.connect(f).connect(g).connect(out()); voice(s); s.start();
  }
  // v14.1 background music: original procedural loop, 100 BPM, C-major pentatonic, 16 bars (A A' B A''), pluck melody + soft bass + light shaker.
  const Music = (function () {
    const BPM = 100, STEP = 60 / BPM / 2, BARS = 16, PENT = [0, 2, 4, 7, 9], CH = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]];   // C Am F G
    let timer = null, next = 0, step = 0, mel = null;
    function rng(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
    function phrase(seed, end) { const r = rng(seed), out = []; let deg = 7;   // 4 bars × 8 eighths, scale degrees over 2 octaves, gentle steps
      for (let i = 0; i < 32; i++) { const beat = i % 2 === 0; if (!beat && r() < 0.45) { out.push(null); continue; }
        deg = Math.max(3, Math.min(12, deg + [-2, -1, -1, 0, 1, 1, 2][Math.floor(r() * 7)])); if (i % 8 === 0) deg = Math.max(5, deg);   // bar starts: mid register
        out.push(i >= 28 ? (i === 28 ? end : null) : deg); } return out; }
    function build() { const A = phrase(11, 7), A2 = phrase(11, 7).map((d, i) => i >= 16 ? phrase(23, 5)[i] : d), B = phrase(37, 9), A3 = phrase(11, 5).map((d, i) => i >= 24 ? phrase(41, 5)[i] : d);
      mel = A.concat(A2, B, A3); }
    const hz = (semi) => 261.63 * Math.pow(2, semi / 12);
    const degSemi = d => 12 * Math.floor(d / 5) + PENT[d % 5] - 12;
    function note(f, t, dur, type, vol, bus) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05); }
    function tick() { if (fileMusic && fileMusic !== 'decoding') { if (timer) { clearInterval(timer); timer = null; } return; }   // recorded BGM took over
      if (!ctx || ctx.state !== 'running' || !musOn) { next = 0; return; } if (!next || next < ctx.currentTime) next = ctx.currentTime + 0.05;
      while (next < ctx.currentTime + 0.25) { const s = step % (BARS * 8), bar = Math.floor(s / 8), ch = CH[bar % 4], d = mel[s], t = next;
        if (d != null) { const f = hz(degSemi(d)); note(f, t, STEP * 1.8, 'triangle', 0.32, musBus); note(f * 2, t, STEP * 0.8, 'sine', 0.06, musBus); }
        if (s % 8 === 0 || s % 8 === 4) note(hz(ch[0] - 24), t, STEP * 3.2, 'sine', 0.42, musBus);   // bass on 1 and 3
        if (s % 8 === 2 || s % 8 === 6) ch.forEach(c => note(hz(c), t, STEP * 1.2, 'sine', 0.05, musBus));   // soft off-beat chord
        next += STEP; step++; } }
    return { ensure() { if (fileMusic && fileMusic !== 'decoding') return; if (!mel) build(); if (!timer) timer = setInterval(tick, 60); } };
  })();
  return {
    unlock: wake, kick,
    chargeStart() { const c = ac(); if (!c || !sfxOn) return; this.chargeStop(); const t = c.currentTime;
      chargeOsc = c.createOscillator(); chargeGain = c.createGain(); chargeOsc.type = 'sine';   // v15.13 soft rising hum (sine, gentle fade-in)
      chargeOsc.frequency.setValueAtTime(262, t); chargeOsc.frequency.exponentialRampToValueAtTime(523, t + WW.CONFIG.CHARGE_MAX_TIME);
      chargeGain.gain.setValueAtTime(0.0001, t); chargeGain.gain.exponentialRampToValueAtTime(0.045, t + 0.15); chargeOsc.connect(chargeGain).connect(out()); chargeOsc.start(t); },
    chargeStop() { if (chargeOsc) { try { chargeOsc.stop(); } catch (e) {} chargeOsc = null; } },
    jump() { play('jump', 0.7) || beep(500, 900, 0.12, 'sine', 0.06); },
    land() { play('land', 0.75, 0.9 + Math.random() * 0.15) || beep(180, 80, 0.12, 'sine', 0.3); },
    perfect() { play('perfect', 0.8) || beep(880, 1320, 0.15, 'sine', 0.15); },
    surface() { play('surface', 0.6) || noise(0.18, 0.12); },
    splash() { if (play('plop', 0.9)) { play('croak', 0.85, 0.85, 0.22); return; } noise(0.5, 0.35); beep(300, 60, 0.4, 'sine', 0.15); },   // cute plop + comic croak
    bigSplash() { play('bigsplash', 0.8) || this.splash(); },
    turn() { play('tap', 0.6) || beep(400, 520, 0.05, 'sine', 0.06); },
    // v10 placeholder chimes (swap for real clips in Cocos: cc.AudioSource / wx.createInnerAudioContext)
    get muted() { return muted; },
    toggleMute() { muted = !muted; try { localStorage.setItem('ww_mute', muted ? '1' : '0'); } catch (e) {} wake(); if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.02); applyBgmVolume(); return muted; },
    get sfxOn() { return sfxOn; }, get musicOn() { return musOn; },
    toggleSfx() { sfxOn = !sfxOn; try { localStorage.setItem('ww_sfx', sfxOn ? '1' : '0'); } catch (e) {} wake(); if (sfxBus) sfxBus.gain.setTargetAtTime(sfxOn ? SFX_VOL : 0, ctx.currentTime, 0.02); if (!sfxOn) this.chargeStop(); },
    toggleMusic() { musOn = !musOn; try { localStorage.setItem('ww_music', musOn ? '1' : '0'); } catch (e) {} if (musOn) kick(); applyBgmVolume(); },
    get state() { return ctx ? ctx.state : 'none'; }, get voices() { return voices; },
    // v11 reward sounds (gentle): coin ding rising a semitone-ish per coin within a burst
    coin() { const c = ac(); if (!c || !sfxOn) return; const now = c.currentTime; coinStep = now - coinLast < 0.3 ? Math.min(coinStep + 1, 12) : 0; coinLast = now;
      if (play('coin', 0.55, Math.pow(2, coinStep / 12))) return;
      const f = 1175 * Math.pow(2, coinStep * 1.5 / 12); beep(f, f * 1.02, 0.09, 'sine', 0.06); beep(f * 2, f * 2, 0.05, 'triangle', 0.02); },
    double() { if (play('reward', 0.8)) return;  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, f, i === 3 ? 0.35 : 0.13, 'triangle', 0.09), i * 85));
      for (let i = 0; i < 7; i++) setTimeout(() => noise(0.06, 0.05, 'highpass', 4000 + Math.random() * 3000), 120 + i * 55 + Math.random() * 30); },
    whoosh() { if (play('slam', 0.8)) return;  noise(0.45, 0.10, 'bandpass', 300, 2400); beep(220, 440, 0.4, 'sine', 0.04); },
    combo(n) { if (play('combo', 0.75, Math.pow(2, Math.min(n - 1, 12) * 2 / 12))) return;  const b = 523 * Math.pow(2, Math.min(n - 1, 12) * 2 / 12); beep(b, b * 1.01, 0.12, 'sine', 0.09); setTimeout(() => beep(b * 1.5, b * 1.51, 0.16, 'sine', 0.07), 70); },
    levelup() { if (play('levelup', 0.85)) return;  [659, 784, 988, 1319, 1568].forEach((f, i) => setTimeout(() => beep(f, f * 1.01, i === 4 ? 0.45 : 0.18, 'triangle', 0.08), i * 95)); },
    banner() { if (play('perfect', 0.35, 1.5)) return;  beep(880, 990, 0.09, 'sine', 0.04); },
    record() { if (play('record', 0.8)) return;  [784, 988, 1175].forEach((f, i) => setTimeout(() => beep(f, f, 0.18, 'square', 0.05), i * 80)); },
    catch() { play('catch', 0.7) || this.coin(); }, codex() { play('codex', 0.8) || this.record(); }, buy() { play('buy', 0.8) || this.record(); }, reward() { play('reward', 0.8) || this.record(); },
    // v15.16 rain bed: looped filtered noise (soft hiss + low patter), gain follows the weather level; distant thunder = low filtered rumble
    // v15.17 soft light-rain bed: brown-ish noise, lowpass 1.4 kHz + gentle highshelf cut, slow swell LFO, sparse soft droplet ticks; gain ≈ 1/3 of v15.16
    rainLevel(v) { const c = ctx; if (!c) return; if (!this._rain) { if (v < 0.02) return; const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let b = 0;
        for (let i = 0; i < d.length; i++) { b = 0.985 * b + 0.015 * (Math.random() * 2 - 1); d[i] = b * 4; }
        const L = 2000; for (let i = 0; i < L; i++) { const k = i / L; d[i] = d[i] * k + d[d.length - L + i] * (1 - k); }   // seamless loop
        const s = c.createBufferSource(), f = c.createBiquadFilter(), sh = c.createBiquadFilter(), sw = c.createGain(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
        s.buffer = n; s.loop = true; f.type = 'lowpass'; f.frequency.value = 1400; f.Q.value = 0.5; sh.type = 'highshelf'; sh.frequency.value = 900; sh.gain.value = -8;
        sw.gain.value = 0.75; lfo.frequency.value = 0.09; lg.gain.value = 0.25; lfo.connect(lg).connect(sw.gain); lfo.start();   // slow swells (0.5–1.0)
        g.gain.value = 0; s.connect(f).connect(sh).connect(sw).connect(g).connect(musBus || c.destination); s.start(); this._rain = g; }
      const lv = sfxOn ? Math.min(1, v) * 0.3 : 0; this._rain.gain.setTargetAtTime(lv, c.currentTime, 1.2); this._rainLv = lv;
      if (lv > 0.05 && Math.random() < 0.02) { const t = c.currentTime, o = c.createOscillator(), gg = c.createGain(), fq = 1800 + Math.random() * 1400;   // sparse soft droplet tick
        o.type = 'sine'; o.frequency.setValueAtTime(fq, t); o.frequency.exponentialRampToValueAtTime(fq * 0.6, t + 0.05); gg.gain.setValueAtTime(0.012 * lv / 0.3, t); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
        o.connect(gg).connect(musBus || c.destination); o.start(t); o.stop(t + 0.08); } },
    thunder() { const c = ac(); if (!c || !sfxOn) return; const dur = 3.2, n = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = n.getChannelData(0); let b = 0;
      for (let i = 0; i < d.length; i++) { const q = i / d.length; b = 0.996 * b + 0.004 * (Math.random() * 2 - 1); d[i] = b * 12 * Math.min(1, q * 4) * Math.pow(1 - q, 2); }
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = n; f.type = 'lowpass'; f.frequency.value = 110; g.gain.value = 0.12; s.connect(f).connect(g).connect(out()); s.start(); },
    revive() { if (play('revive', 0.8)) return;  beep(300, 900, 0.35, 'sine', 0.15); },
  };
})();

