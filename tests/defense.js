// v0.16: defesas da base — torre de vigia e armadilha.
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
    const s = TEX.Game.state; s.quest = { id: 'q_ascensao', done: false }; s.inv.wood = 200; s.inv.stone = 100; TEX.Game.animals = [];
  });
  check('Torre e armadilha estão no menu Construir', await G(() => ['tower', 'trap'].every(id => TEX.Data.BUILDS.some(b => b.id === id))));
  const t = await G(() => { const g = TEX.Game, w0 = g.state.inv.wood; const s = window.__place('tower'); return s ? [s.type, w0 - g.state.inv.wood] : null; });
  check('Constrói torre (18 madeira)', t && t[0] === 'tower' && t[1] === 18, JSON.stringify(t));
  const shot = await G(() => {
    const g = TEX.Game, tw = g.state.structs.filter(s => s.type === 'tower')[0]; g.raiders = [];
    const rd = { raider: true, name: 'Invasor', x: tw.x + 6, z: tw.z, yaw: 0, pal: g.raiders.pal, phase: 0, mv: 0, act: 0, hp: 46, maxhp: 46, atk: 0, flash: 0, dead: false, tool: 'spear' };
    g.raiders.push(rd); g.state.player.hp = g.state.player.maxhp;
    for (let i = 0; i < 40; i++) { rd.x = tw.x + 6; rd.z = tw.z; g.update(0.1); }
    return rd.hp;
  });
  check('Torre atira em invasor ao alcance (46 → menos)', shot < 46 && shot >= 0, String(shot));
  const far = await G(() => {
    const g = TEX.Game, tw = g.state.structs.filter(s => s.type === 'tower')[0]; g.raiders = [];
    const rd = { raider: true, name: 'Invasor', x: tw.x + 30, z: tw.z, yaw: 0, phase: 0, mv: 0, act: 0, hp: 46, maxhp: 46, atk: 0, flash: 0, dead: false, tool: 'spear' };
    g.raiders.push(rd); for (let i = 0; i < 30; i++) { rd.x = tw.x + 30; g.update(0.1); } return rd.hp;
  });
  check('Torre ignora inimigo fora do alcance', far === 46, String(far));
  const jag = await G(() => {
    const g = TEX.Game, tw = g.state.structs.filter(s => s.type === 'tower')[0]; g.raiders = [];
    const an = { kind: 'jaguar', x: tw.x + 8, z: tw.z, yaw: 0, hp: 12, maxhp: 48, st: 'idle', t: 5, tx: tw.x + 8, tz: tw.z, phase: 0, mv: 0, atk: 0, flash: 0, dead: false, respawn: 0, hostile: true, drop: 3, xp: 40 };
    g.animals = [an]; for (let i = 0; i < 60 && !an.dead; i++) { an.x = tw.x + 8; an.z = tw.z; g.update(0.1); } return an.dead;
  });
  check('Torre abate onça hostil ao alcance', jag === true);
  const trap = await G(() => {
    const g = TEX.Game, tr = window.__place('trap'); g.raiders = []; g.animals = []; if (!tr) { return null; }
    const n0 = g.state.structs.length, rd = { raider: true, name: 'Invasor', x: tr.x + 0.3, z: tr.z, yaw: 0, phase: 0, mv: 0, act: 0, hp: 46, maxhp: 46, atk: 0, flash: 0, dead: false, tool: 'spear' };
    g.raiders.push(rd); g.update(0.1);
    return { hp: rd.hp, removed: g.state.structs.length === n0 - 1, still: g.state.structs.indexOf(tr) >= 0 };
  });
  check('Armadilha causa 34 de dano e se desfaz', trap && trap.hp === 46 - 34 && trap.removed && !trap.still, JSON.stringify(trap));
  const per = await G(() => { const g = TEX.Game; g.save(true); g.loadGame(1); return g.state.structs.filter(s => s.type === 'tower').length; });
  check('Torre sobrevive a salvar/carregar', per === 1, String(per));
  check('0 erros de JS', errors.length === 0, errors.join('|'));
  console.log('RESUMO DEFESA ' + res.filter(Boolean).length + '/' + res.length);
  await browser.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
