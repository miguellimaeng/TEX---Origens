// Capítulo II: oficina, cultivo, pesca, depósito, cerca, missão "A primeira colheita" e migração de saves antigos.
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

  // helper dentro da página: posiciona uma construção em local válido perto da clareira inicial e confirma
  await G(() => {
    window.__place = function (id) {
      const g = TEX.Game, W = TEX.World;
      for (let r = 0; r <= 16; r += 2) {
        for (let a = 0; a < 12; a++) {
          const tx = W.START.x + Math.cos(a * 0.5236) * r, tz = W.START.z + Math.sin(a * 0.5236) * r;
          g.debugTeleport(tx, tz);
          if (!g.startBuild(id)) { return { ok: false, why: 'startBuild' }; }
          if (g.build.valid) { const b = g.build; const pos = { x: b.x, z: b.z }; g.confirmBuild(); return { ok: true, x: pos.x, z: pos.z }; }
          g.cancelBuild();
        }
      }
      return { ok: false, why: 'sem local' };
    };
  });

  // 1. construções avançadas só depois do Capítulo I
  const locked = await G(() => { TEX.Game.state.inv.wood = 100; TEX.Game.state.inv.stone = 100; return TEX.Game.startBuild('workshop'); });
  check('Oficina bloqueada antes do Capítulo I', locked === false);

  // 2. Yara oferece o Capítulo II
  await G(() => { const g = TEX.Game; g.state.quest.done = true; g.state.flags.metYara = true; const y = g.npcs.filter(n => n.id === 'yara')[0]; g.ui.dialog(y); });
  const dlgBtn = await page.$$eval('#d-btns button', bs => bs.map(b => b.textContent));
  check('Yara oferece "Iniciar Capítulo II"', dlgBtn.indexOf('Iniciar Capítulo II') >= 0, JSON.stringify(dlgBtn));
  await page.click('#d-btns button');
  const q2 = await G(() => ({ id: TEX.Game.state.quest.id, seed: TEX.Game.state.inv.seed, done: TEX.Game.state.quest.done }));
  check('Missão 2 iniciada com 3 sementes', q2.id === 'q_colheita' && q2.seed === 3 && q2.done === false, JSON.stringify(q2));

  // 3. oficina: construir, fabricar perto, falhar longe
  const w = await G(() => window.__place('workshop'));
  check('Construir oficina em local válido', w.ok, JSON.stringify(w));
  const far = await G(() => { const g = TEX.Game; g.debugTeleport(60, 60); return g.craft('rod'); });
  check('Vara de pesca exige oficina por perto', far === false);
  const near = await G(() => { const g = TEX.Game; const s = g.state.structs[0]; g.debugTeleport(s.x + 2, s.z + 2); return [g.craft('rod'), g.craft('hoe'), g.state.inv.rod, g.state.inv.hoe, g.state.stats.tools2]; });
  check('Fabricar vara e enxada perto da oficina', near[0] && near[1] && near[2] === 1 && near[3] === 1 && near[4] === 2, JSON.stringify(near));

  // 4. cultivo
  const f = await G(() => window.__place('farm'));
  check('Construir área de cultivo', f.ok, JSON.stringify(f));
  await G(() => { const s = TEX.Game.state.structs.filter(x => x.type === 'farm')[0]; TEX.Game.debugTeleport(s.x + 1.2, s.z); });
  await page.waitForTimeout(300);
  let lbl = await G(() => TEX.Game.target && TEX.Game.target.label);
  check('Rótulo "Plantar mandioca" perto do cultivo', lbl === 'Plantar mandioca', lbl);
  await G(() => TEX.Game.interact(false)); await page.waitForTimeout(1300);
  let farm = await G(() => { const s = TEX.Game.state.structs.filter(x => x.type === 'farm')[0]; return { stage: s.stage, seed: TEX.Game.state.inv.seed, planted: TEX.Game.state.stats.planted }; });
  check('Plantar consome semente e inicia crescimento', farm.stage === 1 && farm.seed === 2 && farm.planted === 1, JSON.stringify(farm));
  await G(() => { TEX.Game.state.structs.filter(x => x.type === 'farm')[0].grow = 0.995; });
  await page.waitForTimeout(2500);
  farm = await G(() => TEX.Game.state.structs.filter(x => x.type === 'farm')[0].stage);
  check('Mandioca amadurece com o tempo', farm === 2, 'stage=' + farm);
  await page.screenshot({ path: OUT + '/c2_farm.png' });
  lbl = await G(() => TEX.Game.target && TEX.Game.target.label);
  check('Rótulo "Colher mandioca"', lbl === 'Colher mandioca', lbl);
  await G(() => TEX.Game.interact(false)); await page.waitForTimeout(1300);
  const hv = await G(() => ({ m: TEX.Game.state.inv.manioc, h: TEX.Game.state.stats.harvest, stage: TEX.Game.state.structs.filter(x => x.type === 'farm')[0].stage }));
  check('Colher rende mandioca (com enxada) e reinicia', hv.m >= 5 && hv.h === 1 && hv.stage === 0, JSON.stringify(hv));

  // 5. pescar: com sede bebe; saciado pesca
  const riv = await G(() => {
    const g = TEX.Game, W = TEX.World;
    for (let x = -70; x < 70; x += 1) for (let z = -70; z < 70; z += 1) { if (W.riverDist(x, z) < 0.3 && W.terrainAt(x, z) !== W.TERRAIN.WATER) { return { x: x, z: z }; } }
    for (let x = -70; x < 70; x += 1) for (let z = -70; z < 70; z += 1) { if (W.riverDist(x, z) < 0.35) { return { x: x, z: z }; } }
    return null;
  });
  check('Há ponto à beira do rio', !!riv, JSON.stringify(riv));
  // o mundo é sorteado: remove recursos vizinhos para que o alvo seja a água
  await G(r => { const g = TEX.Game; g.world.res.forEach(o => { if (Math.hypot(o.x - r.x, o.z - r.z) < 5) { o.dead = true; o.t = 1e6; } }); g.debugTeleport(r.x, r.z); g.state.player.water = 30; }, riv);
  await page.waitForTimeout(300);
  lbl = await G(() => TEX.Game.target && TEX.Game.target.label);
  check('Com sede e vara: "Beber água"', lbl === 'Beber água', lbl);
  await G(() => { TEX.Game.state.player.water = 100; window.__rnd = Math.random; Math.random = () => 0.1; });
  await page.waitForTimeout(300);
  lbl = await G(() => TEX.Game.target && TEX.Game.target.label);
  check('Saciado e com vara: "Pescar"', lbl === 'Pescar', lbl);
  await G(() => TEX.Game.interact(false)); await page.waitForTimeout(2600);
  const fi = await G(() => { Math.random = window.__rnd; return { fish: TEX.Game.state.inv.fish, st: TEX.Game.state.stats.fish }; });
  check('Pescar rende peixe', fi.fish >= 1 && fi.st === 1, JSON.stringify(fi));

  // 6. assar peixe
  await G(() => { const g = TEX.Game; const s = { id: 99, type: 'fire', x: 20, z: 20, rot: 0, prog: 1, lit: true }; g.state.structs.push(s); g.state.inv.meat = 0; g.debugTeleport(21, 20); });
  await page.waitForTimeout(300);
  lbl = await G(() => TEX.Game.target && TEX.Game.target.label);
  await G(() => TEX.Game.interact(false)); await page.waitForTimeout(1300);
  const gr = await G(() => TEX.Game.state.inv.grilled);
  check('Assar peixe na fogueira', lbl === 'Assar peixe' && gr === 1, lbl + ' grilled=' + gr);

  // 7. depósito
  const st = await G(() => window.__place('storage'));
  check('Construir depósito', st.ok, JSON.stringify(st));
  await G(() => { const s = TEX.Game.state.structs.filter(x => x.type === 'storage')[0]; TEX.Game.debugTeleport(s.x + 1.6, s.z); });
  await page.waitForTimeout(300);
  lbl = await G(() => TEX.Game.target && TEX.Game.target.label);
  check('Rótulo "Abrir depósito"', lbl === 'Abrir depósito', lbl);
  const before = await G(() => TEX.Game.state.inv.wood);
  await G(() => TEX.Game.interact(false)); await page.waitForTimeout(200);
  await page.click('#d-btns button:nth-child(1)'); await page.waitForTimeout(200);
  // guardar o último item conclui a missão: o aviso de recompensa deve aparecer (não ser coberto pelo depósito)
  const after = await G(() => ({ wood: TEX.Game.state.inv.wood, stored: TEX.Game.state.structs.filter(x => x.type === 'storage')[0].inv.wood, flag: TEX.Game.state.stats.stored, tool: TEX.Game.state.inv.rod, done: TEX.Game.state.quest.done }));
  check('Guardar tudo (ferramentas ficam; recompensa +10 madeira)', after.wood === 10 && after.stored === before && after.flag === 1 && after.tool === 1 && after.done === true, JSON.stringify(after) + ' antes=' + before);
  const dlgTitle = await page.$eval('#d-name', e => e.textContent);
  check('Diálogo de missão concluída aparece sobre o depósito', /Missão concluída/.test(dlgTitle), dlgTitle);
  await page.screenshot({ path: OUT + '/c2_quest_done.png' });
  await page.click('#d-btns button'); await page.waitForTimeout(150);
  await G(() => TEX.Game.interact(false)); await page.waitForTimeout(200);
  await page.click('#d-btns button:nth-child(2)'); await page.waitForTimeout(200);
  const back = await G(() => TEX.Game.state.inv.wood);
  check('Retirar tudo devolve os itens', back === before + 10, back + ' vs ' + (before + 10));
  await page.click('#d-btns button:nth-child(3)');

  // 9. cerca contínua
  await G(() => { TEX.Game.state.inv.wood = 20; });
  const fe = await G(() => { const g = TEX.Game; const r = window.__place('fence'); return { r: r, still: !!g.build, wood: g.state.inv.wood }; });
  check('Cerca: continua posicionando peças', fe.r.ok && fe.still && fe.wood === 18, JSON.stringify(fe));
  await G(() => TEX.Game.cancelBuild());
  // colisão da cerca
  const col = await G(() => {
    const g = TEX.Game, s = g.state.structs.filter(x => x.type === 'fence')[0];
    g.debugTeleport(s.x - 2, s.z); g.state.player.x = s.x - 0.55; // encosta
    return { x: s.x, z: s.z };
  });
  void col;

  // 10. captura de tela com tudo
  await G(() => { const g = TEX.Game, W = TEX.World; g.debugTeleport(W.START.x, W.START.z); g.cam.dist = 16; });
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/c2_village.png' });

  // 11. salvamento antigo (sem itens novos) migra sem NaN/undefined
  const mig = await G(() => {
    const g = TEX.Game; const s = JSON.parse(g.exportSave());
    ['seed', 'manioc', 'fish', 'grilled', 'rod', 'hoe'].forEach(k => { delete s.inv[k]; });
    ['workshop', 'tools2', 'farmbuilt', 'planted', 'harvest', 'fish', 'storage', 'stored'].forEach(k => { delete s.stats[k]; });
    s.structs = []; s.quest = { id: 'q_abrigo', done: true };
    const err = g.importSave(JSON.stringify(s), 2);
    g.loadGame(2);
    const inv = g.state.inv;
    return { err: err, seed: inv.seed, rod: inv.rod, afford: g.canAfford({ seed: 1 }), build: !!g.startBuild('farm') };
  });
  check('Save antigo migra (itens novos = 0, sem undefined)', mig.seed === 0 && mig.rod === 0 && mig.afford === false, JSON.stringify(mig));

  console.log('ERROS JS:', JSON.stringify(errors));
  const okN = res.filter(Boolean).length;
  console.log(`RESUMO CAPÍTULO II: ${okN}/${res.length}`);
  await browser.close();
  process.exit(okN === res.length && errors.length === 0 ? 0 : 1);
})();
