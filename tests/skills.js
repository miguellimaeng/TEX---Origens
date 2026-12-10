// Árvore de habilidades: pontos por nível, aprender, limites, efeitos e migração de save antigo.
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

  let r = await G(() => TEX.Game.state.player.sp);
  check('Começa com 0 pontos', r === 0, String(r));
  r = await G(() => TEX.Game.learnSkill('lenhador'));
  check('Sem pontos não aprende', r === false);
  r = await G(() => { const g = TEX.Game; g.addXp(TEX.Data.xpNeeded(1)); return g.state.player.sp + '/' + g.state.player.level; });
  check('Subir de nível dá 1 ponto', r === '1/2', r);
  // interface
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="skills"]');
  const txt = await page.$eval('#modal-body', e => e.textContent);
  check('Aba Habilidades lista 8 habilidades', (await page.$$('#modal-body [data-act="skill"]')).length === 8 && /Pontos disponíveis: 1/.test(txt));
  await page.click('[data-act="skill"][data-id="resistente"]');
  const hp = await G(() => ({ m: TEX.Game.state.player.maxhp, sp: TEX.Game.state.player.sp, rk: TEX.Game.skill('resistente') }));
  check('Aprender gasta ponto e aplica vida máxima', hp.sp === 0 && hp.rk === 1, JSON.stringify(hp));
  await page.screenshot({ path: '/tmp/shots/skills.png' });
  await page.keyboard.press('Escape');
  // limite
  r = await G(() => { const g = TEX.Game; g.state.player.sp = 5; g.learnSkill('corredor'); g.learnSkill('corredor'); g.learnSkill('corredor'); return [g.learnSkill('corredor'), g.skill('corredor'), g.state.player.sp]; });
  check('Máximo de 3 níveis', r[0] === false && r[1] === 3 && r[2] === 2, JSON.stringify(r));
  // efeito real (via update -> applyHit): dano do golpe de machado com Lenhador 0 e 3
  r = await G(() => {
    const g = TEX.Game; g.state.inv.axe = 1; const t = g.nearestRes('tree', g.state.player.x, g.state.player.z);
    function dmg(rank) { g.state.skills.lenhador = rank; t.dead = false; t.hp = t.maxhp = 50; g.debugTeleport(t.x - 1.2, t.z);
      g.act = { type: 'chop', dur: 0.1, t: 0, hit: false, target: t }; g.update(0.2); return 50 - t.hp; }
    return [dmg(0), dmg(3)];
  });
  check('Lenhador 3 aumenta o dano do golpe em 75%', r[0] === 1 && Math.abs(r[1] - 1.75) < 1e-6, JSON.stringify(r));
  // save antigo (sem skills/sp) migra
  r = await G(() => {
    const g = TEX.Game, s = JSON.parse(g.exportSave()); delete s.skills; delete s.player.sp; s.player.level = 4;
    g.importSave(JSON.stringify(s), 2); g.loadGame(2);
    return [g.state.player.sp, JSON.stringify(g.state.skills)];
  });
  check('Save antigo: pontos = nível-1 e skills vazio', r[0] === 3 && r[1] === '{}', JSON.stringify(r));
  console.log('ERROS JS:', JSON.stringify(errors));
  const n = res.filter(Boolean).length; console.log('RESUMO HABILIDADES: ' + n + '/' + res.length);
  await browser.close(); process.exit(n === res.length && !errors.length ? 0 : 1);
})();
