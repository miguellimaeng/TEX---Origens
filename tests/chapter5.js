// Capítulo V: Casa do Conselho, tecnologias (efeitos reais), população, monumento, eras, persistência, save antigo.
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
      for (let r = 0; r <= 24; r += 2) for (let a = 0; a < 12; a++) {
        g.debugTeleport(W.START.x + Math.cos(a * 0.5236) * r, W.START.z + Math.sin(a * 0.5236) * r);
        if (!g.startBuild(id)) { return null; }
        if (g.build.valid) { g.confirmBuild(); return g.state.structs[g.state.structs.length - 1]; }
        g.cancelBuild();
      }
      return null;
    };
    window.__sim = function (secs) { const g = TEX.Game; g.animals = []; for (let t = 0; t < secs; t += 0.1) { g.state.player.hp = g.state.player.maxhp; g.state.player.food = g.state.player.water = 90; g.update(0.1); } };
  });
  await G(() => { const s = TEX.Game.state; s.quest = { id: 'q_nacao', done: true }; s.flags.metYara = true; Object.assign(s.inv, { wood: 400, stone: 300, shell: 60, berry: 40, manioc: 30 }); });
  const yara = await G(() => { const g = TEX.Game, y = g.npcs.filter(n => n.id === 'yara')[0]; g.debugTeleport(y.x + 1, y.z); g.ui.dialog(y); return document.body.innerText.indexOf('Iniciar Capítulo V') >= 0; });
  check('Yara oferece "Iniciar Capítulo V" após o IV', yara);
  await G(() => { const b = [].slice.call(document.querySelectorAll('button')).filter(x => /Iniciar Capítulo V/.test(x.textContent))[0]; if (b) { b.click(); } });
  check('Missão q_ascensao ativa', (await G(() => TEX.Game.state.quest.id)) === 'q_ascensao');
  check('Era atual: Era do Conhecimento', (await G(() => TEX.Game.era())) === 'Era do Conhecimento', await G(() => TEX.Game.era()));

  // sem a casa não pesquisa; monumento bloqueado
  check('Sem a Casa do Conselho não pesquisa', /Construa a Casa/.test(await G(() => TEX.Game.researchWhy('agri'))));
  check('Monumento exige 3 tecnologias', (await G(() => TEX.Game.startBuild('monument'))) === false);
  const hall = await G(() => { const w0 = TEX.Game.state.inv.wood, s0 = TEX.Game.state.inv.shell; const h = window.__place('hall'); return h ? [w0 - TEX.Game.state.inv.wood, s0 - TEX.Game.state.inv.shell, TEX.Game.state.stats.hall] : null; });
  check('Casa do Conselho custa 30 madeira + 5 colares', hall && hall[0] === 30 && hall[1] === 5 && hall[2] === 1, JSON.stringify(hall));

  // efeitos reais das tecnologias
  const base = await G(() => { const g = TEX.Game; g.state.inv.spear = 1; return { atk: g.state.player.maxhp, sell: g.sellValue('itamar', TEX.Data.SELL[0]), wcap: g.workerCap(), gcap: g.warriorCap() }; });
  const r1 = await G(() => { const g = TEX.Game, s0 = g.state.inv.shell, w0 = g.state.inv.wood; const ok = g.research('agri'); return [ok, s0 - g.state.inv.shell, w0 - g.state.inv.wood, g.hasTech('agri'), g.state.stats.techs]; });
  check('Pesquisar consome o custo e registra', r1[0] && r1[1] === 4 && r1[2] === 10 && r1[3] && r1[4] === 1, JSON.stringify(r1));
  check('Não pesquisa duas vezes', (await G(() => TEX.Game.research('agri'))) === false);
  await G(() => { TEX.Game.research('ervas'); });
  const hp = await G(() => TEX.Game.state.player.maxhp);
  check('Ervas medicinais: pelo menos +10 de vida máxima', hp >= base.atk + 10, base.atk + ' → ' + hp);
  await G(() => { TEX.Game.research('comercio'); });
  const sv = await G(() => TEX.Game.sellValue('itamar', TEX.Data.SELL[0]));
  check('Rotas de troca: +20% nas vendas', sv >= 5 && sv > base.sell, base.sell + ' → ' + sv);
  await G(() => { TEX.Game.research('lideranca'); });
  const caps = await G(() => ({ w: TEX.Game.workerCap(), g: TEX.Game.warriorCap() }));
  check('Conselho de anciãos: +2 vagas de cada', caps.w === base.wcap + 2 && caps.g === base.gcap + 2, JSON.stringify(caps) + ' vs ' + base.wcap + '/' + base.gcap);

  // lavoura mais rápida
  const gr = await G(() => {
    const g = TEX.Game; const f = { type: 'farm', x: 0, z: 0, rot: 0, prog: 1, stage: 1, grow: 0 }; g.state.structs.push(f);
    const k = TEX.Game.hasTech('agri'); window.__sim(10); const withT = f.grow; g.state.techs.agri = false; f.grow = 0; window.__sim(10); const without = f.grow; g.state.techs.agri = true; g.state.structs.pop();
    return [k, withT, without];
  });
  check('Roça aprimorada acelera o cultivo', gr[0] && gr[1] > gr[2] * 1.2, JSON.stringify(gr));

  // população 8 e monumento
  const pop = await G(() => {
    const g = TEX.Game; g.state.inv.wood = 600; g.state.inv.stone = 400;
    for (let i = 0; i < 4; i++) { const h = window.__place('house'); if (h) { h.prog = 1; } }
    window.__place('storage'); window.__place('camp'); window.__place('camp');
    let w = 0, wr = 0;
    for (let i = 0; i < 6; i++) { if (g.hireWorker('wood')) { w++; } }
    for (let i = 0; i < 6; i++) { if (g.recruitWarrior()) { wr++; } }
    window.__sim(1);
    return { w, wr, pop: g.state.stats.pop };
  });
  check('População: 8+ habitantes (trabalhadores + guerreiros)', pop.pop >= 8, JSON.stringify(pop));
  const mon = await G(() => { const g = TEX.Game; g.state.inv.wood = 200; g.state.inv.stone = 200; g.state.inv.shell = 40; const m = window.__place('monument'); window.__sim(2); return [!!m, g.state.stats.monument, g.state.quest.done]; });
  check('Monumento erguido conclui a missão', mon[0] && mon[1] === 1 && mon[2] === true, JSON.stringify(mon));
  check('Era das Civilizações', (await G(() => TEX.Game.era())) === 'Era das Civilizações');
  await page.click('#d-btns button'); await page.waitForTimeout(200);

  // interface
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="village"]');
  const ui = await page.$eval('#modal-body', e => e.innerText);
  check('Aba Aldeia mostra Conselho e tecnologias', /conselho/i.test(ui) && /roça aprimorada/i.test(ui) && /era das civiliza/i.test(ui));
  await page.keyboard.press('Escape');

  // captura do monumento e da casa
  await G(() => { const g = TEX.Game, m = g.state.structs.filter(s => s.type === 'monument')[0]; g.debugTeleport(m.x - 4, m.z + 4); g.cam.dist = 13; g.state.time = 12 * 60; });
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + '/monument.png' });

  const per = await G(() => { const g = TEX.Game; g.save(true); g.loadGame(1); return [g.techCount(), g.state.stats.monument, g.hasHall()]; });
  check('Tecnologias e construções sobrevivem a salvar/carregar', per[0] === 4 && per[1] === 1 && per[2] === true, JSON.stringify(per));
  const mig = await G(() => { const g = TEX.Game, s = JSON.parse(g.exportSave()); delete s.techs; delete s.stats.techs; delete s.stats.pop; delete s.stats.hall; delete s.stats.monument; g.importSave(JSON.stringify(s), 2); g.loadGame(2); return [typeof g.state.techs, g.techCount(), g.state.stats.hall]; });
  check('Save antigo sem tecnologias migra', mig[0] === 'object' && mig[1] === 0 && mig[2] === 0, JSON.stringify(mig));

  console.log('ERROS JS:', JSON.stringify(errors));
  const n = res.filter(Boolean).length; console.log('RESUMO CAPÍTULO V: ' + n + '/' + res.length);
  await browser.close(); process.exit(n === res.length && !errors.length ? 0 : 1);
})();
