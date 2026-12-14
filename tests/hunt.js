// v0.17: pesca rica (horário, isca, captura rara) e caça (anta).
const { chromium } = require('playwright');
const res = [];
function check(n, ok, extra) { res.push(ok); console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 800, height: 360 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const G = (fn, a) => page.evaluate(fn, a);
  await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html'); await page.waitForTimeout(600);
  await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]'); await page.click('#create-go'); await page.waitForTimeout(500);
  const riv = await G(() => {
    const g = TEX.Game, W = TEX.World;
    for (let x = -70; x < 70; x += 1) for (let z = -70; z < 70; z += 1) { if (W.riverDist(x, z) < 0.3 && W.terrainAt(x, z) !== W.TERRAIN.WATER) { return { x: x, z: z }; } }
    return null;
  });
  check('Há ponto à beira do rio', !!riv);
  await G(r => { const g = TEX.Game; g.animals = []; g.world.res.forEach(o => { if (Math.hypot(o.x - r.x, o.z - r.z) < 5) { o.dead = true; o.t = 1e6; } }); g.debugTeleport(r.x, r.z); const s = g.state; s.player.water = 100; s.inv.rod = 1; window.__rnd = Math.random; }, riv);
  async function fishOnce(hour, berries, rnd) {
    await G(a => { const s = TEX.Game.state; s.time = a.hour * 60 + 5; s.inv.berry = a.b; s.inv.fish = 0; s.inv.shell = 0; Math.random = () => a.r; }, { hour, b: berries, r: rnd });
    await page.waitForTimeout(300);
    await G(() => TEX.Game.interact(false)); await page.waitForTimeout(2600);
    return G(() => ({ fish: TEX.Game.state.inv.fish, shell: TEX.Game.state.inv.shell || 0, berry: TEX.Game.state.inv.berry || 0 }));
  }
  // sorteio fixo 0.95: falha no meio do dia sem isca; acerta de manhã com isca
  const mid = await fishOnce(12, 0, 0.95);
  check('Meio-dia sem isca, sorteio 0.95: nada mordeu', mid.fish === 0, JSON.stringify(mid));
  const dawn = await fishOnce(6, 1, 0.95);
  check('Madrugada + isca: chance sobe (sorteio 0.95 já pesca) e consome 1 fruta', dawn.fish >= 1 && dawn.berry === 0, JSON.stringify(dawn));
  const rare = await fishOnce(12, 0, 0.05);
  check('Sorteio baixo (<8%): Tucunaré dourado (3 peixes + conchas)', rare.fish === 3 && rare.shell >= 2 && rare.shell <= 4, JSON.stringify(rare));
  await G(() => { Math.random = window.__rnd; });
  // anta
  check('Anta existe no mundo novo (4 pelo mundo + 2 na Várzea)', await (async () => { await page.reload(); await page.waitForTimeout(600); await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="2"]'); await page.click('#create-go'); await page.waitForTimeout(500); return G(() => TEX.Game.animals.filter(a => a.big).length === 6); })());
  const hunt = await G(() => {
    const g = TEX.Game, an = g.animals.filter(a => a.big)[0];
    return { hp: an.hp, drop: an.drop, xp: an.xp, kind: an.kind, hostile: an.hostile };
  });
  check('Anta: 70 de vida, 6 carnes, 60 XP, não hostil', hunt.hp === 70 && hunt.drop === 6 && hunt.xp === 60 && !hunt.hostile, JSON.stringify(hunt));
  check('Sem erros de página', errors.length === 0, errors.join(' | '));
  const ok = res.filter(Boolean).length; console.log(ok + '/' + res.length); await browser.close(); process.exit(ok === res.length ? 0 : 1);
})();
