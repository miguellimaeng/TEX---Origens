// v0.15: locais de interesse (ruínas e acampamentos) com guardas, saque, minimapa, persistência.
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
  const info = await G(() => { const g = TEX.Game, W = TEX.World; const far = g.pois.every(p => Math.abs(p.x) >= 88 || Math.abs(p.z) >= 88); const ok = g.pois.every(p => Math.abs(p.x) < W.HS && Math.abs(p.z) < W.HS && W.terrainAt(p.x, p.z) !== 2); const kinds = {}; g.pois.forEach(p => { kinds[p.kind] = 1; }); return { n: g.pois.length, far, ok, kinds: Object.keys(kinds).length, st: g.tribeStructs.filter(s => s.poi).length, jag: g.animals.filter(a => a.kind === 'jaguar').length }; });
  check('10 locais no anel externo, em terra, dos dois tipos', info.n === 10 && info.far && info.ok && info.kinds === 2 && info.st === 10, JSON.stringify(info));
  check('Há onças guardando os locais (4 + guardas)', info.jag >= 4 + 10, String(info.jag));
  const loot = await G(() => { const g = TEX.Game, p = g.pois[0]; g.debugTeleport(p.x + 2, p.z); g.animals = []; g.update(0.1); const t = g.target; const s0 = JSON.stringify(g.state.inv); const lbl = t && t.kind + ':' + t.label; g.interact(false); const s1 = g.state.inv; return { lbl, looted: g.poiLooted(p.id), pois: g.state.stats.pois, shell: s1.shell - JSON.parse(s0).shell, stone: s1.stone - JSON.parse(s0).stone }; });
  check('Aproximar mostra "Vasculhar" e o saque rende colares e pedra', /poi:Vasculhar/.test(loot.lbl || '') && loot.looted && loot.pois === 1 && loot.shell >= 8 && loot.stone >= 6, JSON.stringify(loot));
  const again = await G(() => { const g = TEX.Game, p = g.pois[0]; g.update(0.1); return [g.poiLooted(p.id), g.target && g.target.kind === 'poi', g.lootPoi(p)]; });
  check('Local só pode ser vasculhado uma vez', again[0] === true && again[1] !== true && again[2] === false, again.join());
  const camp = await G(() => { const g = TEX.Game, p = g.pois[1]; const w0 = g.state.inv.wood; g.lootPoi(p); return [p.kind, g.state.inv.wood - w0]; });
  check('Acampamento rende madeira', camp[0] === 'abcamp' && camp[1] >= 8, camp.join());
  const saved = await G(() => { const g = TEX.Game; g.save(true); const o = JSON.parse(g.exportSave()); return [Object.keys(o.pois).length, o.stats.pois]; });
  check('Locais vasculhados entram no save', saved[0] === 2 && saved[1] === 2, saved.join());
  const mig = await G(() => { const g = TEX.Game, o = JSON.parse(g.exportSave()); delete o.pois; delete o.stats.pois; return g.importSave(JSON.stringify(o), 2); });
  check('Save antigo (sem pois) importa', mig === '' || mig === undefined, String(mig));
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="dynasty"]');
  check('Aba Dinastia mostra os locais', /Locais vasculhados/i.test(await page.$eval('#modal-body', e => e.innerText)));
  check('0 erros de JS', errors.length === 0, errors.join('|'));
  console.log('RESUMO LOCAIS ' + res.filter(Boolean).length + '/' + res.length);
  await browser.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
