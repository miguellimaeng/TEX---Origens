/* TEX ORIGINS - scene.js
 * Desenho do mundo 3D: ceu, terreno, vegetacao, personagens articulados, construcoes, efeitos.
 */
(function () {
  'use strict';
  var T = window.TEX, R = T.Render, Wd = T.World, D = T.Data, G = T.Game;
  var S = T.Scene = {};
  var clamp = T.clamp, TERR = Wd.TERRAIN;

  /* ---------- perfis graficos ---------- */
  var QUALITY = {
    legacy:   { id: 'legacy',   name: 'Legado',     dd: 27, scale: 0.55, tile: 3, near: 10, decorR: 12, shadows: false, stars: false, glow: false, fx: false, detail: false, maxDpr: 1 },
    balanced: { id: 'balanced', name: 'Equilibrado', dd: 42, scale: 0.85, tile: 3, near: 15, decorR: 20, shadows: true, stars: true, glow: true, fx: false, detail: true, maxDpr: 1.5 },
    advanced: { id: 'advanced', name: 'Avançado',   dd: 62, scale: 1.0, tile: 3, near: 22, decorR: 30, shadows: true, stars: true, glow: true, fx: true, detail: true, maxDpr: 2 }
  };
  S.QUALITY = QUALITY;
  S.q = QUALITY.balanced;
  S.scaleAdj = 1; // ajuste dinamico de resolucao
  S.setQuality = function (id) { S.q = QUALITY[id] || QUALITY.balanced; S.scaleAdj = 1; };

  /* ---------- malhas ---------- */
  var M = {};
  var rnd0 = T.rng(77);
  M.boxUp = R.makeBox(-0.5, 0.5, 0, 1, -0.5, 0.5);
  M.boxHang = R.makeBox(-0.5, 0.5, -1, 0, -0.5, 0.5);
  M.boxZ = R.makeBox(-0.5, 0.5, -0.5, 0.5, 0, 1);
  M.trunk = R.makeRing(6, [{ y: 0, r: 0.26 }, { y: 1, r: 0.17 }], 0);
  M.cone = R.makeRing(7, [{ y: 0, r: 1 }, { y: 1, r: 0.0001 }], 0);
  M.round = R.makeRing(7, [{ y: 0, r: 0.5 }, { y: 0.3, r: 1 }, { y: 0.7, r: 0.85 }, { y: 1, r: 0.3 }], 0);
  M.rock = [];
  for (var ri = 0; ri < 3; ri++) { M.rock.push(R.makeRing(7, [{ y: 0, r: 1 }, { y: 0.45, r: 0.95 }, { y: 1, r: 0.5 }], ri, 0.18, rnd0)); }
  M.bush = R.makeRing(6, [{ y: 0, r: 0.9 }, { y: 0.5, r: 1 }, { y: 1, r: 0.4 }], 0);
  M.head = R.makeRing(6, [{ y: 0, r: 0.5 }, { y: 0.3, r: 0.95 }, { y: 0.75, r: 0.95 }, { y: 1, r: 0.4 }], 0);
  M.flame = R.makeRing(5, [{ y: 0, r: 0.6 }, { y: 0.5, r: 0.4 }, { y: 1, r: 0.0001 }], 0);
  M.roof = R.makeRing(4, [{ y: 0, r: 0.7071 }, { y: 1, r: 0.0001 }], Math.PI / 4);
  M.peak = R.makeRing(6, [{ y: 0, r: 1 }, { y: 0.55, r: 0.55 }, { y: 1, r: 0.04 }], 0, 0.15, rnd0);
  M.tuft = R.makeRing(4, [{ y: 0, r: 0.5 }, { y: 1, r: 0.02 }], 0);
  M.handle = R.makeBox(-0.025, 0.025, -1.25, 0.05, -0.025, 0.025);
  M.axeHead = R.makeBox(-0.035, 0.035, -1.25, -0.95, -0.02, 0.2);
  M.pickHead = R.makeBox(-0.03, 0.03, -1.25, -1.12, -0.28, 0.28);
  M.hammerHead = R.makeBox(-0.07, 0.07, -1.25, -1.05, -0.12, 0.12);
  M.spearShaft = R.makeBox(-0.02, 0.02, -2.0, 0.3, -0.02, 0.02);
  M.spearTip = R.makeRing(4, [{ y: -2.0, r: 0.07 }, { y: -2.3, r: 0.001 }], 0);

  var C = {
    trunk: [[112, 78, 48]],
    leaf: [[[48, 116, 54]], [[60, 130, 58]], [[40, 100, 50]]],
    palmLeaf: [[78, 160, 64], [96, 176, 76]],
    rock: [[[132, 132, 138]], [[120, 124, 132]], [[142, 136, 128]]],
    bush: [[52, 122, 60]], berry: [[196, 40, 64]],
    wood: [[160, 112, 66], [176, 126, 76], [110, 76, 44]], thatch: [[204, 174, 86], [220, 190, 100]], dark: [[50, 34, 20]], belt: [[110, 74, 40]], gold: [[226, 184, 70]],
    stoneFloor: [[150, 148, 144], [170, 168, 160]],
    fire: [[250, 120, 30], [255, 220, 90]], ember: [[60, 44, 36]],
    ema: [[120, 112, 100]], emaLeg: [[170, 150, 120]], cap: [[150, 108, 70]], capHead: [[168, 124, 84]],
    jag: [[216, 168, 68]], jagDark: [[62, 42, 22]], jagHead: [[226, 180, 80]],
    peak: [[100, 112, 132], [235, 240, 248]],
    grass: [[[78, 150, 62]], [[92, 164, 70]], [[64, 134, 56]]],
    flower: [[[240, 220, 90]], [[240, 240, 240]], [[230, 110, 150]]],
    white: [[255, 255, 255]],
    soil: [140, 98, 62], soilDark: [112, 78, 48], crop: [[70, 156, 66], [92, 176, 80]], cropRipe: [[110, 170, 60], [160, 190, 70]],
    plank: [[176, 128, 76], [190, 142, 86], [120, 84, 48]], bench: [[150, 104, 60], [168, 120, 72]], sack: [[196, 170, 120]]
  };

  /* ---------- ambiente (dia/noite) ---------- */
  var DAYTOP = [82, 144, 214], NIGHTTOP = [8, 14, 36], DAYHOR = [176, 208, 230], NIGHTHOR = [18, 26, 50], DUSKHOR = [238, 150, 96];
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  var nightF = 0;
  function updateEnv() {
    var sun = G.sunLevel();
    var light = clamp(0.62 + 0.5 * sun, 0.34, 1);
    var n = clamp(-sun * 2.2, 0, 1);
    var dk = clamp(1 - Math.abs(sun) * 3.2, 0, 1);
    nightF = n;
    var hor = mix(DAYHOR, NIGHTHOR, n); hor = mix(hor, DUSKHOR, dk * 0.7);
    var top = mix(DAYTOP, NIGHTTOP, n); top = mix(top, [120, 100, 150], dk * 0.35);
    R.setEnv({
      mr: light * (1 - 0.25 * n + 0.12 * dk), mg: light * (1 - 0.12 * n - 0.04 * dk), mb: light * (1 + 0.35 * n - 0.12 * dk),
      fog: hor, skyTop: top, fogStart: S.q.dd * 0.55, fogEnd: S.q.dd * 0.98
    });
  }

  /* ---------- lista de desenho (pool) ---------- */
  var items = [], nItems = 0;
  function addItem(d, k, o, ex) {
    var it = items[nItems];
    if (!it) { it = items[nItems] = { d: 0, k: 0, o: null, ex: null }; }
    it.d = d; it.k = k; it.o = o; it.ex = ex; nItems++;
  }
  function sortItems() {
    var gaps = [57, 23, 10, 4, 1], g, i, j, tmp;
    for (var gi = 0; gi < gaps.length; gi++) {
      g = gaps[gi];
      for (i = g; i < nItems; i++) {
        tmp = items[i]; j = i;
        while (j >= g && items[j - g].d < tmp.d) { items[j] = items[j - g]; j -= g; }
        items[j] = tmp;
      }
    }
  }
  var K_RES = 1, K_STRUCT = 2, K_NPC = 3, K_ANIMAL = 4, K_PLAYER = 5, K_DECOR = 6;

  /* ---------- pecas de desenho ---------- */
  function drawTree(o, ctx) {
    var sc = o.sc, sw = 0;
    if (o.shake > 0) { sw = Math.sin(o.shake * 38) * 0.1 * (o.shake / 0.35); }
    if (o.dead) { R.mesh(M.trunk, o.x, 0, o.z, sc, 0.5 * sc, sc, 0, 0, C.trunk); return; }
    if (o.type === 'palm') {
      var h = 3.8 * sc;
      R.mesh(M.trunk, o.x, 0, o.z, sc * 0.7, h, sc * 0.7, 0, 0, C.trunk);
      var tx = o.x + sw, ty = h * 0.98;
      for (var k = 0; k < 7; k++) {
        var yaw = o.rot + k * 0.8976;
        R.mesh(M.boxZ, tx, ty, o.z, 0.5 * sc, 0.06, 1.9 * sc, yaw, 0.45, C.palmLeaf);
      }
      return;
    }
    R.mesh(M.trunk, o.x, 0, o.z, sc, 2.3 * sc, sc, 0, 0, C.trunk);
    var lc = C.leaf[o.vr];
    if (o.vr === 1) {
      R.mesh(M.round, o.x + sw, 1.5 * sc, o.z, 1.6 * sc, 2.5 * sc, 1.6 * sc, o.rot, 0, lc);
    } else {
      R.mesh(M.cone, o.x + sw * 0.6, 1.3 * sc, o.z, 1.6 * sc, 2.3 * sc, 1.6 * sc, o.rot, 0, lc);
      R.mesh(M.cone, o.x + sw, 2.7 * sc, o.z, 1.15 * sc, 1.9 * sc, 1.15 * sc, o.rot, 0, lc);
    }
  }
  function drawRock(o) {
    var sc = o.sc, sw = o.shake > 0 ? Math.sin(o.shake * 40) * 0.05 : 0;
    if (o.dead) { R.mesh(M.rock[o.vr], o.x, 0, o.z, 0.28 * sc, 0.16 * sc, 0.28 * sc, o.rot, 0, C.rock[o.vr]); return; }
    R.mesh(M.rock[o.vr], o.x + sw, 0, o.z, 0.95 * sc, 0.85 * sc, 0.8 * sc, o.rot, 0, C.rock[o.vr]);
  }
  function drawBush(o) {
    var sc = o.sc;
    R.mesh(M.bush, o.x, 0, o.z, 0.9 * sc, 0.8 * sc, 0.9 * sc, o.rot, 0, C.bush);
    if (!o.dead) {
      for (var i = 0; i < 5; i++) {
        var a = o.rot + i * 1.25, rr = 0.55 * sc;
        R.mesh(M.head, o.x + Math.cos(a) * rr, 0.32 * sc + (i % 2) * 0.22 * sc, o.z + Math.sin(a) * rr, 0.13, 0.13, 0.13, 0, 0, C.berry);
      }
    }
  }

  function drawHouse(s, ghost) {
    var c = Math.cos(s.rot), sn = Math.sin(s.rot), p = s.prog;
    function at(ox, oz) { return [s.x + ox * c + oz * sn, s.z - ox * sn + oz * c]; }
    R.mesh(M.boxUp, s.x, 0, s.z, 3.6, 0.12, 3.4, s.rot, 0, C.stoneFloor);
    if (p < 0.3) {
      var corners = [[-1.5, -1.4], [1.5, -1.4], [1.5, 1.4], [-1.5, 1.4]];
      for (var i = 0; i < 4; i++) { var q = at(corners[i][0], corners[i][1]); R.mesh(M.boxUp, q[0], 0.1, q[1], 0.16, 1.6, 0.16, s.rot, 0, C.wood); }
      return;
    }
    var hh = 2.1 * clamp((p - 0.1) / 0.6, 0.15, 1);
    R.mesh(M.boxUp, s.x, 0.12, s.z, 3.0, hh, 2.8, s.rot, 0, C.wood);
    if (p >= 0.5) { var d = at(0, 1.41); R.mesh(M.boxUp, d[0], 0.12, d[1], 0.85, Math.min(1.4, hh * 0.7), 0.1, s.rot, 0, C.dark); }
    if (p >= 0.75) {
      var rh = 1.7 * clamp((p - 0.75) / 0.25, 0.1, 1);
      R.mesh(M.roof, s.x, 0.12 + hh, s.z, 4.2, rh, 4.0, s.rot, 0, C.thatch);
    }
  }
  function drawStorage(s) {
    var c = Math.cos(s.rot), sn = Math.sin(s.rot);
    function at(ox, oz) { return [s.x + ox * c + oz * sn, s.z - ox * sn + oz * c]; }
    R.mesh(M.boxUp, s.x, 0, s.z, 1.5, 0.9, 1.2, s.rot, 0, C.plank);
    R.mesh(M.boxUp, s.x, 0.9, s.z, 1.6, 0.12, 1.3, s.rot, 0, C.wood);
    var q = at(0, 0.62); R.mesh(M.boxUp, q[0], 0.05, q[1], 0.5, 0.55, 0.06, s.rot, 0, C.dark);
    q = at(0.9, -0.2); R.mesh(M.head, q[0], 0, q[1], 0.42, 0.55, 0.42, 0, 0, C.sack);
  }
  function drawWorkshop(s) {
    var c = Math.cos(s.rot), sn = Math.sin(s.rot), i;
    function at(ox, oz) { return [s.x + ox * c + oz * sn, s.z - ox * sn + oz * c]; }
    for (i = 0; i < 4; i++) {
      var q = at(i < 2 ? -1.0 : 1.0, i % 2 ? 0.6 : -0.6);
      R.mesh(M.boxUp, q[0], 0, q[1], 0.14, 1.9, 0.14, s.rot, 0, C.wood);
    }
    R.mesh(M.roof, s.x, 1.9, s.z, 2.7, 0.7, 1.9, s.rot, 0, C.thatch);
    R.mesh(M.boxUp, s.x, 0.8, s.z, 1.9, 0.12, 0.8, s.rot, 0, C.bench);
    var b = at(-0.6, 0); R.mesh(M.axeHead, b[0], 1.0, b[1], 1, 1, 1, s.rot, 0, [[150, 154, 162]]);
    b = at(0.5, 0.1); R.mesh(M.boxUp, b[0], 0.92, b[1], 0.3, 0.14, 0.2, s.rot, 0, C.rock[1]);
  }
  function drawFarm(s, t) {
    var r = 1.5, i, j;
    R.quad(s.x - r, s.z - r, s.x + r, s.z + r, 0.03, C.soil, 1, false);
    for (i = -1; i <= 1; i++) { R.quad(s.x + i * 0.9 - 0.12, s.z - r, s.x + i * 0.9 + 0.12, s.z + r, 0.04, C.soilDark, 1, false); }
    var g = s.stage === 0 ? 0 : (s.stage === 2 ? 1 : 0.15 + 0.7 * s.grow);
    if (g > 0) {
      for (i = -1; i <= 1; i++) {
        for (j = -1; j <= 1; j += 2) {
          var px = s.x + i * 0.9, pz = s.z + j * 0.7, sway = Math.sin(t * 2 + px * 3 + pz) * 0.05 * g;
          R.mesh(M.trunk, px, 0.02, pz, 0.12, 0.9 * g, 0.12, 0, 0, [[150, 110, 70]]);
          R.mesh(M.tuft, px + sway, 0.7 * g, pz, 0.5 * g + 0.1, 0.5 * g + 0.1, 0.5 * g + 0.1, 0, 0, s.stage === 2 ? C.cropRipe : C.crop);
        }
      }
    }
  }
  function drawFence(s) {
    var c = Math.cos(s.rot), sn = Math.sin(s.rot);
    var a = [s.x + 0.5 * c, s.z - 0.5 * sn], b = [s.x - 0.5 * c, s.z + 0.5 * sn];
    R.mesh(M.boxUp, a[0], 0, a[1], 0.1, 0.95, 0.1, s.rot, 0, C.wood);
    R.mesh(M.boxUp, b[0], 0, b[1], 0.1, 0.95, 0.1, s.rot, 0, C.wood);
    R.mesh(M.boxUp, s.x, 0.62, s.z, 1.05, 0.09, 0.07, s.rot, 0, C.plank);
    R.mesh(M.boxUp, s.x, 0.3, s.z, 1.05, 0.09, 0.07, s.rot, 0, C.plank);
  }
  function drawCamp(s) {
    var i, a, r = 2.0;
    for (i = 0; i < 9; i++) {
      a = i * 0.698 + s.rot;
      if (i === 0) { continue; } // abertura da paliçada
      R.mesh(M.boxUp, s.x + Math.cos(a) * r, 0, s.z + Math.sin(a) * r, 0.16, 1.5 + (i % 2) * 0.2, 0.16, a, 0, C.wood);
    }
    R.mesh(M.boxUp, s.x, 0, s.z, 0.14, 1.3, 0.14, s.rot, 0, C.wood);
    R.mesh(M.boxUp, s.x, 0.95, s.z, 0.8, 0.1, 0.1, s.rot, 0, C.plank);
    R.mesh(M.boxUp, s.x, 1.5, s.z, 0.5, 0.45, 0.4, s.rot, 0, C.thatch);
    R.mesh(M.boxUp, s.x + 0.9, 0, s.z - 0.5, 0.08, 2.4, 0.08, s.rot, 0, C.wood);
    R.mesh(M.boxUp, s.x + 0.9, 1.65, s.z - 0.5, 0.06, 0.6, 0.6, s.rot, 0, [[170, 40, 36]]);
  }
  function drawShip(s) {
    var c = Math.cos(s.rot), sn = Math.sin(s.rot), i;
    function at(ox, oz) { return [s.x + ox * c + oz * sn, s.z - ox * sn + oz * c]; }
    var hull = [[104, 70, 40], [122, 84, 48]];
    R.mesh(M.boxUp, s.x, 0.1, s.z, 1.7, 0.9, 5.8, s.rot, 0, hull);
    var b = at(0, 3.2); R.mesh(M.boxUp, b[0], 0.5, b[1], 1.1, 0.9, 1.4, s.rot, 0, hull);
    b = at(0, -3.2); R.mesh(M.boxUp, b[0], 0.7, b[1], 1.3, 1.4, 1.2, s.rot, 0, hull);
    R.mesh(M.boxUp, s.x, 1.0, s.z, 0.16, 4.6, 0.16, s.rot, 0, C.wood);
    R.mesh(M.boxUp, s.x, 4.6, s.z, 2.6, 0.12, 0.12, s.rot, 0, C.wood);
    R.mesh(M.boxUp, s.x, 2.2, s.z, 2.4, 2.2, 0.05, s.rot, 0, [[236, 232, 218]]);
    b = at(0, 0); R.mesh(M.boxUp, b[0], 2.2, b[1], 0.5, 0.5, 0.05, s.rot, 0, [[170, 40, 36]]);
    for (i = 0; i < 3; i++) { b = at(1.4, -1.2 + i * 1.2); R.mesh(M.boxUp, b[0], 0, b[1], 0.5, 0.5, 0.5, s.rot, 0, C.plank); }
  }
  function drawHall(s) {
    var c = Math.cos(s.rot), sn = Math.sin(s.rot), i;
    function at(ox, oz) { return [s.x + ox * c + oz * sn, s.z - ox * sn + oz * c]; }
    R.mesh(M.boxUp, s.x, 0, s.z, 5.2, 0.14, 4.4, s.rot, 0, C.stoneFloor);
    for (i = 0; i < 6; i++) {
      var q = at(i < 3 ? -2.2 : 2.2, (i % 3 - 1) * 1.7);
      R.mesh(M.boxUp, q[0], 0.1, q[1], 0.2, 2.6, 0.2, s.rot, 0, C.wood);
    }
    R.mesh(M.roof, s.x, 2.7, s.z, 5.8, 1.5, 4.8, s.rot, 0, C.thatch);
    R.mesh(M.boxUp, s.x, 0.14, s.z, 1.6, 0.4, 1.2, s.rot, 0, C.plank);
    var b = at(0, -1.9); R.mesh(M.boxUp, b[0], 1.0, b[1], 1.6, 1.0, 0.06, s.rot, 0, [[170, 40, 36]]);
    b = at(0.5, 0.2); R.mesh(M.boxUp, b[0], 0.54, b[1], 0.4, 0.14, 0.3, s.rot, 0, [[230, 214, 160]]);
  }
  function drawMonument(s) {
    var i, cols = [[150, 60, 40], [220, 170, 60], [60, 120, 150], [170, 40, 36], [230, 214, 160]];
    R.mesh(M.boxUp, s.x, 0, s.z, 1.5, 0.3, 1.5, s.rot, 0, C.rock[1]);
    for (i = 0; i < 5; i++) { R.mesh(M.boxUp, s.x, 0.3 + i * 0.62, s.z, 0.9 - i * 0.06, 0.6, 0.9 - i * 0.06, s.rot + i * 0.15, 0, [cols[i]]); }
    R.mesh(M.boxUp, s.x, 3.4, s.z, 1.5, 0.12, 0.14, s.rot, 0, C.plank);
    R.mesh(M.boxUp, s.x, 3.3, s.z, 0.14, 0.12, 1.5, s.rot, 0, C.plank);
  }
  function drawTower(s) {
    var i, a;
    for (i = 0; i < 4; i++) {
      a = i * 1.571 + 0.785 + s.rot;
      R.mesh(M.boxUp, s.x + Math.cos(a) * 0.55, 0, s.z + Math.sin(a) * 0.55, 0.14, 3.6, 0.14, a, 0, C.wood);
    }
    R.mesh(M.boxUp, s.x, 2.7, s.z, 1.6, 0.14, 1.6, s.rot, 0, C.plank);
    R.mesh(M.boxUp, s.x, 2.84, s.z, 1.7, 0.5, 0.08, s.rot, 0, C.wood);
    R.mesh(M.boxUp, s.x, 2.84, s.z, 0.08, 0.5, 1.7, s.rot, 0, C.wood);
    R.mesh(M.roof, s.x, 3.5, s.z, 2.0, 0.9, 2.0, s.rot, 0, C.thatch);
    R.mesh(M.boxUp, s.x, 1.2, s.z, 0.1, 1.9, 0.1, s.rot, 0, C.wood);
    if (s.shot > 0) { R.mesh(M.boxUp, s.x, 3.0, s.z, 0.3, 0.3, 0.3, s.rot, 0, [[255, 220, 120]]); }
  }
  function drawTrap(s) {
    R.quad(s.x - 0.45, s.z - 0.45, s.x + 0.45, s.z + 0.45, 0.04, C.soilDark, 1, false);
    R.mesh(M.boxUp, s.x - 0.3, 0.03, s.z, 0.08, 0.14, 0.08, s.rot, 0, C.wood);
    R.mesh(M.boxUp, s.x + 0.3, 0.03, s.z, 0.08, 0.14, 0.08, s.rot, 0, C.wood);
    R.mesh(M.boxUp, s.x, 0.05, s.z, 0.6, 0.04, 0.05, s.rot, 0, C.dark);
  }
  function drawRuin(s) {
    var i, a, looted = G.poiLooted(s.poi), col = looted ? C.rock[0] : C.rock[1];
    R.mesh(M.boxUp, s.x, 0, s.z, 3.4, 0.25, 3.4, s.rot, 0, C.stoneFloor);
    for (i = 0; i < 4; i++) {
      a = i * 1.571 + s.rot + 0.4;
      R.mesh(M.boxUp, s.x + Math.cos(a) * 1.3, 0.2, s.z + Math.sin(a) * 1.3, 0.5, (i % 2 ? 1.3 : 2.4), 0.5, a, 0, col);
    }
    R.mesh(M.boxUp, s.x + 0.2, 0.2, s.z - 0.1, 0.9, 0.55, 0.7, s.rot, 0, looted ? C.rock[0] : [[220, 170, 60]]);
  }
  function drawAbCamp(s) {
    var looted = G.poiLooted(s.poi);
    R.mesh(M.roof, s.x, 0, s.z, 3.0, 1.5, 2.6, s.rot, 0, C.thatch);
    R.mesh(M.boxUp, s.x + 2.0, 0, s.z + 0.8, 0.9, 0.5, 0.9, s.rot, 0, looted ? C.rock[0] : C.plank);
    R.mesh(M.boxUp, s.x - 1.8, 0, s.z + 1.4, 0.5, 0.2, 0.5, s.rot, 0, C.dark);
  }
  function drawStruct(ob, t) {
    switch (ob.type) {
      case 'ship': drawShip(ob); break;
      case 'hall': drawHall(ob); break;
      case 'monument': drawMonument(ob); break;
      case 'ruin': drawRuin(ob); break;
      case 'tower': drawTower(ob); break;
      case 'trap': drawTrap(ob); break;
      case 'abcamp': drawAbCamp(ob); break;
      case 'camp': drawCamp(ob); break;
      case 'house': drawHouse(ob); break;
      case 'storage': drawStorage(ob); break;
      case 'workshop': drawWorkshop(ob); break;
      case 'farm': drawFarm(ob, t); break;
      case 'fence': drawFence(ob); break;
      default: drawFire(ob, t);
    }
  }
  function drawFire(s, t) {
    var i;
    for (i = 0; i < 6; i++) {
      var a = i * 1.0472;
      R.mesh(M.rock[i % 3], s.x + Math.cos(a) * 0.5, 0, s.z + Math.sin(a) * 0.5, 0.2, 0.16, 0.2, a, 0, C.rock[0]);
    }
    R.mesh(M.boxUp, s.x, 0.04, s.z, 0.8, 0.12, 0.12, s.rot + 0.5, 0, C.wood);
    R.mesh(M.boxUp, s.x, 0.04, s.z, 0.12, 0.12, 0.8, s.rot + 0.5, 0, C.wood);
    if (s.lit) {
      var fl = 0.8 + 0.25 * Math.sin(t * 13 + s.x) + 0.1 * Math.sin(t * 7.3);
      R.mesh(M.flame, s.x, 0.1, s.z, 0.5, 0.9 * fl, 0.5, t * 2, 0, C.fire);
      R.mesh(M.flame, s.x, 0.1, s.z, 0.3, 0.6 * fl, 0.3, -t * 3, 0, [C.fire[1]]);
    } else {
      R.mesh(M.head, s.x, 0.05, s.z, 0.35, 0.1, 0.35, 0, 0, C.ember);
    }
  }

  /* personagem humanoide articulado */
  var parts = [];
  function part(i, mesh, ox, oy, oz, sx, sy, sz, pitch, cols, shade) {
    var p = parts[i] || (parts[i] = {});
    p.m = mesh; p.ox = ox; p.oy = oy; p.oz = oz; p.sx = sx; p.sy = sy; p.sz = sz; p.pitch = pitch; p.c = cols; p.sh = shade || 1; p.d = 0;
  }
  function human(x, z, yaw, pal, ph, mv, actType, actU, tool, scale) {
    scale = scale || 1;
    var c = Math.cos(yaw), s = Math.sin(yaw);
    var sw = Math.sin(ph) * 0.85 * mv;
    var bob = Math.abs(Math.sin(ph)) * 0.05 * mv;
    var armR = sw * 0.8, armL = -sw * 0.8, i, n = 0;
    var raise = 0;
    if (actType) {
      var u = actU;
      if (actType === 'chop' || actType === 'mine' || actType === 'build' || actType === 'attack' || actType === 'work') {
        if (u < 0.5) { raise = -2.5 * (u / 0.5); } else if (u < 0.65) { raise = -2.5 + 2.2 * ((u - 0.5) / 0.15); } else { raise = -0.3 * (1 - (u - 0.65) / 0.35); }
        if (actType === 'attack') { raise = u < 0.4 ? -1.2 * (u / 0.4) : (u < 0.6 ? -1.2 - 0.9 * ((u - 0.4) / 0.2) : -2.1 * (1 - (u - 0.6) / 0.4)); }
        armR = raise;
        if (actType === 'chop' || actType === 'mine' || actType === 'build') { armL = raise * 0.5; }
      } else if (actType === 'pick' || actType === 'light' || actType === 'cook' || actType === 'plant' || actType === 'harvest' || actType === 'fish') {
        armR = -1.1 - Math.sin(u * 9) * 0.3; armL = -0.9;
      } else if (actType === 'drink') {
        armR = -1.2; armL = -1.2; bob = -0.12 * Math.sin(u * Math.PI);
      }
    }
    var y = bob;
    /* ordem: pernas, saia, tronco, cabeca, cabelo, bracos */
    var legC = [pal.skin];
    part(n++, M.boxHang, -0.12, 0.82 + y, 0, 0.15, 0.82, 0.17, sw, legC);
    part(n++, M.boxHang, 0.12, 0.82 + y, 0, 0.15, 0.82, 0.17, -sw, legC);
    part(n++, M.boxUp, 0, 0.6 + y, 0, 0.5, 0.32, 0.32, 0, [pal.cloth2 || pal.cloth]);
    part(n++, M.boxUp, 0, 0.84 + y, 0, 0.46, 0.6, 0.27, 0, [pal.cloth, pal.cloth]);
    part(n++, M.head, 0, 1.42 + y, 0, 0.23, 0.36, 0.23, 0, [pal.skin]);
    part(n++, M.boxUp, 0, 1.62 + y, -0.02, 0.42, 0.14, 0.42, 0, [pal.hair]);
    part(n++, M.boxUp, 0, 1.28 + y, -0.14, 0.38, 0.4, 0.12, 0, [pal.hair]);
    part(n++, M.boxHang, -0.31, 1.4 + y, 0, 0.13, 0.62, 0.13, armL, legC);
    if (S.q.detail) {                                    /* detalhes (Equilibrado/Avancado): pes, olhos, cinto, colar, faixa */
      part(n++, M.boxUp, -0.12, 0.0 + y, 0.05, 0.17, 0.08, 0.27, 0, C.dark);
      part(n++, M.boxUp, 0.12, 0.0 + y, 0.05, 0.17, 0.08, 0.27, 0, C.dark);
      part(n++, M.boxUp, 0, 0.9 + y, 0, 0.49, 0.07, 0.29, 0, C.belt);
      part(n++, M.boxUp, 0, 1.2 + y, 0.13, 0.09, 0.11, 0.04, 0, C.gold);
      part(n++, M.boxUp, -0.08, 1.5 + y, 0.215, 0.05, 0.05, 0.03, 0, C.dark);
      part(n++, M.boxUp, 0.08, 1.5 + y, 0.215, 0.05, 0.05, 0.03, 0, C.dark);
      part(n++, M.boxUp, 0, 1.56 + y, 0, 0.47, 0.05, 0.47, 0, [pal.cloth2 || pal.cloth]);
    }
    var toolIdx = -1;
    part(n++, M.boxHang, 0.31, 1.4 + y, 0, 0.13, 0.62, 0.13, armR, legC);
    var armIdx = n - 1;
    var nt = 0;
    if (tool) {
      var hc = [[130, 90, 52]];
      if (tool === 'spear') {
        part(n++, M.spearShaft, 0.31, 1.4 + y, 0, 1, 1, 1, armR, hc); part(n++, M.spearTip, 0.31, 1.4 + y, 0, 1, 1, 1, armR, [[200, 204, 212]]);
      } else {
        part(n++, M.handle, 0.31, 1.4 + y, 0, 1, 1, 1, armR, hc);
        if (tool === 'axe') { part(n++, M.axeHead, 0.31, 1.4 + y, 0, 1, 1, 1, armR, [[150, 154, 162]]); }
        else if (tool === 'pick') { part(n++, M.pickHead, 0.31, 1.4 + y, 0, 1, 1, 1, armR, [[130, 134, 142]]); }
        else if (tool === 'hammer') { part(n++, M.hammerHead, 0.31, 1.4 + y, 0, 1, 1, 1, armR, [[120, 124, 132]]); }
      }
    }
    /* profundidade de cada parte p/ ordenacao */
    for (i = 0; i < n; i++) {
      var p = parts[i];
      var wx = x + (p.ox * c + p.oz * s) * scale, wz = z - (p.ox * s) * scale + p.oz * c * scale;
      p.wx = wx; p.wz = wz; p.d = R.depthOf(wx, p.oy * scale, wz);
    }
    for (i = 1; i < n; i++) {
      var tp = parts[i], j = i - 1;
      while (j >= 0 && parts[j].d < tp.d) { parts[j + 1] = parts[j]; j--; }
      parts[j + 1] = tp;
    }
    for (i = 0; i < n; i++) {
      var q = parts[i];
      R.mesh(q.m, q.wx, q.oy * scale, q.wz, q.sx * scale, q.sy * scale, q.sz * scale, yaw, q.pitch, q.c, q.sh);
    }
    /* restaura referencias (o array foi reordenado; as proximas chamadas reescrevem tudo) */
  }

  function dogDraw(a) {
    var c = Math.cos(a.yaw), s = Math.sin(a.yaw), sw = Math.sin(a.phase) * 0.7 * a.mv, i, q, col = a.stray ? C.cap : C.capHead;
    function P(ox, oz) { return [a.x + ox * c + oz * s, a.z - ox * s + oz * c]; }
    var legs = [[-0.1, 0.22, sw], [0.1, 0.22, -sw], [-0.1, -0.22, -sw], [0.1, -0.22, sw]];
    for (i = 0; i < 4; i++) { q = P(legs[i][0], legs[i][1]); R.mesh(M.boxHang, q[0], 0.2, q[1], 0.07, 0.2, 0.07, a.yaw, legs[i][2], col, 1); }
    R.mesh(M.boxUp, a.x, 0.2, a.z, 0.24, 0.22, 0.58, a.yaw, 0, col, 1);
    q = P(0, 0.38); R.mesh(M.boxUp, q[0], 0.3, q[1], 0.18, 0.18, 0.2, a.yaw, 0, col, 1);
    q = P(0, -0.34); R.mesh(M.boxUp, q[0], 0.3, q[1], 0.06, 0.06, 0.22, a.yaw, 0, C.dark, 1);
  }
  function emaDraw(a) {
    var c = Math.cos(a.yaw), s = Math.sin(a.yaw), sw = Math.sin(a.phase) * 0.8 * a.mv, i, q, sh = a.flash > 0 ? 1.7 : 1, bob = Math.abs(Math.sin(a.phase)) * 0.04 * a.mv;
    function P(ox, oz) { return [a.x + ox * c + oz * s, a.z - ox * s + oz * c]; }
    for (i = 0; i < 2; i++) { q = P(i ? 0.1 : -0.1, 0); R.mesh(M.boxHang, q[0], 0.62, q[1], 0.06, 0.62, 0.06, a.yaw, i ? sw : -sw, C.emaLeg, sh); }
    R.mesh(M.boxUp, a.x, 0.6 + bob, a.z, 0.34, 0.36, 0.62, a.yaw, 0, C.ema, sh);
    q = P(0, 0.3); R.mesh(M.boxUp, q[0], 0.85 + bob, q[1], 0.09, 0.5, 0.09, a.yaw, 0, C.emaLeg, sh);
    q = P(0, 0.34); R.mesh(M.boxUp, q[0], 1.34 + bob, q[1], 0.12, 0.1, 0.2, a.yaw, 0, C.ema, sh);
  }
  function animal(a) {
    if (a.dog) { dogDraw(a); return; }
    if (a.ema) { emaDraw(a); return; }
    var c = Math.cos(a.yaw), s = Math.sin(a.yaw), sw = Math.sin(a.phase) * 0.7 * a.mv;
    var cap = a.kind === 'capybara', sh = a.flash > 0 ? 1.7 : 1;
    var bob = Math.abs(Math.sin(a.phase)) * 0.03 * a.mv;
    function P(ox, oz) { return [a.x + ox * c + oz * s, a.z - ox * s + oz * c]; }
    var legs = [[-0.16, 0.32, sw], [0.16, 0.32, -sw], [-0.16, -0.32, -sw], [0.16, -0.32, sw]], i, q;
    if (cap) {
      for (i = 0; i < 4; i++) { q = P(legs[i][0], legs[i][1] * 1.05); R.mesh(M.boxHang, q[0], 0.24, q[1], 0.1, 0.24, 0.1, a.yaw, legs[i][2], C.cap, sh); }
      R.mesh(M.boxUp, a.x, 0.2 + bob, a.z, 0.5, 0.4, 0.95, a.yaw, 0, a.big ? C.dark : C.cap, sh);
      if (a.big) { R.mesh(M.boxUp, a.x, 0.5 + bob, a.z, 0.62, 0.34, 1.05, a.yaw, 0, C.dark, sh); q = P(0, 0.95); R.mesh(M.boxUp, q[0], 0.34 + bob, q[1], 0.14, 0.14, 0.34, a.yaw, 0, C.capHead, sh); }
      q = P(0, 0.55); R.mesh(M.boxUp, q[0], 0.26 + bob, q[1], 0.32, 0.32, 0.36, a.yaw, 0, C.capHead, sh);
      q = P(0, 0.78); R.mesh(M.boxUp, q[0], 0.3 + bob, q[1], 0.2, 0.16, 0.1, a.yaw, 0, C.dark, sh);
    } else {
      for (i = 0; i < 4; i++) { q = P(legs[i][0] * 1.1, legs[i][1] * 1.5); R.mesh(M.boxHang, q[0], 0.34, q[1], 0.12, 0.34, 0.12, a.yaw, legs[i][2] * 1.2, C.jag, sh); }
      R.mesh(M.boxUp, a.x, 0.3 + bob, a.z, 0.46, 0.44, 1.2, a.yaw, 0, C.jag, sh);
      var sp = [[-0.12, 0.3], [0.12, -0.1], [-0.1, -0.4], [0.1, 0.5], [0, 0]];
      for (i = 0; i < sp.length; i++) { q = P(sp[i][0], sp[i][1]); R.mesh(M.boxUp, q[0], 0.74 + bob, q[1], 0.13, 0.03, 0.13, a.yaw, 0, C.jagDark, sh); }
      q = P(0, 0.78); R.mesh(M.boxUp, q[0], 0.46 + bob, q[1], 0.36, 0.34, 0.38, a.yaw, 0, C.jagHead, sh);
      q = P(0, -0.7); R.mesh(M.boxZ, q[0], 0.62 + bob, q[1], 0.09, 0.09, 0.75, a.yaw + Math.PI, -0.5, C.jag, sh);
    }
  }

  /* ---------- terreno ---------- */
  var GRASS = [74, 140, 60], SAND = [214, 196, 140], WATER = [46, 122, 170], DIRT = [140, 108, 74];
  function tileColor(x, z, t) {
    var ter = Wd.terrainAt(x, z);
    return ter;
  }
  function drawGround(px, pz, t) {
    var tile = S.q.tile, rad = S.q.dd, r2 = rad * rad;
    var x0 = Math.floor((px - rad) / tile), x1 = Math.floor((px + rad) / tile);
    var z0 = Math.floor((pz - rad) / tile), z1 = Math.floor((pz + rad) / tile);
    var near2 = S.q.near * S.q.near, a, b;
    var half = tile / 2;
    for (a = x0; a <= x1; a++) {
      for (b = z0; b <= z1; b++) {
        var cx = a * tile + half, cz = b * tile + half;
        var dx = cx - px, dz = cz - pz, d2 = dx * dx + dz * dz;
        if (d2 > r2) { continue; }
        if (d2 < near2) {
          for (var i = 0; i < 2; i++) {
            for (var j = 0; j < 2; j++) {
              var sx = a * tile + i * half, sz = b * tile + j * half;
              groundCell(sx, sz, sx + half, sz + half, a * 2 + i, b * 2 + j, t);
            }
          }
        } else {
          groundCell(a * tile, b * tile, a * tile + tile, b * tile + tile, a, b, t);
        }
      }
    }
  }
  /* biomas do anel externo (fora da regiao original de 80 m): Cerrado seco a oeste, Varzea umida a leste */
  var CERRADO = [158, 150, 72], VARZEA = [48, 122, 84], bTmp = [0, 0, 0];
  function biomeGrass(mx, mz) {
    var f = 0, tgt = null, k;
    if (mx < -76) { f = clamp((-mx - 76) / 12, 0, 1); tgt = CERRADO; }
    else if (mx > 76) { f = clamp((mx - 76) / 12, 0, 1); tgt = VARZEA; }
    if (!tgt) { return GRASS; }
    for (k = 0; k < 3; k++) { bTmp[k] = GRASS[k] + (tgt[k] - GRASS[k]) * f; }
    return bTmp;
  }
  function groundCell(x0, z0, x1, z1, ia, ib, t) {
    var mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
    var ter = Wd.terrainAt(mx, mz), col, br = 0.9 + T.hash2(ia, ib) * 0.2;
    if (ter === TERR.WATER) { col = WATER; br = 0.92 + 0.1 * Math.sin(t * 1.6 + mx * 0.9 + mz * 0.6); }
    else if (ter === TERR.SAND) { col = SAND; br = 0.94 + T.hash2(ia, ib) * 0.1; }
    else if (ter === TERR.DIRT) { col = DIRT; }
    else { col = biomeGrass(mx, mz); }
    R.quad(x0, z0, x1, z1, ter === TERR.WATER ? -0.12 : 0, col, br, true);
  }

  /* ---------- estrelas ---------- */
  var stars = [];
  (function () { var r = T.rng(5); for (var i = 0; i < 60; i++) { stars.push([r(), r() * 0.6, r()]); } })();

  /* ---------- efeitos do perfil Avancado ---------- */
  function skyXY(az, el) {
    var look = G.cam.yaw + Math.PI, d = az - look;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) > 1.25) { return null; }
    var x = R.W / 2 + R.F * Math.tan(d), y = R.H * 0.52 - R.F * Math.tan(el + G.cam.pitch);
    return [x, y];
  }
  function drawSkyFx(t) {
    var ctx = R.ctx, sun = G.sunLevel(), i, q, r, g, a;
    if (sun > -0.15) {                                         // sol
      q = skyXY(1.2, Math.asin(Math.max(-0.2, sun)) * 1.15);
      if (q) {
        r = R.F * 0.09; g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], r * 3.2);
        a = clamp(sun * 3 + 0.5, 0, 1);
        g.addColorStop(0, 'rgba(255,250,215,' + a + ')'); g.addColorStop(0.3, 'rgba(255,214,140,' + (a * 0.45) + ')'); g.addColorStop(1, 'rgba(255,190,110,0)');
        ctx.fillStyle = g; ctx.fillRect(q[0] - r * 3.2, q[1] - r * 3.2, r * 6.4, r * 6.4);
      }
    }
    if (sun < 0.1) {                                           // lua
      q = skyXY(1.2 + Math.PI, Math.asin(Math.min(0.9, -sun)) * 1.15);
      if (q) {
        r = R.F * 0.035; ctx.fillStyle = 'rgba(235,240,255,' + clamp(-sun * 3, 0, 0.9) + ')';
        ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.2832); ctx.fill();
      }
    }
    var cl = 0.2 * (1 - nightF) + 0.06;                        // nuvens
    ctx.fillStyle = 'rgba(' + (nightF > 0.5 ? '120,130,170' : '255,255,255') + ',' + cl + ')';
    for (i = 0; i < 7; i++) {
      q = skyXY(i * 0.95 + t * 0.006, 0.42 + (i % 3) * 0.1);
      if (!q) { continue; }
      r = R.F * (0.12 + (i % 3) * 0.04);
      ctx.beginPath(); ctx.ellipse ? ctx.ellipse(q[0], q[1], r, r * 0.22, 0, 0, 6.2832) : ctx.arc(q[0], q[1], r * 0.4, 0, 6.2832); ctx.fill();
    }
  }
  var vigCache = null, vigW = 0, vigH = 0;
  function drawGrade() {
    var ctx = R.ctx, W = R.W, H = R.H, sun = G.sunLevel();
    var dk = clamp(1 - Math.abs(sun) * 3.2, 0, 1);
    if (dk > 0.02) { ctx.fillStyle = 'rgba(255,140,60,' + (0.08 * dk) + ')'; ctx.fillRect(0, 0, W, H); }
    if (nightF > 0.02) { ctx.fillStyle = 'rgba(10,20,70,' + (0.14 * nightF) + ')'; ctx.fillRect(0, 0, W, H); }
    if (!vigCache || vigW !== W || vigH !== H) {
      vigW = W; vigH = H;
      vigCache = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.sqrt(W * W + H * H) * 0.55);
      vigCache.addColorStop(0, 'rgba(0,0,0,0)'); vigCache.addColorStop(1, 'rgba(0,0,0,0.42)');
    }
    ctx.fillStyle = vigCache; ctx.fillRect(0, 0, W, H);
  }

  /* ---------- quadro principal ---------- */
  S.draw = function (t) {
    var st = G.state, p = st.player, ctx = R.ctx, i, W = R.W, H = R.H;
    updateEnv();
    if (G.fpv && !G.demo) { R.setCamera(G.cam.x, 1.62, G.cam.z, G.cam.yaw, G.cam.pitch, 0.02); }
    else { R.setCamera(G.cam.x, 1.4, G.cam.z, G.cam.yaw, G.cam.pitch, G.cam.dist); }
    R.stats.faces = 0;
    R.sky();

    /* estrelas */
    if (S.q.stars && nightF > 0.35) {
      var hy = R.H * 0.52 - R.F * Math.tan(G.cam.pitch);
      ctx.fillStyle = 'rgba(255,255,240,' + ((nightF - 0.35) * 1.3) + ')';
      for (i = 0; i < stars.length && hy > 10; i++) { ctx.fillRect(stars[i][0] * W, stars[i][1] * hy, 1.5, 1.5); }
    }

    /* ceu avancado (so no perfil Avancado): sol/lua e nuvens */
    if (S.q.fx) { drawSkyFx(t); }

    /* montanhas distantes */
    var e = R.env, fs = e.fogStart, fe = e.fogEnd;
    e.fogStart = 55; e.fogEnd = 230;
    for (i = 0; i < G.world.peaks.length; i++) {
      var pk = G.world.peaks[i];
      R.mesh(M.peak, pk.x, 0, pk.z, pk.r, pk.h, pk.r, pk.rot, 0, C.peak);
    }
    e.fogStart = fs; e.fogEnd = fe;

    drawGround(G.cam.x, G.cam.z, t);

    /* vegetacao decorativa */
    var dl = G.world.decorGrid.query(G.cam.x, G.cam.z, S.q.decorR);
    var dr2 = S.q.decorR * S.q.decorR;
    for (i = 0; i < dl.length; i++) {
      var dc = dl[i], ddx = dc.x - G.cam.x, ddz = dc.z - G.cam.z;
      if (ddx * ddx + ddz * ddz > dr2) { continue; }
      if (dc.kind === 'grass') { R.mesh(M.tuft, dc.x, 0, dc.z, 0.35 * dc.sc, 0.55 * dc.sc, 0.35 * dc.sc, dc.rot, 0, C.grass[dc.c]); }
      else { R.mesh(M.head, dc.x, 0.2, dc.z, 0.1, 0.1, 0.1, 0, 0, C.flower[dc.c]); }
    }

    /* coleta de objetos */
    nItems = 0;
    var rl = G.world.resGrid.query(G.cam.x, G.cam.z, S.q.dd), dd2 = S.q.dd * S.q.dd;
    for (i = 0; i < rl.length; i++) {
      var o = rl[i], dx = o.x - G.cam.x, dz = o.z - G.cam.z;
      if (dx * dx + dz * dz > dd2) { continue; }
      var d = R.depthOf(o.x, 1, o.z);
      if (d < -3) { continue; }
      addItem(d, K_RES, o, null);
    }
    var ss = st.structs;
    for (i = 0; i < ss.length; i++) { addItem(R.depthOf(ss[i].x, 1, ss[i].z) + (ss[i].type === 'farm' ? 3 : 0), K_STRUCT, ss[i], null); }
    var ts = G.tribeStructs;
    for (i = 0; i < ts.length; i++) { var tdx = ts[i].x - p.x, tdz = ts[i].z - p.z; if (tdx * tdx + tdz * tdz < 3600) { addItem(R.depthOf(ts[i].x, 1, ts[i].z), K_STRUCT, ts[i], null); } }
    for (i = 0; i < G.npcs.length; i++) { if (!(G.npcs[i].down > 0)) { addItem(R.depthOf(G.npcs[i].x, 1, G.npcs[i].z), K_NPC, G.npcs[i], null); } }
    for (i = 0; i < G.raiders.length; i++) { if (!G.raiders[i].dead) { addItem(R.depthOf(G.raiders[i].x, 1, G.raiders[i].z), K_NPC, G.raiders[i], null); } }
    for (i = 0; i < G.animals.length; i++) {
      var an = G.animals[i];
      if (!an.dead) { addItem(R.depthOf(an.x, 1, an.z), K_ANIMAL, an, null); }
    }
    if (G.dog) { addItem(R.depthOf(G.dog.x, 1, G.dog.z), K_ANIMAL, G.dog, null); }
    if (G.stray) { addItem(R.depthOf(G.stray.x, 1, G.stray.z), K_ANIMAL, G.stray, null); }
    if (!G.demo && !(G.fpv)) { addItem(R.depthOf(p.x, 1, p.z), K_PLAYER, p, null); }
    if (G.build) { addItem(R.depthOf(G.build.x, 1, G.build.z), 7, G.build, null); }

    /* sombras */
    if (S.q.shadows) {
      for (i = 0; i < nItems; i++) {
        var it = items[i], k = it.k, so = it.o;
        if (k === K_RES) { if (!so.dead && so.type !== 'palm') { R.shadow(so.x, so.z, so.type === 'rock' ? so.r * 1.2 : (so.type === 'bush' ? so.r * 1.2 : so.r * 2.2), 0.22); } }
        else if (k === K_NPC || k === K_PLAYER || k === K_ANIMAL) { R.shadow(so.x, so.z, k === K_ANIMAL ? 0.6 : 0.4, 0.3); }
      }
    }

    /* anel de destaque do alvo */
    if (G.target && G.target.ref && !G.build) {
      var tr = G.target.ref;
      if (R.project(tr.x, 0.06, tr.z) > 0) {
        ctx.strokeStyle = 'rgba(255,214,90,0.85)'; ctx.lineWidth = 2;
        var rr = (G.target.kind === 'struct' ? 1.4 : (tr.r || 0.6) + 0.5) / R.depthOf(tr.x, 0, tr.z) * R.F;
        ctx.save(); ctx.translate(R.px, R.py); ctx.scale(1, Math.max(0.25, Math.sin(G.cam.pitch)));
        ctx.beginPath(); ctx.arc(0, 0, rr, 0, 6.2832); ctx.stroke(); ctx.restore();
      }
    }

    sortItems();
    var act = G.act;
    for (i = 0; i < nItems; i++) {
      var m = items[i], ob = m.o;
      switch (m.k) {
        case K_RES:
          if (ob.type === 'tree' || ob.type === 'palm') { drawTree(ob, ctx); }
          else if (ob.type === 'rock') { drawRock(ob); }
          else { drawBush(ob); }
          break;
        case K_STRUCT:
          drawStruct(ob, t);
          break;
        case K_NPC:
          if (ob.warrior || ob.raider) { human(ob.x, ob.z, ob.yaw, ob.pal, ob.phase, ob.mv, ob.act > 0 ? 'attack' : null, ob.act > 0 ? clamp(1 - ob.act / 0.5, 0, 1) : 0, 'spear', 1); }
          else { human(ob.x, ob.z, ob.yaw, ob.pal, ob.phase, ob.mv, ob.act > 0 ? 'work' : null, ob.act > 0 ? (t * 0.9 + ob.x) % 1 : 0, ob.act > 0 ? 'axe' : null, 1); }
          break;
        case K_ANIMAL:
          animal(ob);
          break;
        case K_PLAYER:
          var civ = D.CIVS[0], ci;
          for (ci = 0; ci < D.CIVS.length; ci++) { if (D.CIVS[ci].id === st.civ) { civ = D.CIVS[ci]; } }
          var pal = { skin: D.SKIN_TONES[st.skin] || civ.skin, cloth: D.CLOTH_COLORS[st.cloth] || civ.cloth, cloth2: civ.cloth2, hair: civ.hair };
          var tool = G.equipped(), at = null, au = 0;
          if (act) { at = act.type; au = act.t / act.dur; }
          human(p.x, p.z, p.yaw, pal, G.pAnim.phase, G.pAnim.mv, at, au, tool, 1);
          break;
        case 7:
          drawGhost(ob);
          break;
      }
    }

    /* brilho das fogueiras acesas a noite */
    if (S.q.glow && nightF > 0.12) {
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < ss.length; i++) {
        if (ss[i].type === 'fire' && ss[i].lit && R.project(ss[i].x, 0.5, ss[i].z) > 0) {
          var gr = 5.5 / R.depthOf(ss[i].x, 0.5, ss[i].z) * R.F * (0.92 + 0.08 * Math.sin(t * 11));
          var grd = ctx.createRadialGradient(R.px, R.py, 0, R.px, R.py, gr);
          grd.addColorStop(0, 'rgba(255,170,70,' + (0.45 * nightF) + ')'); grd.addColorStop(1, 'rgba(255,120,20,0)');
          ctx.fillStyle = grd; ctx.fillRect(R.px - gr, R.py - gr, gr * 2, gr * 2);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    /* pos-processamento leve (so no perfil Avancado): tom de horario e vinheta */
    if (S.q.fx) { drawGrade(); }

    /* rotulos de NPCs */
    ctx.textAlign = 'center';
    ctx.font = 'bold ' + Math.round(R.H / 34) + 'px sans-serif';
    for (i = 0; i < G.npcs.length; i++) {
      var n = G.npcs[i], dxn = n.x - p.x, dzn = n.z - p.z;
      if (dxn * dxn + dzn * dzn < 150 && R.project(n.x, 2.1, n.z) > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; var tw = ctx.measureText(n.name).width + 10;
        ctx.fillRect(R.px - tw / 2, R.py - 14, tw, 18);
        ctx.fillStyle = '#ffe9a8'; ctx.fillText(n.name, R.px, R.py);
      }
    }
    /* nome do jogador */
    if (!G.demo && R.project(p.x, 2.15, p.z) > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; var pw = ctx.measureText(st.name).width + 10;
      ctx.fillRect(R.px - pw / 2, R.py - 14, pw, 18);
      ctx.fillStyle = '#fff'; ctx.fillText(st.name, R.px, R.py);
    }
    /* barra de vida dos animais proximos */
    for (i = 0; i < G.animals.length; i++) {
      var aa = G.animals[i];
      if (aa.dead || aa.hp >= aa.maxhp) { continue; }
      if (R.project(aa.x, 1.3, aa.z) > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(R.px - 20, R.py, 40, 5);
        ctx.fillStyle = '#d94a4a'; ctx.fillRect(R.px - 19, R.py + 1, 38 * clamp(aa.hp / aa.maxhp, 0, 1), 3);
      }
    }
    /* barras de vida de guerreiros e invasores */
    for (i = 0; i < G.npcs.length; i++) {
      var wn = G.npcs[i];
      if (wn.warrior && wn.down <= 0 && wn.hp < wn.maxhp && R.project(wn.x, 2.0, wn.z) > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(R.px - 20, R.py + 8, 40, 5);
        ctx.fillStyle = '#5ab35a'; ctx.fillRect(R.px - 19, R.py + 9, 38 * clamp(wn.hp / wn.maxhp, 0, 1), 3);
      }
    }
    for (i = 0; i < G.raiders.length; i++) {
      var rr = G.raiders[i];
      if (!rr.dead && R.project(rr.x, 2.0, rr.z) > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(R.px - 20, R.py, 40, 5);
        ctx.fillStyle = '#d94a4a'; ctx.fillRect(R.px - 19, R.py + 1, 38 * clamp(rr.hp / rr.maxhp, 0, 1), 3);
      }
    }
    /* textos flutuantes */
    ctx.font = 'bold ' + Math.round(R.H / 28) + 'px sans-serif';
    for (i = 0; i < G.floaters.length; i++) {
      var f = G.floaters[i];
      if (R.project(f.x, f.y + f.t * 1.2, f.z) > 0) {
        ctx.globalAlpha = clamp(1.6 - f.t, 0, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillText(f.text, R.px + 1, R.py + 1);
        ctx.fillStyle = f.c; ctx.fillText(f.text, R.px, R.py);
        ctx.globalAlpha = 1;
      }
    }

    /* efeitos de tela */
    if (G.hurt > 0) { ctx.fillStyle = 'rgba(200,0,0,' + (0.35 * G.hurt / 0.4) + ')'; ctx.fillRect(0, 0, W, H); }
    if (G.fade) { var fa = Math.sin(Math.PI * clamp(G.fade.t / G.fade.dur, 0, 1)); ctx.fillStyle = 'rgba(0,0,0,' + clamp(fa * 1.15, 0, 1) + ')'; ctx.fillRect(0, 0, W, H); }
  };

  function drawGhost(b) {
    var ctx = R.ctx, def = b.def, r = def.radius;
    var col = b.valid ? [70, 230, 110] : [235, 70, 70];
    R.quad(b.x - r, b.z - r, b.x + r, b.z + r, 0.05, col, 1, false);
    ctx.globalAlpha = 0.6;
    var fake = { x: b.x, z: b.z, rot: b.rot, prog: 1, lit: false, type: b.id };
    if (b.id === 'farm') { fake.stage = 0; fake.grow = 0; }
    drawStruct(fake, 0);
    ctx.globalAlpha = 1;
  }

  S.portrait = function (cv, st) {
    var c = cv.getContext('2d'), w = cv.width, h = cv.height;
    var civ = D.CIVS[0], i;
    for (i = 0; i < D.CIVS.length; i++) { if (D.CIVS[i].id === st.civ) { civ = D.CIVS[i]; } }
    var skin = D.SKIN_TONES[st.skin] || civ.skin, cloth = D.CLOTH_COLORS[st.cloth] || civ.cloth;
    function css(a) { return 'rgb(' + a[0] + ',' + a[1] + ',' + a[2] + ')'; }
    var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a5a3a'); g.addColorStop(1, '#1d2d1f');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = css(cloth); c.beginPath(); c.moveTo(w * 0.1, h); c.lineTo(w * 0.2, h * 0.72); c.lineTo(w * 0.8, h * 0.72); c.lineTo(w * 0.9, h); c.fill();
    c.fillStyle = css(civ.hair); c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.3, 0, 6.2832); c.fill();
    c.fillStyle = css(skin); c.beginPath(); c.arc(w / 2, h * 0.46, w * 0.25, 0, 6.2832); c.fill();
    c.fillStyle = css(civ.hair); c.beginPath(); c.arc(w / 2, h * 0.34, w * 0.26, Math.PI, 0); c.fill();
    c.fillStyle = '#1b1208'; c.beginPath(); c.arc(w * 0.41, h * 0.48, w * 0.03, 0, 6.2832); c.arc(w * 0.59, h * 0.48, w * 0.03, 0, 6.2832); c.fill();
    c.strokeStyle = '#6b3a22'; c.lineWidth = 2; c.beginPath(); c.arc(w / 2, h * 0.55, w * 0.08, 0.2, Math.PI - 0.2); c.stroke();
  };
})();
