/* TEX ORIGINS - ui.js
 * Interface, entrada (toque / teclado / mouse), menus, dialogos, minimapa e laco principal.
 * ES5 puro, eventos de toque legados (sem Pointer Events), sem CSS/JS moderno.
 */
(function () {
  'use strict';
  var T = window.TEX, R = T.Render, S = T.Scene, G = T.Game, D = T.Data, Wd = T.World;
  var U = T.UI = {};
  var clamp = T.clamp;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var settings = { quality: null, fps: false, fpv: false, sound: true };
  var screenName = 'title';
  var modalOpen = false, dialogOpen = false, modalTab = 'inv', battleOpen = false, epiOpen = false, epiPages = [], epiAt = 0;
  var dialogActions = [];
  var questDlgSeq = 0;
  var hudDirty = true;
  var fpsAvg = 60, frameCount = 0, lastScaleChange = 0;
  var cssW = 800, cssH = 450;

  /* ---------- suporte a listeners passivos ---------- */
  var passiveOk = false;
  try {
    var po = Object.defineProperty({}, 'passive', { get: function () { passiveOk = true; return false; } });
    window.addEventListener('tex_probe', null, po);
  } catch (e) { passiveOk = false; }
  function nopass() { return passiveOk ? { passive: false } : false; }

  /* ---------- helpers de botao ---------- */
  function press(el, down, up) {
    var touched = false, tid = 0;
    function dn(e) { if (e.cancelable) { e.preventDefault(); } el.classList.add('down'); if (down) { down(e); } }
    function upf(e) { if (e.cancelable) { e.preventDefault(); } el.classList.remove('down'); if (up) { up(e); } }
    el.addEventListener('touchstart', function (e) { touched = true; clearTimeout(tid); dn(e); }, nopass());
    el.addEventListener('touchend', function (e) { upf(e); tid = setTimeout(function () { touched = false; }, 700); }, nopass());
    el.addEventListener('touchcancel', function (e) { upf(e); tid = setTimeout(function () { touched = false; }, 700); }, nopass());
    el.addEventListener('mousedown', function (e) { if (touched) { return; } dn(e); }, false);
    el.addEventListener('mouseup', function (e) { if (touched) { return; } upf(e); }, false);
    el.addEventListener('mouseleave', function (e) { if (touched) { return; } if (el.classList.contains('down')) { upf(e); } }, false);
  }
  function tap(el, fn) { press(el, fn, null); }
  /* clique simples (menus/modais): usa 'click' nativo */
  function click(el, fn) { el.addEventListener('click', function (e) { e.preventDefault(); fn(e); }, false); }
  function delegate(container, fn) {
    container.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== container) {
        if (t.getAttribute && t.getAttribute('data-act')) { e.preventDefault(); fn(t.getAttribute('data-act'), t, e); return; }
        t = t.parentNode;
      }
    }, false);
  }

  /* ---------- configuracoes ---------- */
  function loadSettings() {
    var raw = T.store.get('texorigins_settings');
    try { if (raw) { var s = JSON.parse(raw); if (s) { settings.quality = s.quality || null; settings.fps = !!s.fps; settings.fpv = !!s.fpv; settings.sound = s.sound !== false; } } } catch (e) { /* padrao */ }
    if (!settings.quality || !S.QUALITY[settings.quality]) {
      if (T.caps.legacy) { settings.quality = 'legacy'; }
      else if (!T.caps.touch && T.caps.cores >= 6) { settings.quality = 'advanced'; }
      else { settings.quality = 'balanced'; }
    }
  }
  function setFpv(on) {
    settings.fpv = !!on; G.fpv = settings.fpv;
    if (G.fpv) { G.cam.pitch = clamp(G.cam.pitch, -0.6, 0.9); G.cam.pitch = 0.05; }
    else { G.cam.pitch = 0.62; }
    saveSettings();
  }
  G.pitchRange = function () { return G.fpv ? [-0.6, 0.9] : [0.25, 1.2]; };
  function applySound() { if (T.Audio) { T.Audio.setEnabled(settings.sound); } }
  function unlockAudio() { if (T.Audio) { T.Audio.unlock(); } }
  document.addEventListener('touchstart', unlockAudio, false);
  document.addEventListener('mousedown', unlockAudio, false);
  document.addEventListener('keydown', unlockAudio, false);
  function saveSettings() { T.store.set('texorigins_settings', JSON.stringify(settings)); }
  function applyQuality(id) {
    settings.quality = id; S.setQuality(id); saveSettings(); resize();
  }

  /* ---------- toast ---------- */
  var toastT = 0;
  function toast(msg) {
    if (epiOpen) { return; }
    var el = $('toast');
    el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(toastT);
    toastT = setTimeout(function () { el.classList.add('hidden'); }, 2800);
  }
  U.toast = toast;

  /* ---------- telas ---------- */
  function showScreen(name) {
    screenName = name;
    var ids = { title: 'screen-title', slots: 'screen-slots', create: 'screen-create' };
    for (var k in ids) { if (ids.hasOwnProperty(k)) { T.setCls($(ids[k]), 'hidden', k !== name); } }
    T.setCls($('hud'), 'hidden', name !== 'play');
    if (name === 'play') { hudDirty = true; }
  }

  /* ---------- saves ---------- */
  var slotMode = 'new', chosenSlot = 1;
  /* cópias na nuvem mostradas na tela de campanhas: 0 = ainda não consultado, null = vazio */
  var cloudInfo = null, cloudMsg = '';
  function ago(ms) { var m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'agora há pouco' : m < 60 ? 'há ' + m + ' min' : m < 1440 ? 'há ' + Math.round(m / 60) + ' h' : 'em ' + new Date(ms).toLocaleDateString(); }
  function lookCloud() {
    var left = 3, k;
    if (!T.Cloud) { return; }
    cloudInfo = {}; cloudMsg = 'Consultando a nuvem…';
    function one(n) {
      T.Cloud.fetch(n, function (err, data, r) {
        if (err) { cloudMsg = 'A nuvem não respondeu: ' + err; } else { cloudInfo[n] = r; }
        if (--left === 0) { if (cloudMsg.indexOf('Consultando') === 0) { cloudMsg = ''; } if (!$('screen-slots').classList.contains('hidden')) { openSlots(slotMode, true); } }
      });
    }
    for (k = 1; k <= 3; k++) { one(k); }
  }
  /* o que a nuvem tem de diferente do aparelho, em uma linha com botão */
  function cloudLine(i, inf) {
    var r = cloudInfo && cloudInfo[i], same, h;
    if (!r) { return ''; }
    same = inf && !inf.broken && inf.created === r.created;
    if (same && r.playtime <= inf.playtime + 30) { return '<div class="cl">✓ Cópia na nuvem ' + ago(r.savedAt) + '</div>'; }
    h = '<div class="cl new">Na nuvem: <b>' + esc(r.name) + '</b>, nível ' + r.level + ', dia ' + r.day + (same ? ' (mais avançado)' : '') + '</div>';
    return h + '<button class="btn" data-act="slot-cloud" data-i="' + i + '">Trazer da nuvem</button>';
  }
  function openSlots(mode, keep) {
    slotMode = mode;
    if (!keep) { cloudInfo = null; cloudMsg = ''; if (mode === 'load') { lookCloud(); } }
    $('slots-title').textContent = mode === 'new' ? 'Novo jogo — escolha um espaço' : 'Continuar campanha';
    var html = '', any = false;
    for (var i = 1; i <= 3; i++) {
      var inf = G.slotInfo(i);
      if (inf) { any = true; }
      html += '<div class="slot"><div class="info">';
      if (inf) {
        html += '<b>' + esc(inf.name) + '</b>';
        if (!inf.broken) {
          html += '<div>Nível ' + inf.level + ' · Dia ' + inf.day + ' · ' + esc(clsName(inf.cls)) + '</div><div>Salvo em ' + new Date(inf.savedAt).toLocaleString() + '</div>';
        }
      } else { html += '<b>Espaço ' + i + '</b><div>Vazio</div>'; }
      if (mode === 'load') { html += cloudLine(i, inf); if (G.hasUndo(i)) { html += '<button class="btn small" data-act="slot-undo" data-i="' + i + '">Voltar ao jogo anterior deste espaço</button>'; } }
      html += '</div>';
      if (mode === 'new') { html += '<button class="btn" data-act="slot-new" data-i="' + i + '">' + (inf ? 'Sobrescrever' : 'Novo jogo') + '</button>'; }
      else if (inf) { html += '<button class="btn gold" data-act="slot-load" data-i="' + i + '">Jogar</button><button class="btn" data-act="slot-del" data-i="' + i + '">Excluir</button>'; }
      html += '</div>';
    }
    if (mode === 'load') { html += '<div class="note">' + (cloudMsg ? esc(cloudMsg) + '<br>' : '') + (any ? '' : 'Nenhuma campanha neste aparelho. ') + 'Jogou em outro aparelho? Abra nele Ajustes → Nuvem, copie o link e abra aqui.</div>'; }
    $('slots-list').innerHTML = html;
    showScreen('slots');
  }
  function clsName(id) { for (var i = 0; i < D.CLASSES.length; i++) { if (D.CLASSES[i].id === id) { return D.CLASSES[i].name; } } return ''; }

  /* ---------- criacao de personagem ---------- */
  var cc = { civ: 'guarani', cls: 'explorador', skin: 1, cloth: 0 };
  function openCreate(slot) {
    chosenSlot = slot;
    var h = '', i;
    for (i = 0; i < D.CIVS.length; i++) {
      var c = D.CIVS[i];
      h += '<div class="card' + (cc.civ === c.id ? ' sel' : '') + '" data-act="civ" data-id="' + c.id + '"><b>' + c.name + '</b><small>' + c.region + ' · ' + c.bonus + '</small></div>';
    }
    $('c-civ').innerHTML = h;
    h = '';
    for (i = 0; i < D.CLASSES.length; i++) {
      var k = D.CLASSES[i];
      h += '<div class="card' + (cc.cls === k.id ? ' sel' : '') + '" data-act="cls" data-id="' + k.id + '"><b>' + k.name + '</b></div>';
    }
    $('c-cls').innerHTML = h;
    h = '';
    for (i = 0; i < D.SKIN_TONES.length; i++) {
      var s = D.SKIN_TONES[i];
      h += '<span class="sw' + (cc.skin === i ? ' sel' : '') + '" data-act="skin" data-i="' + i + '" style="background:rgb(' + s.join(',') + ')"></span>';
    }
    $('c-skin').innerHTML = h;
    h = '';
    for (i = 0; i < D.CLOTH_COLORS.length; i++) {
      var cl = D.CLOTH_COLORS[i];
      h += '<span class="sw' + (cc.cloth === i ? ' sel' : '') + '" data-act="cloth" data-i="' + i + '" style="background:rgb(' + cl.join(',') + ')"></span>';
    }
    $('c-cloth').innerHTML = h;
    var civ = null, cls = null;
    for (i = 0; i < D.CIVS.length; i++) { if (D.CIVS[i].id === cc.civ) { civ = D.CIVS[i]; } }
    for (i = 0; i < D.CLASSES.length; i++) { if (D.CLASSES[i].id === cc.cls) { cls = D.CLASSES[i]; } }
    $('c-desc').innerHTML = '<b>' + esc(cls.name) + ':</b> ' + esc(cls.desc) + '<br><i>' + esc(civ.note) + ' Atribuição fictícia, sem pretensão de fronteiras históricas.</i>';
    S.portrait($('create-portrait'), { civ: cc.civ, skin: cc.skin, cloth: cc.cloth });
    showScreen('create');
  }

  function enterPlay() {
    G.demo = false;
    showScreen('play');
    S.portrait($('portrait'), G.state);
    $('h-name').textContent = G.state.name;
    resize();
    hudDirty = true;
    lastQuestHtml = ''; lastHotHtml = '';
    updateHud(true);
    if (window.innerHeight > window.innerWidth) { $('rotate-hint').classList.remove('hidden'); } else { $('rotate-hint').classList.add('hidden'); }
  }

  function backToTitle() {
    if (G.running) { G.save(false); if (T.Cloud) { T.Cloud.auto(true); } }
    G.running = false; closeModal(); closeDialog(); closeEpilogue();
    G.startDemo();
    showScreen('title');
  }

  /* ---------- HUD ---------- */
  var lastQuestHtml = '', lastHotHtml = '', lastActKey = '';
  function setBar(id, v, max) {
    var pct = clamp(v / max * 100, 0, 100);
    $('b-' + id).style.width = pct + '%';
    var t = $('t-' + id); if (t) { t.textContent = Math.round(v); }
  }
  function updateHud(force) {
    if (screenName !== 'play' || !G.state) { return; }
    var st = G.state, p = st.player;
    setBar('hp', p.hp, p.maxhp); setBar('food', p.food, 100); setBar('water', p.water, 100); setBar('energy', p.energy, 100);
    $('b-xp').style.width = clamp(p.xp / D.xpNeeded(p.level) * 100, 0, 100) + '%';
    $('h-lvl').textContent = 'Nv ' + p.level;
    $('r-wood').textContent = st.inv.wood; $('r-stone').textContent = st.inv.stone;
    var fdn = 0, fi; for (fi = 0; fi < D.FOODS.length; fi++) { fdn += st.inv[D.FOODS[fi]] || 0; }
    $('r-food').textContent = fdn;
    $('c-time').textContent = G.clockText(); $('c-day').textContent = st.day;

    var qp = G.questProgress(), qh = '';
    if (qp.quest && !st.quest.done) {
      $('q-title').textContent = qp.quest.title;
      for (var i = 0; i < qp.objs.length; i++) {
        var o = qp.objs[i];
        qh += '<li class="' + (o.done ? 'done' : '') + '">' + esc(o.t) + (o.target > 1 ? ' (' + o.cur + '/' + o.target + ')' : '') + '</li>';
      }
    } else {
      var qi = questIndex(), nx = D.CHAPTERS[qi + 1];
      $('q-title').textContent = 'Capítulo ' + D.CHAPTERS[qi].n + ' concluído';
      qh = '<li class="done">' + esc(qp.quest ? qp.quest.title : '') + '</li><li>' + (nx && nx.ready ? 'Fale com a Anciã Yara para iniciar o Capítulo ' + nx.n + '.' : (st.flags.ending ? 'Campanha concluída: ' + D.endingDef(st.flags.ending).name + '. O mundo continua aberto.' : '')) + '</li>';
    }
    if (qh !== lastQuestHtml) { $('q-list').innerHTML = qh; lastQuestHtml = qh; }

    var hh = '', hot = ['axe', 'pick', 'spear', 'berry', 'cooked', 'manioc', 'grilled'];
    for (var j = 0; j < hot.length; j++) {
      var id = hot[j], n = st.inv[id] || 0, tool = !!D.ITEMS[id].tool;
      hh += '<div class="slot-h ' + (n > 0 ? 'owned' : 'empty') + '" data-act="hot" data-id="' + id + '"><img alt="" src="' + D.icon(D.ITEMS[id].icon) + '">' + (tool ? '' : '<span class="n">' + n + '</span>') + '</div>';
    }
    if (hh !== lastHotHtml) { $('hotbar').innerHTML = hh; lastHotHtml = hh; }

    var tg = G.target, key = tg ? tg.label + tg.icon : '';
    if (key !== lastActKey) {
      lastActKey = key;
      $('act-lbl').textContent = tg ? tg.label : 'Interagir';
      $('act-ico').src = D.icon(tg ? tg.icon : 'hand');
      T.setCls($('btn-act'), 'idle', !tg);
    }
    var b = G.build;
    T.setCls($('buildbar'), 'hidden', !b);
    T.setCls($('actions'), 'hidden', !!b);
    if (b) {
      var bi = $('build-info');
      bi.textContent = b.valid ? b.def.name + ': local válido. Gire a câmera ou ande para mover.' : b.def.name + ': ' + b.why;
      bi.className = b.valid ? 'ok' : 'bad';
    }
  }

  /* ---------- minimapa ---------- */
  var miniBase = null, miniSeed = null, miniT = 0;
  function buildMiniBase() {
    var n = Wd.HS * 2, cv = document.createElement('canvas');
    cv.width = n; cv.height = n;
    var c = cv.getContext('2d'), img = c.createImageData(n, n), x, z, k = 0;
    for (z = 0; z < n; z++) {
      for (x = 0; x < n; x++) {
        var ter = Wd.terrainAt(x - Wd.HS + 0.5, z - Wd.HS + 0.5), col;
        if (ter === Wd.TERRAIN.WATER) { col = [58, 130, 180]; } else if (ter === Wd.TERRAIN.SAND) { col = [210, 192, 140]; } else if (ter === Wd.TERRAIN.DIRT) { col = [140, 108, 74]; } else { col = [66, 120, 58]; }
        img.data[k++] = col[0]; img.data[k++] = col[1]; img.data[k++] = col[2]; img.data[k++] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    miniBase = cv; miniSeed = G.world.seed;
  }
  function drawMinimap() {
    var cv = $('minimap'), c = cv.getContext('2d'), w = cv.width, h = cv.height;
    if (!miniBase || miniSeed !== G.world.seed) { buildMiniBase(); }
    var p = G.state.player, k = w / 64, i;
    c.fillStyle = '#1a2a1a'; c.fillRect(0, 0, w, h);
    c.drawImage(miniBase, w / 2 + (-Wd.HS - p.x) * k, h / 2 + (-Wd.HS - p.z) * k, Wd.HS * 2 * k, Wd.HS * 2 * k);
    for (i = 0; i < G.pois.length; i++) {
      if (G.poiLooted(G.pois[i].id)) { continue; }
      var mx = w / 2 + (G.pois[i].x - G.state.player.x) * k, mz = h / 2 + (G.pois[i].z - G.state.player.z) * k;
      if (mx > 4 && mx < w - 4 && mz > 4 && mz < h - 4) { c.fillStyle = '#ffd54a'; c.beginPath(); c.moveTo(mx, mz - 5); c.lineTo(mx + 5, mz); c.lineTo(mx, mz + 5); c.lineTo(mx - 5, mz); c.closePath(); c.fill(); }
    }
    var ss = G.state.structs;
    for (i = 0; i < ss.length; i++) {
      c.fillStyle = ss[i].type === 'house' ? '#e8c25a' : (ss[i].type === 'fire' ? '#ff8a30' : (ss[i].type === 'farm' ? '#8fd45a' : (ss[i].type === 'fence' ? '#8a6a44' : (ss[i].type === 'camp' ? '#d94a4a' : (ss[i].type === 'hall' || ss[i].type === 'monument' ? '#b48cff' : (ss[i].type === 'tower' || ss[i].type === 'trap' ? '#5ac8fa' : '#e0e0e0'))))));
      c.fillRect(w / 2 + (ss[i].x - p.x) * k - 3, h / 2 + (ss[i].z - p.z) * k - 3, 6, 6);
    }
    for (i = 0; i < G.raiders.length; i++) {
      if (G.raiders[i].dead) { continue; }
      c.fillStyle = '#ff2a2a'; c.fillRect(w / 2 + (G.raiders[i].x - p.x) * k - 2, h / 2 + (G.raiders[i].z - p.z) * k - 2, 5, 5);
    }
    for (i = 0; i < G.npcs.length; i++) {
      c.fillStyle = G.npcs[i].warrior ? '#ff9a5a' : '#fff27a'; c.beginPath(); c.arc(w / 2 + (G.npcs[i].x - p.x) * k, h / 2 + (G.npcs[i].z - p.z) * k, 3, 0, 6.2832); c.fill();
    }
    for (i = 0; i < G.animals.length; i++) {
      var a = G.animals[i];
      if (a.dead || a.kind !== 'jaguar') { continue; }
      var dx = a.x - p.x, dz = a.z - p.z;
      if (dx * dx + dz * dz < 900) { c.fillStyle = '#ff4a4a'; c.beginPath(); c.arc(w / 2 + dx * k, h / 2 + dz * k, 3, 0, 6.2832); c.fill(); }
    }
    /* jogador (seta apontando para onde a camera olha: para cima) */
    c.save(); c.translate(w / 2, h / 2); c.rotate(Math.PI - G.cam.yaw + 0); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 6); c.lineTo(0, 3); c.lineTo(-5, 6); c.closePath(); c.fill(); c.stroke(); c.restore();
  }

  /* ---------- dialogos ---------- */
  var HINTS = {
    visit: 'Há duas aldeias vizinhas: veja a direção e a distância em Mochila → Aldeia → Povos vizinhos.',
    gifts: 'Converse com um cacique e escolha Presentear. Mandioca, peixe assado, carne assada, frutas e madeira agradam.',
    sold: 'Converse com um cacique e escolha Vender ou Comprar.',
    houses: 'Construa mais moradias até ter 3 prontas (use Construir nas paredes).',
    alliance: 'Com confiança 60/100 e 8 colares de conchas, escolha Propor aliança com um cacique.',
    river: 'Siga o curso d\'água. Todo povo sábio constrói perto do rio, mas longe o bastante das cheias.',
    wood: 'As árvores dão madeira. Com as mãos, é lento; um machado de pedra faz toda a diferença.',
    stone: 'Pedras se encontram espalhadas e nas margens do rio. Uma picareta rende mais.',
    tools: 'Abra a Mochila, vá em "Fabricar" e faça um machado e uma picareta.',
    site: 'Use "Construir" e escolha a Moradia. Procure um terreno plano, sem árvores, longe da água.',
    house: 'Aproxime-se da obra e use "Construir" várias vezes até as paredes e o telhado ficarem prontos.',
    fire: 'Monte uma Fogueira em "Construir" e depois acenda-a.',
    food: 'Colha frutas dos arbustos ou cace uma capivara. Carne assada na fogueira rende muito mais.',
    rest: 'Quando a moradia estiver pronta, aproxime-se e escolha "Descansar".',
    workshop: 'Em "Construir", escolha a Oficina. Ela libera a vara de pesca e a enxada.',
    tools2: 'Perto da oficina, abra "Fabricar" e faça a vara de pesca e a enxada.',
    farmbuilt: 'Em "Construir", escolha Área de cultivo e posicione num terreno livre.',
    planted: 'Aproxime-se da área de cultivo e use "Plantar". Sementes saem dos arbustos de frutas.',
    harvest: 'A mandioca leva cerca de 3 minutos para crescer; dormir na moradia acelera. Depois, use "Colher".',
    fish: 'Com a vara, pare à beira do rio. Se estiver com sede você bebe; com a sede saciada, aparece "Pescar".',
    storage: 'Em "Construir", escolha o Depósito.',
    hall: 'Em "Construir", escolha a Casa do Conselho (30 madeira, 20 pedra, 5 colares).',
    techs: 'Mochila → Aldeia → Conselho: pesquise tecnologias com colares de conchas e materiais.',
    pop: 'Chame trabalhadores e recrute guerreiros (Mochila → Aldeia). Precisa de moradias e campo de treino; a tecnologia Conselho de anciãos dá mais vagas.',
    monument: 'Depois de 3 tecnologias, escolha Monumento da aldeia em Construir (40 madeira, 40 pedra, 15 colares).',
    met: 'Um navio encalhou ao norte do mapa (norte = para cima no minimapa). Siga até o acampamento e fale com o capitão.',
    choice: 'Converse com o Capitão Duarte e escolha acolher e negociar, ou expulsá-los.',
    resolved: 'Paz: entregue 10 colares de conchas e 5 mandioca ao capitão. Guerra: derrote os 6 soldados estrangeiros.',
    camp: 'Em "Construir", escolha o Campo de treino (16 madeira, 10 pedra).',
    warriors: 'Mochila → Aldeia → Recrutar guerreiro (6 madeira e 4 pedra cada). Cada campo abriga 3.',
    raid: 'Fique perto dos guerreiros e ataque os invasores. Eles seguem você e lutam ao seu lado.',
    stored: 'Aproxime-se do depósito e use "Guardar tudo".',
    expl: 'Mochila → Mapa: toque num território com "?" e mande uma expedição (2 colares cada).',
    lands: 'Mochila → Mapa: escolha um território explorado e estabeleça relações (colares) ou ataque com o seu exército.',
    rumor: 'Kauã voltou das trilhas com cara de preocupado. Fale com ele, a oeste da clareira.',
    wed: 'Visite o líder de um povo aliado e proponha casamento (12 colares e 8 mandioca).',
    heir1: 'Mochila → Dinastia → Cerimônia de herdeiro (20 colares e 10 mandioca).',
    pois: 'As ruínas ficam longe, nas bordas do mundo, e há onças por perto. Leve guerreiros e a lança.',
    towers: 'Em "Construir", escolha a Torre de vigia (18 madeira e 8 pedra cada). Deixe-as perto da clareira.',
    warriors5: 'Mochila → Aldeia → Recrutar guerreiro. Cada campo de treino abriga 3: construa outro campo para ter mais. Se quiser, espalhe armadilhas.',
    siege: 'Os soldados estão chegando! Fique perto dos guerreiros e das torres.',
    gland: 'Mochila → Mapa: junte territórios por amizade ou por conquista.',
    gprest: 'Prestígio cresce a cada dia com herdeiros e casamento, e também com alianças, conquistas e tecnologias.',
    gheirs: 'Mochila → Dinastia → Cerimônia de herdeiro.'
  };
  /* ---------- capitulos finais ---------- */
  function fillText(t) { return t.replace('{velas}', D.VELAS[G.state.flags.path === 'guerra' ? 'guerra' : 'paz']).replace('{nome}', G.state.name); }
  function teachDialog(n) {
    var btns = [], i;
    for (i = 0; i < D.TEACH.length; i++) { (function (o) { btns.push({ t: o.t + ' (' + o.d + ')', fn: function () { G.teachHeir(o.id); } }); })(D.TEACH[i]); }
    btns.push({ t: 'Pensar melhor', fn: function () {} });
    openDialog(n.name, 'Seu herdeiro já faz perguntas, ' + G.state.name + '. Não dá para ensinar tudo de uma vez. O que ele deve aprender primeiro com você? (Esta escolha não volta atrás.)', btns);
  }
  function councilDialog(n) {
    var btns = [], i;
    for (i = 0; i < D.ENDINGS.length; i++) { (function (o) { btns.push({ t: o.t, fn: function () { G.chooseEnding(o.id); } }); })(D.ENDINGS[i]); }
    btns.push({ t: 'Ainda não', fn: function () {} });
    openDialog('O grande conselho', 'Os líderes de todos os povos estão sentados em volta do fogo. Ninguém fala. Yara olha para você: "O que nós seremos agora, ' + G.state.name + '?" (Esta é a última escolha da campanha.)', btns);
  }
  G.ui.siegeWon = function () {
    openDialog('Comandante Falcão', 'O comandante cai de joelhos e larga a espada. Os soldados que restam baixam as armas. A clareira inteira fica em silêncio, esperando a sua palavra.', [
      { t: 'Deixá-lo partir com um recado: esta terra tem dono', fn: function () { G.chooseFate('poupar'); } },
      { t: 'Mandá-lo ao mar num bote, sem armas nem bandeira', fn: function () { G.chooseFate('expulsar'); } }
    ]);
  };
  function openEpilogue() {
    var st = G.state, sp = st.dynasty.spouse, e = D.endingDef(st.flags.ending), rows, i, h = '';
    epiPages = D.epilogue(st, { spouse: sp ? D.MARRY.names[sp] : '', tribe: sp ? G.tribeDef(sp).tribe : '' });
    for (i = 0; i < epiPages.length; i++) { epiPages[i].h = esc(epiPages[i].p); }
    rows = [['Dias vividos', st.flags.endDay || st.day], ['Territórios', G.goalValue('land')], ['Prestígio', Math.floor(st.player.prestige)], ['Herdeiros', st.dynasty.heirs], ['Moradias', st.stats.houses], ['Nível', st.player.level], ['Tempo de jogo', Math.round(st.playtime / 60) + ' min']];
    for (i = 0; i < rows.length; i++) { h += '<tr><td>' + rows[i][0] + '</td><td>' + rows[i][1] + '</td></tr>'; }
    epiPages.push({ t: st.name + ', ' + e.title, h: '<table>' + h + '</table>' });
    epiPages.push({ t: 'Fim', h: 'Obrigado por jogar TEX Origins.<br>A campanha terminou, mas a sua aldeia continua: explore, construa e conquiste à vontade.' });
    epiOpen = true; epiAt = 0; G.input.ix = 0; G.input.iy = 0; G.input.interact = false; G.input.attack = false;
    G.cam.dist = 15; G.cam.pitch = 0.45;
    $('toast').classList.add('hidden'); $('hud').style.visibility = 'hidden'; $('epilogue').classList.remove('hidden');
    epilogueStep();
  }
  function epilogueStep() {
    var p = epiPages[epiAt];
    $('ep-step').textContent = (epiAt + 1) + ' de ' + epiPages.length;
    $('ep-title').textContent = p.t; $('ep-text').innerHTML = p.h; $('epilogue').scrollTop = 0;
    $('ep-next').textContent = epiAt === epiPages.length - 1 ? 'Voltar à aldeia' : 'Continuar';
  }
  function closeEpilogue() {
    if (!epiOpen) { return; }
    epiOpen = false; $('epilogue').classList.add('hidden'); $('hud').style.visibility = ''; G.cam.dist = 9.5; hudDirty = true;
  }
  function epilogueNext() { if (!epiOpen) { return; } if (epiAt >= epiPages.length - 1) { closeEpilogue(); } else { epiAt++; epilogueStep(); } }
  function npcDialog(n) {
    if (n.guest) { openDialog(n.name, 'Estamos com você. Mostre onde quer que a gente fique, e ninguém passa.', [{ t: 'Obrigado por vir', fn: function () {} }]); return; }
    if (n.worker || n.warrior) { openModal('village'); return; }
    if (n.chief) { chiefDialog(n); return; }
    if (n.spouse) { openDialog(n.name, 'Estou orgulhoso(a) da nossa casa, ' + G.state.name + '. Descanse; cuido de você.', [{ t: 'Receber cuidados (1x ao dia)', fn: function () { G.spouseCare(); } }, { t: 'Voltar', fn: function () {} }]); return; }
    if (n.stranger) { strangerDialog(n); return; }
    var st = G.state, qp = G.questProgress(), text = '', btns = [], i;
    function chapterOffer() {
      var nx = G.nextChapter(), k;
      for (k = 0; k < D.QUESTS.length; k++) { if (D.QUESTS[k] === nx) { break; } }
      text = fillText(nx.intro);
      btns.push({ t: 'Iniciar Capítulo ' + D.CHAPTERS[k].n, fn: function () { G.startChapter(nx.id); } });
    }
    if (n.id === 'yara') {
      if (!st.flags.metYara) {
        text = 'Bem-vindo(a), ' + st.name + '. A floresta dá tudo a quem sabe pedir com respeito e trabalhar com as mãos. Antes que a noite caia, você precisa de um abrigo, de fogo e de alimento. Reúna madeira e pedra, fabrique ferramentas e erga sua moradia. Estarei por aqui se precisar de conselho.';
        btns.push({ t: 'Aceitar a missão', fn: function () { st.flags.metYara = true; G.addXp(5); toast('Missão iniciada: Seu primeiro abrigo.'); } });
      } else if (st.quest.id === 'q_abrigo' && st.quest.done) {
        text = 'Você ergueu seu abrigo e domou o fogo. Uma comunidade nasce quando alguém decide ficar, e ela precisa de comida, ferramentas e estoque. Quer aprender a plantar, pescar e guardar o que colhe?';
        btns.push({ t: 'Iniciar Capítulo II', fn: function () { G.startQuest2(); } });
      } else if (st.quest.id === 'q_colheita' && st.quest.done) {
        text = 'A aldeia tem comida e estoque. Mas ouço rumores: batedores de outros povos rondam a floresta. Uma comunidade rica precisa de quem a defenda, ' + st.name + '. Quer liderar nossos guerreiros?';
        btns.push({ t: 'Iniciar Capítulo III', fn: function () { G.startQuest3(); } });
      } else if (st.quest.id === 'q_guerreiros' && st.quest.done) {
        text = 'Você defendeu a aldeia e conduziu nossos guerreiros, ' + st.name + '. Mas guerreiros não bastam: uma nação se faz com amigos. Há povos ao longo do rio. Quer procurá-los e firmar alianças?';
        btns.push({ t: 'Iniciar Capítulo IV', fn: function () { G.startQuest4(); } });
      } else if (st.quest.id === 'q_nacao' && st.quest.done) {
        text = 'Povos do rio caminham ao seu lado, ' + st.name + '. Agora é hora de guardar o saber: uma Casa do Conselho, novas técnicas e um monumento que diga ao mundo quem somos. Aceita guiar essa ascensão?';
        btns.push({ t: 'Iniciar Capítulo V', fn: function () { G.startQuest5(); } });
      } else if (st.quest.id === 'q_ascensao' && st.quest.done) {
        text = 'Nosso povo agora é uma civilização, ' + st.name + '. Mas os vigias trazem notícias estranhas: um navio gigantesco encalhou na costa, ao norte, e homens de ferro montaram acampamento. Precisamos de alguém que decida o nosso destino.';
        btns.push({ t: 'Iniciar Capítulo VI', fn: function () { G.startQuest6(); } });
      } else if (st.quest.id === 'q_estrangeiros' && st.quest.done) {
        chapterOffer();
      } else if (st.quest.done && G.nextChapter() && G.nextChapter().intro) {
        chapterOffer();
      } else if (st.flags.ending) {
        text = 'Descanse um pouco, ' + st.name + '. O que você fez já tem quem conte. E o mundo continua aí, para quando quiser andar por ele.';
        btns.push({ t: 'Rever o epílogo', fn: function () { openEpilogue(); } });
      } else if (st.quest.id === 'q_herdeiros' && st.dynasty.heirs > 0 && !st.flags.teach) {
        teachDialog(n); return;
      } else if (st.quest.id === 'q_retorno' && !G.beaconWhy()) {
        text = 'As torres estão de pé e os guerreiros esperam. Depois que o sinal for aceso, serão três investidas, uma atrás da outra. Coma, beba e guarde o que tiver de guardar. Está na hora, ' + st.name + '?';
        btns.push({ t: 'Acender o sinal', fn: function () { G.lightBeacon(); } });
        btns.push({ t: 'Ainda não', fn: function () {} });
        openDialog(n.name, text, btns); return;
      } else if (st.quest.id === 'q_retorno' && st.siege && st.siege.state === 'done' && !st.flags.fate) {
        G.ui.siegeWon(); return;
      } else if (st.quest.id === 'q_legado' && !G.councilWhy()) {
        councilDialog(n); return;
      } else if (st.quest.done) {
        text = 'Você uniu povos do rio em torno da nossa aldeia, ' + st.name + '. Isso é o começo de uma nação. Os tempos ainda trarão grandes mudanças.';
      } else {
        for (i = 0; i < qp.objs.length; i++) { if (!qp.objs[i].done) { text = HINTS[qp.quest.id === 'q_retorno' && qp.quest.objectives[i].key === 'warriors' ? 'warriors5' : qp.quest.objectives[i].key]; break; } }
        text = 'Ainda falta algo, ' + st.name + '. ' + text;
      }
    } else if (n.id === 'jaci') {
      text = 'O rio traz água limpa: beba sempre que passar por ele. As capivaras vivem nas margens, mas fogem de quem se aproxima de repente.';
    } else if (n.id === 'kaua' && st.quest.id === 'q_caminhos' && !st.stats.rumor && (st.stats.expl || 0) >= 4) {
      text = 'Andei com as expedições até onde a terra acaba, ' + st.name + '. No litoral, um velho pescador me mostrou uma coisa: tábuas novas na areia, de navio grande. Ele contou três velas passando ao longe, e nenhuma era a que encalhou aqui. Estão procurando alguma coisa. Ou alguém.';
      btns.push({ t: 'Isso precisa chegar a Yara', fn: function () { G.hearRumor(); } });
      openDialog(n.name, text, btns); return;
    } else {
      text = 'Cuidado com as onças, principalmente ao anoitecer. Uma lança ajuda, e carne assada na fogueira dá muito mais força que carne crua.';
    }
    btns.push({ t: 'Entendi', fn: function () {} });
    openDialog(n.name, text, btns);
  }

  /* ---------- caciques: presentear, comerciar, aliar ---------- */
  /* direcao em relacao ao jogador: o mapa tem o norte para cima (z negativo) */
  function compass(dx, dz) {
    var th = 0.4, ns = dz < -Math.abs(dx) * th ? 'n' : (dz > Math.abs(dx) * th ? 's' : ''), ew = dx > Math.abs(dz) * th ? 'l' : (dx < -Math.abs(dz) * th ? 'o' : '');
    var names = { n: 'norte', s: 'sul', l: 'leste', o: 'oeste', nl: 'nordeste', no: 'noroeste', sl: 'sudeste', so: 'sudoeste' };
    return names[ns + ew] || 'perto';
  }
  /* posicao da missao atual na campanha (0 = Capitulo I) */
  var mapSel = null, mapFull = false;
  /* tamanho do mapa do Brasil em px: aproveita a tela toda no modo ampliado */
  function mapPx() {
    var w = window.innerWidth || 800, h = window.innerHeight || 400;
    if (w > h) { return Math.floor(Math.min(w * 0.58, (h - 16) * 8 / 7)); }
    return Math.floor(Math.min(w - 20, (h - 16) * 8 / 7));
  }
  function questIndex() {
    for (var i = 0; i < D.QUESTS.length; i++) { if (D.QUESTS[i].id === G.state.quest.id) { return i; } }
    return 0;
  }
  /* ---------- mapa estrategico do Brasil ---------- */
  var MAP_ICON = { owned: '⚑', home: '★', allied: '✔', explored: '•', frontier: '?', unknown: '' };
  var MAP_STATUS = { owned: 'Conquistado', home: 'Seu território', allied: 'Aliado', explored: 'Explorado', frontier: 'Inexplorado (ao alcance)', unknown: 'Desconhecido' };
  function mapHtml() {
    var st = G.state, i, h = '', sel, d, s, g = D.MAP.grid, tw = 100 / g.cols, th = 100 / g.rows;
    if (!G.mapAvailable()) {
      return '<div class="sec">Mapa estratégico do Brasil</div><div class="note">O mapa é liberado ao concluir o Capítulo IV (Povos do rio). Quando seu povo ganhar aliados, você poderá explorar os 26 estados e o Distrito Federal.</div>';
    }
    if (!mapSel || !G.stateDef(mapSel)) { mapSel = st.map.home; }
    var hdr = '';
    hdr += '<div class="seg"><button class="btn gold" data-act="mapfull">' + (mapFull ? 'Voltar às abas' : 'Ampliar mapa (tela cheia)') + '</button></div>';
    hdr += '<div class="sec">Mapa estratégico do Brasil</div><div class="note">Mosaico dos 26 estados e do DF (posição aproximada). Explorados: ' + G.mapCount('explored') + ' / ' + D.STATES.length + ' · Aliados: ' + G.mapCount('allied') + ' · Tributo diário: +' + G.mapTribute() + ' colares.</div>';
    if (!mapFull) { h += hdr; hdr = ''; }
    h += '<div class="maprow"><div class="mapcol"' + (mapFull ? ' style="width:' + mapPx() + 'px;max-width:none;-webkit-flex:0 0 auto;flex:0 0 auto"' : '') + '><div class="mapbox"><div class="mapsq"><div class="mapgrid">';
    for (i = 0; i < D.STATES.length; i++) {
      d = D.STATES[i]; s = G.stateStatus(d.id);
      var known = s !== 'unknown', col = D.REGIONS[d.reg].col;
      h += '<button class="mtile ' + s + (d.id === mapSel ? ' sel' : '') + '" data-act="mapsel" data-id="' + d.id + '" style="left:' + (d.c * tw) + '%;top:' + (d.r * th) + '%;width:' + tw + '%;height:' + th + '%;' + (known ? 'background:' + col + ';' : '') + '"><span class="mi">' + (known || s === 'frontier' ? d.id : '') + '</span><span class="ms">' + MAP_ICON[s] + '</span></button>';
    }
    h += '</div></div></div></div><div class="mapinfo">' + hdr;
    sel = G.stateDef(mapSel); s = G.stateStatus(sel.id);
    h += '<div class="list-row"><div class="tx"><b>' + (s === 'unknown' ? 'Território desconhecido' : esc(sel.name)) + '</b>' +
      '<div>' + MAP_STATUS[s] + (s !== 'unknown' ? ' · ' + D.REGIONS[sel.reg].name : '') + '</div>';
    if (s !== 'unknown' && s !== 'frontier') {
      h += '<div class="note">Povo de referência: ' + esc(sel.ref) + ' · Bioma: ' + esc(sel.biome) + ' · Riqueza: ' + sel.val + '/3</div>';
    }
    if (s === 'frontier') { h += '<div class="note">Uma expedição revela o povo e o bioma. Custo: ' + costHtml(D.MAP.exploreCost) + '</div>'; }
    if (s === 'explored') { h += '<div class="note">Estabelecer relações custa ' + G.relCost(sel.id) + ' colares e rende ' + Math.ceil(sel.val / 2) + ' colar(es) de tributo por dia.</div>'; }
    h += '</div>';
    if (s === 'frontier') { h += '<button class="btn ' + (G.exploreWhy(sel.id) ? 'off' : 'gold') + '" data-act="mapexplore" data-id="' + sel.id + '">Explorar</button>'; }
    if (s === 'explored') { h += '<button class="btn ' + (G.relWhy(sel.id) ? 'off' : 'gold') + '" data-act="maprel" data-id="' + sel.id + '">Estabelecer relações</button>'; }
    if (s === 'explored') {
      var en = G.enemyFor(sel.id), why = G.attackWhy(sel.id);
      h += '<div class="note">Defensores: vida ' + en.hp + ' · ataque ' + en.atk + ' · defesa ' + en.def + '. Seu exército: vida ' + G.armyPower().hp + ' · ataque ' + Math.round(G.armyPower().atk) + '.</div>';
    }
    h += '</div>';
    if (s === 'explored') { h += '<button class="btn ' + (G.attackWhy(sel.id) ? 'off' : 'red') + '" data-act="attack" data-id="' + sel.id + '">Atacar</button>'; }
    h += '</div>';
    h += '</div></div>';
    h += '<div class="note">Legenda: ⚑ conquistado · ★ seu território · ✔ aliado · • explorado · ? ao alcance · cores = regiões (Norte, Nordeste, Centro-Oeste, Sudeste, Sul). Treine tropas na aba Exército para conquistar.</div>';
    return h;
  }
  /* ---------- exercito ---------- */
  function battleHtml(b) {
    var h = '<div class="sec">Última batalha: ' + esc(b.name) + ' — ' + (b.win ? 'VITÓRIA' : 'DERROTA') + '</div>', i, r, pa, pd;
    for (i = 0; i < b.rounds.length; i++) {
      r = b.rounds[i]; pa = Math.round(100 * r.aHp / b.aHP0); pd = Math.round(100 * r.dHp / b.dHP0);
      h += '<div class="note">Rodada ' + (i + 1) + ': você causou ' + r.dmgD + ', sofreu ' + r.dmgA + ' · seu exército ' + pa + '% · inimigo ' + pd + '%</div>';
    }
    var lost = [], k;
    for (k in b.lost) { if (b.lost.hasOwnProperty(k) && b.lost[k]) { lost.push(b.lost[k] + ' ' + G.unitDef(k).name); } }
    h += '<div class="note">Baixas: ' + (lost.length ? lost.join(', ') : 'nenhuma') + (b.win ? ' · Saque: +' + b.loot + ' colares' : '') + '</div>';
    return h;
  }

  /* ---------- batalha visual (v0.26): animacao 2D do resultado ja calculado por G.attackState ---------- */
  function battleScene(b) {
    var ov = document.createElement('div'), cv = document.createElement('canvas'), skip = document.createElement('button'), ctx, W, H, t0 = null, done = false, raf = 0, ended = false;
    ov.id = 'battle'; ov.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:60;background:#17110c;';
    skip.textContent = 'Pular'; skip.className = 'btn small';
    skip.style.cssText = 'position:absolute;right:10px;top:10px;z-index:2;';
    ov.appendChild(cv); ov.appendChild(skip); document.body.appendChild(ov);
    battleOpen = true;
    W = cv.width = ov.clientWidth || window.innerWidth; H = cv.height = ov.clientHeight || window.innerHeight;
    ctx = cv.getContext('2d');
    var nA = Math.max(1, Math.min(14, b.aCount || 1)), nE = Math.max(3, Math.min(14, b.eCount || 4));
    var civ = D.CIVS[0], ci;
    for (ci = 0; ci < D.CIVS.length; ci++) { if (D.CIVS[ci].id === G.state.civ) { civ = D.CIVS[ci]; } }
    var colA = 'rgb(' + civ.cloth[0] + ',' + civ.cloth[1] + ',' + civ.cloth[2] + ')', colE = '#34344e';
    var RD = 1.1, total = RD * (b.rounds.length + 1) + 0.8, sparks = [];
    function frac(list, key, hp0, tt) {            /* fracao de vida interpolada entre rodadas */
      var k = tt / RD, i = Math.floor(k), f = k - i, n = list.length, p0, p1;
      if (n === 0) { return 1; }
      if (i >= n) { return Math.max(0, list[n - 1][key] / hp0); }
      p0 = i === 0 ? 1 : list[i - 1][key] / hp0; p1 = list[i][key] / hp0;
      return Math.max(0, p0 + (p1 - p0) * Math.min(1, f * 1.6));
    }
    function soldier(x, y, col, dir, alive, ph) {
      if (!alive) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - 10, y + 14, 22, 5); return; }
      var sw = Math.sin(ph) * 3, u = H / 300;
      ctx.save(); ctx.translate(x, y); ctx.scale(dir * u, u);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-9, 16, 20, 4);
      ctx.fillStyle = '#3a2a1c'; ctx.fillRect(-4, 6 + sw * 0.3, 3, 10); ctx.fillRect(1, 6 - sw * 0.3, 3, 10);
      ctx.fillStyle = col; ctx.fillRect(-6, -8, 12, 15);
      ctx.fillStyle = '#d2a070'; ctx.beginPath(); ctx.arc(0, -13, 5, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(6, -2 + sw); ctx.lineTo(20, -14 - sw); ctx.stroke();
      ctx.fillStyle = '#cfd3da'; ctx.beginPath(); ctx.moveTo(20, -14 - sw); ctx.lineTo(25, -18 - sw); ctx.lineTo(22, -11 - sw); ctx.fill();
      ctx.restore();
    }
    function bar(x, y, w, f, col, label) {
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x, y, w, 14); ctx.fillStyle = col; ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * f), 10);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(label, x, y - 4);
    }
    function frame(now) {
      if (ended) { return; }
      if (t0 === null) { t0 = now; }
      var tt = Math.min(total, (now - t0) / 1000), fa = frac(b.rounds, 'aHp', b.aHP0, Math.min(tt, RD * b.rounds.length)), fe = frac(b.rounds, 'dHp', b.dHP0, Math.min(tt, RD * b.rounds.length));
      var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6e8fb0'); g.addColorStop(0.55, '#c8b890'); g.addColorStop(0.56, '#5a7a3a'); g.addColorStop(1, '#3a5a2a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      var gy = H * 0.68, clash = Math.min(1, tt / 0.9), mid = W / 2, i, aliveA = Math.ceil(nA * fa - 0.001), aliveE = Math.ceil(nE * fe - 0.001);
      if (tt < RD * b.rounds.length + 0.2 && tt > 0.9) { if (Math.random() < 0.5) { sparks.push({ x: mid + (Math.random() - 0.5) * 60, y: gy - 20 - Math.random() * 40, l: 0.25 }); } }
      for (i = 0; i < nA; i++) {
        var rowA = i % 7, colN = Math.floor(i / 7), x0 = W * 0.08 + colN * 34 * (H / 300) - 20, xx = x0 + (mid - 40 - x0 - colN * 20) * clash * (0.4 + 0.6 * (rowA / 7)) * 0.7;
        soldier(xx, gy + (rowA - 3) * (H * 0.035), colA, 1, i < aliveA, tt * 8 + i);
      }
      for (i = 0; i < nE; i++) {
        var rowE = i % 7, colM = Math.floor(i / 7), x1 = W * 0.92 - colM * 34 * (H / 300) + 20, xe = x1 - (x1 - (mid + 40) + colM * 20) * clash * (0.4 + 0.6 * (rowE / 7)) * 0.7;
        soldier(xe, gy + (rowE - 3) * (H * 0.035), colE, -1, i < aliveE, tt * 8 + i * 1.3);
      }
      for (i = sparks.length - 1; i >= 0; i--) { var sp = sparks[i]; sp.l -= 0.033; if (sp.l <= 0) { sparks.splice(i, 1); continue; } ctx.fillStyle = 'rgba(255,230,120,' + (sp.l * 4) + ')'; ctx.fillRect(sp.x, sp.y, 4, 4); }
      bar(W * 0.04, H * 0.2, W * 0.36, fa, '#4a8fd0', 'Seu exército');
      bar(W * 0.6, H * 0.2, W * 0.36, fe, '#d04a4a', b.name);
      ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.round(H / 17) + 'px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Batalha por ' + b.name, W / 2, H * 0.11);
      if (tt >= total) {
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, H * 0.3, W, H * 0.25);
        ctx.fillStyle = b.win ? '#ffd54a' : '#ff7a6a'; ctx.font = 'bold ' + Math.round(H / 8) + 'px sans-serif'; ctx.fillText(b.win ? 'VITÓRIA!' : 'DERROTA', W / 2, H * 0.44);
        ctx.fillStyle = '#fff'; ctx.font = Math.round(H / 20) + 'px sans-serif'; ctx.fillText('Toque para continuar', W / 2, H * 0.51);
        done = true;
      }
      raf = window.requestAnimationFrame ? window.requestAnimationFrame(frame) : setTimeout(function () { frame(Date.now()); }, 33);
    }
    function finish() {
      if (ended) { return; } ended = true;
      if (window.cancelAnimationFrame && raf) { window.cancelAnimationFrame(raf); }
      if (ov.parentNode) { ov.parentNode.removeChild(ov); }
      battleOpen = false; G.ui.battleDone = (G.ui.battleDone || 0) + 1;
      openModal('army');
    }
    skip.addEventListener('click', function (e) { e.stopPropagation(); finish(); }, false);
    ov.addEventListener('click', function () { if (done) { finish(); } }, false);
    ov.addEventListener('touchend', function (e) { if (done) { e.preventDefault(); finish(); } }, false);
    G.ui.battleFinish = finish;
    if (window.requestAnimationFrame) { raf = window.requestAnimationFrame(frame); } else { frame(Date.now()); }
  }
  function armyHtml() {
    var st = G.state, h = '', i, u, n, p = G.armyPower(), k, any = false;
    h += '<div class="sec">Exército</div><div class="note">Tropas: ' + G.armyCount() + ' / ' + G.armyCap() + ' · Ataque ' + Math.round(p.atk) + ' · Defesa ' + p.def + ' · Vida ' + p.hp + '. O limite cresce com territórios conquistados e campos de treino.' + (G.campCount() ? '' : ' Construa um campo de treino.') + '</div>';
    for (i = 0; i < D.UNITS.length; i++) {
      u = D.UNITS[i]; n = st.army[u.id] || 0;
      h += '<div class="list-row"><div class="tx"><b>' + esc(u.name) + ' × ' + n + '</b><div class="note">' + esc(u.desc) + ' Atq ' + u.atk + ' · Def ' + u.def + ' · Vida ' + u.hp + '</div><div class="note">Custo: ' + costHtml(u.cost) + '</div></div>' +
        '<button class="btn ' + (G.trainWhy(u.id) ? 'off' : 'gold') + '" data-act="train" data-id="' + u.id + '">Treinar</button>' +
        (n > 0 ? '<button class="btn small" data-act="armydismiss" data-id="' + u.id + '">Dispensar</button>' : '') + '</div>';
    }
    var gd = G.landGoods(), gs = [], gk;
    for (gk in gd) { if (gd.hasOwnProperty(gk)) { gs.push('+' + gd[gk] + ' ' + esc(D.ITEMS[gk] ? D.ITEMS[gk].name : gk)); } }
    h += '<div class="note">Finanças por dia: receita +' + G.income() + ' colares · manutenção -' + G.armyUpkeep() + ' · produção dos territórios: ' + (gs.length ? gs.join(', ') : 'nenhuma') + '. Sem colares, soldados desertam.</div>';
    h += '<div class="sec">Territórios para atacar</div>';
    if (!G.mapAvailable()) { h += '<div class="note">O mapa é liberado ao concluir o Capítulo IV.</div>'; }
    for (k = 0; k < D.STATES.length; k++) {
      var d = D.STATES[k];
      if (G.stateStatus(d.id) !== 'explored') { continue; }
      var e = G.enemyFor(d.id); any = true;
      h += '<div class="list-row"><div class="tx"><b>' + esc(d.name) + '</b><div class="note">Defensores: vida ' + e.hp + ' · atq ' + e.atk + ' · def ' + e.def + (G.attackWhy(d.id) ? ' · ' + esc(G.attackWhy(d.id)) : '') + '</div></div>' +
        '<button class="btn ' + (G.attackWhy(d.id) ? 'off' : 'red') + '" data-act="attack" data-id="' + d.id + '">Atacar</button></div>';
    }
    if (G.mapAvailable() && !any) { h += '<div class="note">Explore territórios no Mapa para poder atacá-los.</div>'; }
    if (G.lastBattle) { h += battleHtml(G.lastBattle); }
    return h;
  }
  /* ---------- dinastia ---------- */
  function dynastyHtml() {
    var st = G.state, h = '', i, g, v;
    h += '<div class="sec">Dinastia de ' + esc(st.name) + '</div><div class="note">Herdeiros: ' + st.dynasty.heirs + ' / ' + G.maxHeirs() + ' · cada herdeiro rende +' + D.DYN.heirPrestige + ' prestígio por dia · eventos vividos: ' + st.dynasty.events + '</div>';
    h += '<div class="list-row"><div class="tx"><b>Cerimônia de herdeiro</b><div class="note">Custo: ' + costHtml(D.DYN.heirCost) + '</div></div><button class="btn ' + (G.heirWhy() ? 'off' : 'gold') + '" data-act="heir">Ter herdeiro</button></div>';
    h += '<div class="note">' + (st.dynasty.spouse ? 'Casamento: ' + esc(G.tribeDef(st.dynasty.spouse).tribe) + ' (+' + D.MARRY.dailyPrest + ' prestígio por dia, +' + D.MARRY.extraHeirs + ' vaga de herdeiro)' : 'Casamento: ainda não. Case com o líder de um povo aliado para ganhar prestígio e uma vaga de herdeiro.') + '</div>';
    h += '<div class="note">Locais vasculhados (ruínas e acampamentos no mundo distante): ' + st.stats.pois + ' / ' + G.pois.length + '. Cuidado: onças guardam esses lugares.</div>';
    h += '<div class="sec">Objetivos da Ascensão' + (st.dynasty.won ? ' — CONCLUÍDOS' : '') + '</div>';
    for (i = 0; i < D.GOALS.length; i++) {
      g = D.GOALS[i]; v = G.goalValue(g.id);
      h += '<div class="note">' + (v >= g.need ? '✔ ' : '• ') + esc(g.t) + ' (' + Math.min(v, g.need) + '/' + g.need + ')</div>';
    }
    if (!st.dynasty.won) { h += '<div class="note">Cumpra todos os objetivos para conduzir seu povo à ascensão.</div>'; }
    return h;
  }
  G.ui.event = function (ev) {
    var btns = [];
    ['a', 'b'].forEach(function (k) {
      var o = ev[k]; if (!o) { return; }
      var extra = o.cost ? ' (custa ' + Object.keys(o.cost).map(function (c) { return o.cost[c] + ' ' + (D.ITEMS[c] ? D.ITEMS[c].name : c); }).join(', ') + ')' : '';
      btns.push({ t: o.t + extra, fn: function () { G.resolveEvent(ev.id, k); } });
    });
    openDialog(ev.name, ev.text, btns);
  };
  G.ui.victory = function () {
    openDialog('Ascensão!', 'Seu povo, ' + G.state.name + ', domina terras, tecnologias e uma dinastia forte. ' + (G.state.stats.council ? 'Você pode continuar jogando e expandindo o território.' : 'Os objetivos da Ascensão estão cumpridos. A história continua com a Anciã Yara, até o grande conselho.'), [{ t: 'Continuar', fn: function () {} }]);
  };
  function strangerDialog(n) {
    var st = G.state, text, btns = [];
    if (n.id !== 'duarte') { openDialog(n.name, 'O soldado cruza a lança diante de você e não responde. Sua armadura de ferro reluz ao sol.', [{ t: 'Entendi', fn: function () {} }]); return; }
    G.meetStrangers();
    if (!st.flags.path) {
      text = 'Sou o Capitão Duarte. Nosso navio perdeu o rumo e encalhou nesta costa. Viemos de muito longe, atrás de especiarias e terras. Não buscamos briga, mas também não nos curvamos. O que decide, líder de ' + st.name + '?';
      btns.push({ t: 'Acolher e negociar', fn: function () { G.chooseStrangers('paz'); strangerDialog(n); } });
      btns.push({ t: 'Expulsá-los (guerra)', fn: function () { G.chooseStrangers('guerra'); } });
      btns.push({ t: 'Pensar melhor', fn: function () {} });
      text += ' (Para a guerra: 3 ou mais guerreiros e a tecnologia Armas de osso ajudam.)';
    } else if (!st.stats.resolved) {
      text = 'Aceito a mão estendida. Para firmar a paz entre os nossos povos, traga presentes: 10 colares de conchas e 5 mandioca.';
      btns.push({ t: 'Entregar presentes', fn: function () { if (G.sealPeace()) { strangerDialog(n); } } });
      btns.push({ t: 'Voltar depois', fn: function () {} });
    } else {
      text = 'Nossos povos agora comerciam em paz, ' + st.name + '. Meu navio ainda leva meses para zarpar, mas as nossas mercadorias já chegam à sua aldeia todos os dias.';
      btns.push({ t: 'Até breve', fn: function () {} });
    }
    openDialog(n.name, text, btns);
  }
  function chiefDialog(n) {
    var st = G.state, t;
    G.meetTribe(n.id); t = G.tribe(n.id);
    var text = t.ally ? 'Somos aliados, ' + st.name + '. As portas do ' + n.tribe + ' estão abertas e o preço justo é sempre o melhor para você.' :
      (t.rel >= D.ALLY_REL ? 'Confio em você, ' + st.name + '. Quando quiser, podemos selar uma aliança.' :
      (t.rel > 0 ? 'Bem-vindo de volta, ' + st.name + '. Quem traz presentes e negocia com justiça ganha a nossa confiança.' :
      'Sou ' + n.name + ', do ' + n.tribe + '. Poucos estrangeiros chegam até aqui. O que traz você?'));
    text += ' (Confiança: ' + t.rel + '/100)';
    var btns = [
      { t: 'Presentear', fn: function () { giftDialog(n); } },
      { t: 'Vender mercadorias', fn: function () { sellDialog(n); } },
      { t: 'Comprar', fn: function () { buyDialog(n); } }
    ];
    if (t.ally && !st.dynasty.spouse) { btns.push({ t: 'Propor casamento (' + D.MARRY.cost.shell + ' colares, ' + D.MARRY.cost.manioc + ' mandioca)', fn: function () { if (G.marry(n.id)) { chiefDialog(n); } } }); }
    if (!t.ally) { btns.push({ t: 'Propor aliança', fn: function () { if (G.proposeAlliance(n.id)) { chiefDialog(n); } else { toast(G.allyWhy(n.id)); } } }); }
    btns.push({ t: 'Despedir-se', fn: function () {} });
    openDialog(n.name, text, btns);
  }
  function giftDialog(n) {
    var btns = [], i, g;
    for (i = 0; i < D.GIFTS.length; i++) {
      g = D.GIFTS[i];
      if (G.giftCan(g)) { (function (idx, gg) { btns.push({ t: 'Dar ' + gg.n + ' ' + D.ITEMS[gg.item].name + ' (+' + gg.rel + ')', fn: function () { G.giveGift(n.id, idx); giftDialog(n); } }); })(i, g); }
    }
    btns.push({ t: 'Voltar', fn: function () { chiefDialog(n); } });
    openDialog(n.name, btns.length > 1 ? 'Um presente fortalece a confiança entre os povos. O que deseja oferecer?' : 'Você não tem nada que sirva de presente agora: mandioca, peixe ou carne assada, frutas ou madeira.', btns);
  }
  function sellDialog(n) {
    var btns = [], i, o;
    for (i = 0; i < D.SELL.length; i++) {
      o = D.SELL[i];
      if (G.state.inv[o.item] >= o.n) { (function (idx, oo) { btns.push({ t: 'Vender ' + oo.n + ' ' + D.ITEMS[oo.item].name + ' (+' + G.sellValue(n.id, oo) + ' colares)', fn: function () { G.sell(n.id, idx); sellDialog(n); } }); })(i, o); }
    }
    btns.push({ t: 'Voltar', fn: function () { chiefDialog(n); } });
    openDialog(n.name, btns.length > 1 ? 'Troco colares de conchas por mercadorias. Você tem ' + G.state.inv.shell + ' colares.' : 'Você não tem mercadorias suficientes para trocar agora.', btns);
  }
  function buyDialog(n) {
    var btns = [], i, o;
    for (i = 0; i < D.BUY.length; i++) {
      o = D.BUY[i];
      (function (idx, oo) { btns.push({ t: 'Comprar ' + oo.n + ' ' + D.ITEMS[oo.item].name + ' (' + oo.cost + ' colares)', fn: function () { G.buy(n.id, idx); buyDialog(n); } }); })(i, o);
    }
    btns.push({ t: 'Voltar', fn: function () { chiefDialog(n); } });
    openDialog(n.name, 'Você tem ' + G.state.inv.shell + ' colares de conchas. Ganhe mais vendendo mercadorias ou com o tributo de aliados.', btns);
  }
  function storageText(s) {
    var k, h = '', n = 0;
    for (k in s.inv) { if (s.inv.hasOwnProperty(k) && s.inv[k] > 0) { h += (n ? ', ' : '') + D.ITEMS[k].name + ' ' + s.inv[k]; n++; } }
    return n ? 'Guardado: ' + h + '.' : 'O depósito está vazio.';
  }
  function storageDialog(s) {
    openDialog('Depósito', storageText(s) + ' Ferramentas ficam sempre com você.', [
      { t: 'Guardar tudo', fn: function () {
        var seq = questDlgSeq, n = G.storeAll(s);
        toast(n ? 'Guardado: ' + n + ' itens.' : 'Você não tem nada para guardar.');
        /* se a missao foi concluida agora, o aviso de recompensa tem prioridade sobre o deposito */
        if (questDlgSeq === seq) { storageDialog(s); }
      } },
      { t: 'Retirar tudo', fn: function () { var n = G.takeAll(s); toast(n ? 'Retirado: ' + n + ' itens.' : 'O depósito está vazio.'); storageDialog(s); } },
      { t: 'Fechar', fn: function () {} }
    ]);
  }
  function openDialog(name, text, btns) {
    dialogOpen = true; dialogActions = btns;
    $('d-name').textContent = name; $('d-text').textContent = text;
    var h = '';
    for (var i = 0; i < btns.length; i++) { h += '<button class="btn' + (i === 0 && btns.length > 1 ? ' gold' : '') + '" data-act="d" data-i="' + i + '">' + btns[i].t + '</button>'; }
    $('d-btns').innerHTML = h;
    $('dialog').classList.remove('hidden');
    G.input.ix = 0; G.input.iy = 0;
  }
  function closeDialog() { dialogOpen = false; $('dialog').classList.add('hidden'); }

  /* ---------- modal ---------- */
  var TABS = [['inv', 'Inventário'], ['craft', 'Fabricar'], ['build', 'Construir'], ['profile', 'Perfil'], ['village', 'Aldeia'], ['map', 'Mapa'], ['army', 'Exército'], ['dynasty', 'Dinastia'], ['skills', 'Habilidades'], ['journal', 'Diário'], ['settings', 'Ajustes'], ['diag', 'Diagnóstico']];
  function openModal(tab) {
    modalOpen = true; modalTab = tab || 'inv';
    G.input.ix = 0; G.input.iy = 0; G.input.interact = false; G.input.attack = false;
    $('modal').classList.remove('hidden');
    renderModal();
  }
  function closeModal() { modalOpen = false; mapFull = false; $('modal').querySelector('.modal-box').className = 'modal-box'; $('modal').classList.add('hidden'); stopTouchTest(); }
  function costHtml(cost) {
    var h = '', first = true;
    for (var k in cost) {
      if (cost.hasOwnProperty(k)) {
        var ok = G.state ? G.state.inv[k] >= cost[k] : false;
        h += (first ? '' : ' · ') + '<span class="' + (ok ? 'ok' : 'no') + '">' + D.ITEMS[k].name + ' ' + (G.state ? G.state.inv[k] : 0) + '/' + cost[k] + '</span>';
        first = false;
      }
    }
    return '<span class="cost">' + h + '</span>';
  }
  function renderModal() {
    var playing = screenName === 'play' && G.state && G.running;
    var tabs = '', i, body = '';
    for (i = 0; i < TABS.length; i++) {
      if (!playing && TABS[i][0] !== 'settings' && TABS[i][0] !== 'diag') { continue; }
      tabs += '<button class="tab' + (TABS[i][0] === modalTab ? ' sel' : '') + '" data-act="tab" data-id="' + TABS[i][0] + '">' + TABS[i][1] + '</button>';
    }
    $('tabs').innerHTML = tabs;
    if (modalTab !== 'map') { mapFull = false; }
    $('modal').querySelector('.modal-box').className = 'modal-box' + (mapFull ? ' full' : '');
    /* mantem a aba ativa visivel quando o menu rola na horizontal */
    var selTab = $('tabs').querySelector('.sel');
    if (selTab) { $('tabs').scrollLeft = Math.max(0, selTab.offsetLeft - 24); }
    var st = G.state;
    if (modalTab === 'inv' && playing) {
      body = '<div class="inv-grid">';
      var order = D.RESOURCE_ORDER.concat(D.TOOL_ORDER);
      for (i = 0; i < order.length; i++) {
        var id = order[i], it = D.ITEMS[id], n = st.inv[id] || 0, tool = !!it.tool;
        if (tool && n === 0) { continue; }
        body += '<div class="it"><img alt="" src="' + D.icon(it.icon) + '"><b>' + it.name + (tool ? '' : ' × ' + n) + '</b><small>' + it.desc + '</small>';
        if (!tool && it.food !== undefined && n > 0) { body += '<button class="btn" data-act="use" data-id="' + id + '">Consumir</button>'; }
        if (tool) { body += '<small class="good">Equipada automaticamente</small>'; }
        body += '</div>';
      }
      body += '</div><div class="note">Dica: a água se bebe diretamente no rio. Carne crua rende pouco: asse-a numa fogueira acesa.</div>';
    } else if (modalTab === 'craft' && playing) {
      body = '<div class="note">Ferramentas básicas podem ser feitas em qualquer lugar. Vara de pesca e enxada exigem uma oficina pronta por perto.</div>';
      for (i = 0; i < D.RECIPES.length; i++) {
        var rc = D.RECIPES[i], owned = st.inv[rc.id] > 0, can = G.canAfford(rc.cost) && (!rc.needs || !!G.nearStruct(rc.needs, 7));
        body += '<div class="list-row">' + D.iconImg(D.ITEMS[rc.id].icon) + '<div class="tx"><b>' + D.ITEMS[rc.id].name + '</b><div>' + rc.text + '</div>' + costHtml(rc.cost) + '</div>' +
          (owned ? '<span class="good">Fabricado</span>' : '<button class="btn ' + (can ? 'gold' : 'off') + '" data-act="craft" data-id="' + rc.id + '">Fabricar</button>') + '</div>';
      }
    } else if (modalTab === 'build' && playing) {
      body = '<div class="note">Escolha a construção e posicione-a no terreno com pré-visualização. Verde = válido, vermelho = inválido.</div>';
      for (i = 0; i < D.BUILDS.length; i++) {
        var bd = D.BUILDS[i];
        body += '<div class="list-row">' + D.iconImg(G.buildUnlocked(bd) ? bd.icon : 'lock') + '<div class="tx"><b>' + bd.name + '</b><div>' + bd.desc + '</div>' + (bd.cost ? costHtml(bd.cost) : '') + '</div>' +
          (!G.buildUnlocked(bd) ? '<span class="note">Conclua o Capítulo I</span>' : '<button class="btn ' + (G.canAfford(bd.cost) ? 'gold' : 'off') + '" data-act="build" data-id="' + bd.id + '">Posicionar</button>') + '</div>';
      }
    } else if (modalTab === 'profile' && playing) {
      var civ = null, cls = null;
      for (i = 0; i < D.CIVS.length; i++) { if (D.CIVS[i].id === st.civ) { civ = D.CIVS[i]; } }
      for (i = 0; i < D.CLASSES.length; i++) { if (D.CLASSES[i].id === st.cls) { cls = D.CLASSES[i]; } }
      var p = st.player;
      body = '<div class="sec">' + esc(st.name) + (st.flags.ending ? ', ' + D.endingDef(st.flags.ending).title : '') + '</div><div>' + civ.name + ' · ' + cls.name + ' · Nível ' + p.level + '</div>' +
        '<div class="note">Experiência: ' + p.xp + ' / ' + D.xpNeeded(p.level) + ' · Vida máxima: ' + p.maxhp + ' · Reputação: ' + p.rep + ' · Prestígio: ' + p.prestige + '</div><div class="sec">Atributos</div>';
      for (var a in D.ATTR_NAMES) { if (D.ATTR_NAMES.hasOwnProperty(a)) { body += '<div class="attr">' + D.ATTR_NAMES[a] + '<span class="v">' + st.attrs[a] + '</span></div>'; } }
      body += '<div class="sec">Estatísticas</div><div class="note">Passos: ' + Math.round(st.stats.steps) + ' · Animais abatidos: ' + st.stats.kills + ' · Tempo de jogo: ' + Math.round(st.playtime / 60) + ' min</div>';
    } else if (modalTab === 'village' && playing) {
      var why = G.canHire(), wk = st.workers, tk, stock = {}, sj, sk2;
      for (sj = 0; sj < st.structs.length; sj++) { if (st.structs[sj].type === 'storage' && st.structs[sj].inv) { for (sk2 in st.structs[sj].inv) { if (st.structs[sj].inv.hasOwnProperty(sk2)) { stock[sk2] = (stock[sk2] || 0) + st.structs[sj].inv[sk2]; } } } }
      var sh = '';
      for (sk2 in stock) { if (stock.hasOwnProperty(sk2) && stock[sk2] > 0) { sh += (sh ? ', ' : '') + D.ITEMS[sk2].name + ' ' + stock[sk2]; } }
      body = '<div class="sec">Trabalhadores: ' + wk.length + ' / ' + G.workerCap() + '</div><div class="note">Cada moradia pronta abriga 2 trabalhadores (máx. ' + D.WORKER_MAX + '). Eles levam o que colhem ao depósito. Equipar um trabalhador custa ' + costHtml(D.WORKER_COST) + '</div>';
      body += '<div class="note">Estoque no depósito: ' + (sh || 'vazio') + '</div>';
      if (why) { body += '<div class="note bad">' + why + '</div>'; }
      body += '<div class="sec">Chamar trabalhador</div>';
      for (i = 0; i < D.WORKER_TASKS.length; i++) {
        tk = D.WORKER_TASKS[i];
        body += '<div class="list-row">' + D.iconImg(tk.icon) + '<div class="tx"><b>' + tk.name + '</b><div>' + tk.desc + '</div></div><button class="btn ' + (why ? 'off' : 'gold') + '" data-act="hire" data-id="' + tk.id + '">Chamar</button></div>';
      }
      if (wk.length) { body += '<div class="sec">Sua equipe</div>'; }
      for (i = 0; i < wk.length; i++) {
        var wr = wk[i], btns = '';
        for (var ti = 0; ti < D.WORKER_TASKS.length; ti++) {
          btns += '<button class="btn' + (wr.task === D.WORKER_TASKS[ti].id ? ' sel' : '') + '" data-act="wtask" data-id="' + wr.id + '" data-t="' + D.WORKER_TASKS[ti].id + '">' + D.WORKER_TASKS[ti].name + '</button>';
        }
        body += '<div class="list-row"><div class="tx"><b>' + esc(wr.name) + '</b><div class="seg">' + btns + '</div></div><button class="btn" data-act="wfire" data-id="' + wr.id + '">Dispensar</button></div>';
      }
      body += '<div class="note">Dica: converse com um trabalhador para abrir este painel.</div>';
      body += '<div class="sec">Povos vizinhos</div><div class="note">Aliados enviam ' + D.ALLY_TRIBUTE + ' colares de conchas por dia e pagam 25% a mais nas trocas. Você tem ' + st.inv.shell + ' colares.</div>';
      for (i = 0; i < D.TRIBES.length; i++) {
        var td = D.TRIBES[i], tr = G.tribe(td.id), tdx = (td.cx || td.x) - st.player.x, tdz = (td.cz || td.z) - st.player.z;
        var dist = Math.round(Math.sqrt(tdx * tdx + tdz * tdz)), dir = compass(tdx, tdz);
        body += '<div class="list-row"><div class="tx"><b>' + td.tribe + '</b> — ' + td.name + '<div>' + (tr.met ? 'Confiança ' + tr.rel + '/100' + (tr.ally ? ' · <span class="good">Aliados</span>' : '') : 'Ainda não visitado') + ' · a ' + dist + ' m a ' + dir + '</div></div></div>';
      }
      body += '<div class="sec">Conselho — ' + G.era() + '</div>';
      if (!G.hasHall()) { body += '<div class="note">Construa a Casa do Conselho (Construir) para pesquisar tecnologias. Pesquisadas: ' + G.techCount() + ' / ' + D.TECHS.length + '</div>'; }
      else { body += '<div class="note">Tecnologias pesquisadas: ' + G.techCount() + ' / ' + D.TECHS.length + '. Você tem ' + st.inv.shell + ' colares de conchas.</div>'; }
      for (i = 0; i < D.TECHS.length; i++) {
        var te = D.TECHS[i], tdone = G.hasTech(te.id), twhy = G.researchWhy(te.id);
        body += '<div class="list-row"><div class="tx"><b>' + te.name + (tdone ? ' <span class="good">✓</span>' : '') + '</b><div>' + te.desc + '</div>' + (tdone ? '' : '<div class="note">' + costHtml(te.cost) + '</div>') + '</div>' +
          (tdone ? '' : '<button class="btn ' + (twhy ? 'off' : 'gold') + '" data-act="research" data-id="' + te.id + '">Pesquisar</button>') + '</div>';
      }
      var wwhy = G.canRecruit(), wv = st.warriors;
      body += '<div class="sec">Guerreiros: ' + wv.length + ' / ' + G.warriorCap() + '</div><div class="note">Cada campo de treino abriga 3 guerreiros (máx. ' + D.WARRIOR_MAX + '). Eles seguem você e atacam invasores e onças. Armar um guerreiro custa ' + costHtml(D.WARRIOR_COST) + '</div>';
      if (wwhy) { body += '<div class="note bad">' + wwhy + '</div>'; }
      body += '<div class="list-row">' + D.iconImg('sword') + '<div class="tx"><b>Recrutar guerreiro</b><div>Lança, escudo de couro e coragem.</div></div><button class="btn ' + (wwhy ? 'off' : 'gold') + '" data-act="recruit">Recrutar</button></div>';
      for (i = 0; i < wv.length; i++) {
        body += '<div class="list-row"><div class="tx"><b>' + esc(wv[i].name) + '</b><div>Guerreiro</div></div><button class="btn" data-act="wardismiss" data-id="' + wv[i].id + '">Dispensar</button></div>';
      }
    } else if (modalTab === 'map' && playing) {
      body = mapHtml();
    } else if (modalTab === 'dynasty' && playing) {
      body = dynastyHtml();
    } else if (modalTab === 'army' && playing) {
      body = armyHtml();
    } else if (modalTab === 'skills' && playing) {
      body = '<div class="sec">Pontos disponíveis: <span class="' + (st.player.sp > 0 ? 'good' : '') + '">' + (st.player.sp || 0) + '</span></div><div class="note">Você ganha 1 ponto a cada nível. Cada habilidade vai até o nível ' + D.SKILL_MAX + '.</div>';
      for (i = 0; i < D.SKILLS.length; i++) {
        var sd = D.SKILLS[i], rk = G.skill(sd.id), dots = '';
        for (var di = 0; di < D.SKILL_MAX; di++) { dots += di < rk ? '●' : '○'; }
        body += '<div class="list-row">' + D.iconImg(sd.icon) + '<div class="tx"><b>' + sd.name + ' <span class="good">' + dots + '</span></b><div>' + sd.desc + '</div></div>' +
          (rk >= D.SKILL_MAX ? '<span class="good">Máximo</span>' : '<button class="btn ' + (st.player.sp > 0 ? 'gold' : 'off') + '" data-act="skill" data-id="' + sd.id + '">Aprender</button>') + '</div>';
      }
    } else if (modalTab === 'journal' && playing) {
      var qp = G.questProgress(), q = qp.quest;
      body = '<div class="sec">' + q.chapter + '</div><b>' + q.title + '</b> <span class="note">(' + q.cat + ' · solicitante: ' + q.giver + ' · local: ' + q.place + ')</span><div class="note">' + q.desc + '</div>';
      body += '<ul style="list-style:none;padding:0;margin:.4rem 0">';
      for (i = 0; i < qp.objs.length; i++) {
        var o = qp.objs[i];
        body += '<li style="margin:.25rem 0;' + (o.done ? 'color:#8fbf7f' : '') + '">' + (o.done ? '✓ ' : '○ ') + esc(o.t) + (o.target > 1 ? ' (' + o.cur + '/' + o.target + ')' : '') + '</li>';
      }
      body += '</ul><div class="note">Recompensa: ' + q.reward.xp + ' XP e itens. ' + q.reward.text + '</div>';
      if (st.flags.ending) { body += '<div class="sec">Final: ' + D.endingDef(st.flags.ending).name + '</div><button class="btn gold" data-act="epilogue">Rever o epílogo</button>'; }
      body += '<div class="sec">Campanha principal</div>';
      for (i = 0; i < D.CHAPTERS.length; i++) {
        var qi2 = questIndex(), cst;
        if (!D.CHAPTERS[i].ready) { cst = ' (em breve)'; }
        else if (i < qi2 || (i === qi2 && st.quest.done)) { cst = ' (concluído)'; }
        else if (i === qi2) { cst = ' (em andamento)'; }
        else if (i === qi2 + 1 && st.quest.done) { cst = ' (disponível: fale com a Anciã Yara)'; }
        else { cst = ' (disponível após o Capítulo ' + D.CHAPTERS[i - 1].n + ')'; }
        body += '<div class="note" style="' + (D.CHAPTERS[i].ready ? 'color:#ffe9a8' : '') + '">Capítulo ' + D.CHAPTERS[i].n + ' — ' + D.CHAPTERS[i].name + cst + '</div>';
      }
    } else if (modalTab === 'settings') {
      body = '<div class="sec">Qualidade gráfica</div><div class="seg">';
      for (var qk in S.QUALITY) { if (S.QUALITY.hasOwnProperty(qk)) { body += '<button class="btn' + (settings.quality === qk ? ' sel' : '') + '" data-act="quality" data-id="' + qk + '">' + S.QUALITY[qk].name + '</button>'; } }
      body += '</div><div class="note">Legado: para iPad/iPhone antigos. Equilibrado: celulares e tablets atuais. Avançado: computadores.</div>';
      body += '<div class="sec">Som</div><div class="seg"><button class="btn' + (settings.sound ? ' sel' : '') + '" data-act="sound" data-id="1">Ligado</button><button class="btn' + (!settings.sound ? ' sel' : '') + '" data-act="sound" data-id="0">Desligado</button></div><div class="note">Sons gerados pelo próprio jogo (vento, pássaros, passos, ferramentas). Se não ouvir nada, toque na tela uma vez; alguns navegadores só liberam o som após um toque.</div>';
      body += '<div class="sec">Câmera</div><div class="seg"><button class="btn' + (!settings.fpv ? ' sel' : '') + '" data-act="cam" data-id="3">3ª pessoa</button><button class="btn' + (settings.fpv ? ' sel' : '') + '" data-act="cam" data-id="1">1ª pessoa</button></div><div class="note">Na 1ª pessoa, arraste para olhar em volta. No computador, a tecla V alterna.</div>';
      body += '<div class="sec">Exibição</div><div class="seg"><button class="btn" data-act="fps">' + (settings.fps ? 'Ocultar' : 'Mostrar') + ' FPS</button><button class="btn" data-act="fullscreen">Tela cheia</button></div>';
      body += '<div class="note">No iPhone/iPad, use Compartilhar → "Adicionar à Tela de Início" para abrir em tela cheia.</div>';
      if (playing) {
        body += '<div class="sec">Salvamento</div><div class="seg"><button class="btn gold" data-act="savenow">Salvar agora</button><button class="btn" data-act="export">Exportar backup</button><button class="btn" data-act="menu">Menu principal</button></div>';
        body += '<div class="note">Salvamento automático a cada 25 s e ao concluir etapas. ' + (T.store.ok ? '' : '<span class="bad">Armazenamento local indisponível neste navegador: use Exportar backup.</span>') + '</div>';
      }
      body += cloudHtml(playing);
      body += '<div class="sec">Importar backup</div><textarea class="bk" id="import-text" placeholder="Cole aqui o texto do backup"></textarea><div class="seg">Importar para o espaço: <button class="btn" data-act="import" data-i="1">1</button><button class="btn" data-act="import" data-i="2">2</button><button class="btn" data-act="import" data-i="3">3</button></div>';
      body += '<div class="sec">Controles</div><div class="note">Toque: joystick à esquerda, arraste a tela para girar a câmera, pinça para zoom. Teclado: WASD andar, Shift correr, E interagir, F ou Espaço atacar, B construir, I inventário, C fabricar, J diário, setas giram a câmera, Esc menu.</div>';
    } else if (modalTab === 'diag') {
      body = diagHtml();
    }
    $('modal-body').innerHTML = body;
    $('modal-body').scrollTop = 0;
    if (modalTab === 'diag') { startTouchTest(); }
  }

  function yesno(v) { return v ? '<span class="good">sim</span>' : '<span class="bad">não</span>'; }
  function diagHtml() {
    var c = T.caps, rows = [
      ['Versão do jogo', T.VERSION],
      ['Navegador', esc(c.ua.length > 90 ? c.ua.substring(0, 90) + '…' : c.ua)],
      ['iOS (versão)', c.ios ? c.iosVersion : 'não é iOS'],
      ['Canvas 2D (usado pelo jogo)', yesno(c.canvas2d)],
      ['WebGL 1', yesno(c.webgl1)], ['WebGL 2', yesno(c.webgl2)],
      ['Eventos de toque', yesno(c.touch)], ['Armazenamento local (salvar)', yesno(c.localStorage)],
      ['Módulos ES', yesno(c.esModules)], ['Service Worker', yesno(c.serviceWorker)],
      ['Telegram Mini App', yesno(!!T.tg)],
      ['Perfil gráfico', S.q.name], ['Resolução interna', R.W + ' × ' + R.H], ['FPS médio', Math.round(fpsAvg)],
      ['Faces desenhadas/quadro', R.stats.faces], ['Modo legado sugerido', yesno(c.legacy)]
    ], h = '<table class="diag">', i;
    for (i = 0; i < rows.length; i++) { h += '<tr><td>' + rows[i][0] + '</td><td>' + rows[i][1] + '</td></tr>'; }
    h += '</table>';
    h += '<div class="sec">Teste de toque</div><div class="note">Toque em cada quadrado: ele fica verde se o botão funciona neste aparelho.</div><div class="touchgrid" id="tgrid">';
    for (i = 1; i <= 8; i++) { h += '<span class="tg" data-n="' + i + '">' + i + '</span>'; }
    h += '</div>';
    h += '<div class="sec">Erros registrados</div><div class="note">' + (T.errors.length ? esc(T.errors.join(' | ')) : 'Nenhum erro registrado.') + '</div>';
    h += '<div class="note">Compatibilidade com iOS 10 só pode ser declarada após teste no aparelho real.</div>';
    return h;
  }
  function startTouchTest() {
    var g = $('tgrid'); if (!g) { return; }
    var els = g.getElementsByTagName('span');
    for (var i = 0; i < els.length; i++) {
      (function (el) {
        function hit(e) { if (e && e.cancelable) { e.preventDefault(); } el.classList.add('hit'); }
        el.addEventListener('touchstart', hit, nopass());
        el.addEventListener('mousedown', hit, false);
      })(els[i]);
    }
  }
  function stopTouchTest() { /* os elementos sao descartados junto com o modal */ }

  function modalAction(act, el) {
    var id = el.getAttribute('data-id'), i = parseInt(el.getAttribute('data-i') || '0', 10);
    switch (act) {
      case 'tab': modalTab = id; renderModal(); break;
      case 'use': G.useItem(id); renderModal(); break;
      case 'craft': G.craft(id); renderModal(); break;
      case 'skill': G.learnSkill(id); renderModal(); break;
      case 'hire': G.hireWorker(id); renderModal(); break;
      case 'wtask': G.setWorkerTask(parseInt(id, 10), el.getAttribute('data-t')); renderModal(); break;
      case 'wfire': G.dismissWorker(parseInt(id, 10)); renderModal(); break;
      case 'recruit': G.recruitWarrior(); renderModal(); break;
      case 'research': G.research(id); renderModal(); break;
      case 'mapfull': mapFull = !mapFull; renderModal(); break;
      case 'mapsel': mapSel = id; renderModal(); break;
      case 'heir': G.haveHeir(); renderModal(); break;
      case 'train': G.train(id); renderModal(); break;
      case 'armydismiss': G.dismissUnit(id); renderModal(); break;
      case 'attack': mapSel = id; var brep = G.attackState(id); modalTab = 'army'; if (brep) { closeModal(); battleScene(brep); } else { renderModal(); } break;
      case 'mapexplore': G.exploreState(id); renderModal(); break;
      case 'maprel': G.relState(id); renderModal(); break;
      case 'wardismiss': G.dismissWarrior(parseInt(id, 10)); renderModal(); break;
      case 'build': closeModal(); G.startBuild(id); hudDirty = true; break;
      case 'quality': applyQuality(id); renderModal(); break;
      case 'sound': settings.sound = id === '1'; applySound(); saveSettings(); if (settings.sound) { unlockAudio(); if (T.Audio) { T.Audio.play('pickup'); } } renderModal(); break;
      case 'cam': setFpv(id === '1'); renderModal(); break;
      case 'fps': settings.fps = !settings.fps; saveSettings(); T.setCls($('fps'), 'hidden', !settings.fps); renderModal(); break;
      case 'fullscreen': goFullscreen(); break;
      case 'savenow': G.save(true); break;
      case 'epilogue': closeModal(); openEpilogue(); break;
      case 'export':
        renderModal();
        $('modal-body').innerHTML += '<div class="sec">Backup (copie e guarde este texto)</div><textarea class="bk" id="export-text" readonly></textarea>';
        $('export-text').value = G.exportSave(); $('export-text').focus(); $('export-text').select();
        break;
      case 'import':
        var txt = $('import-text').value;
        if (G.slotInfo(i) && !window.confirm('O espaço ' + i + ' já tem um jogo. Trocar pelo backup? Dá para voltar atrás em Continuar.')) { break; }
        var err = G.importSave(txt, i);
        toast(err ? err : 'Backup importado no espaço ' + i + '. Use Continuar para jogar.');
        break;
      case 'cloudsave': cloudDo('Enviando… (a primeira vez pode levar até 1 minuto)', function (cb) { T.Cloud.save(cb); }, 'Jogo guardado na nuvem.'); break;
      case 'cloudmine': if (window.confirm('Guardar o jogo deste aparelho no lugar do que está na nuvem?')) { cloudDo('Enviando…', function (cb) { T.Cloud.save(cb, true); }, 'Jogo guardado na nuvem.'); } break;
      case 'cloudtake':
        i = T.Cloud.status.slot;
        cloudDo('Trazendo…', function (cb) { T.Cloud.load(i, function (err) { if (!err) { closeModal(); T.Cloud.resetChecks(); if (G.loadGame(i)) { enterPlay(); } } cb(err); }); }, 'Jogo da nuvem carregado.');
        break;
      case 'cloudauto': T.Cloud.setAuto(id === '1'); renderModal(); break;
      case 'cloudcopy': copyText(id === 'link' ? T.Cloud.link() : T.Cloud.code(), id === 'link' ? 'Link copiado. Abra no outro aparelho.' : 'Código copiado.'); break;
      case 'cloudscore': cloudDo('Enviando…', function (cb) { T.Cloud.submit(cb); }, 'Pontuação enviada ao placar.'); break;
      case 'cloudcode':
        if (useCode($('cloud-code').value)) { renderModal(); } else { toast('Código inválido.'); }
        break;
      case 'cloudtop':
        $('cloud-out').textContent = 'Carregando placar…';
        T.Cloud.top(function (err, rows) {
          var k, h = '<b>Placar de dinastias</b><br>';
          if (err) { $('cloud-out').textContent = err; return; }
          if (!rows || !rows.length) { h += 'Ainda não há pontuações.'; }
          for (k = 0; rows && k < rows.length; k++) { h += (k + 1) + '. ' + esc(rows[k].name) + ' — ' + rows[k].prestige + ' prestígio · ' + rows[k].lands + ' territórios' + (rows[k].won ? ' · ascendeu' : '') + '<br>'; }
          $('cloud-out').innerHTML = h;
        });
        break;
      case 'menu': closeModal(); backToTitle(); break;
    }
  }
  function cloudState() {
    var c = T.Cloud, s = c.status;
    if (s.state === 'conflict') { return '<span class="bad">' + esc(s.msg) + '</span>' + (s.remote ? '<br>Nuvem: <b>' + esc(s.remote.name) + '</b>, nível ' + s.remote.level + ', dia ' + s.remote.day + '.' : '') + ' Escolha qual vale:'; }
    if (!c.isAuto()) { return 'Cópia automática desligada: seu progresso fica só neste aparelho.'; }
    if (s.state === 'sending') { return 'Enviando…'; }
    if (s.state === 'error') { return '<span class="bad">Ainda não copiado: ' + esc(s.msg) + '</span> O jogo tenta de novo sozinho.'; }
    if (s.at) { return '<span class="good">✓ Guardado na nuvem ' + ago(s.at) + '.</span>'; }
    return 'O jogo se guarda sozinho a cada 2 minutos.';
  }
  function cloudHtml(playing) {
    var c = T.Cloud, bt = function (act, id, label, cls) { return '<button class="btn' + (cls || '') + '" data-act="' + act + '" data-id="' + id + '">' + label + '</button>'; };
    if (!c) { return ''; }
    return '<div class="sec">Nuvem</div><div class="note" id="cloud-state">' + cloudState() + '</div>' +
      (playing && c.status.state === 'conflict' ? '<div class="seg">' + bt('cloudtake', '', 'Continuar o da nuvem', ' gold') + bt('cloudmine', '', 'Ficar com o deste aparelho') + '</div>' : '') +
      '<div class="seg">Cópia automática: ' + bt('cloudauto', '1', 'Ligada', c.isAuto() ? ' sel' : '') + bt('cloudauto', '0', 'Desligada', c.isAuto() ? '' : ' sel') + (playing && c.status.state !== 'conflict' ? bt('cloudsave', '', 'Guardar agora', ' gold') : '') + '</div>' +
      '<div class="note"><b>Jogar em outro aparelho:</b> copie o link, abra nele e toque em Continuar. Não mostre o link a ninguém: quem tiver acesso a ele pega o seu jogo.</div>' +
      '<div class="seg">' + bt('cloudcopy', 'link', 'Copiar link') + bt('cloudcopy', 'code', 'Copiar código') + '</div><div class="note">Código: <b>' + esc(c.code()) + '</b></div>' +
      '<input class="bk" id="cloud-code" placeholder="Colar o código de outro aparelho" style="min-height:2.4rem"><div class="seg">' + bt('cloudcode', '', 'Usar este código') + '</div>' +
      '<div class="seg">Placar: ' + (playing ? bt('cloudscore', '', 'Enviar pontuação') : '') + bt('cloudtop', '', 'Ver placar') + '</div><div id="cloud-out" class="note"></div>';
  }
  function useCode(text) {
    if (!T.Cloud.setCode(text)) { toast('Código inválido.'); return false; }
    toast('Aparelho ligado à sua nuvem.'); return true;
  }
  function copyText(text, okMsg) {
    var el = document.createElement('textarea'), ok = false;
    el.value = text; el.setAttribute('readonly', ''); el.style.position = 'fixed'; el.style.top = '0'; el.style.opacity = '0'; document.body.appendChild(el);
    try { el.focus(); el.select(); el.setSelectionRange(0, text.length); ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(el);
    if (ok) { toast(okMsg); } else { window.prompt('Copie o texto abaixo:', text); }
  }
  /* link do outro aparelho: .../#nuvem=TEX-XXXXXXX-... (o que vem depois do # não vai para o servidor) */
  function readCloudLink() {
    var m = /#nuvem=(TEX-[A-Z0-9-]+)/i.exec(window.location.hash || '');
    if (!m || !T.Cloud) { return; }
    try { window.history.replaceState(null, '', window.location.pathname); } catch (e) { window.location.hash = ''; }
    if (m[1].toUpperCase() === T.Cloud.code()) { return; }
    if (window.confirm('Ligar este aparelho à nuvem do outro? Os jogos que já estão aqui não são apagados.') && useCode(m[1])) { openSlots('load'); }
  }
  function cloudDo(msg, fn, okMsg) {
    var out = $('cloud-out');
    if (!T.Cloud) { toast('Nuvem indisponível.'); return; }
    if (out) { out.textContent = msg; }
    fn(function (err) { if (out) { out.textContent = err ? err : okMsg; } toast(err ? err : okMsg); });
  }
  function goFullscreen() {
    var el = document.documentElement;
    var f = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
    if (f) { try { f.call(el); } catch (e) { toast('Tela cheia indisponível.'); } }
    else { toast('Este navegador não oferece tela cheia. Use "Adicionar à Tela de Início".'); }
  }

  /* ---------- entrada: teclado ---------- */
  var keys = {}, joyActive = false;
  function typing(e) { var t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'); }
  function playing() { return screenName === 'play' && G.running; }
  function bindKeyboard() {
    document.addEventListener('keydown', function (e) {
      if (typing(e)) { return; }
      var k = e.keyCode; keys[k] = true;
      if (k === 27) {
        if (epiOpen) { closeEpilogue(); } else if (dialogOpen) { closeDialog(); } else if (modalOpen) { closeModal(); } else if (playing() && G.build) { G.cancelBuild(); } else if (playing()) { openModal('settings'); }
        return;
      }
      if (!playing() || modalOpen || dialogOpen || epiOpen) { return; }
      if (k === 86) { setFpv(!G.fpv); G.ui.toast(G.fpv ? 'Câmera: 1ª pessoa' : 'Câmera: 3ª pessoa'); return; }
      if (k === 69) { G.input.interact = true; G.interact(!!e.repeat); }
      if (k === 70 || k === 32) { G.input.attack = true; G.attack(); e.preventDefault(); }
      if (k === 16) { G.input.run = true; }
      if (k === 66) { openModal('build'); }
      if (k === 73) { openModal('inv'); }
      if (k === 67) { openModal('craft'); }
      if (k === 74) { openModal('journal'); }
      if (k === 82) { G.rotateBuild(); }
      if (k === 13 && G.build) { G.confirmBuild(); }
      if (k >= 37 && k <= 40) { e.preventDefault(); }
    }, false);
    document.addEventListener('keyup', function (e) {
      var k = e.keyCode; keys[k] = false;
      if (k === 69) { G.input.interact = false; }
      if (k === 70 || k === 32) { G.input.attack = false; }
      if (k === 16) { G.input.run = runToggle; }
    }, false);
  }
  var runToggle = false;
  function pollKeys(dt) {
    if (!playing()) { return; }
    if (!joyActive) {
      var ix = (keys[68] ? 1 : 0) - (keys[65] ? 1 : 0), iy = (keys[87] ? 1 : 0) - (keys[83] ? 1 : 0);
      G.input.ix = ix; G.input.iy = iy;
    }
    var cam = G.cam;
    if (keys[37]) { cam.yaw += dt * 1.9; }
    if (keys[39]) { cam.yaw -= dt * 1.9; }
    var prk = G.pitchRange();
    if (keys[38]) { cam.pitch = clamp(cam.pitch - dt * 1.0, prk[0], prk[1]); }
    if (keys[40]) { cam.pitch = clamp(cam.pitch + dt * 1.0, prk[0], prk[1]); }
  }

  /* ---------- entrada: joystick ---------- */
  function bindJoystick() {
    var joy = $('joy'), knob = $('joy-knob'), tid = null, rad = 1;
    function setVec(cx, cy) {
      var r = joy.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height / 2;
      rad = r.width / 2;
      var dx = cx - mx, dy = cy - my, d = Math.sqrt(dx * dx + dy * dy), max = rad * 0.8;
      if (d > max) { dx = dx / d * max; dy = dy / d * max; }
      knob.style.webkitTransform = knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      G.input.ix = dx / max; G.input.iy = -dy / max;
    }
    function reset() {
      tid = null; joyActive = false; G.input.ix = 0; G.input.iy = 0;
      knob.style.webkitTransform = knob.style.transform = 'translate(0,0)';
    }
    joy.addEventListener('touchstart', function (e) {
      e.preventDefault();
      if (tid !== null) { return; }
      var t = e.changedTouches[0]; tid = t.identifier; joyActive = true; setVec(t.clientX, t.clientY);
    }, nopass());
    joy.addEventListener('touchmove', function (e) {
      e.preventDefault();
      for (var i = 0; i < e.changedTouches.length; i++) { if (e.changedTouches[i].identifier === tid) { setVec(e.changedTouches[i].clientX, e.changedTouches[i].clientY); } }
    }, nopass());
    function end(e) {
      e.preventDefault();
      for (var i = 0; i < e.changedTouches.length; i++) { if (e.changedTouches[i].identifier === tid) { reset(); } }
    }
    joy.addEventListener('touchend', end, nopass());
    joy.addEventListener('touchcancel', end, nopass());
    var md = false;
    joy.addEventListener('mousedown', function (e) { md = true; joyActive = true; setVec(e.clientX, e.clientY); e.preventDefault(); }, false);
    document.addEventListener('mousemove', function (e) { if (md) { setVec(e.clientX, e.clientY); } }, false);
    document.addEventListener('mouseup', function () { if (md) { md = false; reset(); } }, false);
  }

  /* ---------- entrada: camera (arrastar / pinca / roda) ---------- */
  function bindCamera() {
    var cv = $('view'), touches = {}, count = 0, pinch0 = 0, dist0 = 9, mouseDown = false, lx = 0, ly = 0;
    function rot(dx, dy) {
      G.cam.yaw -= dx * 0.0085;
      var pr = G.pitchRange(); G.cam.pitch = clamp(G.cam.pitch + dy * 0.005, pr[0], pr[1]);
    }
    cv.addEventListener('touchstart', function (e) {
      e.preventDefault();
      for (var i = 0; i < e.changedTouches.length; i++) { var t = e.changedTouches[i]; touches[t.identifier] = { x: t.clientX, y: t.clientY }; count++; }
      if (count >= 2) {
        var ids = [], k; for (k in touches) { if (touches.hasOwnProperty(k)) { ids.push(k); } }
        pinch0 = Math.sqrt(Math.pow(touches[ids[0]].x - touches[ids[1]].x, 2) + Math.pow(touches[ids[0]].y - touches[ids[1]].y, 2)); dist0 = G.cam.dist;
      }
    }, nopass());
    cv.addEventListener('touchmove', function (e) {
      e.preventDefault();
      if (!playing() || modalOpen) { return; }
      var ids = [], k;
      for (k in touches) { if (touches.hasOwnProperty(k)) { ids.push(k); } }
      if (ids.length >= 2) {
        for (var j = 0; j < e.changedTouches.length; j++) { var tt = e.changedTouches[j]; if (touches[tt.identifier]) { touches[tt.identifier].x = tt.clientX; touches[tt.identifier].y = tt.clientY; } }
        var d = Math.sqrt(Math.pow(touches[ids[0]].x - touches[ids[1]].x, 2) + Math.pow(touches[ids[0]].y - touches[ids[1]].y, 2));
        if (pinch0 > 10 && !G.fpv) { G.cam.dist = clamp(dist0 * pinch0 / Math.max(10, d), 5, 16); }
      } else {
        for (var i = 0; i < e.changedTouches.length; i++) {
          var t = e.changedTouches[i], o = touches[t.identifier];
          if (o) { rot(t.clientX - o.x, t.clientY - o.y); o.x = t.clientX; o.y = t.clientY; }
        }
      }
    }, nopass());
    function end(e) {
      e.preventDefault();
      for (var i = 0; i < e.changedTouches.length; i++) { var id = e.changedTouches[i].identifier; if (touches[id]) { delete touches[id]; count--; } }
      if (count < 0) { count = 0; }
    }
    cv.addEventListener('touchend', end, nopass());
    cv.addEventListener('touchcancel', end, nopass());
    cv.addEventListener('mousedown', function (e) { mouseDown = true; lx = e.clientX; ly = e.clientY; }, false);
    document.addEventListener('mousemove', function (e) { if (mouseDown && playing() && !modalOpen) { rot(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; } }, false);
    document.addEventListener('mouseup', function () { mouseDown = false; }, false);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); }, false);
    cv.addEventListener('wheel', function (e) { e.preventDefault(); if (playing() && !G.fpv) { G.cam.dist = clamp(G.cam.dist + (e.deltaY > 0 ? 0.8 : -0.8), 5, 16); } }, false);
  }

  /* ---------- ligacao de botoes ---------- */
  function bindButtons() {
    click($('m-new'), function () { openSlots('new'); });
    click($('m-continue'), function () { openSlots('load'); });
    click($('m-settings'), function () { openModal('settings'); });
    click($('m-diag'), function () { openModal('diag'); });
    click($('slots-back'), function () { showScreen('title'); });
    click($('create-back'), function () { openSlots('new'); });
    delegate($('slots-list'), function (act, el) {
      var i = parseInt(el.getAttribute('data-i'), 10);
      if (act === 'slot-new') {
        if (G.slotInfo(i) && !window.confirm('Começar outra campanha neste espaço? A atual sai da lista, mas dá para voltar a ela em Continuar.')) { return; }
        openCreate(i);
      } else if (act === 'slot-load') {
        if (G.loadGame(i)) { enterPlay(); toast('Campanha carregada.'); } else { toast('Não foi possível carregar este salvamento.'); }
      } else if (act === 'slot-del') {
        if (window.confirm('Excluir esta campanha deste aparelho? A cópia da nuvem, se houver, continua guardada.')) { G.deleteSlot(i); openSlots('load', true); }
      } else if (act === 'slot-undo') {
        if (G.undoSlot(i)) { toast('Jogo anterior de volta ao espaço ' + i + '.'); openSlots('load', true); }
      } else if (act === 'slot-cloud') {
        el.disabled = true; el.textContent = 'Trazendo…';
        T.Cloud.load(i, function (err) { toast(err ? err : 'Pronto! Toque em Jogar.'); openSlots('load', true); });
      }
    });
    delegate($('screen-create'), function (act, el) {
      var id = el.getAttribute('data-id'), i = parseInt(el.getAttribute('data-i') || '0', 10);
      if (act === 'civ') { cc.civ = id; } else if (act === 'cls') { cc.cls = id; } else if (act === 'skin') { cc.skin = i; } else if (act === 'cloth') { cc.cloth = i; }
      openCreate(chosenSlot);
    });
    click($('create-go'), function () {
      var name = $('c-name').value.replace(/^\s+|\s+$/g, '') || 'Viajante';
      G.newGame(chosenSlot, { name: name, civ: cc.civ, cls: cc.cls, skin: cc.skin, cloth: cc.cloth });
      enterPlay();
      toast('Converse com a Anciã Yara para começar.');
    });
    delegate($('modal'), modalAction);
    click($('modal-close'), closeModal);
    click($('ep-next'), epilogueNext);
    delegate($('dialog'), function (act, el) {
      var i = parseInt(el.getAttribute('data-i'), 10), b = dialogActions[i];
      closeDialog();
      if (b && b.fn) { b.fn(); }
    });
    delegate($('hotbar'), function (act, el) {
      var id = el.getAttribute('data-id'), it = D.ITEMS[id];
      if (it.tool) { toast(G.state.inv[id] > 0 ? it.name + ': equipado automaticamente ao usar.' : it.name + ': ainda não fabricado (Mochila → Fabricar).'); }
      else if (G.state.inv[id] > 0) { G.useItem(id); } else { toast('Você não tem ' + it.name.toLowerCase() + '.'); }
    });

    /* botoes de acao */
    press($('btn-act'), function () { G.input.interact = true; G.interact(); }, function () { G.input.interact = false; });
    press($('btn-atk'), function () { G.input.attack = true; G.attack(); }, function () { G.input.attack = false; });
    tap($('btn-run'), function () { runToggle = !runToggle; G.input.run = runToggle; T.setCls($('btn-run'), 'on', runToggle); });
    tap($('btn-build'), function () { if (G.build) { return; } openModal('build'); });
    tap($('btn-menu'), function () { openModal('inv'); });
    tap($('b-gear'), function () { openModal('settings'); });
    tap($('b-collapse'), function () { $('hud').classList.toggle('compact'); });
    tap($('bb-ok'), function () { G.confirmBuild(); hudDirty = true; });
    tap($('bb-rot'), function () { G.rotateBuild(); });
    tap($('bb-cancel'), function () { G.cancelBuild(); hudDirty = true; });

    /* icones */
    $('run-ico').src = D.icon('run'); $('atk-ico').src = D.icon('sword'); $('build-ico').src = D.icon('hammer');
    $('menu-ico').src = D.icon('bag'); $('act-ico').src = D.icon('hand');
    $('bb-rot-ico').src = D.icon('rotate'); $('bb-ok-ico').src = D.icon('check'); $('bb-cancel-ico').src = D.icon('cross');
    $('i-wood').innerHTML = D.iconImg('wood'); $('i-stone').innerHTML = D.iconImg('stone'); $('i-food').innerHTML = D.iconImg('meat');
    $('b-gear').style.backgroundImage = 'url(' + D.icon('gear') + ')';
    $('ver').textContent = T.VERSION;
  }

  /* ---------- redimensionamento ---------- */
  function resize() {
    cssW = window.innerWidth || document.documentElement.clientWidth;
    cssH = window.innerHeight || document.documentElement.clientHeight;
    var scale = S.q.scale * Math.min(T.caps.dpr, S.q.maxDpr) * S.scaleAdj;
    if (S.q.id === 'legacy') { scale = S.q.scale * S.scaleAdj; }
    R.resize(cssW, cssH, scale);
    var fs = clamp(Math.min(cssW / 60, cssH / 34), 10, 17);
    document.documentElement.style.fontSize = fs + 'px';
    document.body.style.fontSize = fs + 'px';
    var portrait = cssH > cssW;
    T.setCls($('rotate-hint'), 'hidden', !(portrait && screenName === 'play'));
  }

  /* ---------- laco principal ---------- */
  var lastT = 0, errShown = '', demoAngle = 0;
  function frame() {
    window.requestAnimationFrame(frame);
    var now = window.performance.now();
    var dt = (now - lastT) / 1000; lastT = now;
    if (dt > 0.25) { dt = 0.25; }
    if (dt <= 0) { return; }
    try {
      frameCount++;
      fpsAvg += (1 / dt - fpsAvg) * 0.05;
      if (G.state) {
        var paused = modalOpen || dialogOpen || battleOpen || epiOpen || screenName !== 'play';
        if (epiOpen) { G.cam.yaw += dt * 0.1; }
        if (!paused && G.running) { pollKeys(dt); G.update(Math.min(dt, 0.05)); }
        else if (screenName !== 'play') {
          /* camera de vitrine na tela inicial */
          demoAngle += dt * 0.08;
          G.state.time = (G.state.time + dt * 3) % 1440;
          G.cam.yaw = demoAngle; G.cam.pitch = 0.42; G.cam.dist = 13;
          G.cam.x = Wd.START.x + 8; G.cam.z = Wd.START.z + 6;
        }
        S.draw(now / 1000);
        miniT += dt;
        if (screenName === 'play' && (hudDirty || miniT > 0.18)) {
          updateHud(); hudDirty = false;
          if (miniT > 0.18) { drawMinimap(); miniT = 0; }
        }
      }
      if (settings.fps && frameCount % 15 === 0) { $('fps').textContent = Math.round(fpsAvg) + ' FPS · ' + R.W + 'x' + R.H + ' · ' + R.stats.faces + ' faces'; }
      /* resolucao dinamica */
      if (frameCount % 60 === 0 && now - lastScaleChange > 3000 && screenName !== 'title') {
        if (fpsAvg < 24 && S.scaleAdj > 0.5) { S.scaleAdj = Math.max(0.5, S.scaleAdj - 0.1); lastScaleChange = now; resize(); }
        else if (fpsAvg > 55 && S.scaleAdj < 1) { S.scaleAdj = Math.min(1, S.scaleAdj + 0.1); lastScaleChange = now; resize(); }
      }
    } catch (e) {
      var msg = (e && e.message ? e.message : String(e)) + (e && e.stack ? ' @ ' + String(e.stack).split('\n')[0] : '');
      if (msg !== errShown) { errShown = msg; T.showError(msg); }
    }
  }

  /* ---------- ligacao com o jogo ---------- */
  G.ui.toast = toast;
  G.ui.refresh = function () { hudDirty = true; };
  G.ui.dialog = function (npc) { npcDialog(npc); };
  G.ui.storage = function (s) { storageDialog(s); };
  G.ui.workshop = function () { openModal('craft'); };
  G.ui.village = function () { openModal('village'); };
  G.ui.died = function () { toast('Você desmaiou e foi socorrido pela comunidade. Cuidado ao se afastar!'); hudDirty = true; };
  G.ui.questDone = function (q) {
    if (T.Cloud) { T.Cloud.auto(true); }
    questDlgSeq++;
    var rw = q.reward;
    if (q.id === 'q_legado') { openEpilogue(); hudDirty = true; return; }
    openDialog('Missão concluída: ' + q.title, 'Você ganhou ' + rw.xp + ' de experiência e recompensas. ' + rw.text, [{ t: 'Continuar', fn: function () {} }]);
    hudDirty = true;
  };

  /* ---------- inicializacao ---------- */
  function boot() {
    loadSettings();
    R.init($('view'));
    S.setQuality(settings.quality); applySound(); G.fpv = settings.fpv; if (G.fpv) { G.cam.pitch = 0.05; }
    G.startDemo();
    bindButtons(); bindKeyboard(); bindJoystick(); bindCamera();
    window.addEventListener('resize', resize, false);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 250); }, false);
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, false);
    document.addEventListener('touchmove', function (e) {
      var t = e.target;
      while (t && t !== document.body) {
        if (t.id === 'modal-body' || t.id === 'tabs' || t.id === 'slots-list' || (t.className && String(t.className).indexOf('panel-big') >= 0) || t.tagName === 'TEXTAREA') { return; }
        t = t.parentNode;
      }
      if (e.cancelable) { e.preventDefault(); }
    }, nopass());
    var save = function () { if (G.running) { G.save(false); if (T.Cloud) { T.Cloud.leave(); } } };
    if (T.Cloud) {
      var lastCloud = '';
      T.Cloud.onchange = function () {
        var s = T.Cloud.status, el = $('cloud-state');
        if (el) { el.innerHTML = cloudState(); }
        if (s.state !== lastCloud && !modalOpen) {
          if (s.state === 'conflict') { toast('A nuvem tem outro jogo salvo. Veja em Ajustes → Nuvem.'); }
          else if (s.state === 'ok' && lastCloud !== 'ok') { toast('Progresso guardado na nuvem.'); }
        }
        if (s.state === 'ok' || s.state === 'conflict') { lastCloud = s.state === 'ok' ? 'ok' : 'conflict'; }
      };
      setInterval(function () { T.Cloud.auto(false); }, 10000);
      setTimeout(readCloudLink, 0);
    }
    window.addEventListener('pagehide', save, false);
    document.addEventListener('visibilitychange', function () { if (document.hidden) { save(); } else if (T.Cloud) { T.Cloud.recheck(); } }, false);
    T.setCls($('fps'), 'hidden', !settings.fps);
    resize();
    showScreen('title');
    $('loading').style.display = 'none';
    lastT = window.performance.now();
    window.requestAnimationFrame(frame);
    if (!T.store.ok) { toast('Atenção: este navegador não permite salvar localmente. Use Exportar backup.'); }
  }
  U.boot = boot;
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot, false); } else { boot(); }
})();
