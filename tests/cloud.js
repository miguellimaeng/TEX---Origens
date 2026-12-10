// Nuvem opcional (Supabase): código, UI em Ajustes, envio/baixada/placar com a rede simulada (page.route). Não chama o Supabase real.
const { chromium } = require('playwright');
const res = [];
function check(n, ok, extra) { res.push(ok); console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 576 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const calls = []; let stored = null;
  await page.route('**/rest/v1/rpc/**', route => {
    const name = route.request().url().split('/rpc/')[1], body = JSON.parse(route.request().postData() || '{}');
    calls.push({ name, key: route.request().headers()['apikey'], body });
    let out = 'null';
    if (name === 'cloud_save') { stored = body.p_data; out = 'true'; }
    if (name === 'cloud_load') { out = JSON.stringify(stored); }
    if (name === 'submit_score') { out = 'true'; }
    if (name === 'top_scores') { out = JSON.stringify([{ name: 'Teste', civ: 'guarani', prestige: 50, lands: 3, heirs: 1, won: false }]); }
    route.fulfill({ status: 200, contentType: 'application/json', body: out });
  });
  const G = (fn, a) => page.evaluate(fn, a);
  await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html'); await page.waitForTimeout(600);
  await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]'); await page.click('#create-go'); await page.waitForTimeout(500);
  const c1 = await G(() => [TEX.Cloud.code(), TEX.Cloud.code()]);
  check('Código de nuvem estável e longo o bastante', c1[0] === c1[1] && c1[0].length >= 24 && /^TEX-/.test(c1[0]), c1[0]);
  check('Rejeita código curto', (await G(() => TEX.Cloud.setCode('abc'))) === false);
  await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="settings"]');
  check('Ajustes mostra a seção Nuvem e o código', /Nuvem/i.test(await page.$eval('#modal-body', e => e.innerText)) && (await page.$eval('#modal-body', e => e.innerText)).indexOf(c1[0]) >= 0);
  await page.click('[data-act="cloudsave"]'); await page.waitForTimeout(500);
  check('Enviar save chama cloud_save com o código e a chave pública', calls.some(c => c.name === 'cloud_save' && c.body.p_key === c1[0] && /^sb_publishable_/.test(c.key) && c.body.p_data.player));
  await page.click('[data-act="cloudscore"]'); await page.waitForTimeout(500);
  check('Enviar pontuação chama submit_score', calls.some(c => c.name === 'submit_score' && typeof c.body.p_prestige === 'number'));
  await page.click('[data-act="cloudtop"]'); await page.waitForTimeout(500);
  check('Placar é exibido', /Placar de dinastias/i.test(await page.$eval('#cloud-out', e => e.innerText)) && /Teste/.test(await page.$eval('#cloud-out', e => e.innerText)));
  await page.click('[data-act="cloudload"][data-i="2"]'); await page.waitForTimeout(500);
  const slot2 = await G(() => !!TEX.store.get('texorigins_slot_2'));
  check('Baixar save grava no espaço 2', slot2);
  // sem rede: falha com mensagem, sem quebrar
  await page.unroute('**/rest/v1/rpc/**'); await page.route('**/rest/v1/rpc/**', r => r.abort());
  await page.click('[data-act="cloudsave"]'); await page.waitForTimeout(800);
  check('Sem internet mostra mensagem e o jogo segue', /Sem conexão|Erro|Falha/.test(await page.$eval('#cloud-out', e => e.innerText)) && (await G(() => !!TEX.Game.state)));
  check('0 erros de JS', errors.length === 0, errors.join('|'));
  console.log('RESUMO NUVEM ' + res.filter(Boolean).length + '/' + res.length);
  await browser.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
