// Nuvem (Supabase) com a rede simulada (page.route). Não chama o Supabase real. Dois aparelhos = dois contextos com o mesmo "servidor".
const { chromium } = require('playwright');
const res = [], OUT = process.argv[2];
function check(n, ok, extra) { res.push(!!ok); console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const db = {}, calls = [], errors = []; let down = false, scores = [];
  const BASE = (process.env.BASE || 'http://localhost:8765') + '/index.html';
  async function device(size) {
    const ctx = await browser.newContext({ viewport: size || { width: 1024, height: 576 } }), page = await ctx.newPage(); await page.addInitScript(() => { window.TEX_CLOUD_TEST = true; });
    page.on('pageerror', e => errors.push(e.message)); page.dialogs = [];
    page.on('dialog', d => { page.dialogs.push(d.message()); d.accept(); });
    await page.route('**/rest/v1/rpc/**', route => {
      if (down) return route.abort();
      const name = route.request().url().split('/rpc/')[1], b = JSON.parse(route.request().postData() || '{}');
      calls.push({ name, key: route.request().headers()['apikey'], b });
      if (b.p_key && (b.p_key.length < 24 || b.p_key.length > 100)) return route.fulfill({ status: 400, body: '{}' });
      let out = null;
      if (name === 'cloud_save') { db[b.p_key] = b.p_data; out = true; }
      if (name === 'cloud_load') out = db[b.p_key] || null;
      if (name === 'submit_score') { scores.push(b); out = true; }
      if (name === 'top_scores') out = [{ name: 'Teste', civ: 'guarani', prestige: 50, lands: 3, heirs: 1, won: false }];
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) });
    });
    await page.goto(BASE); await page.waitForTimeout(500);
    return page;
  }
  const newGame = async (p, slot, name) => { await p.click('#m-new'); await p.click(`[data-act="slot-new"][data-i="${slot}"]`); await p.fill('#c-name', name); await p.click('#create-go'); await p.waitForTimeout(400); };
  const text = (p, s) => p.$eval(s, e => e.innerText);
  const settings = async p => { await p.click('#btn-menu'); await p.click('[data-act="tab"][data-id="settings"]'); };

  const A = await device(); await newGame(A, 1, 'Ana');
  const code = await A.evaluate(() => TEX.Cloud.code());
  check('Código no formato certo', /^TEX(-[A-Z0-9]{7}){4}$/.test(code), code);
  check('Rejeita código curto', (await A.evaluate(() => TEX.Cloud.setCode('abc'))) === false);
  check('Aceita código em minúsculas e com espaço', (await A.evaluate(c => TEX.Cloud.setCode(' ' + c.toLowerCase() + ' ') && TEX.Cloud.code() === c, code)));
  await A.waitForTimeout(11000);
  check('Salva sozinho, sem apertar nada', db[code + '/1'] && db[code + '/1'].name === 'Ana');
  check('Usa só a chave pública', calls.every(c => /^sb_publishable_/.test(c.key)));
  let n = calls.filter(c => c.name === 'cloud_save').length; await A.waitForTimeout(10500);
  check('Não fica enviando sem parar', calls.filter(c => c.name === 'cloud_save').length === n);
  await settings(A); check('Ajustes mostra que está guardado', /Guardado na nuvem/.test(await text(A, '#cloud-state')), await text(A, '#cloud-state'));
  if (OUT) await A.$eval('#cloud-state', e => e.scrollIntoView()), await A.screenshot({ path: OUT + '-ajustes.png' });
  await A.click('[data-act="cloudscore"]'); await A.waitForTimeout(300); check('Pontuação só vai quando pedida', scores.length === 1);
  await A.click('[data-act="cloudtop"]'); await A.waitForTimeout(300); check('Placar é exibido', /Teste/.test(await text(A, '#cloud-out')));
  await A.click('#modal-close');

  // aparelho B: abre o link e traz o jogo
  const link = await A.evaluate(() => TEX.Cloud.link()); const B = await device({ width: 812, height: 375 });
  await newGame(B, 1, 'Bia'); await B.evaluate(() => { TEX.Game.state.playtime = 900; }); await B.evaluate(() => { TEX.Cloud.setAuto(false); TEX.Game.save(); });
  await B.goto('about:blank'); await B.goto(link.replace(/^.*#/, BASE + '#')); await B.waitForTimeout(900);
  check('Link liga o aparelho B à mesma nuvem', (await B.evaluate(() => TEX.Cloud.code())) === code && !/nuvem=/.test(B.url()));
  check('Tela de campanhas mostra o jogo da nuvem', /Na nuvem: Ana/.test(await text(B, '#slots-list')), (await text(B, '#slots-list')).replace(/\n+/g, ' | ').slice(0, 220));
  if (OUT) await B.screenshot({ path: OUT + '-campanhas.png' });
  await B.click('[data-act="slot-cloud"][data-i="1"]'); await B.waitForTimeout(500);
  check('Traz o jogo da nuvem', (await B.evaluate(() => TEX.Game.slotInfo(1).name)) === 'Ana');
  await B.click('[data-act="slot-undo"]'); await B.waitForTimeout(200); check('Dá para voltar ao jogo que estava lá', (await B.evaluate(() => TEX.Game.slotInfo(1).name)) === 'Bia');

  // B joga outro jogo no mesmo espaço: não pode apagar o da Ana
  db[code + '/1'].playtime = 5000; await B.evaluate(() => TEX.Cloud.setAuto(true));
  await B.click('[data-act="slot-load"][data-i="1"]'); await B.waitForTimeout(11000);
  check('Outro jogo no mesmo espaço NÃO apaga o da nuvem', db[code + '/1'].name === 'Ana');
  await settings(B); check('Avisa e deixa escolher', /outro jogo/.test(await text(B, '#cloud-state')) && await B.$('[data-act="cloudtake"]') && await B.$('[data-act="cloudmine"]'));
  if (OUT) await B.$eval('#cloud-state', e => e.scrollIntoView()), await B.screenshot({ path: OUT + '-conflito.png' });
  await B.click('[data-act="cloudtake"]'); await B.waitForTimeout(700);
  check('Continuar o da nuvem carrega na hora', (await B.evaluate(() => TEX.Game.state.name + TEX.Game.running)) === 'Anatrue');
  // B avança; A, atrasado, não pode voltar a nuvem no tempo
  await B.evaluate(() => { TEX.Game.state.playtime = 9000; TEX.Game.state.player.level = 7; TEX.Cloud.save(); }); await B.waitForTimeout(500);
  check('B grava o avanço', db[code + '/1'].player.level === 7);
  await A.reload(); await A.waitForTimeout(500); await A.click('#m-continue'); await A.waitForTimeout(400);
  check('A vê que a nuvem está mais avançada', /mais avançado/.test(await text(A, '#slots-list')));
  await A.click('[data-act="slot-load"][data-i="1"]'); await A.waitForTimeout(11000);
  check('Jogo atrasado NÃO apaga o avançado', db[code + '/1'].player.level === 7);
  await settings(A); await A.click('[data-act="cloudmine"]'); await A.waitForTimeout(400); check('Mas obedece se você mandar', db[code + '/1'].player.level !== 7); await A.click('#modal-close');

  // jogo novo por cima: o antigo fica guardado
  db[code + '/1'].playtime = 4000; await A.reload(); await A.waitForTimeout(500); await newGame(A, 1, 'Nova'); await A.waitForTimeout(11000);
  check('Jogo novo vai para a nuvem e o antigo é arquivado', db[code + '/1'].name === 'Nova' && db[code + '/1a'] && db[code + '/1a'].name === 'Ana');
  // fechar o jogo: o ultimo trecho vai junto
  await A.evaluate(() => { TEX.Game.state.playtime += 77; window.dispatchEvent(new Event('pagehide')); }); await A.waitForTimeout(500);
  check('Ao fechar, guarda o último trecho', Math.abs(db[code + '/1'].playtime - (await A.evaluate(() => TEX.Game.state.playtime))) < 5);
  // aparelho esquecido aberto volta a ser usado depois de o outro avancar
  db[code + '/1'].playtime += 3000; db[code + '/1'].player.level = 9;
  await A.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); TEX.Game.state.playtime += 10; TEX.Cloud.auto(true); }); await A.waitForTimeout(600);
  check('Aparelho esquecido aberto NÃO apaga o avanço do outro', db[code + '/1'].player.level === 9 && (await A.evaluate(() => TEX.Cloud.status.state)) === 'conflict');
  await settings(A); await A.click('[data-act="cloudmine"]'); await A.waitForTimeout(400); await A.click('#modal-close');
  // sem internet
  down = true; await settings(A); await A.click('[data-act="cloudsave"]'); await A.waitForTimeout(700);
  check('Sem internet avisa e o jogo segue', /Sem conexão/.test(await text(A, '#cloud-state')) && await A.evaluate(() => TEX.Game.running)); down = false;
  await A.click('[data-act="cloudsave"]'); await A.waitForTimeout(400); check('Volta a guardar quando a internet volta', /Guardado/.test(await text(A, '#cloud-state')));
  await A.click('[data-act="cloudauto"][data-id="0"]'); n = calls.length; await A.click('#modal-close'); await A.waitForTimeout(500); await A.evaluate(() => TEX.Cloud.auto(true)); await A.waitForTimeout(300);
  check('Desligada, não envia nada', calls.length === n);
  const C = await device({ width: 375, height: 667 }); await C.click('#m-continue'); await C.waitForTimeout(400); check('Aparelho novo consegue abrir Continuar', /Jogou em outro aparelho/.test(await text(C, '#slots-list')));
  check('0 erros de JS', errors.length === 0, errors.join('|'));
  console.log('RESUMO NUVEM ' + res.filter(Boolean).length + '/' + res.length);
  await browser.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
