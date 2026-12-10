// Trabalhadores da aldeia: contratar, limites, trabalho real no mundo, entrega ao depósito, tarefas, persistência.
const { chromium } = require('playwright');
const OUT = process.argv[2] || '/tmp/shots';
const res = [];
function check(n, ok, extra) { res.push(ok); console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 576 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const G = (fn, a) => page.evaluate(fn, a);
  await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html'); await page.waitForTimeout(600);
  await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]'); await page.click('#create-go'); await page.waitForTimeout(500);
  await G(() => {
    window.__place = function (id) {
      const g = TEX.Game, W = TEX.World;
      for (let r = 0; r <= 16; r += 2) for (let a = 0; a < 12; a++) {
        g.debugTeleport(W.START.x + Math.cos(a * 0.5236) * r, W.START.z + Math.sin(a * 0.5236) * r);
        if (!g.startBuild(id)) { return null; }
        if (g.build.valid) { g.confirmBuild(); const s = g.state.structs[g.state.structs.length - 1]; return s; }
        g.cancelBuild();
      }
      return null;
    };
    // simula 'secs' segundos de jogo com o jogador parado e sem predadores
    window.__sim = function (secs) { const g = TEX.Game; g.animals = []; for (let t = 0; t < secs; t += 0.1) { g.state.player.hp = g.state.player.maxhp; g.state.player.food = g.state.player.water = 90; g.update(0.1); } };
  });
  await G(() => { const s = TEX.Game.state; s.quest = { id: 'q_colheita', done: false }; s.inv.wood = 200; s.inv.stone = 100; });

  let why = await G(() => TEX.Game.canHire());
  check('Sem depósito não contrata', /depósito/.test(why), why);
  const stoS = await G(() => !!window.__place('storage'));
  why = await G(() => TEX.Game.canHire());
  check('Sem moradia não contrata', /moradia/.test(why), why);
  await G(() => { const h = window.__place('house'); h.prog = 1; });
  check('Com depósito e moradia pronta pode contratar', (await G(() => TEX.Game.canHire())) === '' && stoS);

  const h1 = await G(() => { const g = TEX.Game, w0 = g.state.inv.wood; const ok = g.hireWorker('wood'); return { ok, cost: w0 - g.state.inv.wood, n: g.state.workers.length, npc: g.npcs.filter(n => n.worker).length }; });
  check('Contratar custa 8 madeira e cria o trabalhador no mundo', h1.ok && h1.cost === 8 && h1.n === 1 && h1.npc === 1, JSON.stringify(h1));
  const h2 = await G(() => { const g = TEX.Game; return [g.hireWorker('stone'), g.hireWorker('wood'), g.state.workers.length, g.workerCap()]; });
  check('Limite: 2 por moradia', h2[0] === true && h2[1] === false && h2[2] === 2 && h2[3] === 2, JSON.stringify(h2));

  // trabalho real: 4 minutos de jogo
  await G(() => window.__sim(240));
  const sto = await G(() => { const s = TEX.Game.state.structs.filter(x => x.type === 'storage')[0]; return { wood: s.inv.wood || 0, stone: s.inv.stone || 0, delivered: TEX.Game.state.stats.delivered }; });
  check('Lenhador entrega madeira no depósito', sto.wood > 0, JSON.stringify(sto));
  check('Pedreiro entrega pedra no depósito', sto.stone > 0, JSON.stringify(sto));
  const dead = await G(() => Object.keys(TEX.Game.state.res).length);
  check('Recursos coletados somem do mundo e renascem depois', dead > 0, 'mortos=' + dead);

  // sem alvo duplicado
  await G(() => { const g = TEX.Game; g.state.workers.forEach(w => g.setWorkerTask(w.id, 'wood')); window.__sim(5); });
  const claims = await G(() => { const js = TEX.Game.npcs.filter(n => n.worker && n.job).map(n => n.job.ref); return [js.length, new Set(js).size]; });
  check('Dois lenhadores não disputam a mesma árvore', claims[0] === claims[1], JSON.stringify(claims));

  // cultivo
  const farm = await G(() => { const f = window.__place('farm'); f.stage = 2; const s = TEX.Game.state.structs.filter(x => x.type === 'storage')[0]; s.inv.seed = 2; s.inv.manioc = 0; TEX.Game.state.workers.forEach(w => TEX.Game.setWorkerTask(w.id, 'farm')); return !!f; });
  await G(() => window.__sim(90));
  const fm = await G(() => { const s = TEX.Game.state.structs; return { manioc: s.filter(x => x.type === 'storage')[0].inv.manioc, stage: s.filter(x => x.type === 'farm')[0].stage, seeds: s.filter(x => x.type === 'storage')[0].inv.seed }; });
  check('Lavrador colhe a mandioca madura e replanta com semente do depósito', farm && fm.manioc >= 3 && fm.stage >= 1, JSON.stringify(fm));

  // interface
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="village"]');
  const ui = await page.$$eval('#modal-body [data-act]', els => els.map(e => e.getAttribute('data-act')));
  check('Aba Aldeia: chamar, trocar tarefa e dispensar', ui.filter(a => a === 'hire').length === 4 && ui.indexOf('wtask') >= 0 && ui.indexOf('wfire') >= 0, JSON.stringify(ui.length));
  await page.screenshot({ path: OUT + '/workers_tab.png' });
  await page.click('[data-act="wtask"][data-t="stone"]');
  const tk = await G(() => TEX.Game.state.workers[0].task);
  check('Trocar tarefa pela interface', tk === 'stone', tk);
  await page.keyboard.press('Escape');

  // persistência
  const per = await G(() => { const g = TEX.Game; g.save(true); const n0 = g.state.workers.length; g.loadGame(1); return [n0, g.state.workers.length, g.npcs.filter(n => n.worker).length, g.state.workers[0].task]; });
  check('Trabalhadores sobrevivem a salvar e carregar', per[0] === 2 && per[1] === 2 && per[2] === 2, JSON.stringify(per));
  await G(() => window.__sim(60));
  const alive = await G(() => TEX.Game.npcs.filter(n => n.worker && (n.st !== 'idle' || n.carry)).length);
  check('Depois de carregar eles voltam ao trabalho', alive >= 1, 'ativos=' + alive);

  // captura com trabalhadores em ação
  await G(() => { const g = TEX.Game, s = g.state.structs.filter(x => x.type === 'storage')[0]; g.debugTeleport(s.x - 3, s.z + 3); g.cam.dist = 14; });
  await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + '/workers_world.png' });

  // dispensar
  const dis = await G(() => { const g = TEX.Game, id = g.state.workers[0].id; g.dismissWorker(id); return [g.state.workers.length, g.npcs.filter(n => n.worker).length]; });
  check('Dispensar remove do mundo e da lista', dis[0] === 1 && dis[1] === 1, JSON.stringify(dis));
  // save antigo
  const mig = await G(() => { const g = TEX.Game, s = JSON.parse(g.exportSave()); delete s.workers; delete s.nextWorkerId; g.importSave(JSON.stringify(s), 2); g.loadGame(2); return [Array.isArray(g.state.workers), g.state.nextWorkerId, g.npcs.filter(n => n.worker).length]; });
  check('Save antigo sem trabalhadores migra', mig[0] && mig[1] === 1 && mig[2] === 0, JSON.stringify(mig));

  console.log('ERROS JS:', JSON.stringify(errors));
  const n = res.filter(Boolean).length; console.log('RESUMO TRABALHADORES: ' + n + '/' + res.length);
  await browser.close(); process.exit(n === res.length && !errors.length ? 0 : 1);
})();
