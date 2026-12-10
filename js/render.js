/* TEX ORIGINS - render.js
 * Renderizador 3D low-poly sobre Canvas 2D (ES5). Funciona sem WebGL, inclusive no iOS 10.
 * Projecao em perspectiva real, malhas com iluminacao direcional, remocao de faces traseiras,
 * nevoa por distancia e ciclo dia/noite.
 */
(function () {
  'use strict';
  var T = window.TEX;
  var R = T.Render = {};

  var canvas, ctx;
  var W = 640, H = 360, F = 400, CX = 320, CY = 200;
  var NEAR = 0.6;
  var cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.6, dist: 9 };
  var fx, fy, fz, rx, rz, ux, uy, uz; // base da camera (ry = 0)
  var env = { mr: 1, mg: 1, mb: 1, light: 1, fog: [150, 190, 215], skyTop: [90, 150, 215], fogStart: 20, fogEnd: 48 };
  var LX = -0.45, LY = 0.8, LZ = -0.4; // direcao da luz (normalizada abaixo)
  (function () { var l = Math.sqrt(LX * LX + LY * LY + LZ * LZ); LX /= l; LY /= l; LZ /= l; })();

  R.W = 0; R.H = 0;

  R.init = function (cv) {
    canvas = cv; ctx = cv.getContext('2d');
    R.canvas = cv; R.ctx = ctx;
  };

  R.resize = function (cssW, cssH, scale) {
    W = Math.max(160, Math.floor(cssW * scale));
    H = Math.max(120, Math.floor(cssH * scale));
    canvas.width = W; canvas.height = H;
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    F = H * 0.95;
    CX = W / 2; CY = H * 0.52;
    R.W = W; R.H = H; R.F = F;
  };

  R.setCamera = function (tx, ty, tz, yaw, pitch, dist) {
    cam.yaw = yaw; cam.pitch = pitch; cam.dist = dist;
    var s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    cam.x = tx + s * cp * dist; cam.y = ty + sp * dist; cam.z = tz + c * cp * dist;
    fx = -s * cp; fy = -sp; fz = -c * cp;
    rx = c; rz = -s;
    ux = -s * sp; uy = cp; uz = -c * sp;
    R.cam = cam;
  };

  R.setEnv = function (e) {
    for (var k in e) { if (e.hasOwnProperty(k)) { env[k] = e[k]; } }
  };
  R.env = env;

  /* projeta ponto do mundo; retorna profundidade (<0 = atras da camera). resultado em R.px, R.py */
  R.project = function (x, y, z) {
    var dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    var vz = dx * fx + dy * fy + dz * fz;
    if (vz < NEAR) { return -1; }
    var vx = dx * rx + dz * rz;
    var vy = dx * ux + dy * uy + dz * uz;
    R.px = CX + vx / vz * F;
    R.py = CY - vy / vz * F;
    return vz;
  };
  R.depthOf = function (x, y, z) {
    return (x - cam.x) * fx + (y - cam.y) * fy + (z - cam.z) * fz;
  };

  /* ---------- cores ---------- */
  function fogT(d) {
    var t = (d - env.fogStart) / (env.fogEnd - env.fogStart);
    return t < 0 ? 0 : (t > 1 ? 1 : t);
  }
  R.fogT = fogT;
  function rgb(c, b, ft) {
    var r = c[0] * b * env.mr, g = c[1] * b * env.mg, bl = c[2] * b * env.mb;
    if (ft > 0) {
      var f = env.fog;
      r += (f[0] - r) * ft; g += (f[1] - g) * ft; bl += (f[2] - bl) * ft;
    }
    return 'rgb(' + (r > 255 ? 255 : r | 0) + ',' + (g > 255 ? 255 : g | 0) + ',' + (bl > 255 ? 255 : bl | 0) + ')';
  }
  R.rgb = rgb;

  /* ---------- ceu ---------- */
  R.sky = function () {
    var hy = CY - F * Math.tan(cam.pitch);
    var f = env.fog, tp = env.skyTop;
    var fogCss = 'rgb(' + (f[0] | 0) + ',' + (f[1] | 0) + ',' + (f[2] | 0) + ')';
    ctx.fillStyle = fogCss;
    ctx.fillRect(0, 0, W, H);
    if (hy > 0) {
      var g = ctx.createLinearGradient(0, 0, 0, hy);
      g.addColorStop(0, 'rgb(' + (tp[0] | 0) + ',' + (tp[1] | 0) + ',' + (tp[2] | 0) + ')');
      g.addColorStop(1, fogCss);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, Math.min(H, hy + 1));
    }
  };

  /* ---------- quadrilatero de chao ---------- */
  var qx = [0, 0, 0, 0], qy = [0, 0, 0, 0];
  R.quad = function (x0, z0, x1, z1, y, color, bright, seam) {
    var cxm = (x0 + x1) * 0.5, czm = (z0 + z1) * 0.5;
    var d = R.depthOf(cxm, y, czm);
    var ft = fogT(d);
    if (ft >= 1) { return false; }
    if (R.project(x0, y, z0) < 0) { return false; } qx[0] = R.px; qy[0] = R.py;
    if (R.project(x1, y, z0) < 0) { return false; } qx[1] = R.px; qy[1] = R.py;
    if (R.project(x1, y, z1) < 0) { return false; } qx[2] = R.px; qy[2] = R.py;
    if (R.project(x0, y, z1) < 0) { return false; } qx[3] = R.px; qy[3] = R.py;
    if ((qx[0] < 0 && qx[1] < 0 && qx[2] < 0 && qx[3] < 0) || (qx[0] > W && qx[1] > W && qx[2] > W && qx[3] > W)) { return false; }
    var col = rgb(color, bright, ft);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(qx[0], qy[0]); ctx.lineTo(qx[1], qy[1]); ctx.lineTo(qx[2], qy[2]); ctx.lineTo(qx[3], qy[3]);
    ctx.closePath();
    ctx.fill();
    if (seam) { ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke(); }
    return true;
  };

  /* ---------- malhas ---------- */
  function finishMesh(m) {
    var n = m.vx.length, cx = 0, cy = 0, cz = 0, i, k;
    for (i = 0; i < n; i++) { cx += m.vx[i]; cy += m.vy[i]; cz += m.vz[i]; }
    cx /= n; cy /= n; cz /= n;
    for (k = 0; k < m.faces.length; k++) {
      var f = m.faces[k], nx = 0, ny = 0, nz = 0, fcx = 0, fcy = 0, fcz = 0, L = f.idx.length;
      for (i = 0; i < L; i++) {
        var a = f.idx[i], b = f.idx[(i + 1) % L];
        nx += (m.vy[a] - m.vy[b]) * (m.vz[a] + m.vz[b]);
        ny += (m.vz[a] - m.vz[b]) * (m.vx[a] + m.vx[b]);
        nz += (m.vx[a] - m.vx[b]) * (m.vy[a] + m.vy[b]);
        fcx += m.vx[a]; fcy += m.vy[a]; fcz += m.vz[a];
      }
      fcx /= L; fcy /= L; fcz /= L;
      var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= len; ny /= len; nz /= len;
      if (nx * (fcx - cx) + ny * (fcy - cy) + nz * (fcz - cz) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      f.nx = nx; f.ny = ny; f.nz = nz;
    }
    return m;
  }

  /* caixa alinhada aos eixos locais */
  R.makeBox = function (x0, x1, y0, y1, z0, z1) {
    var m = { vx: [x0, x1, x1, x0, x0, x1, x1, x0], vy: [y0, y0, y0, y0, y1, y1, y1, y1], vz: [z0, z0, z1, z1, z0, z0, z1, z1], faces: [] };
    m.faces.push({ idx: [0, 1, 2, 3], c: 2 }); // base
    m.faces.push({ idx: [4, 5, 6, 7], c: 1 }); // topo
    m.faces.push({ idx: [0, 1, 5, 4], c: 0 });
    m.faces.push({ idx: [1, 2, 6, 5], c: 0 });
    m.faces.push({ idx: [2, 3, 7, 6], c: 0 });
    m.faces.push({ idx: [3, 0, 4, 7], c: 0 });
    return finishMesh(m);
  };

  /* solido de revolucao: aneis [{y,r}] de baixo para cima, n lados */
  R.makeRing = function (n, rings, rot, jitter, rnd) {
    var m = { vx: [], vy: [], vz: [], faces: [] }, k, i;
    for (k = 0; k < rings.length; k++) {
      for (i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 + (rot || 0) + (k % 2 ? Math.PI / n * 0.0 : 0);
        var rr = rings[k].r * (jitter && rnd ? (1 - jitter + rnd() * jitter * 2) : 1);
        m.vx.push(Math.cos(a) * rr); m.vy.push(rings[k].y); m.vz.push(Math.sin(a) * rr);
      }
    }
    for (k = 0; k < rings.length - 1; k++) {
      for (i = 0; i < n; i++) {
        var i2 = (i + 1) % n;
        m.faces.push({ idx: [k * n + i, k * n + i2, (k + 1) * n + i2, (k + 1) * n + i], c: 0 });
      }
    }
    var bot = [], top = [], last = rings.length - 1;
    for (i = 0; i < n; i++) { bot.push(i); top.push(last * n + i); }
    if (rings[0].r > 0.001) { m.faces.push({ idx: bot, c: 2 }); }
    if (rings[last].r > 0.001) { m.faces.push({ idx: top, c: 1 }); }
    return finishMesh(m);
  };

  /* ---------- desenho de malha ---------- */
  var PX = [], PY = [], VZ = [], WX = [], WY = [], WZ = [], BAD = [];
  var fOrd = [], fDep = [];
  var drawnFaces = 0;
  R.stats = { faces: 0 };

  R.mesh = function (m, x, y, z, sx, sy, sz, yaw, pitch, cols, shade) {
    var n = m.vx.length, i, k;
    var cyw = Math.cos(yaw), syw = Math.sin(yaw);
    var cp = 1, sp = 0;
    if (pitch) { cp = Math.cos(pitch); sp = Math.sin(pitch); }
    var dc = R.depthOf(x, y + sy * 0.5, z);
    if (dc < NEAR * 0.5) { return; }
    var ft = fogT(dc);
    if (ft >= 1) { return; }
    var bad = 0;
    for (i = 0; i < n; i++) {
      var lx = m.vx[i] * sx, ly = m.vy[i] * sy, lz = m.vz[i] * sz;
      if (pitch) { var ty = ly * cp - lz * sp; lz = ly * sp + lz * cp; ly = ty; }
      var wx = x + lx * cyw + lz * syw, wz = z - lx * syw + lz * cyw, wy = y + ly;
      WX[i] = wx; WY[i] = wy; WZ[i] = wz;
      var dx = wx - cam.x, dy = wy - cam.y, dz = wz - cam.z;
      var vz = dx * fx + dy * fy + dz * fz;
      VZ[i] = vz;
      if (vz < NEAR) { BAD[i] = 1; bad = 1; continue; }
      BAD[i] = 0;
      PX[i] = CX + (dx * rx + dz * rz) / vz * F;
      PY[i] = CY - (dx * ux + dy * uy + dz * uz) / vz * F;
    }
    var nf = 0, faces = m.faces;
    for (k = 0; k < faces.length; k++) {
      var f = faces[k], idx = f.idx, L = idx.length, skip = false, dsum = 0;
      for (i = 0; i < L; i++) { if (BAD[idx[i]]) { skip = true; break; } dsum += VZ[idx[i]]; }
      if (skip) { continue; }
      /* normal em coordenadas do mundo */
      var nx = f.nx, ny = f.ny, nz = f.nz;
      if (pitch) { var tny = ny * cp - nz * sp; nz = ny * sp + nz * cp; ny = tny; }
      var wnx = nx * cyw + nz * syw, wnz = -nx * syw + nz * cyw, wny = ny;
      var a0 = idx[0];
      if (wnx * (cam.x - WX[a0]) + wny * (cam.y - WY[a0]) + wnz * (cam.z - WZ[a0]) <= 0) { continue; }
      var dif = wnx * LX + wny * LY + wnz * LZ;
      if (dif < 0) { dif = 0; }
      f.bright = 0.52 + 0.48 * dif;
      f.wn = 1; // marcador
      fOrd[nf] = k; fDep[nf] = dsum / L; nf++;
    }
    /* ordena de tras para frente (insercao; poucas faces) */
    for (i = 1; i < nf; i++) {
      var kk = fOrd[i], dd = fDep[i], j = i - 1;
      while (j >= 0 && fDep[j] < dd) { fOrd[j + 1] = fOrd[j]; fDep[j + 1] = fDep[j]; j--; }
      fOrd[j + 1] = kk; fDep[j + 1] = dd;
    }
    var sh = shade || 1;
    for (i = 0; i < nf; i++) {
      var face = faces[fOrd[i]], ids = face.idx, ci = face.c;
      var col = cols[ci < cols.length ? ci : cols.length - 1];
      ctx.fillStyle = rgb(col, face.bright * sh, ft);
      ctx.beginPath();
      ctx.moveTo(PX[ids[0]], PY[ids[0]]);
      for (var q = 1; q < ids.length; q++) { ctx.lineTo(PX[ids[q]], PY[ids[q]]); }
      ctx.closePath();
      ctx.fill();
    }
    R.stats.faces += nf;
  };

  /* sombra circular achatada no chao */
  R.shadow = function (x, z, r, alpha) {
    var d = R.project(x, 0.02, z);
    if (d < 0) { return; }
    var cxp = R.px, cyp = R.py;
    var rr = r / d * F;
    if (rr < 1.5) { return; }
    var squash = Math.max(0.25, Math.sin(cam.pitch));
    ctx.save();
    ctx.translate(cxp, cyp);
    ctx.scale(1, squash);
    ctx.fillStyle = 'rgba(0,0,0,' + (alpha * (1 - fogT(d))) + ')';
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
})();
