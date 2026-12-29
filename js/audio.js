/* TEX ORIGINS - audio.js
 * Som PROCEDURAL (sem arquivos de audio): ambiente (vento, passaros de dia, grilos a noite) e efeitos.
 * ES5 puro, Web Audio com prefixo webkit (compativel em tese com iOS antigo; NAO testado em aparelho real).
 * O contexto so e criado/liberado apos o primeiro toque/clique (regra dos navegadores moveis).
 * Tudo em try/catch: se o navegador nao suportar, o jogo segue mudo.
 */
(function () {
  'use strict';
  var T = window.TEX, G = T.Game;
  var A = T.Audio = {};
  var ctx = null, master = null, noiseBuf = null, windG = null, windF = null, enabled = true, ready = false, birdT = 2, stepT = 0, volume = 0.5;

  A.setEnabled = function (on) { enabled = !!on; if (master) { master.gain.value = enabled ? volume : 0; } };
  A.isEnabled = function () { return enabled; };
  A.supported = function () { return !!(window.AudioContext || window.webkitAudioContext); };

  /* chamado no primeiro gesto do usuario */
  A.unlock = function () {
    if (ready) { if (ctx && ctx.state === 'suspended' && ctx.resume) { try { ctx.resume(); } catch (e) { /* nada */ } } return; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { return; }
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = enabled ? volume : 0; master.connect(ctx.destination);
      var len = ctx.sampleRate, i, d;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate); d = noiseBuf.getChannelData(0);
      for (i = 0; i < len; i++) { d[i] = Math.random() * 2 - 1; }
      var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      windF = ctx.createBiquadFilter(); windF.type = 'lowpass'; windF.frequency.value = 400;
      windG = ctx.createGain(); windG.gain.value = 0.0;
      src.connect(windF); windF.connect(windG); windG.connect(master);
      src.start(0);
      ready = true;
      if (ctx.resume) { ctx.resume(); }
    } catch (e) { ctx = null; ready = false; }
  };

  function env(g, t0, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.linearRampToValueAtTime(0.0001, t0 + a + d);
  }
  function noise(dur, freq, peak, type, t0) {
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type || 'lowpass'; f.frequency.value = freq;
    s.connect(f); f.connect(g); g.connect(master);
    env(g, t0, 0.005, dur, peak);
    s.start(t0, Math.random() * 0.5, dur + 0.05);
  }
  function tone(type, f0, f1, dur, peak, t0) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.linearRampToValueAtTime(f1, t0 + dur);
    o.connect(g); g.connect(master);
    env(g, t0, 0.01, dur, peak);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  var SFX = {
    chop: function (t) { noise(0.12, 900, 0.5, 'lowpass', t); tone('square', 150, 70, 0.1, 0.25, t); },
    mine: function (t) { noise(0.08, 3200, 0.4, 'highpass', t); tone('triangle', 900, 500, 0.07, 0.2, t); },
    attack: function (t) { noise(0.18, 1800, 0.25, 'bandpass', t); },
    hit: function (t) { tone('square', 190, 60, 0.14, 0.35, t); noise(0.08, 700, 0.3, 'lowpass', t); },
    hurt: function (t) { tone('sawtooth', 320, 110, 0.25, 0.3, t); },
    pickup: function (t) { tone('sine', 520, 880, 0.12, 0.25, t); },
    fish: function (t) { tone('sine', 400, 900, 0.18, 0.3, t); tone('sine', 700, 1200, 0.15, 0.2, t + 0.1); },
    bark: function (t) { tone('square', 420, 250, 0.09, 0.3, t); tone('square', 430, 240, 0.09, 0.3, t + 0.16); },
    tower: function (t) { tone('triangle', 700, 200, 0.12, 0.3, t); noise(0.06, 2500, 0.2, 'highpass', t); },
    step: function (t) { noise(0.05, 500 + Math.random() * 200, 0.12, 'lowpass', t); },
    horn: function (t) { tone('sawtooth', 147, 147, 0.7, 0.22, t); tone('sawtooth', 220, 220, 0.9, 0.22, t + 0.6); tone('sine', 110, 110, 1.5, 0.25, t); },
    quest: function (t) { tone('sine', 523, 523, 0.14, 0.25, t); tone('sine', 659, 659, 0.14, 0.25, t + 0.14); tone('sine', 784, 784, 0.25, 0.25, t + 0.28); }
  };
  A.play = function (name) {
    if (!ready || !enabled || !SFX[name]) { return; }
    try { SFX[name](ctx.currentTime); } catch (e) { /* nada */ }
  };
  G.sound = A.play;

  /* ambiente: chamado todo quadro pelo jogo (dt em segundos, night 0..1, moving, speed) */
  A.update = function (dt, night, moving, speed, inWater) {
    if (!ready || !enabled) { return; }
    try {
      windG.gain.value = 0.05 + 0.07 * night;
      windF.frequency.value = 350 + 250 * Math.sin(ctx.currentTime * 0.2);
      birdT -= dt;
      if (birdT <= 0) {
        birdT = 3 + Math.random() * 7;
        var t = ctx.currentTime;
        if (night < 0.5) { tone('sine', 2400, 3200, 0.08, 0.1, t); tone('sine', 3000, 2400, 0.08, 0.1, t + 0.12); if (Math.random() < 0.5) { tone('sine', 2800, 3400, 0.07, 0.08, t + 0.26); } }
        else { tone('triangle', 4200, 4200, 0.05, 0.05, t); tone('triangle', 4200, 4200, 0.05, 0.05, t + 0.09); tone('triangle', 4200, 4200, 0.05, 0.05, t + 0.18); }
      }
      if (moving) {
        stepT -= dt * (speed / 3.2);
        if (stepT <= 0) { stepT = 0.42; SFX.step(ctx.currentTime); }
      } else { stepT = 0; }
    } catch (e) { /* nada */ }
  };
})();
