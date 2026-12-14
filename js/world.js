/* TEX ORIGINS - world.js
 * Regiao explorável (floresta com rio), geracao procedural determinística e grade espacial.
 */
(function () {
  'use strict';
  var T = window.TEX;
  var Wd = T.World = {};
  var HS0 = 80;                // regiao original (160 x 160): a geracao dela NAO muda, para manter saves antigos validos
  var HS = Wd.HS = 130;        // meia-largura total da regiao (260 x 260 unidades)

  /* ---------- grade espacial ---------- */
  function Grid(cell) { this.cell = cell; this.m = {}; this.out = []; }
  Grid.prototype.key = function (cx, cz) { return (cx + 200) * 1000 + (cz + 200); };
  Grid.prototype.add = function (o) {
    var k = this.key(Math.floor(o.x / this.cell), Math.floor(o.z / this.cell));
    (this.m[k] || (this.m[k] = [])).push(o);
  };
  /* retorna lista reutilizada (valida ate a proxima consulta) */
  Grid.prototype.query = function (x, z, r) {
    var out = this.out; out.length = 0;
    var c = this.cell, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c);
    var z0 = Math.floor((z - r) / c), z1 = Math.floor((z + r) / c);
    for (var a = x0; a <= x1; a++) {
      for (var b = z0; b <= z1; b++) {
        var l = this.m[this.key(a, b)];
        if (l) { for (var i = 0; i < l.length; i++) { out.push(l[i]); } }
      }
    }
    return out;
  };
  Wd.Grid = Grid;

  /* ---------- terreno ---------- */
  var TERRAIN = Wd.TERRAIN = { GRASS: 0, SAND: 1, WATER: 2, DIRT: 3 };

  Wd.riverX = function (z) {
    return 17 + 9 * Math.sin(z * 0.055) + 4 * Math.sin(z * 0.16 + 1.3);
  };
  Wd.riverHalf = function (z) {
    return 3.2 + 1.1 * Math.sin(z * 0.09 + 0.7);
  };
  /* distancia (com sinal) ate a margem: <0 dentro da agua */
  Wd.riverDist = function (x, z) {
    return Math.abs(x - Wd.riverX(z)) - Wd.riverHalf(z);
  };
  Wd.terrainAt = function (x, z) {
    var d = Wd.riverDist(x, z);
    if (d < 0) { return TERRAIN.WATER; }
    if (d < 1.6) { return TERRAIN.SAND; }
    /* clareira de terra batida perto da origem e manchas */
    var dd = Math.sqrt((x + 6) * (x + 6) + (z - 3) * (z - 3));
    if (dd < 3.2) { return TERRAIN.DIRT; }
    var n = Math.sin(x * 0.21 + 1.7) * Math.sin(z * 0.19 - 0.4) + Math.sin(x * 0.07 + z * 0.09);
    if (n > 1.45) { return TERRAIN.DIRT; }
    return TERRAIN.GRASS;
  };

  /* ---------- geracao ---------- */
  Wd.START = { x: -6, z: 3 };

  Wd.generate = function (seed) {
    var rnd = T.rng(seed || 1337);
    var world = { seed: seed, res: [], resGrid: new Grid(8), decor: [], decorGrid: new Grid(8), peaks: [] };
    var id = 0, tries, i;

    function farFromStart(x, z, r) {
      var dx = x - Wd.START.x, dz = z - Wd.START.z;
      return dx * dx + dz * dz > r * r;
    }
    function free(x, z, r) {
      var near = world.resGrid.query(x, z, r + 2.5);
      for (var j = 0; j < near.length; j++) {
        var o = near[j], dx = o.x - x, dz = o.z - z, rr = o.r + r;
        if (dx * dx + dz * dz < rr * rr) { return false; }
      }
      return true;
    }
    function addRes(type, x, z, r, extra) {
      var o = { id: id++, type: type, x: x, z: z, r: r, dead: false, hp: 0, maxhp: 0, t: 0, shake: 0, vr: (rnd() * 3) | 0, sc: 1, rot: rnd() * 6.28 };
      if (extra) { for (var k in extra) { if (extra.hasOwnProperty(k)) { o[k] = extra[k]; } } }
      o.hp = o.maxhp;
      world.res.push(o);
      world.resGrid.add(o);
      return o;
    }

    /* arvores: mais densas longe da origem e nas bordas */
    var treeTarget = 640, placed = 0;
    for (tries = 0; tries < 9000 && placed < treeTarget; tries++) {
      var x = (rnd() * 2 - 1) * (HS0 - 1.5), z = (rnd() * 2 - 1) * (HS0 - 1.5);
      var edge = Math.max(Math.abs(x), Math.abs(z)) > HS0 - 14;
      var dS = Math.sqrt((x - Wd.START.x) * (x - Wd.START.x) + (z - Wd.START.z) * (z - Wd.START.z));
      /* clareira inicial e acesso ao rio mais limpos */
      if (dS < 11 && !edge) { continue; }
      if (!edge && dS < 26 && rnd() < 0.45) { continue; }
      var ter = Wd.terrainAt(x, z);
      if (ter === TERRAIN.WATER || ter === TERRAIN.DIRT) { continue; }
      if (ter === TERRAIN.SAND && rnd() < 0.6) { continue; }
      /* manchas de floresta densa via ruido */
      var dens = 0.5 + 0.5 * Math.sin(x * 0.09 + 2.1) * Math.sin(z * 0.08 + 0.6);
      if (!edge && rnd() > 0.25 + dens * 0.9) { continue; }
      var sc = 0.85 + rnd() * 0.7;
      var palm = (ter === TERRAIN.SAND || Wd.riverDist(x, z) < 9) && rnd() < 0.45;
      if (!free(x, z, 0.9 * sc)) { continue; }
      addRes(palm ? 'palm' : 'tree', x, z, 0.55 * sc, { sc: sc, maxhp: 3, yield: palm ? 2 : 4 });
      placed++;
    }

    /* pedras: mais perto do rio e em afloramentos */
    var rockTarget = 130; placed = 0;
    for (tries = 0; tries < 5000 && placed < rockTarget; tries++) {
      var rx = (rnd() * 2 - 1) * (HS0 - 3), rz = (rnd() * 2 - 1) * (HS0 - 3);
      if (!farFromStart(rx, rz, 8.5)) { continue; }
      var ter2 = Wd.terrainAt(rx, rz);
      if (ter2 === TERRAIN.WATER) { continue; }
      var near = Wd.riverDist(rx, rz) < 7;
      if (!near && rnd() < 0.55) { continue; }
      var rs = 0.7 + rnd() * 0.9;
      if (!free(rx, rz, 0.8 * rs)) { continue; }
      addRes('rock', rx, rz, 0.75 * rs, { sc: rs, maxhp: 3, yield: 3 });
      placed++;
    }
    /* algumas pedras garantidas perto da clareira inicial */
    for (i = 0; i < 7; i++) {
      var ang = i * 0.9 + 0.4, rad = 9.5 + (i % 3) * 2.2;
      var px = Wd.START.x + Math.cos(ang) * rad, pz = Wd.START.z + Math.sin(ang) * rad;
      if (Wd.terrainAt(px, pz) !== TERRAIN.WATER && free(px, pz, 0.9)) { addRes('rock', px, pz, 0.6, { sc: 0.8, maxhp: 3, yield: 3 }); }
    }
    /* algumas arvores garantidas perto da clareira inicial */
    for (i = 0; i < 9; i++) {
      var ang2 = i * 0.7 + 0.2, rad2 = 10 + (i % 4) * 1.6;
      var tx = Wd.START.x + Math.cos(ang2) * rad2, tz = Wd.START.z + Math.sin(ang2) * rad2;
      var tt = Wd.terrainAt(tx, tz);
      if (tt !== TERRAIN.WATER && tt !== TERRAIN.DIRT && free(tx, tz, 1.1)) { addRes('tree', tx, tz, 0.55, { sc: 1.0, maxhp: 3, yield: 4 }); }
    }

    /* arbustos com frutas */
    placed = 0;
    for (tries = 0; tries < 4000 && placed < 90; tries++) {
      var bx = (rnd() * 2 - 1) * (HS0 - 3), bz = (rnd() * 2 - 1) * (HS0 - 3);
      var t3 = Wd.terrainAt(bx, bz);
      if (t3 !== TERRAIN.GRASS) { continue; }
      if (!farFromStart(bx, bz, 8.5)) { continue; }
      if (!free(bx, bz, 0.6)) { continue; }
      addRes('bush', bx, bz, 0.45, { sc: 0.8 + rnd() * 0.5, maxhp: 1, yield: 3 });
      placed++;
    }
    for (i = 0; i < 6; i++) {
      var ang3 = i * 1.1 + 1.0, rad3 = 9.5 + (i % 3) * 2;
      var qx = Wd.START.x + Math.cos(ang3) * rad3, qz = Wd.START.z + Math.sin(ang3) * rad3;
      if (Wd.terrainAt(qx, qz) === TERRAIN.GRASS && free(qx, qz, 0.8)) { addRes('bush', qx, qz, 0.45, { sc: 1, maxhp: 1, yield: 3 }); }
    }

    /* vegetacao decorativa (sem colisao) */
    for (tries = 0; tries < 4500 && world.decor.length < 1300; tries++) {
      var gx = (rnd() * 2 - 1) * HS0, gz = (rnd() * 2 - 1) * HS0;
      var t4 = Wd.terrainAt(gx, gz);
      if (t4 === TERRAIN.WATER) { continue; }
      var kind = rnd() < 0.12 ? 'flower' : 'grass';
      if (t4 === TERRAIN.SAND && kind === 'flower') { continue; }
      world.decor.push({ x: gx, z: gz, kind: kind, c: (rnd() * 3) | 0, sc: 0.6 + rnd() * 0.8, rot: rnd() * 6.28 });
      world.decorGrid.add(world.decor[world.decor.length - 1]);
    }


    /* ---- expansao (v0.14): anel novo ao redor da regiao original; usa o mesmo rng DEPOIS de tudo, ids novos ---- */
    function inRing(x, z) { return Math.abs(x) > HS0 || Math.abs(z) > HS0; }
    function ringPoint() {
      var x, z;
      do { x = (rnd() * 2 - 1) * (HS - 1.5); z = (rnd() * 2 - 1) * (HS - 1.5); } while (!inRing(x, z));
      return { x: x, z: z };
    }
    placed = 0;
    for (tries = 0; tries < 16000 && placed < 1100; tries++) {
      var q = ringPoint(), qedge = Math.max(Math.abs(q.x), Math.abs(q.z)) > HS - 14;
      var qt = Wd.terrainAt(q.x, q.z);
      if (qt === TERRAIN.WATER || qt === TERRAIN.DIRT) { continue; }
      if (qt === TERRAIN.SAND && rnd() < 0.6) { continue; }
      var qd = 0.5 + 0.5 * Math.sin(q.x * 0.09 + 2.1) * Math.sin(q.z * 0.08 + 0.6);
      if (!qedge && rnd() > 0.25 + qd * 0.9) { continue; }
      var qs = 0.85 + rnd() * 0.7, qpalm = (qt === TERRAIN.SAND || Wd.riverDist(q.x, q.z) < 9) && rnd() < 0.45;
      if (!free(q.x, q.z, 0.9 * qs)) { continue; }
      addRes(qpalm ? 'palm' : 'tree', q.x, q.z, 0.55 * qs, { sc: qs, maxhp: 3, yield: qpalm ? 2 : 4 });
      placed++;
    }
    placed = 0;
    for (tries = 0; tries < 8000 && placed < 230; tries++) {
      var r2 = ringPoint();
      if (Wd.terrainAt(r2.x, r2.z) === TERRAIN.WATER) { continue; }
      if (Wd.riverDist(r2.x, r2.z) >= 7 && rnd() < 0.55) { continue; }
      var r2s = 0.7 + rnd() * 0.9;
      if (!free(r2.x, r2.z, 0.8 * r2s)) { continue; }
      addRes('rock', r2.x, r2.z, 0.75 * r2s, { sc: r2s, maxhp: 3, yield: 3 });
      placed++;
    }
    placed = 0;
    for (tries = 0; tries < 8000 && placed < 160; tries++) {
      var b2 = ringPoint();
      if (Wd.terrainAt(b2.x, b2.z) !== TERRAIN.GRASS || !free(b2.x, b2.z, 0.6)) { continue; }
      addRes('bush', b2.x, b2.z, 0.45, { sc: 0.8 + rnd() * 0.5, maxhp: 1, yield: 3 });
      placed++;
    }
    var decorBefore = world.decor.length;
    for (tries = 0; tries < 12000 && world.decor.length < decorBefore + 2200; tries++) {
      var g2 = ringPoint();
      var g2t = Wd.terrainAt(g2.x, g2.z);
      if (g2t === TERRAIN.WATER) { continue; }
      var g2k = rnd() < 0.12 ? 'flower' : 'grass';
      if (g2t === TERRAIN.SAND && g2k === 'flower') { continue; }
      world.decor.push({ x: g2.x, z: g2.z, kind: g2k, c: (rnd() * 3) | 0, sc: 0.6 + rnd() * 0.8, rot: rnd() * 6.28 });
      world.decorGrid.add(world.decor[world.decor.length - 1]);
    }

    /* biomas do anel (v0.27): so troca o TIPO de alguns recursos ja gerados (sem novos sorteios: ids e ordem iguais).
       Varzea (x > 76): parte das arvores vira palmeira. Cerrado (x < -76): parte das arvores vira arbusto seco. */
    for (i = 0; i < world.res.length; i++) {
      var br = world.res[i];
      if (br.type !== 'tree' || !inRing(br.x, br.z)) { continue; }
      var bh = T.hash2(Math.floor(br.x), Math.floor(br.z));
      if (br.x > 76 && bh < 0.55) { br.type = 'palm'; br.yield = 2; br.biome = 'varzea'; }
      else if (br.x < -76 && bh < 0.55) { br.type = 'bush'; br.yield = 3; br.maxhp = 1; br.hp = 1; br.r = 0.45; br.sc = 0.9 + bh; br.biome = 'cerrado'; }
    }

    /* montanhas distantes (cenario) */
    for (i = 0; i < 34; i++) {
      var side = i % 4, t = (i / 34) * 4 % 1;
      var px2, pz2, off = HS + 28 + rnd() * 18;
      var along = (rnd() * 2 - 1) * (HS + 40);
      if (side === 0) { px2 = along; pz2 = -off; }
      else if (side === 1) { px2 = along; pz2 = off; }
      else if (side === 2) { px2 = -off; pz2 = along; }
      else { px2 = off; pz2 = along; }
      world.peaks.push({ x: px2, z: pz2, h: 22 + rnd() * 26, r: 18 + rnd() * 14, rot: rnd() * 6 });
    }
    return world;
  };
})();
