// v0.18: cão companheiro e furtividade.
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
  const sd = await G(() => { const g = TEX.Game, s = g.stray; return s ? { d: Math.hypot(s.x - TEX.World.START.x, s.z - TEX.World.START.z), w: TEX.World.terrainAt(s.x, s.z) === TEX.World.TERRAIN.WATER } : null; });
  check('Cão vira-lata existe a 34–52 m do início, em terra', sd && sd.d >= 33 && sd.d <= 53 && !sd.w, JSON.stringify(sd));
  // sem carne: não adota
  const no = await G(() => { const g = TEX.Game; g.animals = []; g.debugTeleport(g.stray.x + 1, g.stray.z); g.state.inv.meat = 0; g.state.inv.cooked = 0; return g.adoptDog(); });
  check('Sem carne o cão não confia', no === false);
  await page.waitForTimeout(300);
  await G(() => { TEX.Game.state.inv.meat = 2; });
  const lbl = await G(() => { TEX.Game.update(0.1); return TEX.Game.target && TEX.Game.target.label; });
  check('Rótulo "Oferecer carne ao cão"', /cão/i.test(lbl || ''), lbl);
  const ad = await G(() => { const g = TEX.Game; g.interact(false); return { has: g.state.dog.has, meat: g.state.inv.meat, dog: !!g.dog, stray: !!g.stray, st: g.state.stats.dog }; });
  check('Adotar: consome 1 carne e cão passa a acompanhar', ad.has && ad.meat === 1 && ad.dog && !ad.stray && ad.st === 1, JSON.stringify(ad));
  const fol = await G(() => { const g = TEX.Game; g.debugTeleport(g.state.player.x + 25, g.state.player.z); for (let i = 0; i < 120; i++) g.update(0.1); return Math.hypot(g.dog.x - g.state.player.x, g.dog.z - g.state.player.z); });
  check('Cão segue o jogador', fol < 6, fol.toFixed(1));
  const bite = await G(() => {
    const g = TEX.Game, p = g.state.player; g.raiders = [];
    const rd = { raider: true, name: 'Invasor', x: p.x + 5, z: p.z, yaw: 0, phase: 0, mv: 0, act: 0, hp: 46, maxhp: 46, atk: 0, flash: 0, dead: false, tool: 'spear', speed: 0 };
    g.raiders.push(rd); let toast = 0;
    for (let i = 0; i < 60; i++) { rd.x = p.x + 5; rd.z = p.z; g.update(0.1); }
    return rd.hp;
  });
  check('Cão ataca invasor próximo', bite < 46, String(bite));
  await G(() => { TEX.Game.raiders = []; });
  // furtividade
  const hid = await G(() => {
    const g = TEX.Game, W = TEX.World, r = g.world.res.filter(o => o.type === 'tree' && !o.dead)[0];
    g.input.run = false; g.debugTeleport(r.x + 1.2, r.z); g.hideT = 0; g.update(0.1); const a = g.hidden;
    const open = { x: 0, z: 0 };
    return a;
  });
  check('Perto de árvore: escondido', hid === true);
  const vis = await G(() => {
    const g = TEX.Game; g.world.res.forEach(o => { if (Math.hypot(o.x - g.state.player.x, o.z - g.state.player.z) < 4) { o.dead = true; o.t = 1e6; } });
    g.hideT = 0; g.update(0.1); return g.hidden;
  });
  check('Longe de vegetação: visível', vis === false);
  const aggro = await G(() => {
    const g = TEX.Game, p = g.state.player, W = TEX.World;
    function trial(hidden) {
      g.animals = []; const j = { kind: 'jaguar', x: p.x + 5, z: p.z, yaw: 0, hp: 48, maxhp: 48, st: 'idle', t: 5, tx: 0, tz: 0, phase: 0, mv: 0, atk: 0, flash: 0, dead: false, respawn: 0, hostile: true, drop: 3, xp: 40 };
      g.animals.push(j); g.hidden = hidden; g.hideT = 99; g.state.time = 12 * 60;
      g.update(0.05); return j.st;
    }
    return { vis: trial(false), hid: trial(true) };
  });
  check('Jaguar a 5 m: visível → persegue; escondido → ignora', aggro.vis === 'chase' && aggro.hid !== 'chase', JSON.stringify(aggro));
  const sv = await G(() => { const g = TEX.Game; g.save(true); const t = g.exportSave(); return t; });
  const ld = await G(t => { const g = TEX.Game; const e = g.importSave(t, 2); return e; }, sv);
  check('Save inclui o cão', ld === '', ld);
  check('Sem erros de página', errors.length === 0, errors.join(' | '));
  const ok = res.filter(Boolean).length; console.log(ok + '/' + res.length); await browser.close(); process.exit(ok === res.length ? 0 : 1);
})();
