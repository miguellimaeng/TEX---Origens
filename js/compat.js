/* TEX ORIGINS - compat.js
 * Camada de compatibilidade (ES5 puro). Deve ser carregada ANTES de qualquer outro script.
 * - polyfills minimos
 * - deteccao de capacidades do navegador
 * - painel de erros na tela (essencial para depurar no iPad sem console)
 */
(function () {
  'use strict';
  var w = window;
  var T = w.TEX = w.TEX || {};
  T.VERSION = '0.12.0-proto';
  T.errors = [];

  /* ---------- polyfills estritamente necessarios ---------- */
  var vendors = ['webkit', 'moz'];
  for (var i = 0; i < vendors.length && !w.requestAnimationFrame; i++) {
    w.requestAnimationFrame = w[vendors[i] + 'RequestAnimationFrame'];
  }
  if (!w.requestAnimationFrame) {
    w.requestAnimationFrame = function (cb) { return setTimeout(function () { cb(Date.now()); }, 16); };
  }
  if (!Date.now) { Date.now = function () { return new Date().getTime(); }; }
  if (!w.performance) { w.performance = {}; }
  if (!w.performance.now) {
    var t0 = Date.now();
    w.performance.now = function () { return Date.now() - t0; };
  }
  if (!Math.sign) { Math.sign = function (x) { x = +x; return x > 0 ? 1 : (x < 0 ? -1 : x); }; }
  if (!Math.imul) {
    Math.imul = function (a, b) {
      var ah = (a >>> 16) & 0xffff, al = a & 0xffff, bh = (b >>> 16) & 0xffff, bl = b & 0xffff;
      return ((al * bl) + (((ah * bl + al * bh) << 16) >>> 0) | 0);
    };
  }
  if (!Object.assign) {
    Object.assign = function (t) {
      for (var a = 1; a < arguments.length; a++) {
        var s = arguments[a];
        if (s) { for (var k in s) { if (Object.prototype.hasOwnProperty.call(s, k)) { t[k] = s[k]; } } }
      }
      return t;
    };
  }

  /* ---------- painel de erros ---------- */
  function showError(msg) {
    T.errors.push(msg);
    if (T.errors.length > 20) { T.errors.shift(); }
    var box = document.getElementById('errbox');
    if (!box) {
      if (!document.body) { return; }
      box = document.createElement('div');
      box.id = 'errbox';
      box.onclick = function () { box.style.display = 'none'; };
      document.body.appendChild(box);
    }
    box.style.display = 'block';
    box.textContent = 'Erro: ' + msg + '  (toque para fechar)';
  }
  T.showError = showError;
  w.onerror = function (msg, src, line, col) {
    var file = (src || '').split('/').pop();
    showError(msg + ' [' + file + ':' + line + ']');
    return false;
  };

  /* ---------- armazenamento seguro ---------- */
  var memStore = {};
  var lsOk = false;
  try {
    w.localStorage.setItem('tex_probe', '1');
    w.localStorage.removeItem('tex_probe');
    lsOk = true;
  } catch (e) { lsOk = false; }
  T.store = {
    ok: lsOk,
    get: function (k) {
      try { return lsOk ? w.localStorage.getItem(k) : (memStore.hasOwnProperty(k) ? memStore[k] : null); } catch (e) { return memStore[k] || null; }
    },
    set: function (k, v) {
      try { if (lsOk) { w.localStorage.setItem(k, v); } else { memStore[k] = v; } return true; } catch (e) { memStore[k] = v; return false; }
    },
    del: function (k) {
      try { if (lsOk) { w.localStorage.removeItem(k); } else { delete memStore[k]; } } catch (e) { delete memStore[k]; }
    }
  };

  /* ---------- deteccao de capacidades ---------- */
  function detectWebGL() {
    var out = { v1: false, v2: false };
    try {
      var c = document.createElement('canvas');
      out.v1 = !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
      var c2 = document.createElement('canvas');
      out.v2 = !!(c2.getContext && c2.getContext('webgl2'));
    } catch (e) { /* ignorado */ }
    return out;
  }
  var ua = w.navigator.userAgent || '';
  var iosMatch = ua.match(/OS (\d+)_(\d+)/);
  var gl = detectWebGL();
  var cv = document.createElement('canvas');
  T.caps = {
    ua: ua,
    canvas2d: !!(cv.getContext && cv.getContext('2d')),
    webgl1: gl.v1,
    webgl2: gl.v2,
    touch: ('ontouchstart' in w),
    pointerEvents: !!w.PointerEvent,
    serviceWorker: ('serviceWorker' in w.navigator),
    esModules: ('noModule' in document.createElement('script')),
    localStorage: lsOk,
    ios: /iPad|iPhone|iPod/.test(ua),
    iosVersion: iosMatch ? parseInt(iosMatch[1], 10) : 0,
    cores: w.navigator.hardwareConcurrency || 0,
    dpr: w.devicePixelRatio || 1,
    fullscreen: !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)
  };
  T.caps.legacy = (T.caps.ios && T.caps.iosVersion > 0 && T.caps.iosVersion < 13) || (!T.caps.webgl1 && T.caps.canvas2d);
  T.caps.telegram = /tgWebApp/.test(w.location.hash + w.location.search);

  /* ---------- Telegram Mini App (carregamento condicional) ---------- */
  T.tg = null;
  if (T.caps.telegram) {
    var s = document.createElement('script');
    s.src = 'https://telegram.org/js/telegram-web-app.js';
    s.onload = function () {
      try {
        if (w.Telegram && w.Telegram.WebApp) {
          T.tg = w.Telegram.WebApp;
          T.tg.ready();
          if (T.tg.expand) { T.tg.expand(); }
        }
      } catch (e) { showError('Telegram: ' + e.message); }
    };
    s.onerror = function () { /* o jogo nao depende do Telegram */ };
    document.getElementsByTagName('head')[0].appendChild(s);
  }

  /* ---------- utilidades ---------- */
  /* classList.toggle com 2o argumento nao e confiavel em iOS antigo */
  T.setCls = function (el, cls, on) { if (on) { el.classList.add(cls); } else { el.classList.remove(cls); } };
  T.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  T.lerp = function (a, b, t) { return a + (b - a) * t; };
  T.rng = function (a) { /* mulberry32 */
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
  T.hash2 = function (x, z) {
    var h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
})();
