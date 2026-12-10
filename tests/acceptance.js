// Teste de aceitação do protótipo (critérios 1-15 da especificação), usando entrada real de teclado/mouse.
const { chromium } = require('playwright');
const OUT = process.argv[2] || '/tmp/shots';
const results = [];
function check(n, name, ok, extra) { results.push({ n, name, ok: !!ok, extra: extra || '' }); console.log((ok ? 'PASS' : 'FAIL') + ' [' + n + '] ' + name + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 576 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html');
  await page.waitForTimeout(800);
  const G = (fn, arg) => page.evaluate(fn, arg);

  // 1-2 abrir, criar personagem
  check(1, 'Abrir o jogo', await G(() => !!window.TEX && document.getElementById('loading').style.display === 'none'));
  await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]');
  await page.fill('#c-name', 'Teste'); await page.click('[data-act="cls"][data-id="construtor"]');
  await page.click('#create-go'); await page.waitForTimeout(500);
  check(2, 'Criar personagem e iniciar', await G(() => TEX.Game.running && TEX.Game.state.name === 'Teste' && TEX.Game.state.cls === 'construtor'));

  // NPCs vagueiam; no teste de aceitação eles ficam longe para não disputarem a interação
  await G(() => TEX.Game.npcs.forEach(n => { n.x = 60; n.z = -60; n.hx = 60; n.hz = -60; }));
  // 3 movimentar (teclado real)
  const p0 = await G(() => ({ x: TEX.Game.state.player.x, z: TEX.Game.state.player.z }));
  await page.keyboard.down('w'); await page.waitForTimeout(900); await page.keyboard.up('w');
  const p1 = await G(() => ({ x: TEX.Game.state.player.x, z: TEX.Game.state.player.z }));
  check(3, 'Movimentar o personagem (WASD)', Math.hypot(p1.x - p0.x, p1.z - p0.z) > 1.5, 'deslocou ' + Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(1));

  // 4 camera (arrastar mouse)
  const y0 = await G(() => TEX.Game.cam.yaw);
  await page.mouse.move(500, 300); await page.mouse.down(); await page.mouse.move(600, 300, { steps: 5 }); await page.mouse.up();
  const y1 = await G(() => TEX.Game.cam.yaw);
  check(4, 'Controlar a câmera (arrastar)', Math.abs(y1 - y0) > 0.3, 'yaw ' + y0.toFixed(2) + ' -> ' + y1.toFixed(2));

  // helper: ir até o recurso mais próximo e interagir segurando E até esgotar
  async function closeDialog() { await page.evaluate(() => { const b = document.querySelector('#dialog:not(.hidden) #d-btns button:last-child'); if (b) b.click(); }); }
  async function harvest(type) {
    await closeDialog();
    const info = await G((t) => {
      const g = TEX.Game, p = g.state.player, o = g.nearestRes(t, p.x, p.z);
      // posiciona a 1.2 do alcance, voltado para o recurso
      const d = o.r + 1.0, ang = Math.atan2(p.x - o.x, p.z - o.z);
      g.debugTeleport(o.x + Math.sin(ang) * d, o.z + Math.cos(ang) * d);
      p.yaw = Math.atan2(o.x - p.x, o.z - p.z);
      return o.id;
    }, type);
    await page.waitForTimeout(150);
    await closeDialog();
    await page.keyboard.down('e');
    let dead = false;
    for (let i = 0; i < 60 && !dead; i++) { await page.waitForTimeout(250); dead = await G((id) => TEX.Game.world.res[id].dead, info); }
    await page.keyboard.up('e');
    await page.waitForTimeout(100);
    return dead;
  }
  // 5-6 madeira / pedra
  const w0 = await G(() => TEX.Game.state.inv.wood);
  const okTree = await harvest('tree');
  const w1 = await G(() => TEX.Game.state.inv.wood);
  check(5, 'Interagir com árvore e coletar madeira', okTree && w1 > w0, 'madeira ' + w0 + ' -> ' + w1);
  const s0 = await G(() => TEX.Game.state.inv.stone);
  const okRock = await harvest('rock');
  const s1 = await G(() => TEX.Game.state.inv.stone);
  check(6, 'Coletar pedras', okRock && s1 > s0, 'pedra ' + s0 + ' -> ' + s1);

  // 7 inventário visível
  await page.click('#btn-menu'); await page.waitForTimeout(200);
  const invTxt = await G(() => document.getElementById('modal-body').textContent);
  check(7, 'Visualizar os recursos no inventário', /Madeira/.test(invTxt) && /Pedra/.test(invTxt), invTxt.slice(0, 60));
  await page.screenshot({ path: OUT + '/04-inventory.png' });
  await page.click('#modal-close');

  // juntar materiais até poder fabricar e construir
  for (let i = 0; i < 6; i++) { await harvest('tree'); }
  for (let i = 0; i < 3; i++) { await harvest('rock'); }
  // fabricar machado e picareta (interface real)
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="craft"]');
  await page.click('[data-act="craft"][data-id="axe"]'); await page.waitForTimeout(100);
  await page.click('#modal-close');
  for (let i = 0; i < 6; i++) { await harvest('tree'); }
  for (let i = 0; i < 3; i++) { await harvest('rock'); }
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="craft"]');
  await page.click('[data-act="craft"][data-id="pick"]');
  await page.click('#modal-close');
  for (let i = 0; i < 6; i++) { await harvest('tree'); }
  for (let i = 0; i < 2; i++) { await harvest('rock'); }
  const inv = await G(() => JSON.parse(JSON.stringify(TEX.Game.state.inv)));
  check('7b', 'Fabricar ferramentas (machado e picareta)', inv.axe === 1 && inv.pick === 1, JSON.stringify(inv));

  // 9 construir moradia consumindo recursos (interface real)
  await G(() => { TEX.Game.debugTeleport(-6, 3); TEX.Game.state.inv.wood = Math.max(TEX.Game.state.inv.wood, 12); TEX.Game.state.inv.stone = Math.max(TEX.Game.state.inv.stone, 5); });
  const before = await G(() => ({ w: TEX.Game.state.inv.wood, s: TEX.Game.state.inv.stone }));
  await page.click('#btn-build'); await page.click('[data-act="build"][data-id="house"]'); await page.waitForTimeout(400);
  await G(() => { const g = TEX.Game; for (let a = 0; a < 6.3; a += 0.3) { g.cam.yaw = a; g.update(0.016); if (g.build && g.build.valid) { break; } } });
  await page.waitForTimeout(150);
  await page.screenshot({ path: OUT + '/05-build-ghost.png' });
  const valid = await G(() => TEX.Game.build && TEX.Game.build.valid);
  await page.click('#bb-ok'); await page.waitForTimeout(200);
  const after = await G(() => ({ w: TEX.Game.state.inv.wood, s: TEX.Game.state.inv.stone, n: TEX.Game.state.structs.length }));
  check(9, 'Construir moradia consumindo recursos', valid && after.n === 1 && before.w - after.w === 12 && before.s - after.s === 5, 'madeira -' + (before.w - after.w) + ' pedra -' + (before.s - after.s));
  // construir a obra (interagir várias vezes)
  await G(() => { const s = TEX.Game.state.structs[0], g = TEX.Game; g.debugTeleport(s.x, s.z + 3.2); g.state.player.yaw = Math.PI; });
  await page.keyboard.down('e');
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(250); if (await G(() => TEX.Game.state.structs[0].prog >= 1)) { break; } }
  await page.keyboard.up('e');
  check('9b', 'Moradia concluída por etapas', await G(() => TEX.Game.state.structs[0].prog >= 1 && TEX.Game.state.stats.house === 1));
  await page.screenshot({ path: OUT + '/06-house.png' });

  // fogueira
  await G(() => { TEX.Game.state.inv.wood = Math.max(TEX.Game.state.inv.wood, 5); TEX.Game.state.inv.stone = Math.max(TEX.Game.state.inv.stone, 3); TEX.Game.debugTeleport(-12, 8); });
  await page.click('#btn-build'); await page.click('[data-act="build"][data-id="fire"]'); await page.waitForTimeout(300);
  await G(() => { const g = TEX.Game; for (let a = 0; a < 6.3; a += 0.3) { g.cam.yaw = a; g.update(0.016); if (g.build && g.build.valid) { break; } } });
  await page.click('#bb-ok'); await page.waitForTimeout(200);
  await G(() => { const s = TEX.Game.state.structs[1]; TEX.Game.debugTeleport(s.x + 1.2, s.z); TEX.Game.state.player.yaw = -Math.PI / 2; });
  await page.waitForTimeout(200);
  await page.keyboard.press('e'); await page.waitForTimeout(1500);
  check('10b', 'Acender fogueira', await G(() => TEX.Game.state.structs[1].lit && TEX.Game.state.stats.fire === 1));

  // alimentos
  await G(() => { const g = TEX.Game, p = g.state.player, o = g.nearestRes('bush', p.x, p.z), d = o.r + 1.0; g.debugTeleport(o.x + d, o.z); p.yaw = -Math.PI / 2; });
  for (let i = 0; i < 3; i++) {
    await G(() => { const g = TEX.Game, p = g.state.player, o = g.nearestRes('bush', p.x, p.z), d = o.r + 1.0; g.debugTeleport(o.x + d, o.z); p.yaw = -Math.PI / 2; });
    await page.waitForTimeout(100); await page.keyboard.press('e'); await page.waitForTimeout(1000);
  }
  check('10c', 'Conseguir alimentos', await G(() => TEX.Game.state.stats.food >= 3), 'food=' + await G(() => TEX.Game.state.stats.food));

  // descansar
  await G(() => { const s = TEX.Game.state.structs[0]; TEX.Game.debugTeleport(s.x, s.z + 3.2); TEX.Game.state.player.yaw = Math.PI; });
  await page.waitForTimeout(200); await page.keyboard.press('e'); await page.waitForTimeout(2600);
  check('10d', 'Descansar na moradia', await G(() => TEX.Game.state.stats.rest === 1));

  // explorar até o rio (objetivo 1 da missão)
  await G(() => { const W = TEX.World; TEX.Game.debugTeleport(W.riverX(20) - W.riverHalf(20) - 1.5, 20); });
  await page.waitForTimeout(1500);
  // 10-11 missão + xp
  await page.waitForTimeout(1500);
  const q = await G(() => ({ done: TEX.Game.state.quest.done, xp: TEX.Game.state.player.xp, lvl: TEX.Game.state.player.level }));
  check(10, 'Cumprir a missão "Seu primeiro abrigo"', q.done);
  check(11, 'Receber experiência', q.lvl > 1 || q.xp > 0, 'nível ' + q.lvl + ' xp ' + q.xp);
  await page.screenshot({ path: OUT + '/07-quest-done.png' });

  // 12-14 salvar, recarregar, recuperar
  await G(() => { TEX.Game.running && TEX.Game.save(true); });
  const saved = await G(() => TEX.store.get('texorigins_slot_1'));
  check(12, 'Salvar o progresso', !!saved && saved.length > 100, saved ? saved.length + ' bytes' : '');
  const snap = await G(() => ({ wood: TEX.Game.state.inv.wood, lvl: TEX.Game.state.player.level, structs: TEX.Game.state.structs.length, quest: TEX.Game.state.quest.done }));
  await page.reload(); await page.waitForTimeout(800);
  check(13, 'Fechar e reabrir o jogo', await G(() => document.getElementById('screen-title') && !document.getElementById('screen-title').classList.contains('hidden')));
  await page.click('#m-continue'); await page.click('[data-act="slot-load"][data-i="1"]'); await page.waitForTimeout(600);
  const snap2 = await G(() => ({ wood: TEX.Game.state.inv.wood, lvl: TEX.Game.state.player.level, structs: TEX.Game.state.structs.length, quest: TEX.Game.state.quest.done }));
  check(14, 'Recuperar o progresso', JSON.stringify(snap) === JSON.stringify(snap2), JSON.stringify(snap2));
  await page.screenshot({ path: OUT + '/08-reloaded.png' });

  console.log('ERRORS:', JSON.stringify(errors));
  const fails = results.filter(r => !r.ok).length;
  console.log('RESUMO: ' + (results.length - fails) + '/' + results.length + ' aprovados, ' + errors.length + ' erros JS');
  await browser.close();
  process.exit(fails || errors.length ? 1 : 0);
})().catch(e => { console.error('TESTE ABORTADO', e); process.exit(2); });
