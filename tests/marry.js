// v0.23: casamento diplomático.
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
  await G(() => { Math.random = () => 0.99; TEX.Game.animals = []; });
  const w1 = await G(() => TEX.Game.marryWhy('itamar'));
  check('Sem aliança: não pode casar', /aliado/i.test(w1), w1);
  await G(() => { const g = TEX.Game; g.tribe('itamar').ally = true; g.state.inv.shell = 0; g.state.inv.manioc = 0; });
  const w2 = await G(() => TEX.Game.marryWhy('itamar'));
  check('Aliado, sem presentes: não pode casar', /presentes/i.test(w2), w2);
  const r = await G(() => {
    const g = TEX.Game, s = g.state; s.inv.shell = 15; s.inv.manioc = 10; const p0 = s.player.prestige, m0 = g.maxHeirs();
    const ok = g.marry('itamar');
    return { ok, spouse: s.dynasty.spouse, rel: g.tribe('itamar').rel, shell: s.inv.shell, manioc: s.inv.manioc, dp: s.player.prestige - p0, m0, m1: g.maxHeirs() };
  });
  check('Casar: consome presentes, +12 prestígio, relação 100', r.ok && r.spouse === 'itamar' && r.rel === 100 && r.shell === 3 && r.manioc === 2 && r.dp === 12, JSON.stringify(r));
  check('Vaga extra de herdeiro (3 → 4)', r.m0 === 3 && r.m1 === 4);
  const again = await G(() => { const g = TEX.Game; g.tribe('tuira').ally = true; g.state.inv.shell = 20; g.state.inv.manioc = 20; return g.marryWhy('tuira'); });
  check('Só um casamento por dinastia', /selou/i.test(again), again);
  const heirs = await G(() => { const g = TEX.Game, s = g.state; s.dynasty.heirs = 3; return g.heirWhy(); });
  check('Com casamento, 3 herdeiros ainda permite o 4º', heirs === '', heirs);
  await G(() => { TEX.Game.state.dynasty.heirs = 0; });
  // aba Dinastia
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="dynasty"]'); await page.waitForTimeout(300);
  const txt = await G(() => document.body.innerText);
  check('Aba Dinastia mostra o casamento', /Casamento: Povo do Alto Rio/i.test(txt));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  // save/migração
  const sv = await G(() => TEX.Game.exportSave());
  const old = await G(t => { const o = JSON.parse(t); delete o.dynasty.spouse; return JSON.stringify(o); }, sv);
  const err = await G(t => { const e = TEX.Game.importSave(t, 2); TEX.Game.loadGame(2); return e; }, old);
  check('Save sem casamento migra', err === '', err);
  const sp = await G(() => TEX.Game.state.dynasty.spouse);
  check('Migração define spouse vazio', sp === '', JSON.stringify(sp));
  const err2 = await G(t => { const e = TEX.Game.importSave(t, 2); TEX.Game.loadGame(2); return e; }, sv);
  const sp2 = await G(() => TEX.Game.state.dynasty.spouse);
  check('Save com casamento preserva o cônjuge', err2 === '' && sp2 === 'itamar', sp2);
  // cônjuge no mundo, cuidados, sucessão
  const sx = await G(() => { const g = TEX.Game; const n = g.npcs.filter(x => x.spouse)[0]; return n ? { name: n.name, near: Math.hypot(n.x - TEX.World.START.x, n.z - TEX.World.START.z) } : null; });
  check('Cônjuge aparece na aldeia após carregar o save', sx && sx.name === 'Moema' && sx.near < 8, JSON.stringify(sx));
  const care = await G(() => { const g = TEX.Game, p = g.state.player; p.hp = 10; p.food = 5; const a = g.spouseCare(); const hp = p.hp, mx = p.maxhp; const b = g.spouseCare(); return { a, b, full: hp === mx }; });
  check('Cuidados curam uma vez por dia', care.a === true && care.full && care.b === false, JSON.stringify(care));
  await G(() => { TEX.Game.state.day++; });
  check('No dia seguinte pode receber de novo', await G(() => { TEX.Game.state.player.hp = 5; return TEX.Game.spouseCare(); }));
  const su = await G(() => { const g = TEX.Game, s = g.state; s.dynasty.heirs = 1; g.damagePlayer(9999); return { hp: s.player.hp / s.player.maxhp, succ: s.dynasty.successions }; });
  check('Com herdeiro, desmaio vira sucessão (recupera 85%)', su.hp > 0.8 && su.succ === 1, JSON.stringify(su));
  const su0 = await G(() => { const g = TEX.Game, s = g.state; s.dynasty.heirs = 0; g.damagePlayer(9999); return { hp: s.player.hp / s.player.maxhp, succ: s.dynasty.successions }; });
  check('Sem herdeiro, recupera só 60%', su0.hp > 0.55 && su0.hp < 0.65 && su0.succ === 1, JSON.stringify(su0));
  check('Sem erros de página', errors.length === 0, errors.join(' | '));
  const ok = res.filter(Boolean).length; console.log(ok + '/' + res.length); await browser.close(); process.exit(ok === res.length ? 0 : 1);
})();
