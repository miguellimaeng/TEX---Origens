// Capítulo VI: estrangeiros — acampamento, escolha entre paz e guerra, combate, tributo, persistência, save antigo.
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
  await G(() => { const s = TEX.Game.state; s.quest = { id: 'q_ascensao', done: true }; s.flags.metYara = true; Object.assign(s.inv, { wood: 500, stone: 300, shell: 60, manioc: 30 }); });
  const yara = await G(() => { const g = TEX.Game, y = g.npcs.filter(n => n.id === 'yara')[0]; g.debugTeleport(y.x + 1, y.z); g.ui.dialog(y); return document.body.innerText.indexOf('Iniciar Capítulo VI') >= 0; });
  check('Yara oferece "Iniciar Capítulo VI" após o V', yara);
  check('Sem a missão não há acampamento', (await G(() => TEX.Game.npcs.filter(n => n.stranger).length)) === 0);
  await G(() => { const b = [].slice.call(document.querySelectorAll('button')).filter(x => /Iniciar Capítulo VI/.test(x.textContent))[0]; if (b) { b.click(); } });
  const camp = await G(() => { const g = TEX.Game, W = TEX.World, sp = g.strangerSpot; return { q: g.state.quest.id, ship: g.tribeStructs.filter(h => h.type === 'ship').length, npcs: g.npcs.filter(n => n.stranger).length, water: g.tribeStructs.filter(h => W.terrainAt(h.x, h.z) === W.TERRAIN.WATER && h.type !== 'ship').length, z: sp.z, flag: g.state.flags.strangersCamp }; });
  check('Missão VI inicia e o acampamento aparece (navio, tendas, capitão, soldados)', camp.q === 'q_estrangeiros' && camp.ship === 1 && camp.npcs === 3 && camp.water === 0 && camp.flag === true, JSON.stringify(camp));

  // diálogo e escolha
  await G(() => { const g = TEX.Game, c = g.npcs.filter(n => n.id === 'duarte')[0]; g.debugTeleport(c.x - 1.2, c.z); g.ui.dialog(c); });
  const btns = await page.$$eval('#d-btns button', els => els.map(e => e.textContent));
  check('Capitão oferece paz ou guerra', btns.indexOf('Acolher e negociar') >= 0 && btns.indexOf('Expulsá-los (guerra)') >= 0, JSON.stringify(btns));
  check('Encontrar o capitão registra o objetivo', (await G(() => TEX.Game.state.stats.met)) === 1);
  await page.screenshot({ path: OUT + '/strangers.png' });
  await page.click('#d-btns button:last-child');
  await G(() => { const g = TEX.Game, sp = g.strangerSpot; g.debugTeleport(sp.x - 6, sp.z + 9); g.cam.dist = 15; });
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/strangers_camp.png' });

  // guarda o estado antes da escolha para testar os dois caminhos
  const snap = await G(() => TEX.Game.exportSave());

  // ---- caminho da paz
  await G(() => TEX.Game.chooseStrangers('paz'));
  check('Escolher paz registra a decisão', (await G(() => [TEX.Game.state.flags.path, TEX.Game.state.stats.choice])).join() === 'paz,1');
  check('Não dá para escolher de novo', (await G(() => TEX.Game.chooseStrangers('guerra'))) === false);
  await G(() => { TEX.Game.state.inv.shell = 3; });
  check('Sem presentes a paz não sela', /presentes/.test(await G(() => TEX.Game.peaceWhy())));
  await G(() => { TEX.Game.state.inv.shell = 30; });
  const pz = await G(() => { const g = TEX.Game, s0 = g.state.inv.shell, m0 = g.state.inv.manioc; const ok = g.sealPeace(); window.__sim(2); return [ok, s0 - g.state.inv.shell, m0 - g.state.inv.manioc, g.state.stats.resolved, g.state.quest.done]; });
  check('Paz custa 10 colares + 5 mandioca (a recompensa devolve 15) e conclui a missão', pz[0] && pz[1] === 10 - 15 && pz[2] === 5 && pz[3] === 1 && pz[4] === true, JSON.stringify(pz));
  await page.click('#d-btns button'); await page.waitForTimeout(200);
  const tr = await G(() => { const g = TEX.Game, s0 = g.state.inv.shell; g.state.time = 1439; window.__sim(1); return g.state.inv.shell - s0; });
  check('Com a paz, chegam +3 colares por dia', tr === 3, String(tr));

  // ---- caminho da guerra (a partir do snapshot)
  await G((snapText) => { const g = TEX.Game; g.importSave(snapText, 2); g.loadGame(2); }, snap);
  await G(() => { const g = TEX.Game; g.state.inv.wood = 500; g.state.inv.stone = 300; g.state.inv.shell = 80; g.state.inv.spear = 1; window.__place('camp'); g.research && 0; for (let i = 0; i < 3; i++) { g.recruitWarrior(); } });
  const w0 = await G(() => TEX.Game.state.warriors.length);
  check('Três guerreiros prontos para a guerra', w0 === 3, String(w0));
  const war = await G(() => { const g = TEX.Game; g.chooseStrangers('guerra'); return { s: g.state.war.state, left: g.state.war.left, soldiers: g.raiders.filter(r => r.stranger && !r.dead).length, duarte: g.npcs.filter(n => n.stranger).length }; });
  check('Escolher guerra: 6 soldados hostis, capitão e soldados-NPC somem', war.s === 'active' && war.left === 6 && war.soldiers === 6 && war.duarte === 0, JSON.stringify(war));
  const idle = await G(() => { const g = TEX.Game, p0 = g.raiders.map(r => r.x + ',' + r.z).join('|'); g.debugTeleport(TEX.World.START.x, TEX.World.START.z); g.npcs.forEach(n => { if (n.warrior) { n.x = TEX.World.START.x; n.z = TEX.World.START.z; } }); window.__sim(4); return p0 === g.raiders.map(r => r.x + ',' + r.z).join('|'); });
  check('Soldados guardam o acampamento enquanto você está longe', idle);
  const per = await G(() => { const g = TEX.Game; g.state.war.left = 5; g.raiders[0].dead = true; g.save(true); g.loadGame(2); return [g.state.war.state, g.raiders.filter(r => !r.dead).length]; });
  check('Guerra em andamento sobrevive a salvar/carregar', per[0] === 'active' && per[1] === 5, JSON.stringify(per));
  await G(() => { const g = TEX.Game, sp = g.strangerSpot; g.state.techs.armas = true; g.debugTeleport(sp.x, sp.z + 14); g.npcs.forEach(n => { if (n.warrior) { n.hp = n.maxhp; n.down = 0; n.x = sp.x; n.z = sp.z + 15; } }); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + '/strangers_war.png' });
  const win = await G(() => { const g = TEX.Game; let t = 0, s0 = g.state.inv.shell; while (g.state.war.state === 'active' && t < 240) { window.__sim(1); t++; } return { t, s: g.state.war.state, res: g.state.stats.resolved, q: g.state.quest.done, loot: g.state.inv.shell - s0 }; });
  check('Vitória na guerra: missão concluída e despojos de 20 colares', win.s === 'done' && win.res === 1 && win.q === true && win.loot >= 20, JSON.stringify(win));

  // save antigo
  const mig = await G(() => { const g = TEX.Game, s = JSON.parse(g.exportSave()); delete s.war; delete s.stats.met; delete s.stats.choice; delete s.stats.resolved; g.importSave(JSON.stringify(s), 3); g.loadGame(3); return [g.state.war.state, g.state.stats.met]; });
  check('Save antigo sem estrangeiros migra', mig[0] === 'idle' && mig[1] === 0, JSON.stringify(mig));

  console.log('ERROS JS:', JSON.stringify(errors));
  const n = res.filter(Boolean).length; console.log('RESUMO CAPÍTULO VI: ' + n + '/' + res.length);
  await browser.close(); process.exit(n === res.length && !errors.length ? 0 : 1);
})();
