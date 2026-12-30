/* Sound: music and effects for the gift. Never throws, never logs. See tools/make_audio.py for how the files are made.
   Sound.start()        from a tap: creates or resumes audio, starts loading
   Sound.mood(name)     'nineteen' | 'turn' | 'twenty' | 'letter', crossfades; null fades the music out
   Sound.play(name)     one effect; also works from a tap without start()
   Sound.mute(bool), Sound.muted   remembered between visits */
(function () {
  'use strict';
  var me = document.currentScript && document.currentScript.src;
  var BASE = new URL('.', me || new URL('audio/', document.baseURI)).href;

  // loop length in seconds (written by make_audio.py). Files carry 0.5 s of loop on both sides,
  // so looping from the middle of that roll is seamless whatever padding the decoder leaves.
  var LOOP = { nineteen: 83.478254, turn: 15.652177, twenty: 50.086961, letter: 55.652177 };
  var IN = 0.25, FIRST = 0.5;
  var FX = ['tap', 'whoosh', 'pop', 'count', 'drum', 'reveal', 'oops', 'shutter', 'heart', 'unlock', 'confetti', 'tick', 'done', 'scratch', 'riser', 'boom', 'claps', 'drip', 'fall', 'nope'];
  var DUCK = { drum: 1.5, reveal: 1.6, unlock: 1.5, confetti: .5, claps: 1.4, fall: 1, nope: .6, scratch: .5 };   // seconds the music steps back
  var MUSIC = 0.5, EFFECTS = 0.85, FADE = 1.5, KEY = 'twenty.muted';

  var ctx, master, musicBus, duckBus, fxBus, tone;
  var started = false, wanted = null, voice = null, fading = [], everPlayed = false;
  var buffers = {}, loading = {};
  var muted = false;
  // The gift's own music: cut from one song, stored encrypted, playable only once the gift is unlocked.
  var hold = !!(globalThis.PUBLIC && PUBLIC.music), CUT = null, cutKey = null, sealed = {};
  function seal(name) { return sealed[name] || (sealed[name] = fetch(BASE + 'music/' + name + '.bin').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(function () { delete sealed[name]; throw 0; })); }
  function custom(cuts, key) {
    if (!cuts || !key) { hold = false; shift(); return; }
    crypto.subtle.importKey('raw', Uint8Array.from(atob(key), function (c) { return c.charCodeAt(0); }), 'AES-GCM', false, ['decrypt'])
      .then(function (k) { cutKey = k; CUT = cuts; }, nop).then(function () { hold = false; shift(); if (started) rest4(); });
  }
  function rest4() { ['nineteen', 'turn', 'twenty', 'letter'].reduce(function (p, n) { return p.then(function () { return load(n); }); }, Promise.resolve()).catch(nop); }
  try { muted = localStorage.getItem(KEY) === '1'; } catch (e) {}

  function quiet(fn) { return function () { try { return fn.apply(null, arguments); } catch (e) {} }; }
  function nop() {}

  function session(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) {} }

  function ensure() {
    if (ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    // before any tap a browser would only refuse, and complain in the console
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = MUSIC;
    duckBus = ctx.createGain(); tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 20000; tone.Q.value = .5; musicBus.connect(tone); tone.connect(duckBus); duckBus.connect(master);
    fxBus = ctx.createGain(); fxBus.gain.value = EFFECTS; fxBus.connect(master);
    var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(master); s.start(0);  // unlocks older iOS
    return true;
  }

  function wake() {
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed' || document.hidden) return;
    var p = ctx.resume(); if (p && p.catch) p.catch(nop);
  }
  function rest() {
    if (!ctx || ctx.state !== 'running') return;
    var p = ctx.suspend(); if (p && p.catch) p.catch(nop);
  }

  function load(name) {
    if (buffers[name]) return Promise.resolve(buffers[name]);
    if (loading[name]) return loading[name];
    var cut = LOOP[name] && CUT && CUT[name];
    return (loading[name] = (cut ? seal(name).then(function (b) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, cutKey, b.slice(12)); }) : fetch(BASE + name + '.mp3').then(function (r) {
      if (!r.ok) throw 0;
      return r.arrayBuffer();
    })).then(function (data) {
      return new Promise(function (ok, no) { var p = ctx.decodeAudioData(data, ok, no); if (p && p.catch) p.catch(no); });
    }).then(function (buf) {
      var lead = 0;
      if (!LOOP[name]) {                       // skip encoder silence so taps answer at once
        var d = buf.getChannelData(0), i = 0, top = Math.min(d.length, buf.sampleRate * 0.12);
        while (i < top && Math.abs(d[i]) < 0.002) i++;
        lead = i < top ? Math.max(0, i / buf.sampleRate - 0.002) : 0;
      }
      return (buffers[name] = { buf: buf, lead: lead });
    }).catch(function () { delete loading[name]; if (cut) { delete CUT[name]; return load(name); } return null; }));
  }

  // equal-power fades, tracked here so an interrupted fade carries on from where it is
  function level(v) {
    var u = Math.min(1, Math.max(0, (ctx.currentTime - v.t0) / v.dur));
    return Math.sin((v.a + (v.b - v.a) * u) * Math.PI / 2);
  }
  function fade(v, to, dur) {
    var a = Math.asin(Math.min(1, level(v))) / (Math.PI / 2), now = ctx.currentTime, n = 65, curve = new Float32Array(n);
    for (var i = 0; i < n; i++) curve[i] = Math.sin((a + (to - a) * i / (n - 1)) * Math.PI / 2);
    v.a = a; v.b = to; v.t0 = now; v.dur = dur;
    try { v.gain.gain.cancelScheduledValues(0); v.gain.gain.setValueCurveAtTime(curve, now, dur); }
    catch (e) { v.gain.gain.cancelScheduledValues(0); v.gain.gain.setTargetAtTime(Math.sin(to * Math.PI / 2), now, dur / 3); }
  }
  function sweep() {                            // drop voices that have finished fading (audio clock, so a hidden tab is safe)
    fading = fading.filter(function (v) {
      if (ctx.currentTime < v.t0 + v.dur + 0.1) return true;
      try { v.src.stop(); v.src.disconnect(); v.gain.disconnect(); } catch (e) {}
      return false;
    });
    if (fading.length) setTimeout(quiet(sweep), 600);
  }

  function shift() {
    if (!started || !ctx || hold) return;
    var name = wanted, c = CUT && CUT[name];
    if (voice && voice.name === name) return;
    if (!name) { retire(); return; }
    load(name).then(quiet(function (item) {
      if (!item || wanted !== name || (voice && voice.name === name)) return;
      retire();
      var back = fading.filter(function (v) { return v.name === name; })[0];
      if (back) { fading.splice(fading.indexOf(back), 1); voice = back; fade(back, 1, FADE); return; }
      var src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = item.buf; src.loop = true; c = CUT && CUT[name]; src.loopStart = c ? c.start : IN; src.loopEnd = c ? c.end : IN + LOOP[name];
      g.gain.value = 0; src.connect(g); g.connect(musicBus);
      src.start(0, c ? c.first : FIRST);                      // the first beat of the piece
      voice = { name: name, src: src, gain: g, a: 0, b: 0, t0: ctx.currentTime, dur: 0.01 };
      fade(voice, 1, c && c.fade ? c.fade : everPlayed ? FADE : 0.5); everPlayed = true;
    }));
  }
  function retire() {
    if (!voice) return;
    fade(voice, 0, CUT && CUT[wanted] && CUT[wanted].fade < .1 ? .08 : FADE); fading.push(voice); voice = null;
    setTimeout(quiet(sweep), FADE * 1000 + 200);
  }

  function duck(sec) {
    var g = duckBus.gain, t = ctx.currentTime;
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t);
    g.setTargetAtTime(0.42, t, 0.05); g.setTargetAtTime(1, t + sec, 0.35);
  }

  function start() {
    if (!ensure()) return;
    session('playback');                        // iOS: music plays even with the ring switch on silent
    wake();
    if (started) { shift(); return; }
    started = true;
    var first = wanted || 'nineteen';
    shift();
    Promise.all((hold ? [] : [load(first)]).concat(FX.map(load))).then(function () {
      if (hold || CUT) return;
      return Object.keys(LOOP).reduce(function (p, n) { return p.then(function () { return load(n); }); }, Promise.resolve());
    }).catch(nop);
  }

  function mood(name) {
    if (name && !LOOP[name]) return;
    wanted = name || null;
    shift();
  }

  function play(name) {
    if (muted || FX.indexOf(name) < 0) return;
    if (!ctx) session('ambient');               // effects alone should not stop her own music
    if (!ensure()) return;
    wake();
    var asked = Date.now();
    load(name).then(quiet(function (item) {
      if (!item || muted || document.hidden || Date.now() - asked > 700) return;   // too late to make sense
      var s = ctx.createBufferSource(); s.buffer = item.buf; s.connect(fxBus);
      s.start(0, item.lead);
      if (DUCK[name] && voice) duck(DUCK[name]);
    }));
  }

  // muffle(true): the music drops behind a door, as when the room goes quiet
  function muffle(on) { if (!ctx) return; var f = tone.frequency, t = ctx.currentTime; f.cancelScheduledValues(t); f.setTargetAtTime(on ? 320 : 20000, t, on ? .06 : .35); }

  function mute(on) {
    muted = on === undefined ? true : !!on;
    try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) {}
    if (!ctx) return;
    master.gain.cancelScheduledValues(0);
    master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05);
    if (!muted) wake();
  }

  // away: rest. back: carry on. iOS calls and Siri leave the context "interrupted"; any touch brings it back.
  document.addEventListener('visibilitychange', quiet(function () { if (document.hidden) rest(); else wake(); }));
  window.addEventListener('pagehide', quiet(rest));
  window.addEventListener('pageshow', quiet(wake));
  window.addEventListener('focus', quiet(wake));
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (e) {
    document.addEventListener(e, quiet(wake), { capture: true, passive: true });
  });

  globalThis.Sound = {
    start: quiet(start), mood: quiet(mood), play: quiet(play), mute: quiet(mute), muffle: quiet(muffle), custom: quiet(custom), preload: quiet(function () { if (hold) seal('nineteen').catch(nop); }),
    get muted() { return muted; },
    get state() { return { context: ctx ? ctx.state : 'none', mood: voice ? voice.name : null, wanted: wanted, loaded: Object.keys(buffers) }; }
  };
})();
