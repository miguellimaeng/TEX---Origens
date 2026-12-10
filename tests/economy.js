// Etapa 09: manutenção do exército, produção dos territórios, finanças.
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
  const day = () => G(() => { Math.random = () => 0.99; const g = TEX.Game; g.state.time = 1439; g.animals = []; for (let i = 0; i < 12; i++) { g.state.player.hp = g.state.player.maxhp; g.state.player.food = g.state.player.water = 90; g.update(0.1); } });
  await G(() => { const s = TEX.Game.state; s.quest = { id: 'q_nacao', done: true }; s.inv.shell = 50; s.army = { lanc: 4, arq: 0, clav: 0 }; });
  check('Manutenção = 1 colar por 3 soldados (4 soldados = 2)', (await G(() => TEX.Game.armyUpkeep())) === 2);
  const a = await G(() => TEX.Game.state.inv.shell); await day();
  const b = await G(() => TEX.Game.state.inv.shell);
  check('Novo dia cobra a manutenção', b === a - 2, a + '→' + b);
  await G(() => { TEX.Game.state.inv.shell = 0; }); await day();
  const d = await G(() => [TEX.Game.armyCount(), TEX.Game.state.inv.shell]);
  check('Sem colares, um soldado deserta', d[0] === 3 && d[1] === 0, d.join());
  await G(() => { const g = TEX.Game; g.state.army = { lanc: 0, arq: 0, clav: 0 }; g.state.map.owned.RJ = true; g.state.map.owned.RS = true; g.state.inv.stone = 0; g.state.inv.wood = 0; });
  const gd = await G(() => TEX.Game.landGoods());
  check('Territórios conquistados produzem bens (SE pedra, S madeira)', gd.stone === 4 && gd.wood === 2 * (await G(() => TEX.Game.stateDef('RS').val)), JSON.stringify(gd));
  await day();
  const inv = await G(() => [TEX.Game.state.inv.stone, TEX.Game.state.inv.wood]);
  check('Produção entra no inventário no novo dia', inv[0] >= 4 && inv[1] >= 2, inv.join());
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="army"]');
  check('Aba Exército mostra finanças', /Finanças por dia/i.test(await page.$eval('#modal-body', e => e.innerText)));
  check('0 erros de JS', errors.length === 0, errors.join('|'));
  console.log('RESUMO ECONOMIA ' + res.filter(Boolean).length + '/' + res.length);
  await browser.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
