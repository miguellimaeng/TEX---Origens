// v0.14: mundo ampliado (260x260) e mapa do Brasil em tela cheia. Compatível com saves antigos (ids da região original inalterados).
const { chromium } = require('playwright');
const fs = require('fs');
const res = [];
function check(n, ok, extra) { res.push(ok); console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 800, height: 360 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const G = (fn, a) => page.evaluate(fn, a);
  await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html'); await page.waitForTimeout(600);
  await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]'); await page.click('#create-go'); await page.waitForTimeout(500);
  check('Região ampliada para 260 x 260', (await G(() => TEX.World.HS)) === 130);
  const oldSrc = process.env.OLD_WORLD && fs.existsSync(process.env.OLD_WORLD) ? fs.readFileSync(process.env.OLD_WORLD, 'utf8') : null;
  if (oldSrc) {
    const cmp = await G((src) => {
      const fake = { rng: TEX.rng }; new Function('window', src)({ TEX: fake });
      const seed = TEX.Game.world.seed, o = fake.World.generate(seed), n = TEX.Game.world;
      let same = 0, bad = 0; for (let i = 0; i < o.res.length; i++) { const a = o.res[i], b = n.res[i]; if (b && a.id === b.id && a.type === b.type && Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9) { same++; } else { bad++; } }
      return { oldN: o.res.length, newN: n.res.length, same, bad };
    }, oldSrc);
    check('Recursos da região original idênticos (saves antigos continuam válidos)', cmp.bad === 0 && cmp.same === cmp.oldN && cmp.newN > cmp.oldN, JSON.stringify(cmp));
  }
  const ring = await G(() => { const w = TEX.Game.world; let n = 0; w.res.forEach(r => { if (Math.abs(r.x) > 80 || Math.abs(r.z) > 80) { n++; } }); return [n, w.res.length]; });
  check('Há recursos no anel novo', ring[0] > 800, ring.join('/'));
  const walk = await G(() => { const g = TEX.Game; g.debugTeleport(120, -120); for (let i = 0; i < 20; i++) { g.update(0.1); } const p = g.state.player; return [Math.round(p.x), Math.round(p.z)]; });
  check('Dá para estar nos cantos novos do mundo', Math.abs(walk[0]) > 100 && Math.abs(walk[1]) > 100, walk.join());
  const over = await G(() => { const g = TEX.Game; g.debugTeleport(126, 126); g.input.ix = 1; g.input.iy = -1; for (let i = 0; i < 60; i++) { g.update(0.1); } g.input.ix = 0; g.input.iy = 0; const p = g.state.player; return Math.max(Math.abs(p.x), Math.abs(p.z)); });
  check('Limite do mundo respeitado', over <= 130, String(over));
  await page.waitForTimeout(500);
  await G(() => { const s = TEX.Game.state; s.quest = { id: 'q_nacao', done: true }; });
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="map"]');
  const small = await page.$eval('.mapbox', e => e.getBoundingClientRect().height);
  await page.click('[data-act="mapfull"]'); await page.waitForTimeout(200);
  const full = await page.$eval('.mapbox', e => e.getBoundingClientRect());
  check('Mapa do Brasil em tela cheia é maior e cabe na tela', full.height > small && full.bottom <= 360 + 1 && full.height > 300, small + ' -> ' + full.height + ' (bottom ' + full.bottom + ')');
  await page.click('[data-act="mapfull"]'); await page.waitForTimeout(200);
  check('Voltar às abas restaura o modal', (await page.$$('#tabs .tab')).length > 5 && (await page.$eval('#tabs', e => getComputedStyle(e).display)) !== 'none');
  check('0 erros de JS', errors.length === 0, errors.join('|'));
  console.log('RESUMO MUNDO ' + res.filter(Boolean).length + '/' + res.length);
  await browser.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
