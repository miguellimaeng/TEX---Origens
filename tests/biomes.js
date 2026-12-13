// v0.25: aldeias e biomas do anel externo.
const { chromium } = require('playwright');
const res = [];
function check(n, ok, extra) { res.push(ok); console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 900, height: 420 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const G = (fn, a) => page.evaluate(fn, a);
  await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html'); await page.waitForTimeout(600);
  await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]'); await page.click('#create-go'); await page.waitForTimeout(600);
  const info = await G(() => {
    const g = TEX.Game, D = TEX.Data, ring = D.TRIBES.filter(t => t.ring);
    return ring.map(t => {
      const chief = g.npcs.filter(n => n.id === t.id)[0];
      const poiD = Math.min.apply(null, g.pois.map(p => Math.hypot(p.x - t.cx, p.z - t.cz)));
      const houses = g.tribeStructs.filter(s => s.type === 'house' && !s.poi && Math.hypot(s.x - t.cx, s.z - t.cz) < 7).length;
      return { id: t.id, chief: !!chief, cx: Math.round(t.cx), cz: Math.round(t.cz), poiD: Math.round(poiD), houses, water: TEX.World.terrainAt(t.cx, t.cz) === TEX.World.TERRAIN.WATER };
    });
  });
  check('2 aldeias novas com líder', info.length === 2 && info.every(i => i.chief), JSON.stringify(info));
  check('Ficam no anel externo (>80 m) e em terra firme', info.every(i => (Math.abs(i.cx) > 78 || Math.abs(i.cz) > 78) && !i.water), JSON.stringify(info.map(i => [i.cx, i.cz])));
  check('Longe dos locais de interesse (≥ 20 m) e com 3 casas', info.every(i => i.poiD >= 20 && i.houses === 3), JSON.stringify(info.map(i => [i.poiD, i.houses])));
  const pos = await G(() => { const g = TEX.Game, t = TEX.Data.TRIBES[2]; g.debugTeleport(t.cx - 6, t.cz); g.cam.pitch = 0.4; g.cam.dist = 11; g.state.time = 11 * 60; TEX.Scene.setQuality('advanced'); return [t.cx, t.cz]; });
  await page.waitForTimeout(600); await page.screenshot({ path: (process.argv[2] || '/tmp/shots') + '/biome_cerrado.png' });
  await G(() => { const g = TEX.Game, t = TEX.Data.TRIBES[3]; g.debugTeleport(t.cx - 6, t.cz); });
  await page.waitForTimeout(600); await page.screenshot({ path: (process.argv[2] || '/tmp/shots') + '/biome_varzea.png' });
  const lbl = await G(() => { const g = TEX.Game, t = TEX.Data.TRIBES[3], n = g.npcs.filter(x => x.id === t.id)[0]; g.debugTeleport(n.x - 1.2, n.z); g.update(0.1); return g.target && g.target.label; });
  check('Líder da nova aldeia é interagível', /Conversar/i.test(lbl || ''), lbl);
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="village"]'); await page.waitForTimeout(300);
  const txt = await G(() => document.body.innerText);
  check('Aba Aldeia lista os 4 povos', /Povo do Cerrado/i.test(txt) && /Povo da Várzea/i.test(txt) && /Povo da Serra/i.test(txt));
  await page.keyboard.press('Escape');
  const mar = await G(() => { const g = TEX.Game; g.tribe('potira').ally = true; g.state.inv.shell = 20; g.state.inv.manioc = 20; const ok = g.marry('potira'); return [ok, g.npcs.filter(n => n.spouse).map(n => n.name)[0]]; });
  check('Casamento com povo novo gera o cônjuge', mar[0] === true && mar[1] === 'Ubiratã', JSON.stringify(mar));
  // determinismo dos locais (não mudou com as novas aldeias): mesma semente → mesmos locais
  const p1 = await G(() => JSON.stringify(TEX.Game.pois.map(p => [p.kind, Math.round(p.x), Math.round(p.z)])));
  const p2 = await G(() => { const g = TEX.Game; g.save(true); g.loadGame(1); return JSON.stringify(g.pois.map(p => [p.kind, Math.round(p.x), Math.round(p.z)])); });
  check('Locais de interesse estáveis ao recarregar o save', p1 === p2);
  // vários mundos sorteados: aldeias novas sempre dentro dos limites, em terra e longe dos locais
  let bad = [];
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => { TEX.Game.running = false; localStorage.clear(); }); await page.reload(); await page.waitForTimeout(400);
    await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]'); await page.click('#create-go'); await page.waitForTimeout(500);
    const r = await G(() => {
      const g = TEX.Game, W = TEX.World;
      const hs = g.tribeStructs.filter(s => !s.poi);
      const inb = hs.every(h => Math.abs(h.x) < W.HS - 4 && Math.abs(h.z) < W.HS - 4);
      const wet = hs.some(h => W.terrainAt(h.x, h.z) === W.TERRAIN.WATER);
      const near = TEX.Data.TRIBES.filter(t => t.ring).some(t => g.pois.some(p => Math.hypot(p.x - t.cx, p.z - t.cz) < 20));
      return { inb, wet, near, n: g.npcs.filter(n => n.chief).length };
    });
    if (!r.inb || r.wet || r.near || r.n !== 4) { bad.push(r); }
  }
  check('6 mundos sorteados: aldeias novas válidas', bad.length === 0, JSON.stringify(bad));
  check('Sem erros de página', errors.length === 0, errors.join(' | '));
  const ok = res.filter(Boolean).length; console.log(ok + '/' + res.length); await browser.close(); process.exit(ok === res.length ? 0 : 1);
})();
