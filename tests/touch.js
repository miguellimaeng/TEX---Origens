// Critério 15: controles principais por TOQUE (eventos touch reais via CDP), em viewport de iPhone 6s horizontal.
const { chromium } = require('playwright');
const OUT = process.argv[2] || '/tmp/shots';
const results = [];
function check(n, name, ok, extra) { results.push(ok); console.log((ok ? 'PASS' : 'FAIL') + ' [' + n + '] ' + name + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const G = (fn, a) => page.evaluate(fn, a);
  await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html'); await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + '/10-phone-title.png' });
  await page.tap('#m-new'); await page.tap('[data-act="slot-new"][data-i="2"]');
  await page.tap('#create-go'); await page.waitForTimeout(600);
  check('T0', 'Novo jogo iniciado só por toque', await G(() => TEX.Game.running && TEX.Game.state.slot === 2));
  const q = await G(() => TEX.Game.state.quest.id); void q;

  // joystick
  const jb = await G(() => { const r = document.getElementById('joy').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const p0 = await G(() => ({ x: TEX.Game.state.player.x, z: TEX.Game.state.player.z }));
  await touch('touchStart', [{ x: jb.x, y: jb.y, id: 1 }]);
  await touch('touchMove', [{ x: jb.x, y: jb.y - 38, id: 1 }]);
  await page.waitForTimeout(900);
  const mid = await G(() => ({ ix: TEX.Game.input.ix, iy: TEX.Game.input.iy, x: TEX.Game.state.player.x, z: TEX.Game.state.player.z }));
  await touch('touchEnd', []);
  await page.waitForTimeout(200);
  const after = await G(() => ({ ix: TEX.Game.input.ix, iy: TEX.Game.input.iy }));
  check('T1', 'Joystick virtual move o personagem', Math.hypot(mid.x - p0.x, mid.z - p0.z) > 1.5 && mid.iy > 0.5 && after.iy === 0, 'iy=' + mid.iy.toFixed(2) + ' deslocou ' + Math.hypot(mid.x - p0.x, mid.z - p0.z).toFixed(1));

  // camera por arrasto
  const y0 = await G(() => TEX.Game.cam.yaw);
  await touch('touchStart', [{ x: 330, y: 200, id: 2 }]);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: 330 + i * 20, y: 200, id: 2 }]); }
  await touch('touchEnd', []);
  const y1 = await G(() => TEX.Game.cam.yaw);
  check('T2', 'Rotação de câmera por gesto', Math.abs(y1 - y0) > 0.4, y0.toFixed(2) + ' -> ' + y1.toFixed(2));

  // pinça (zoom)
  const d0 = await G(() => TEX.Game.cam.dist);
  await touch('touchStart', [{ x: 300, y: 200, id: 3 }, { x: 360, y: 200, id: 4 }]);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: 300 - i * 14, y: 200, id: 3 }, { x: 360 + i * 14, y: 200, id: 4 }]); }
  await touch('touchEnd', []);
  const d1 = await G(() => TEX.Game.cam.dist);
  check('T3', 'Zoom por pinça', d1 < d0 - 1, d0.toFixed(1) + ' -> ' + d1.toFixed(1));

  // botão Interagir (tocar) numa árvore
  await G(() => { const g = TEX.Game, p = g.state.player, o = g.nearestRes('tree', p.x, p.z), d = o.r + 1.0, a = Math.atan2(p.x - o.x, p.z - o.z); g.debugTeleport(o.x + Math.sin(a) * d, o.z + Math.cos(a) * d); p.yaw = Math.atan2(o.x - p.x, o.z - p.z); window.__t = o.id; });
  await page.waitForTimeout(200);
  const lbl = await G(() => document.getElementById('act-lbl').textContent);
  const ab = await G(() => { const r = document.getElementById('btn-act').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const w0 = await G(() => TEX.Game.state.inv.wood);
  await touch('touchStart', [{ x: ab.x, y: ab.y, id: 5 }]);
  await page.waitForTimeout(7000);
  await touch('touchEnd', []);
  const w1 = await G(() => TEX.Game.state.inv.wood);
  check('T4', 'Botão Interagir (segurar) coleta madeira', w1 > w0, 'rótulo="' + lbl + '" madeira ' + w0 + '->' + w1);

  // botões Correr, Atacar, Construir, Mochila, Configurações por toque
  await page.tap('#btn-run'); check('T5', 'Botão Correr alterna', await G(() => TEX.Game.input.run === true)); await page.tap('#btn-run');
  await page.tap('#btn-atk'); await page.waitForTimeout(100);
  check('T6', 'Botão Atacar inicia ataque', await G(() => !!TEX.Game.act && TEX.Game.act.type === 'attack'));
  await page.waitForTimeout(700);
  await page.tap('#btn-menu'); await page.waitForTimeout(200);
  check('T7', 'Botão Mochila abre inventário', await G(() => !document.getElementById('modal').classList.contains('hidden')));
  await page.screenshot({ path: OUT + '/11-phone-inventory.png' });
  await page.tap('[data-act="tab"][data-id="craft"]'); await page.waitForTimeout(150);
  check('T8', 'Abas do menu respondem ao toque', await G(() => /Fabricar|Machado/.test(document.getElementById('modal-body').textContent)));
  await page.tap('#modal-close'); await page.waitForTimeout(200);
  await G(() => { TEX.Game.state.inv.wood = 20; TEX.Game.state.inv.stone = 10; TEX.Game.debugTeleport(-6, 3); });
  await page.tap('#btn-build'); await page.tap('[data-act="build"][data-id="house"]'); await page.waitForTimeout(400);
  check('T9', 'Modo de construção por toque (prévia)', await G(() => !!TEX.Game.build));
  await page.screenshot({ path: OUT + '/12-phone-build.png' });
  await G(() => { const g = TEX.Game; for (let a = 0; a < 6.3; a += 0.3) { g.cam.yaw = a; g.update(0.016); if (g.build && g.build.valid) { break; } } });
  await page.tap('#bb-rot'); await page.tap('#bb-ok'); await page.waitForTimeout(200);
  check('T10', 'Confirmar construção por toque', await G(() => TEX.Game.state.structs.length === 1));
  await page.tap('#b-collapse'); check('T11', 'Recolher painéis por toque', await G(() => document.getElementById('hud').classList.contains('compact'))); await page.tap('#b-collapse');
  await page.screenshot({ path: OUT + '/13-phone-play.png' });
  console.log('ERRORS:', JSON.stringify(errors));
  const fails = results.filter(r => !r).length;
  console.log('RESUMO TOQUE: ' + (results.length - fails) + '/' + results.length + ' aprovados');
  await browser.close();
  process.exit(fails || errors.length ? 1 : 0);
})().catch(e => { console.error('TESTE ABORTADO', e.message.slice(0, 400)); process.exit(2); });
