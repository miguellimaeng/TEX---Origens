// Etapa 07: mapa estratégico do Brasil — 26 estados + DF, exploração, relações, tributo, persistência, save antigo.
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

  // dados
  const d = await G(() => { const S = TEX.Data.STATES, ids = {}, pos = {}; let ok = true, dup = 0; S.forEach(s => { if (ids[s.id]) { dup++; } ids[s.id] = 1; const k = s.c + ',' + s.r; if (pos[k]) { dup++; } pos[k] = 1; if (!TEX.Data.REGIONS[s.reg] || s.c < 0 || s.c >= 8 || s.r < 0 || s.r >= 7 || !(s.val >= 1 && s.val <= 3)) { ok = false; } });
    return { n: S.length, dup, ok, df: !!ids.DF, regs: Object.keys(TEX.Data.REGIONS).length }; });
  check('27 territórios (26 estados + DF), sem repetição, em 5 regiões', d.n === 27 && d.dup === 0 && d.ok && d.df && d.regs === 5, JSON.stringify(d));

  // bloqueado antes do Capítulo IV
  const lock = await G(() => [TEX.Game.mapAvailable(), TEX.Game.exploreState('RJ')]);
  check('Mapa bloqueado antes do Capítulo IV', lock[0] === false && lock[1] === false, JSON.stringify(lock));
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="map"]');
  check('Aba Mapa explica o bloqueio', /Capítulo IV/.test(await page.$eval('#modal-body', e => e.innerText)));
  await page.keyboard.press('Escape');

  await G(() => { const s = TEX.Game.state; s.quest = { id: 'q_nacao', done: true }; s.inv.shell = 200; });
  const st0 = await G(() => { const g = TEX.Game; return { av: g.mapAvailable(), home: g.state.map.home, hs: g.stateStatus(g.state.map.home), rj: g.stateStatus('RJ'), pr: g.stateStatus('PR'), am: g.stateStatus('AM'), mt: g.stateStatus('MT') }; });
  check('Liberado após o IV; povo guarani começa em SP; vizinhos ao alcance', st0.av && st0.home === 'SP' && st0.hs === 'home' && st0.rj === 'frontier' && st0.pr === 'frontier' && st0.am === 'unknown' && st0.mt === 'unknown', JSON.stringify(st0));

  // exploração
  const ex1 = await G(() => { const g = TEX.Game, s0 = g.state.inv.shell; const ok = g.exploreState('GO'); return [ok, s0 - g.state.inv.shell, g.stateStatus('GO'), g.stateStatus('MT')]; });
  check('Explorar custa 2 colares e abre os vizinhos do novo território', ex1[0] && ex1[1] === 2 && ex1[2] === 'explored' && ex1[3] === 'frontier', JSON.stringify(ex1));
  check('Não explora território distante', (await G(() => TEX.Game.exploreState('AM'))) === false);
  check('Não explora duas vezes', (await G(() => TEX.Game.exploreState('GO'))) === false);

  // relações
  const rl = await G(() => { const g = TEX.Game; g.exploreState('RJ'); const s0 = g.state.inv.shell, c = g.relCost('RJ'); const ok = g.relState('RJ'); return [ok, c, s0 - g.state.inv.shell, g.stateStatus('RJ'), g.mapTribute()]; });
  check('Relações com RJ (riqueza 2) custam 6 e rendem 1 colar/dia', rl[0] && rl[1] === 6 && rl[2] === 6 && rl[3] === 'allied' && rl[4] === 1, JSON.stringify(rl));
  check('Não aliar com território inexplorado', (await G(() => TEX.Game.relState('PR'))) === false);
  const tr = await G(() => { const g = TEX.Game; g.exploreState('MG'); g.relState('MG'); const s0 = g.state.inv.shell, t = g.mapTribute(); Math.random = () => 0.99; g.state.time = 1439; for (let i = 0; i < 12; i++) { g.update(0.1); } return [t, g.state.inv.shell - s0]; });
  check('Tributo diário soma os aliados (RJ 1 + MG 2 = 3)', tr[0] === 3 && tr[1] === 3, JSON.stringify(tr));

  // interface
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="map"]');
  const tiles = await page.$$eval('.mtile', els => els.length);
  check('Aba Mapa desenha 27 territórios', tiles === 27, String(tiles));
  await page.click('.mtile[data-id="PR"]');
  const info = await page.$eval('#modal-body', e => e.innerText);
  check('Selecionar um território ao alcance mostra o botão Explorar', /Explorar/.test(info) && /Inexplorado/.test(info));
  await page.screenshot({ path: OUT + '/map.png' });
  await page.click('[data-act="mapexplore"][data-id="PR"]');
  check('Explorar pela interface revela o povo (Kaingang)', /Kaingang/.test(await page.$eval('#modal-body', e => e.innerText)));
  await page.click('.mtile[data-id="AM"]');
  check('Território desconhecido esconde os dados', /desconhecido/i.test(await page.$eval('#modal-body', e => e.innerText)));
  await page.keyboard.press('Escape');

  // varredura completa
  const all = await G(() => { const g = TEX.Game; g.state.inv.shell = 999; let changed = true, guard = 0; while (changed && guard++ < 40) { changed = false; TEX.Data.STATES.forEach(s => { if (g.stateStatus(s.id) === 'frontier' && g.exploreState(s.id)) { changed = true; } }); } return [g.mapCount('explored'), TEX.Data.STATES.filter(s => g.stateStatus(s.id) === 'unknown').length]; });
  check('Dá para explorar todo o Brasil a partir de SP', all[0] === 27 && all[1] === 0, JSON.stringify(all));

  const per = await G(() => { const g = TEX.Game; g.save(true); g.loadGame(1); return [g.mapCount('explored'), g.mapCount('allied'), g.state.map.home]; });
  check('Mapa sobrevive a salvar/carregar', per[0] === 27 && per[1] === 2 && per[2] === 'SP', JSON.stringify(per));
  const mig = await G(() => { const g = TEX.Game, s = JSON.parse(g.exportSave()); delete s.map; s.civ = 'tupinamba'; g.importSave(JSON.stringify(s), 2); g.loadGame(2); return [g.state.map.home, g.mapCount('explored'), g.stateStatus('RJ')]; });
  check('Save antigo sem mapa migra e o povo define o território inicial (Tupinambá → RJ)', mig[0] === 'RJ' && mig[1] === 1 && mig[2] === 'home', JSON.stringify(mig));
  const homes = await G(() => TEX.Data.HOME);
  check('Os 4 povos jogáveis têm território inicial (SP, RJ, BA, PA)', homes.guarani === 'SP' && homes.tupinamba === 'RJ' && homes.pataxo === 'BA' && homes.munduruku === 'PA');

  console.log('ERROS JS:', JSON.stringify(errors));
  const n = res.filter(Boolean).length; console.log('RESUMO MAPA: ' + n + '/' + res.length);
  await browser.close(); process.exit(n === res.length && !errors.length ? 0 : 1);
})();
