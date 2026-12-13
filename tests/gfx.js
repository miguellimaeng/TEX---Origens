// v0.20: efeitos do perfil Avançado (céu, vinheta) sem afetar os outros perfis.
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
  check('Só o perfil Avançado tem efeitos (fx)', await G(() => { const q = TEX.Scene.QUALITY; return q.advanced.fx === true && q.balanced.fx === false && q.legacy.fx === false; }));
  for (const q of ['legacy', 'balanced', 'advanced']) {
    const ok = await G(async q => {
      TEX.Scene.setQuality(q);
      for (const h of [6, 12, 18.3, 23]) { TEX.Game.state.time = h * 60; for (const y of [0, 2, 4]) { TEX.Game.cam.yaw = y; await new Promise(r => setTimeout(r, 90)); } }
      return true;
    }, q);
    check('Renderiza dia/entardecer/noite em ' + q, ok);
  }
  check('Sem erros de página', errors.length === 0, errors.join(' | '));
  const ok = res.filter(Boolean).length; console.log(ok + '/' + res.length); await browser.close(); process.exit(ok === res.length ? 0 : 1);
})();
