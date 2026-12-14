// v0.26: batalha visual (animação 2D do resultado calculado).
const { chromium } = require('playwright');
const res = [];
function check(n, ok, extra) { res.push(ok); console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 800, height: 360 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const G = (fn, a) => page.evaluate(fn, a);
  await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html'); await page.waitForTimeout(600);
  await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]'); await page.click('#create-go'); await page.waitForTimeout(500);
  await G(() => { Math.random = () => 0.99; const g = TEX.Game, s = g.state; g.animals = []; s.quest = { id: 'q_nacao', done: true }; s.army = { lanc: 5, arq: 5, clav: 4 }; ['wood', 'stone', 'berry', 'meat', 'shell'].forEach(k => { s.inv[k] = 300; }); ['RJ', 'GO', 'MG'].forEach(id => g.exploreState(id)); });
  const t0 = await G(() => TEX.Game.state.time);
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="army"]'); await page.waitForTimeout(300);
  const btn = await page.$('[data-act="attack"][data-id="RJ"]');
  check('Botão Atacar RJ existe', !!btn);
  await btn.click(); await page.waitForTimeout(600);
  const open = await G(() => { const c = document.querySelector('#battle canvas'); return !!c && c.width > 100; });
  check('Cena de batalha aparece em tela cheia', open);
  const r = await G(() => ({ conquered: TEX.Game.state.map.owned.RJ === true, rep: TEX.Game.lastBattle ? { n: TEX.Game.lastBattle.rounds.length, a: TEX.Game.lastBattle.aCount, e: TEX.Game.lastBattle.eCount } : null }));
  check('Resultado já calculado (conquista) e contagens de tropas no relatório', r.conquered && r.rep && r.rep.n > 0 && r.rep.a === 14 && r.rep.e >= 3 && r.rep.e <= 14, JSON.stringify(r));
  await page.screenshot({ path: (process.argv[2] || '/tmp/shots') + '/battle_mid.png' });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: (process.argv[2] || '/tmp/shots') + '/battle_mid2.png' });
  const frozen = await G(() => TEX.Game.state.time);
  await page.waitForTimeout(500);
  const frozen2 = await G(() => TEX.Game.state.time);
  check('Jogo fica pausado durante a batalha', Math.abs(frozen2 - frozen) < 0.001, frozen + ' → ' + frozen2);
  await page.waitForTimeout(9000);
  await page.screenshot({ path: (process.argv[2] || '/tmp/shots') + '/battle_end.png' });
  await page.mouse.click(400, 180); await page.waitForTimeout(500);
  const closed = await G(() => ({ cv: !!document.querySelector('#battle canvas'), modal: !document.getElementById('modal').classList.contains('hidden') }));
  check('Toque ao final fecha a cena e volta ao Exército', !closed.cv && closed.modal, JSON.stringify(closed));
  const txt = await G(() => document.body.innerText);
  check('Relatório da batalha aparece na aba Exército', /VITÓRIA/i.test(txt));
  // pular
  await G(() => { const g = TEX.Game, s = g.state; s.army = { lanc: 5, arq: 5, clav: 4 }; });
  await page.click('[data-act="tab"][data-id="army"]'); await page.waitForTimeout(200);
  const b2 = await page.$('[data-act="attack"][data-id="MG"], [data-act="attack"][data-id="GO"]');
  if (b2) { await b2.click(); await page.waitForTimeout(400); const sk = await page.$('#battle button'); await sk.click(); await page.waitForTimeout(400); }
  const after = await G(() => ({ cv: !!document.querySelector('#battle canvas') }));
  check('Botão Pular encerra a animação', b2 ? !after.cv : true, b2 ? '' : 'sem 2º alvo (ignorado)');
  check('Sem erros de página', errors.length === 0, errors.join(' | '));
  const ok = res.filter(Boolean).length; console.log(ok + '/' + res.length); await browser.close(); process.exit(ok === res.length ? 0 : 1);
})();
