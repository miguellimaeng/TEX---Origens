// Sistemas: combate, sobrevivência, NPCs, culinária, dia/noite, salvamento resiliente, perfis gráficos e desempenho.
const { chromium } = require('playwright');
const OUT = process.argv[2] || '/tmp/shots';
const res = [];
function check(n, ok, extra) { res.push(ok); console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 576 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const G = (fn, a) => page.evaluate(fn, a);
  await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html'); await page.waitForTimeout(600);
  await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]'); await page.click('#create-go'); await page.waitForTimeout(500);

  // NPCs se movem
  const n0 = await G(() => TEX.Game.npcs.map(n => [n.x, n.z]));
  await page.waitForTimeout(9000);
  const n1 = await G(() => TEX.Game.npcs.map(n => [n.x, n.z]));
  const moved = n0.some((p, i) => Math.hypot(p[0] - n1[i][0], p[1] - n1[i][1]) > 0.5);
  check('NPCs possuem rotina e se movimentam', moved);

  // sobrevivência decai com o tempo
  const s0 = await G(() => ({ f: TEX.Game.state.player.food, w: TEX.Game.state.player.water, t: TEX.Game.state.time }));
  await page.waitForTimeout(3000);
  const s1 = await G(() => ({ f: TEX.Game.state.player.food, w: TEX.Game.state.player.water, t: TEX.Game.state.time }));
  check('Fome, sede e relógio avançam', s1.f < s0.f && s1.w < s0.w && s1.t > s0.t, `fome ${s0.f.toFixed(1)}->${s1.f.toFixed(1)} hora ${(s0.t/60).toFixed(1)}->${(s1.t/60).toFixed(1)}`);

  // beber água no rio (interação)
  await G(() => { const g = TEX.Game, W = TEX.World, p = g.state.player; let sp = null;
    for (let z = -60; z < 60 && !sp; z += 2) { const x = W.riverX(z) - W.riverHalf(z) - 0.6; if (!g.world.resGrid.query(x, z, 5).filter(o => !o.dead && Math.hypot(o.x - x, o.z - z) < 3.5).length) sp = [x, z]; }
    g.debugTeleport(sp[0], sp[1]); p.yaw = Math.PI / 2; p.water = 20; });
  await page.waitForTimeout(250);
  const lbl = await G(() => TEX.Game.target && TEX.Game.target.label);
  await page.keyboard.press('e'); await page.waitForTimeout(1600);
  const wat = await G(() => TEX.Game.state.player.water);
  check('Beber água no rio', lbl === 'Beber água' && wat > 45, `rótulo="${lbl}" água=${wat.toFixed(0)}`);

  // combate: abater capivara (interface real: tecla F) e obter carne
  await G(() => { const g = TEX.Game, a = g.animals.filter(x => x.kind === 'capybara')[0]; g.state.inv.spear = 1; a.hp = a.maxhp; window.__a = g.animals.indexOf(a); g.debugTeleport(a.x - 1.2, a.z); g.state.player.yaw = Math.PI / 2; a.st = 'idle'; a.t = 99; });
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('f');
    for (let k = 0; k < 9; k++) { // mantém o animal ao alcance durante o golpe (a IA real o faria fugir)
      await G(() => { const g = TEX.Game, a = g.animals[window.__a]; if (!a.dead) { a.x = g.state.player.x + 1.2; a.z = g.state.player.z; g.state.player.yaw = Math.PI / 2; a.st = 'idle'; a.t = 99; } });
      await page.waitForTimeout(75);
    }
  }
  const meat = await G(() => ({ meat: TEX.Game.state.inv.meat, kills: TEX.Game.state.stats.kills }));
  check('Combate: abater capivara e obter carne', meat.kills >= 1 && meat.meat >= 2, JSON.stringify(meat));

  // cozinhar na fogueira
  await G(() => { const g = TEX.Game; let spot = null;
    for (let x = -40; x < 40 && !spot; x += 3) for (let z = -40; z < 40 && !spot; z += 3) { const near = g.world.resGrid.query(x, z, 5).filter(o => !o.dead && Math.hypot(o.x - x, o.z - z) < 4.5); if (!near.length && TEX.World.terrainAt(x, z) === 0) spot = [x, z]; }
    g.state.structs.push({ id: 99, type: 'fire', x: spot[0], z: spot[1], rot: 0, prog: 1, lit: true }); g.debugTeleport(spot[0] + 1.2, spot[1]); g.state.player.yaw = -Math.PI / 2; });
  await page.waitForTimeout(250);
  const l2 = await G(() => TEX.Game.target && TEX.Game.target.label);
  await page.keyboard.press('e'); await page.waitForTimeout(1500);
  const cooked = await G(() => TEX.Game.state.inv.cooked);
  check('Cozinhar carne na fogueira', l2 === 'Cozinhar carne' && cooked >= 1, `rótulo="${l2}" assada=${cooked}`);
  // consumir
  await G(() => { TEX.Game.state.player.food = 20; });
  await G(() => TEX.Game.useItem('cooked'));
  check('Consumir alimento recupera fome', await G(() => TEX.Game.state.player.food) > 50);

  // onça ataca o jogador
  await G(() => { const g = TEX.Game, j = g.animals.filter(x => x.kind === 'jaguar')[0]; g.debugTeleport(-30, -30); j.x = -27; j.z = -30; j.st = 'chase'; g.state.player.hp = 90; });
  await page.waitForTimeout(2500);
  const hp = await G(() => TEX.Game.state.player.hp);
  check('Onça persegue e fere o jogador', hp < 90, 'vida=' + hp.toFixed(0));
  // desmaio e recuperação
  await G(() => { TEX.Game.damagePlayer(500); });
  await page.waitForTimeout(300);
  const f = await G(() => ({ hp: TEX.Game.state.player.hp, x: TEX.Game.state.player.x, z: TEX.Game.state.player.z }));
  check('Morte leva a desmaio e retorno ao acampamento', f.hp > 0 && Math.abs(f.x - -6) < 0.1, JSON.stringify(f));

  // noite renderiza
  await G(() => { TEX.Game.state.time = 22 * 60; });
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + '/20-night.png' });
  check('Noite: ambiente escurece', await G(() => TEX.Game.isNight()));

  // diálogo NPC (aceitar missão)
  await G(() => { const y = TEX.Game.npcs[0]; TEX.Game.debugTeleport(y.x + 1.5, y.z); });
  await page.waitForTimeout(300);
  await page.keyboard.press('e'); await page.waitForTimeout(300);
  const dopen = await G(() => !document.getElementById('dialog').classList.contains('hidden'));
  await page.screenshot({ path: OUT + '/21-dialog.png' });
  await page.click('#d-btns button:first-child'); await page.waitForTimeout(200);
  check('Conversa com NPC e aceite da missão', dopen && await G(() => TEX.Game.state.flags.metYara === true));

  // salvamento resiliente: corrompe o principal, mantém backup
  await G(() => { TEX.Game.save(true); TEX.Game.save(true); });
  await G(() => { TEX.store.set('texorigins_slot_1', '{corrompido'); });
  await G(() => { TEX.Game.running = false; });
  const ok = await G(() => { const r = TEX.Game.loadGame(1); return r && TEX.Game.state.name === 'Aruã'; });
  check('Recuperação automática de salvamento corrompido', ok);
  // exportar/importar
  const exp = await G(() => TEX.Game.exportSave());
  const imp = await G((t) => TEX.Game.importSave(t, 3), exp);
  const inf = await G(() => TEX.Game.slotInfo(3));
  check('Exportar e importar backup', imp === '' && inf && inf.name === 'Aruã', 'import="' + imp + '"');
  check('Importação rejeita arquivo inválido', (await G(() => TEX.Game.importSave('lixo', 2))).length > 0);

  // perfis gráficos + desempenho (software rendering do headless: referência relativa, NÃO é medida de iPad)
  const perf = {};
  for (const q of ['legacy', 'balanced', 'advanced']) {
    await G((qq) => { TEX.Scene.setQuality(qq); window.dispatchEvent(new Event('resize')); }, q);
    await page.waitForTimeout(500);
    perf[q] = await G(() => {
      const g = TEX.Game, S = TEX.Scene, R = TEX.Render; const t0 = performance.now(); let n = 0, faces = 0;
      while (performance.now() - t0 < 1500) { S.draw(performance.now() / 1000); n++; faces = R.stats.faces; }
      return { ms: (performance.now() - t0) / n, faces, w: R.W, h: R.H };
    });
    await page.screenshot({ path: OUT + '/30-q-' + q + '.png' });
    console.log('  perfil ' + q + ': ' + perf[q].ms.toFixed(1) + ' ms/quadro de desenho (' + perf[q].w + 'x' + perf[q].h + ', ' + perf[q].faces + ' faces)');
  }
  check('Os três perfis gráficos renderizam sem erro', Object.keys(perf).length === 3);
  console.log('ERROS JS:', JSON.stringify(errors));
  const fails = res.filter(r => !r).length;
  console.log('RESUMO SISTEMAS: ' + (res.length - fails) + '/' + res.length);
  await browser.close();
  process.exit(fails || errors.length ? 1 : 0);
})().catch(e => { console.error('TESTE ABORTADO', e.message.slice(0, 500)); process.exit(2); });
