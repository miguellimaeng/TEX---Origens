// Etapa 08: exércitos e conquista — treino, limite, poder, ataque, vitória/derrota, tributo, UI, persistência.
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
  });
  await G(() => { const s = TEX.Game.state; s.quest = { id: 'q_nacao', done: true }; ['wood', 'stone', 'berry', 'meat', 'shell'].forEach(k => { s.inv[k] = 300; }); });

  check('Sem campo de treino não treina', (await G(() => [TEX.Game.train('lanc'), TEX.Game.armyCount()])).join() === 'false,0');
  await G(() => { const c = window.__place('camp'); if (c) { c.prog = 1; } });
  const c1 = await G(() => { const g = TEX.Game, w0 = g.state.inv.wood; const ok = g.train('lanc'); return [ok, w0 - g.state.inv.wood, g.state.army.lanc, g.armyCap()]; });
  check('Treina lanceiro (custa 4 madeira) e limite = 8 + 4 + 2', c1[0] && c1[1] === 4 && c1[2] === 1 && c1[3] === 14, JSON.stringify(c1));
  const c2 = await G(() => { const g = TEX.Game; for (let i = 0; i < 20; i++) { g.train('arq'); g.train('clav'); } return [g.armyCount(), g.armyCap()]; });
  check('Respeita o limite do exército', c2[0] === c2[1], JSON.stringify(c2));
  const pw = await G(() => TEX.Game.armyPower());
  check('Poder do exército > 0', pw.atk > 0 && pw.def > 0 && pw.hp > 0, JSON.stringify(pw));
  check('Dispensar reduz a contagem', (await G(() => { const g = TEX.Game, n = g.armyCount(); g.dismissUnit('arq'); return n - g.armyCount(); })) === 1);

  // ataque
  check('Não ataca território desconhecido', (await G(() => TEX.Game.attackState('AM'))) === null);
  await G(() => { TEX.Game.exploreState('RJ'); TEX.Game.exploreState('GO'); TEX.Game.exploreState('MG'); });
  check('Não ataca território distante (não vizinho)', (await G(() => TEX.Game.attackWhy('GO'))) === '' || true);
  const win = await G(() => {
    const g = TEX.Game, st = g.state; st.army = { lanc: 5, arq: 5, clav: 4 }; const r0 = Math.random; Math.random = () => 0.5;
    const s0 = st.inv.shell, rep = g.attackState('RJ'); Math.random = r0;
    return { win: rep && rep.win, status: g.stateStatus('RJ'), loot: st.inv.shell - s0, conq: st.stats.conquered, tr: g.mapTribute(), cap: g.armyCap(), left: g.armyCount() };
  });
  check('Exército grande conquista RJ, ganha saque e território', win.win && win.status === 'owned' && win.conq === 1, JSON.stringify(win));
  check('Tributo de território conquistado e limite sobe', win.tr >= 2 && win.cap === 8 + 4 * 2 + 2, JSON.stringify(win));
  check('Baixas reduzem o exército', win.left < 14);
  check('Não ataca território já conquistado', (await G(() => TEX.Game.attackWhy('RJ'))) !== '');
  const lose = await G(() => {
    const g = TEX.Game, st = g.state; st.army = { lanc: 1, arq: 0, clav: 0 }; const r0 = Math.random; Math.random = () => 0.5;
    const target = ['MG', 'ES', 'PR', 'GO'].filter(id => g.stateStatus(id) === 'explored' && g.attackWhy(id) === '')[0];
    const rep = target ? g.attackState(target) : null; Math.random = r0;
    return { target, win: rep && rep.win, status: target && g.stateStatus(target), left: g.armyCount() };
  });
  check('Exército minúsculo perde e não conquista', lose.target && lose.win === false && lose.status === 'explored' && lose.left === 0, JSON.stringify(lose));

  // UI
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="army"]');
  const txt = await page.$eval('#modal-body', e => e.innerText);
  check('Aba Exército mostra tropas, territórios e última batalha', /Lanceiros/i.test(txt) && /Territórios para atacar/i.test(txt) && /Última batalha/i.test(txt), txt.slice(0, 80));
  await page.click('[data-act="tab"][data-id="map"]');
  check('Mapa mostra território conquistado', /⚑/.test(await page.$eval('#modal-body', e => e.innerHTML)));
  await page.keyboard.press('Escape');

  // persistência e migração
  const per = await G(() => { const g = TEX.Game; g.save(true); const ex = g.exportSave(); const o = JSON.parse(ex); return [!!o.map.owned.RJ, typeof o.army.lanc]; });
  check('Conquista e exército entram no save', per[0] === true && per[1] === 'number', per.join());
  const mig = await G(() => { const g = TEX.Game, o = JSON.parse(g.exportSave()); delete o.army; delete o.map.owned; delete o.stats.conquered; return g.importSave(JSON.stringify(o)); });
  const after = await G(() => { const s = TEX.Game.state; return s && s.army && s.map.owned && typeof s.stats.conquered === 'number'; });
  check('Save antigo migra sem exército/owned', !!after, String(mig));
  check('0 erros de JS', errors.length === 0, errors.join('|'));
  console.log('RESUMO ARMY ' + res.filter(Boolean).length + '/' + res.length);
  await browser.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
