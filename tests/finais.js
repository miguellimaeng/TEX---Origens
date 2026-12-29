// Capítulos VII a X: expedições, herdeiro, cerco em 3 investidas, grande conselho, finais e epílogo.
const { chromium } = require('playwright');
const OUT = process.argv[2] || '/tmp/shots'; require('fs').mkdirSync(OUT, { recursive: true });
const res = [];
function check(n, ok, extra) { res.push(!!ok); console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : '')); }
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] }), errors = [];
  async function game(path) {
    const page = await (await browser.newContext({ viewport: { width: 1024, height: 576 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    const G = (fn, a) => page.evaluate(fn, a);
    await page.goto((process.env.BASE || 'http://localhost:8765') + '/index.html'); await page.waitForTimeout(600);
    await page.click('#m-new'); await page.click('[data-act="slot-new"][data-i="1"]'); await page.fill('#c-name', 'Lia'); await page.click('#create-go'); await page.waitForTimeout(400);
    await G((path) => {
      const g = TEX.Game, W = TEX.World, s = g.state;
      s.flags.metYara = true; s.flags.path = path; s.stats.resolved = 1; s.quest = { id: 'q_estrangeiros', done: true }; s.flags.strangersCamp = true;
      Object.assign(s.inv, { wood: 900, stone: 900, shell: 400, manioc: 200, berry: 200, meat: 60, spear: 1, axe: 1, pick: 1 }); s.techs = { armas: true, lideranca: true, agri: true };
      s.tribes.itamar = { met: true, rel: 100, ally: true }; g.save(false); g.loadGame(1);
      window.__place = id => { for (let r = 4; r <= 26; r += 2) for (let a = 0; a < 12; a++) { g.debugTeleport(W.START.x + Math.cos(a * 0.5236) * r, W.START.z + Math.sin(a * 0.5236) * r); if (!g.startBuild(id)) return false; if (g.build.valid) { g.confirmBuild(); if (g.build) g.cancelBuild(); return true; } g.cancelBuild(); } return false; };
      window.__sim = (secs, god, fight) => { g.animals = []; for (let t = 0; t < secs; t += 0.05) { const p = g.state.player; if (god) p.hp = p.maxhp; p.food = p.water = 90; if (fight) { let b = null, bd = 9; g.raiders.forEach(r => { if (!r.dead) { const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < bd) { bd = d; b = r; } } }); if (b) { p.yaw = Math.atan2(b.x - p.x, b.z - p.z); if (bd < 2.3 && !g.act) g.attack(); } } g.update(0.05); } };
      window.__talk = id => { const n = g.npcs.filter(x => x.id === id)[0]; g.ui.dialog(n); return document.getElementById('d-text').textContent + ' || ' + [].map.call(document.querySelectorAll('#d-btns button'), b => b.textContent).join(' | '); };
      window.__btn = re => { const b = [].filter.call(document.querySelectorAll('#d-btns button'), x => new RegExp(re).test(x.textContent))[0]; if (!b) return false; b.click(); return true; };
    }, path);
    return { page, G };
  }
  const text = (p, s) => p.$eval(s, e => e.innerText);

  // ================= caminho da paz, pela interface =================
  const { page, G } = await game('paz');
  let t = await G(() => __talk('yara')); check('Quem já terminou o VI recebe o Capítulo VII', /Iniciar Capítulo VII\b/.test(t) && !/\{/.test(t), t.slice(0, 90));
  await page.screenshot({ path: OUT + '/f1-cap7.png' });
  await G(() => __btn('Iniciar')); check('Capítulo VII começa', (await G(() => TEX.Game.state.quest.id)) === 'q_caminhos');
  check('Não dá para pular capítulos', (await G(() => TEX.Game.startChapter('q_legado'))) === false);
  check('Kauã só conta depois das expedições', !/tábuas/.test(await G(() => __talk('kaua')))); await G(() => __btn('Entendi'));
  await G(() => { const g = TEX.Game, ex = []; TEX.Data.STATES.forEach(d => { if (ex.length < 4 && !g.exploreWhy(d.id)) { g.exploreState(d.id); ex.push(d.id); } }); ex.slice(0, 3).forEach(id => g.relState(id)); __sim(1.2, 1); });
  check('Expedições e territórios contam', (await G(() => [TEX.Game.state.stats.expl, TEX.Game.state.stats.lands].join())) === '4,3');
  t = await G(() => __talk('kaua')); check('Kauã traz a notícia das velas', /três velas/.test(t)); await G(() => __btn('Yara'));
  check('Capítulo VII concluído', (await G(() => TEX.Game.state.quest.done)) && /Missão concluída/.test(await text(page, '#d-name'))); await G(() => __btn('Continuar'));

  t = await G(() => __talk('yara')); await G(() => __btn('Iniciar Capítulo VIII'));
  await G(() => { TEX.Game.marry('itamar'); TEX.Game.haveHeir(); TEX.Game.haveHeir(); TEX.Game.state.stats.pois = 2; __sim(1.2, 1); });
  t = await G(() => __talk('yara')); check('Yara pergunta o que ensinar', /ensinar tudo/.test(t)); await page.screenshot({ path: OUT + '/f2-ensinar.png' });
  await G(() => __btn('defesa')); check('Capítulo VIII concluído', await G(() => TEX.Game.state.quest.done && TEX.Game.state.flags.teach === 'lanca')); await G(() => __btn('Continuar'));

  t = await G(() => __talk('yara')); check('Capítulo IX lembra que você fez a paz', /Duarte veio/.test(t)); await G(() => __btn('Iniciar Capítulo IX'));
  check('Frota aparece na costa', (await G(() => TEX.Game.tribeStructs.filter(s => s.fleet).length)) === 3);
  check('Sinal exige preparo', /torres/.test(await G(() => TEX.Game.beaconWhy())));
  await G(() => { __place('camp'); __place('tower'); __place('tower'); for (let i = 0; i < 5; i++) TEX.Game.recruitWarrior(); TEX.Game.debugTeleport(TEX.World.START.x + 2, TEX.World.START.z + 2); __sim(1.2, 1); });
  t = await G(() => __talk('yara')); check('Com tudo pronto, Yara oferece o sinal', /Acender o sinal/.test(t), await G(() => TEX.Game.beaconWhy())); await G(() => __btn('Acender'));
  check('Marujos de Duarte vêm ajudar', (await G(() => TEX.Game.npcs.filter(n => n.guest && /Duarte/.test(n.name)).length)) === 3);
  check('Não dá para dormir no cerco', (await G(() => TEX.Game.rest())) === false);
  await G(() => __sim(10.5, 1)); check('Primeira investida: 7 soldados', (await G(() => TEX.Game.raiders.filter(r => r.siege && !r.dead).length)) === 7);
  await G(() => { TEX.Game.save(true); TEX.Game.loadGame(1); }); check('Cerco sobrevive a salvar e carregar', (await G(() => [TEX.Game.raiders.length, TEX.Game.npcs.filter(n => n.guest).length].join())) === '7,3');
  await G(() => { let k = 0; while (TEX.Game.state.siege.wave < 1 && k++ < 200) __sim(1, 1, 1); }); check('Vence a 1ª e vem a 2ª', (await G(() => TEX.Game.state.stats.siege)) === 1);
  await G(() => { let k = 0; while (!(TEX.Game.state.siege.wave === 2 && TEX.Game.state.siege.state === 'active') && k++ < 300) __sim(1, 1, 1); __sim(7, 1); });
  check('Última investida traz o Comandante Falcão', await G(() => TEX.Game.raiders.some(r => r.bossMan && !r.dead)));
  await G(() => { TEX.Game.cam.dist = 14; }); await page.waitForTimeout(300); await page.screenshot({ path: OUT + '/f3-cerco.png' });
  await G(() => { let k = 0; while (TEX.Game.state.siege.state !== 'done' && k++ < 400) __sim(1, 1, 1); });
  check('Cerco vencido; frota e ajudantes vão embora', (await G(() => [TEX.Game.state.siege.state, TEX.Game.tribeStructs.filter(s => s.fleet).length, TEX.Game.npcs.filter(n => n.guest).length].join())) === 'done,0,0');
  await page.screenshot({ path: OUT + '/f4-falcao.png' });
  await G(() => document.dispatchEvent(Object.assign(new Event('keydown'), { keyCode: 27 }))); t = await G(() => __talk('yara')); check('Se fechar a janela, Yara repete a decisão', /de joelhos/.test(t)); await G(() => __btn('recado'));
  check('Capítulo IX concluído', await G(() => TEX.Game.state.quest.done && TEX.Game.state.flags.fate === 'poupar')); await G(() => __btn('Continuar'));

  await G(() => __talk('yara')); await G(() => __btn('Iniciar Capítulo X')); check('Conselho exige os objetivos', /Ainda falta/.test(await G(() => TEX.Game.councilWhy())));
  await G(() => { const g = TEX.Game, s = g.state; __place('hall'); ['ervas', 'comercio'].forEach(k => g.research(k)); s.player.prestige = Math.max(130, s.player.prestige); let n = 0; while (g.goalValue('land') < 8 && n++ < 40) { s.inv.shell = 300; TEX.Data.STATES.forEach(d => { if (g.goalValue('land') < 8) { if (!g.exploreWhy(d.id)) g.exploreState(d.id); if (!g.relWhy(d.id)) g.relState(d.id); } }); } __sim(1.2, 1); });
  t = await G(() => __talk('yara')); check('Grande conselho oferece 3 finais', (t.match(/\|/g) || []).length >= 4 && /memória/.test(t), await G(() => TEX.Game.councilWhy())); await page.screenshot({ path: OUT + '/f5-conselho.png' });
  await G(() => __btn('grande união')); check('Epílogo abre', await page.isVisible('#ep-next'));
  let all = ''; for (let i = 0; i < 6; i++) { all += await text(page, '#epilogue') + '\n'; if (i === 0 || i === 3 || i === 4) { await page.waitForTimeout(200); await page.screenshot({ path: OUT + '/f6-epilogo' + i + '.png' }); } await page.click('#ep-next'); }
  check('Epílogo conta as escolhas do jogador', /Duarte/.test(all) && /recado/.test(all) && /Moema/.test(all) && /proteger os seus/.test(all) && /Grande União/.test(all) && !/undefined|NaN|\{/.test(all));
  check('Depois do fim o jogo continua', !(await page.isVisible('#ep-next')) && await page.isVisible('#btn-menu') && await G(() => { const a = TEX.Game.state.playtime; __sim(2, 1); return TEX.Game.state.playtime > a; }));
  await page.waitForTimeout(400); check('Tela mostra campanha concluída', /Campanha concluída/.test(await page.$eval('#quest', e => e.textContent)));
  await G(() => { TEX.Game.save(true); TEX.Game.loadGame(1); }); await page.click('#btn-menu'); await page.click('[data-act="tab"][data-id="journal"]'); await page.click('[data-act="epilogue"]'); check('Dá para rever o epílogo pelo Diário', await page.isVisible('#ep-next'));
  await page.setViewportSize({ width: 667, height: 375 }); await page.waitForTimeout(300); await page.screenshot({ path: OUT + '/f7-celular.png' });

  // ================= caminho da guerra + dificuldade sem trapaça =================
  const w = await game('guerra');
  await w.G(() => { const g = TEX.Game; g.state.quest = { id: 'q_herdeiros', done: true }; }); t = await w.G(() => __talk('yara')); check('Capítulo IX lembra que você fez a guerra', /vingança/.test(t)); await w.G(() => __btn('Iniciar'));
  const base = await w.G(() => { const g = TEX.Game; __place('camp'); __place('tower'); __place('tower'); for (let i = 0; i < 5; i++) g.recruitWarrior(); g.debugTeleport(TEX.World.START.x + 2, TEX.World.START.z + 2); __sim(1.2, 1); g.save(true); return g.exportSave(); });
  await w.G(() => TEX.Game.lightBeacon()); check('Povos aliados mandam guerreiros', (await w.G(() => TEX.Game.npcs.filter(n => n.guest && /Alto Rio/.test(n.name)).length)) === 3);
  for (const fight of [1, 0]) {
    const r = await w.G(([b, f]) => { const g = TEX.Game; g.importSave(b, 1); g.loadGame(1); let falls = 0; const d = g.ui.died; g.ui.died = () => { falls++; }; g.lightBeacon(); let s = 0; while (g.state.siege.state !== 'done' && s < 900) { __sim(1, 0, f); s++; } g.ui.died = d; return { segundos: s, desmaios: falls, fim: g.state.siege.state }; }, [base, fight]);
    check(fight ? 'Dificuldade: lutando, dá para vencer' : 'Dificuldade: parado, a aldeia ainda resiste', r.fim === 'done', JSON.stringify(r));
  }
  const livre = await w.G(b => { const g = TEX.Game; let pior = 0; [11, 1337, 4242, 7001].forEach(sd => { const j = JSON.parse(b); j.seed = sd; g.importSave(JSON.stringify(j), 1); g.loadGame(1); g.lightBeacon(); let s = 0; while (g.state.siege.state !== 'done' && s < 500) { __sim(1, 1, 1); s++; } pior = Math.max(pior, s); }); return pior; }, base);
  check('Ninguém fica preso em obstáculos (4 mundos)', livre < 300, livre + ' s');
  check('0 erros de JS', errors.length === 0, errors.join('|'));
  console.log('RESUMO FINAIS ' + res.filter(Boolean).length + '/' + res.length);
  await browser.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
