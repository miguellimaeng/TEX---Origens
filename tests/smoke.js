// Teste de fumaça: abre o jogo, cria personagem e tira screenshots.
const { chromium } = require('playwright');
const OUT = process.argv[2] || '/tmp/shots';
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1024, height: 576 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + '/01-title.png' });
  await page.click('#m-new');
  await page.click('[data-act="slot-new"][data-i="1"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/02-create.png' });
  await page.click('#create-go');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + '/03-play.png' });
  console.log('ERRORS:', JSON.stringify(errors));
  await browser.close();
})();
