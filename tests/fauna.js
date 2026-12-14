// v0.27: vegetação e fauna dos biomas do anel (Cerrado e Várzea).
const { chromium } = require('playwright');
const res = [];
function check(n, ok, extra) { res.push(ok); console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 900, height: 420 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const G = (fn, a) => page.evaluate(fn, a);
  await page.goto((process.env.BASE || 'http://localhost:8766') + '/index.html'); await page.waitForTimeout(600);
  await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]'); await page.click('#create-go'); await page.waitForTimeout(600);
  const veg = await G(() => {
    const rs = TEX.Game.world.res, out = { palmV: 0, treeV: 0, bushC: 0, treeC: 0, orig: 0, origChanged: 0 };
    rs.forEach(r => {
      const inOrig = Math.abs(r.x) <= 80 && Math.abs(r.z) <= 80;
      if (inOrig) { out.orig++; if (r.biome) out.origChanged++; return; }
      if (r.x > 76) { if (r.biome === 'varzea') out.palmV++; else if (r.type === 'tree') out.treeV++; }
      if (r.x < -76) { if (r.biome === 'cerrado') out.bushC++; else if (r.type === 'tree') out.treeC++; }
    });
    return out;
  });
  check('Várzea: parte das árvores virou palmeira (e sobraram árvores)', veg.palmV > 10 && veg.treeV > 10, JSON.stringify(veg));
  check('Cerrado: parte das árvores virou arbusto seco (e sobraram árvores)', veg.bushC > 10 && veg.treeC > 10, JSON.stringify(veg));
  check('Região original intocada (nenhum recurso com bioma)', veg.origChanged === 0 && veg.orig > 100, JSON.stringify(veg));
  const fa = await G(() => {
    const a = TEX.Game.animals, emas = a.filter(x => x.ema), cv = a.filter(x => x.region && x.region.xmin > 0 && !x.big && x.kind === 'capybara'), tv = a.filter(x => x.region && x.region.xmin > 0 && x.big);
    return { emas: emas.length, emasOk: emas.every(e => e.x < -78 && e.hp === 14 && e.drop === 3 && !e.hostile), cv: cv.length, cvOk: cv.every(e => e.x > 78), tv: tv.length, tvOk: tv.every(e => e.x > 78 && e.hp === 70) };
  });
  check('7 emas no Cerrado (vida 14, 3 de carne, não hostis)', fa.emas === 7 && fa.emasOk, JSON.stringify(fa));
  check('6 capivaras e 2 antas na Várzea', fa.cv === 6 && fa.cvOk && fa.tv === 2 && fa.tvOk, JSON.stringify(fa));
  const flee = await G(() => {
    const g = TEX.Game, p = g.state.player, e = g.animals.filter(x => x.ema)[0], c = g.animals.filter(x => x.kind === 'capybara' && !x.ema && !x.big)[0];
    g.animals = [e, c]; g.debugTeleport(e.x + 3, e.z); c.x = e.x; c.z = e.z + 30; // capivara longe
    // coloca outra capivara na mesma distância para comparar velocidades
    const c2 = Object.assign({}, c, { x: p.x + 3, z: p.z + 12, tx: p.x + 3, tz: p.z + 12 }); c2.x = p.x - 3; c2.z = p.z;
    g.animals = [e, c2]; const e0 = { x: e.x, z: e.z }, c0 = { x: c2.x, z: c2.z };
    for (let i = 0; i < 10; i++) { g.update(0.1); }
    return { ema: Math.hypot(e.x - e0.x, e.z - e0.z), cap: Math.hypot(c2.x - c0.x, c2.z - c0.z), st: e.st };
  });
  check('Ema foge mais rápido que a capivara', flee.st === 'flee' && flee.ema > flee.cap * 1.2, JSON.stringify(flee));
  const resp = await G(() => {
    const g = TEX.Game, e = g.animals.filter(x => x.ema)[0] || null;
    g.animals = []; const em = { kind: 'capybara', ema: true, region: TEX.Data.BIOME.cerrado, dead: true, respawn: 0, x: 0, z: 0, hp: 0, maxhp: 14, st: 'idle', t: 0, tx: 0, tz: 0, phase: 0, mv: 0, atk: 0, flash: 0 };
    g.animals.push(em); g.update(0.1);
    const n = g.animals[0];
    return { ema: n.ema, region: !!n.region, inBiome: n.x < -78, hp: n.hp };
  });
  check('Ema renasce como ema, no Cerrado', resp.ema && resp.region && resp.inBiome && resp.hp === 14, JSON.stringify(resp));
  await G(() => { const g = TEX.Game, e = null; g.animals = []; g.debugTeleport(-100, -20); g.state.time = 11 * 60; g.cam.pitch = 0.4; TEX.Scene.setQuality('advanced'); g.animals.push({ kind: 'capybara', ema: true, region: null, x: -100, z: -24, yaw: 0, hp: 14, maxhp: 14, st: 'idle', t: 5, tx: -100, tz: -24, phase: 0, mv: 0, atk: 0, flash: 0, dead: false, respawn: 0, hostile: false, drop: 3, xp: 20 }); });
  await page.waitForTimeout(600); await page.screenshot({ path: (process.argv[2] || '/tmp/shots') + '/fauna_ema.png' });
  check('Sem erros de página', errors.length === 0, errors.join(' | '));
  const ok = res.filter(Boolean).length; console.log(ok + '/' + res.length); await browser.close(); process.exit(ok === res.length ? 0 : 1);
})();
