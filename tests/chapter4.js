// Capítulo IV: povos vizinhos, presentes, comércio, aliança, tributo diário, persistência, save antigo.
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
      for (let r = 0; r <= 20; r += 2) for (let a = 0; a < 12; a++) {
        g.debugTeleport(W.START.x + Math.cos(a * 0.5236) * r, W.START.z + Math.sin(a * 0.5236) * r);
        if (!g.startBuild(id)) { return null; }
        if (g.build.valid) { g.confirmBuild(); return g.state.structs[g.state.structs.length - 1]; }
        g.cancelBuild();
      }
      return null;
    };
    window.__sim = function (secs) { const g = TEX.Game; g.animals = []; for (let t = 0; t < secs; t += 0.1) { g.state.player.hp = g.state.player.maxhp; g.state.player.food = g.state.player.water = 90; g.update(0.1); } };
  });

  await G(() => { const s = TEX.Game.state; s.quest = { id: 'q_guerreiros', done: true }; s.flags.metYara = true; s.inv.wood = 300; s.inv.stone = 100; s.inv.manioc = 20; s.inv.grilled = 10; });
  const yara = await G(() => { const g = TEX.Game, y = g.npcs.filter(n => n.id === 'yara')[0]; g.debugTeleport(y.x + 1, y.z); g.ui.dialog(y); return document.body.innerText.indexOf('Iniciar Capítulo IV') >= 0; });
  check('Yara oferece "Iniciar Capítulo IV" após o III', yara);
  await G(() => { const b = [].slice.call(document.querySelectorAll('button')).filter(x => /Iniciar Capítulo IV/.test(x.textContent))[0]; if (b) { b.click(); } });
  check('Missão q_nacao ativa', (await G(() => TEX.Game.state.quest.id)) === 'q_nacao');

  const wd = await G(() => { const g = TEX.Game, W = TEX.World; return { chiefs: g.npcs.filter(n => n.chief).length, huts: g.tribeStructs.filter(s => !s.poi).length, water: g.tribeStructs.filter(s => !s.poi).filter(h => W.terrainAt(h.x, h.z) === W.TERRAIN.WATER).length, inb: g.tribeStructs.filter(s => !s.poi).every(h => Math.abs(h.x) < W.HS - 4 && Math.abs(h.z) < W.HS - 4) }; });
  check('Quatro aldeias (2 vizinhas + 2 do anel) com caciques, fora d\'água', wd.chiefs === 4 && wd.huts === 16 && wd.water === 0 && wd.inb, JSON.stringify(wd));

  // visitar e abrir diálogo pela interface
  await G(() => { const g = TEX.Game, c = g.npcs.filter(n => n.id === 'itamar')[0]; g.debugTeleport(c.x - 1.2, c.z); g.ui.dialog(c); });
  const btns = await page.$$eval('#d-btns button', els => els.map(e => e.textContent));
  check('Diálogo do cacique: presentear, vender, comprar, aliança', btns.indexOf('Presentear') >= 0 && btns.indexOf('Vender mercadorias') >= 0 && btns.indexOf('Comprar') >= 0 && btns.indexOf('Propor aliança') >= 0, JSON.stringify(btns));
  check('Visitar registra o objetivo', (await G(() => TEX.Game.state.stats.visit)) === 1);
  await page.screenshot({ path: OUT + '/tribe.png' });
  await page.click('#d-btns button:last-child');

  // presentes
  const g1 = await G(() => { const g = TEX.Game, m0 = g.state.inv.manioc; const ok = g.giveGift('itamar', 0); return [ok, m0 - g.state.inv.manioc, g.tribe('itamar').rel, g.state.stats.gifts]; });
  check('Presente consome itens e aumenta a confiança', g1[0] && g1[1] === 4 && g1[2] === 14 && g1[3] === 1, JSON.stringify(g1));
  await G(() => TEX.Game.giveGift('itamar', 1));
  check('Segundo presente conta para a missão', (await G(() => TEX.Game.state.stats.gifts)) === 2);
  const noGift = await G(() => { const g = TEX.Game; g.state.inv.berry = 0; return g.giveGift('itamar', 3); });
  check('Sem itens suficientes o presente falha', noGift === false);

  // comércio
  const t1 = await G(() => { const g = TEX.Game, s0 = g.state.inv.shell, w0 = g.state.inv.wood; const ok = g.sell('itamar', 0); return [ok, g.state.inv.shell - s0, w0 - g.state.inv.wood, g.state.stats.sold]; });
  check('Vender 10 madeira rende 4 colares', t1[0] && t1[1] === 4 && t1[2] === 10 && t1[3] === 1, JSON.stringify(t1));
  const b1 = await G(() => { const g = TEX.Game, sd0 = g.state.inv.seed; const ok = g.buy('itamar', 0); return [ok, g.state.inv.seed - sd0, g.state.inv.shell]; });
  check('Comprar 3 sementes custa 3 colares', b1[0] && b1[1] === 3 && b1[2] === 1, JSON.stringify(b1));
  check('Comprar sem colares falha', (await G(() => TEX.Game.buy('itamar', 1))) === false);

  // aliança
  const a0 = await G(() => TEX.Game.allyWhy('itamar'));
  check('Aliança exige confiança 60', /confiança/.test(a0) && !(0), a0);
  await G(() => { const g = TEX.Game; g.tribe('itamar').rel = 60; });
  const a1 = await G(() => TEX.Game.allyWhy('itamar'));
  check('Com confiança alta, ainda exige 8 colares', /8 colares/.test(a1), a1);
  await G(() => { TEX.Game.state.inv.shell = 20; });
  const a2 = await G(() => { const g = TEX.Game, ok = g.proposeAlliance('itamar'); return [ok, g.tribe('itamar').ally, g.state.inv.shell, g.state.stats.alliance]; });
  check('Aliança selada custa 8 colares e conta para a missão', a2[0] && a2[1] && a2[2] === 12 && a2[3] === 1, JSON.stringify(a2));
  const sv = await G(() => TEX.Game.sellValue('itamar', TEX.Data.SELL[0]));
  check('Aliado paga 25% a mais (4 → 5)', sv === 5, String(sv));

  // moradias e conclusão da missão
  await G(() => { for (let i = 0; i < 3; i++) { const h = window.__place('house'); if (h) { h.prog = 1; } } });
  const qd = await G(() => { window.__sim(2); const g = TEX.Game; return [g.state.stats.houses, g.state.quest.done]; });
  check('3 moradias prontas concluem a missão', qd[0] >= 3 && qd[1] === true, JSON.stringify(qd));

  // tributo diário
  const tr = await G(() => { const g = TEX.Game, s0 = g.state.inv.shell; g.state.time = 1439; window.__sim(1); return [g.state.inv.shell - s0, g.state.day]; });
  check('Aliado envia tributo de 2 colares por dia', tr[0] === 2, JSON.stringify(tr));

  // colisão com moradia vizinha
  const col = await G(() => {
    const g = TEX.Game, h = g.tribeStructs.filter(x => x.type === 'house')[0], p = g.state.player;
    g.debugTeleport(h.x - 4, h.z); g.cam.yaw = 0; p.yaw = 0;
    // anda em direção ao centro da moradia
    const ang = Math.atan2(h.x - p.x, h.z - p.z);
    let min = 99;
    for (let i = 0; i < 40; i++) { const dx = h.x - p.x, dz = h.z - p.z; const m = Math.sqrt(dx * dx + dz * dz); min = Math.min(min, m); const s = Math.sin(g.cam.yaw), c = Math.cos(g.cam.yaw); // inverte a projeção da câmera
      // direção desejada (dx,dz)/m  ->  ix, iy tais que mx=-s*iy+c*ix, mz=-c*iy-s*ix
      const ix = c * dx / m + (-s) * dz / m, iy = -s * dx / m + (-c) * dz / m; g.input.ix = ix; g.input.iy = iy; g.update(0.1); }
    g.input.ix = 0; g.input.iy = 0;
    return min;
  });
  check('Moradias vizinhas bloqueiam a passagem', col > 1.5, col.toFixed(2));

  // fecha o diálogo de missão concluída
  await page.click('#d-btns button'); await page.waitForTimeout(200);
  // interface: Aldeia → povos vizinhos
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="village"]');
  const txt = await page.$eval('#modal-body', e => e.innerText);
  check('Aba Aldeia mostra povos vizinhos, direção e aliança', /povos vizinhos/i.test(txt) && /aliados/i.test(txt) && /(norte|sul|leste|oeste|nordeste|noroeste|sudeste|sudoeste)/i.test(txt), '');
  await page.keyboard.press('Escape');

  // vista da aldeia vizinha
  await G(() => { const g = TEX.Game, c = g.npcs.filter(n => n.id === 'tuira')[0]; g.debugTeleport(c.x - 5, c.z + 4); g.cam.dist = 14; });
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + '/tribe_village.png' });

  // persistência
  const per = await G(() => { const g = TEX.Game; g.save(true); g.loadGame(1); return [g.tribe('itamar').ally, g.tribe('itamar').rel, g.npcs.filter(n => n.chief).length, g.tribeStructs.filter(s => !s.poi).length]; });
  check('Aliança e confiança sobrevivem a salvar/carregar', per[0] === true && per[1] >= 60 && per[2] === 4 && per[3] === 16, JSON.stringify(per));
  const mig = await G(() => { const g = TEX.Game, s = JSON.parse(g.exportSave()); delete s.tribes; delete s.stats.visit; delete s.stats.gifts; delete s.stats.sold; delete s.stats.alliance; delete s.stats.houses; g.importSave(JSON.stringify(s), 2); g.loadGame(2); return [typeof g.state.tribes, g.state.stats.gifts, g.npcs.filter(n => n.chief).length]; });
  check('Save antigo sem povos migra', mig[0] === 'object' && mig[1] === 0 && mig[2] === 4, JSON.stringify(mig));

  console.log('ERROS JS:', JSON.stringify(errors));
  const n = res.filter(Boolean).length; console.log('RESUMO CAPÍTULO IV: ' + n + '/' + res.length);
  await browser.close(); process.exit(n === res.length && !errors.length ? 0 : 1);
})();
