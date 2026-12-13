// v0.22: som procedural. Chromium headless suporta Web Audio; conferimos criação, mudo e ausência de erros (não "ouvimos" o som).
const { chromium } = require('playwright');
const res = [];
function check(n, ok, extra) { res.push(ok); console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 800, height: 360 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const G = (fn, a) => page.evaluate(fn, a);
  await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html'); await page.waitForTimeout(600);
  check('Antes do 1º toque não há contexto de áudio (nenhum erro)', errors.length === 0);
  await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]'); await page.click('#create-go'); await page.waitForTimeout(600);
  const st = await G(() => ({ sup: TEX.Audio.supported(), on: TEX.Audio.isEnabled(), hook: typeof TEX.Game.sound }));
  check('Áudio suportado, ligado por padrão e gancho presente', st.sup && st.on && st.hook === 'function', JSON.stringify(st));
  const play = await G(() => { const g = TEX.Game; g.sound('chop'); g.sound('hit'); g.sound('quest'); g.sound('inexistente'); for (let i = 0; i < 30; i++) g.update(0.1); g.damagePlayer(1); g.attack(); return true; });
  check('Efeitos e ambiente rodam sem exceção', play === true);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  const tab = await page.evaluate(() => { const b = [].slice.call(document.querySelectorAll('[data-act="sound"]')); return b.length; });
  if (tab === 0) { await page.click('[data-tab="settings"]').catch(() => {}); }
  const btns = await page.evaluate(() => [].slice.call(document.querySelectorAll('[data-act="sound"]')).length);
  check('Ajustes tem botões de Som', btns === 2, String(btns));
  await page.click('[data-act="sound"][data-id="0"]'); await page.waitForTimeout(200);
  const off = await G(() => ({ on: TEX.Audio.isEnabled(), saved: JSON.parse(localStorage.getItem('texorigins_settings')).sound }));
  check('Desligar o som muda e salva a escolha', off.on === false && off.saved === false, JSON.stringify(off));
  await page.click('[data-act="sound"][data-id="1"]'); await page.waitForTimeout(200);
  check('Ligar de novo', await G(() => TEX.Audio.isEnabled()));
  check('Sem erros de página', errors.length === 0, errors.join(' | '));
  const ok = res.filter(Boolean).length; console.log(ok + '/' + res.length); await browser.close(); process.exit(ok === res.length ? 0 : 1);
})();
