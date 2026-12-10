// Etapas 10-11: herdeiros, eventos, objetivos e vitória.
const { chromium } = require('playwright');
const res = [];
function check(n, ok, extra) { res.push(ok); console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 576 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const G = (fn, a) => page.evaluate(fn, a);
  await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html'); await page.waitForTimeout(600);
  await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]'); await page.click('#create-go'); await page.waitForTimeout(500);
  await G(() => { const s = TEX.Game.state; s.quest = { id: 'q_nacao', done: true }; s.inv.shell = 100; s.inv.manioc = 50; });
  const h = await G(() => { const g = TEX.Game, s0 = g.state.inv.shell; const ok = g.haveHeir(); return [ok, s0 - g.state.inv.shell, g.state.dynasty.heirs]; });
  check('Herdeiro custa 20 colares e 10 mandioca', h[0] && h[1] === 20 && h[2] === 1, h.join());
  check('Limite de 3 herdeiros', (await G(() => { const g = TEX.Game; g.state.inv.shell = 200; g.haveHeir(); g.haveHeir(); return [g.haveHeir(), g.state.dynasty.heirs]; })).join() === 'false,3');
  const ev = await G(() => { const g = TEX.Game; g.state.inv.shell = 10; g.state.inv.manioc = 0; const ok = g.resolveEvent('merc', 'a'); return [ok, g.state.inv.shell, g.state.inv.manioc]; });
  check('Evento do mercador troca 4 colares por 6 mandioca', ev.join() === 'true,6,6', ev.join());
  check('Evento sem recursos é recusado', (await G(() => { const g = TEX.Game; g.state.inv.shell = 0; return g.resolveEvent('merc', 'a'); })) === false);
  const p0 = await G(() => TEX.Game.state.player.prestige);
  await G(() => { const g = TEX.Game; g.animals = []; g.state.time = 1439; Math.random = () => 0.99; for (let i = 0; i < 12; i++) { g.state.player.hp = g.state.player.maxhp; g.state.player.food = g.state.player.water = 90; g.update(0.1); } });
  check('Herdeiros rendem prestígio por dia', (await G(() => TEX.Game.state.player.prestige)) >= p0 + 3);
  // evento aparece em diálogo
  await G(() => { const g = TEX.Game; Math.random = () => 0.1; g.state.time = 1439; for (let i = 0; i < 12; i++) { g.state.player.hp = g.state.player.maxhp; g.state.player.food = g.state.player.water = 90; g.update(0.1); } });
  check('Evento diário abre um diálogo', await page.$eval('#d-btns', e => e.children.length >= 1));
  await page.click('#d-btns button:last-child');
  // vitória
  await G(() => { const g = TEX.Game, s = g.state; ['agri', 'armas', 'ervas', 'comercio', 'lideranca'].forEach(k => { s.techs[k] = true; }); s.player.prestige = 500; s.dynasty.heirs = 2; ['RJ', 'MG', 'ES', 'PR', 'SC', 'RS', 'GO', 'MS'].forEach(k => { s.map.owned[k] = true; }); });
  check('Todos os objetivos cumpridos → vitória', (await G(() => [TEX.Game.goalsDone(), TEX.Game.checkVictory(), TEX.Game.state.dynasty.won])).join() === '4,true,true');
  await page.click('#d-btns button'); await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="dynasty"]');
  const t = await page.$eval('#modal-body', e => e.innerText);
  check('Aba Dinastia mostra objetivos concluídos', /CONCLUÍDOS/i.test(t) && /herdeiros/i.test(t));
  const mig = await G(() => { const g = TEX.Game, o = JSON.parse(g.exportSave()); delete o.dynasty; return g.importSave(JSON.stringify(o)); });
  const mig2 = await G(() => { const d = TEX.Game.state.dynasty; return !!d && typeof d.heirs === 'number'; });
  check('Save antigo migra sem dinastia', mig2, String(mig));
  check('0 erros de JS', errors.length === 0, errors.join('|'));
  console.log('RESUMO DINASTIA ' + res.filter(Boolean).length + '/' + res.length);
  await browser.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
