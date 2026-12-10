// Capítulo III: campo de treino, recrutar guerreiros, invasão, combate, persistência, save antigo.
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
      for (let r = 0; r <= 18; r += 2) for (let a = 0; a < 12; a++) {
        g.debugTeleport(W.START.x + Math.cos(a * 0.5236) * r, W.START.z + Math.sin(a * 0.5236) * r);
        if (!g.startBuild(id)) { return null; }
        if (g.build.valid) { g.confirmBuild(); return g.state.structs[g.state.structs.length - 1]; }
        g.cancelBuild();
      }
      return null;
    };
    window.__sim = function (secs) { const g = TEX.Game; g.animals = []; for (let t = 0; t < secs; t += 0.1) { g.state.player.hp = g.state.player.maxhp; g.state.player.food = g.state.player.water = 90; g.update(0.1); } };
  });

  // Yara oferece o Capítulo III só depois do II
  await G(() => { const s = TEX.Game.state; s.quest = { id: 'q_colheita', done: true }; s.flags.metYara = true; s.inv.wood = 200; s.inv.stone = 100; });
  const yara = await G(() => { const g = TEX.Game, y = g.npcs.filter(n => n.id === 'yara')[0]; g.debugTeleport(y.x + 1, y.z); g.ui.dialog(y); return document.body.innerText.indexOf('Iniciar Capítulo III') >= 0; });
  check('Yara oferece "Iniciar Capítulo III" após o II', yara);
  await G(() => { const b = [].slice.call(document.querySelectorAll('button')).filter(x => /Iniciar Capítulo III/.test(x.textContent))[0]; if (b) { b.click(); } });
  const q = await G(() => TEX.Game.state.quest.id);
  check('Missão q_guerreiros ativa', q === 'q_guerreiros', q);

  let why = await G(() => TEX.Game.canRecruit());
  check('Sem campo não recruta', /campo de treino/.test(why), why);
  const camp = await G(() => { const s = window.__place('camp'); return s ? { x: s.x, z: s.z } : null; });
  check('Campo de treino construído', !!camp && (await G(() => TEX.Game.state.stats.camp)) === 1);
  const r1 = await G(() => { const g = TEX.Game, w0 = g.state.inv.wood, s0 = g.state.inv.stone; const ok = g.recruitWarrior(); return { ok, cw: w0 - g.state.inv.wood, cs: s0 - g.state.inv.stone, npc: g.npcs.filter(n => n.warrior).length }; });
  check('Recrutar custa 6 madeira + 4 pedra e cria o guerreiro', r1.ok && r1.cw === 6 && r1.cs === 4 && r1.npc === 1, JSON.stringify(r1));
  const r3 = await G(() => { const g = TEX.Game; g.recruitWarrior(); g.recruitWarrior(); const four = g.recruitWarrior(); return [g.state.warriors.length, four, g.warriorCap(), g.state.stats.warriors]; });
  check('Limite de 3 por campo', r3[0] === 3 && r3[1] === false && r3[2] === 3 && r3[3] === 3, JSON.stringify(r3));

  // interface
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="village"]');
  const ui = await page.$$eval('#modal-body [data-act]', els => els.map(e => e.getAttribute('data-act')));
  check('Aba Aldeia lista recrutar e dispensar guerreiros', ui.indexOf('recruit') >= 0 && ui.filter(a => a === 'wardismiss').length === 3, JSON.stringify(ui));
  await page.keyboard.press('Escape');

  // aviso -> invasão
  const w1 = await G(() => { window.__sim(1); return TEX.Game.state.raid.state; });
  check('Com campo e 3 guerreiros os batedores avisam', w1 === 'warn', w1);
  await G(() => window.__sim(19));
  const act = await G(() => ({ s: TEX.Game.state.raid.state, n: TEX.Game.raiders.filter(r => !r.dead).length, left: TEX.Game.state.raid.left }));
  check('Depois do aviso chegam 5 invasores', act.s === 'active' && act.n === 5 && act.left === 5, JSON.stringify(act));

  // salvar/carregar durante a invasão
  const per = await G(() => { const g = TEX.Game; g.save(true); g.loadGame(1); return [g.state.raid.state, g.raiders.length, g.npcs.filter(n => n.warrior).length]; });
  check('Invasão e guerreiros sobrevivem a salvar/carregar', per[0] === 'active' && per[1] === 5 && per[2] === 3, JSON.stringify(per));

  // ataque do jogador atinge um invasor
  const hit = await G(() => {
    const g = TEX.Game, p = g.state.player, r = g.raiders[0];
    g.npcs.forEach(n => { if (n.warrior) { n.down = 999; } }); // guerreiros fora, para isolar o golpe do jogador
    p.yaw = 0; r.x = p.x; r.z = p.z + 1.5; const hp0 = r.hp;
    g.attack(); for (let i = 0; i < 20; i++) { g.update(0.05); }
    return [hp0, r.hp];
  });
  check('Ataque do jogador fere o invasor', hit[1] < hit[0], JSON.stringify(hit));
  await G(() => { TEX.Game.npcs.forEach(n => { if (n.warrior) { n.down = 0; n.hp = n.maxhp; } }); });

  // captura em combate
  await G(() => { const g = TEX.Game; g.cam.dist = 13; g.state.player.hp = g.state.player.maxhp; });
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/raid.png' });

  // os guerreiros e o jogador vencem
  const out = await G(() => {
    const g = TEX.Game; let t = 0;
    while (g.state.raid.state === 'active' && t < 180) { window.__sim(1); t++; }
    return { t, s: g.state.raid.state, raid: g.state.stats.raid, quest: g.state.quest.done, kills: g.state.stats.raiders, warriors: g.state.warriors.length };
  });
  check('Invasão rechaçada e missão concluída', out.s === 'done' && out.raid === 1 && out.quest === true && out.warriors === 3, JSON.stringify(out));
  const xp = await G(() => TEX.Game.state.player.level);
  check('Recompensa concedida (nível sobe)', xp >= 2, 'nível ' + xp);

  // nova invasão não dispara depois de concluir
  await G(() => window.__sim(60));
  check('Sem nova invasão depois de concluída', (await G(() => TEX.Game.raiders.filter(r => !r.dead).length)) === 0);

  // dispensar
  const dis = await G(() => { const g = TEX.Game, id = g.state.warriors[0].id; g.dismissWarrior(id); return [g.state.warriors.length, g.npcs.filter(n => n.warrior).length]; });
  check('Dispensar remove da lista e do mundo', dis[0] === 2 && dis[1] === 2, JSON.stringify(dis));

  // save antigo
  const mig = await G(() => { const g = TEX.Game, s = JSON.parse(g.exportSave()); delete s.warriors; delete s.nextWarriorId; delete s.raid; delete s.stats.camp; delete s.stats.raid; g.importSave(JSON.stringify(s), 2); g.loadGame(2); return [Array.isArray(g.state.warriors), g.state.raid.state, g.state.stats.camp, g.raiders.length]; });
  check('Save antigo sem guerreiros migra', mig[0] && mig[1] === 'idle' && mig[2] === 0 && mig[3] === 0, JSON.stringify(mig));

  console.log('ERROS JS:', JSON.stringify(errors));
  const n = res.filter(Boolean).length; console.log('RESUMO CAPÍTULO III: ' + n + '/' + res.length);
  await browser.close(); process.exit(n === res.length && !errors.length ? 0 : 1);
})();
