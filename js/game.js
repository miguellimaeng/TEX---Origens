/* TEX ORIGINS - game.js
 * Logica do jogo: estado, sobrevivencia, coleta, fabricacao, construcao, missoes, combate, IA e salvamento.
 * Nao toca no DOM; a interface se comunica por G.ui (callbacks) e G.input.
 */
(function () {
  'use strict';
  var T = window.TEX, Wd = T.World, D = T.Data;
  var G = T.Game = {};
  var clamp = T.clamp;
  var SAVE_VERSION = 1;
  var SLOT_KEY = 'texorigins_slot_';
  var TERR = Wd.TERRAIN;

  G.state = null; G.world = null;
  G.npcs = []; G.animals = []; G.raiders = []; G.tribeStructs = []; G.floaters = []; G.pois = [];
  G.act = null; G.build = null; G.target = null; G.fade = null;
  G.running = false;
  G.cam = { yaw: 0.5, pitch: 0.62, dist: 9.5, x: 0, z: 0 };
  G.input = { ix: 0, iy: 0, run: false, interact: false, attack: false };
  G.pAnim = { phase: 0, mv: 0 };
  G.hurt = 0; G.bonk = 0;
  G.ui = { toast: function () {}, dialog: function () {}, refresh: function () {}, questDone: function () {}, died: function () {} };
  var autosaveT = 0, questT = 0;

  /* ------------------------------------------------------------------ estado */
  function defaultInv() {
    var inv = {}, k;
    for (k in D.ITEMS) { if (D.ITEMS.hasOwnProperty(k)) { inv[k] = 0; } }
    return inv;
  }
  function newMap(civId) {
    var home = D.HOME[civId] || 'SP', ex = {};
    ex[home] = true;
    return { home: home, explored: ex, allied: {}, owned: {} };
  }
  function newState(slot, o) {
    var cls = null, i;
    for (i = 0; i < D.CLASSES.length; i++) { if (D.CLASSES[i].id === o.cls) { cls = D.CLASSES[i]; } }
    cls = cls || D.CLASSES[0];
    var attrs = {}, k;
    for (k in cls.attrs) { if (cls.attrs.hasOwnProperty(k)) { attrs[k] = cls.attrs[k]; } }
    var civ = null;
    for (i = 0; i < D.CIVS.length; i++) { if (D.CIVS[i].id === o.civ) { civ = D.CIVS[i]; } }
    civ = civ || D.CIVS[0];
    if (civ.id === 'guarani') { attrs.sobrevivencia++; }
    if (civ.id === 'tupinamba') { attrs.construcao++; }
    if (civ.id === 'pataxo') { attrs.carisma++; }
    if (civ.id === 'munduruku') { attrs.resistencia++; }
    var maxhp = 80 + attrs.resistencia * 4;
    return {
      v: SAVE_VERSION, slot: slot, name: (o.name || 'Viajante').substring(0, 18), civ: civ.id, cls: cls.id,
      skin: o.skin | 0, cloth: o.cloth | 0, seed: 1337 + ((Math.random() * 9999) | 0),
      created: Date.now(), savedAt: Date.now(), playtime: 0,
      player: { x: Wd.START.x, z: Wd.START.z, yaw: 0.8, hp: maxhp, maxhp: maxhp, food: 80, water: 80, energy: 100, xp: 0, level: 1, rep: 0, prestige: 0, sp: 0 }, skills: {},
      attrs: attrs, inv: defaultInv(),
      time: 7 * 60, day: 1,
      stats: { wood: 0, stone: 0, tools: 0, food: 0, river: 0, site: 0, house: 0, fire: 0, rest: 0, kills: 0, steps: 0, workshop: 0, tools2: 0, farmbuilt: 0, planted: 0, harvest: 0, fish: 0, storage: 0, stored: 0, camp: 0, warriors: 0, raid: 0, raiders: 0, visit: 0, gifts: 0, sold: 0, houses: 0, alliance: 0, hall: 0, techs: 0, pop: 0, monument: 0, met: 0, choice: 0, resolved: 0, conquered: 0, pois: 0, dog: 0 },
      quest: { id: 'q_abrigo', done: false },
      res: {}, structs: [], flags: {}, nextStructId: 1, workers: [], nextWorkerId: 1, warriors: [], nextWarriorId: 1, raid: { state: 'idle', t: 0, left: 0 }, tribes: {}, techs: {}, war: { state: 'idle', left: 0 },
      map: newMap(civ.id), pois: {}, dog: { has: false }, army: { lanc: 0, arq: 0, clav: 0 }, dynasty: { heirs: 0, events: 0, won: false, spouse: '', careDay: -1, successions: 0 }
    };
  }

  G.slotInfo = function (slot) {
    var raw = T.store.get(SLOT_KEY + slot);
    if (!raw) { return null; }
    try {
      var s = JSON.parse(raw);
      return { slot: slot, name: s.name, level: s.player.level, day: s.day, civ: s.civ, cls: s.cls, savedAt: s.savedAt, playtime: s.playtime || 0, created: s.created };
    } catch (e) { return { slot: slot, name: '(salvamento danificado)', broken: true }; }
  };

  G.save = function (manual) {
    var st = G.state;
    if (!st || !G.running) { return false; }
    st.savedAt = Date.now();
    var json;
    try { json = JSON.stringify(st); } catch (e) { T.showError('Falha ao serializar: ' + e.message); return false; }
    var prev = T.store.get(SLOT_KEY + st.slot);
    if (prev) { T.store.set(SLOT_KEY + st.slot + '_bak', prev); }
    var ok = T.store.set(SLOT_KEY + st.slot, json);
    if (manual) { G.ui.toast(ok ? 'Progresso salvo.' : 'Não foi possível gravar no armazenamento do navegador. Use Exportar backup.'); }
    return ok;
  };
  /* antes de trocar o jogo de um espaco, guarda o que estava nele para poder desfazer */
  function keepBefore(slot) { var cur = T.store.get(SLOT_KEY + slot); if (cur) { T.store.set(SLOT_KEY + slot + '_antes', cur); } }
  G.hasUndo = function (slot) { return !!T.store.get(SLOT_KEY + slot + '_antes'); };
  G.undoSlot = function (slot) {
    var old = T.store.get(SLOT_KEY + slot + '_antes'), cur = T.store.get(SLOT_KEY + slot);
    if (!old) { return false; }
    T.store.set(SLOT_KEY + slot, old);
    if (cur) { T.store.set(SLOT_KEY + slot + '_antes', cur); } else { T.store.del(SLOT_KEY + slot + '_antes'); }
    return true;
  };
  G.exportSave = function () { return G.state ? JSON.stringify(G.state) : ''; };
  G.importSave = function (text, slot) {
    var s;
    try { s = JSON.parse(text); } catch (e) { return 'Arquivo inválido (não é um backup do TEX Origins).'; }
    if (!s || !s.player || !s.inv || s.v === undefined) { return 'Backup incompleto ou de outro jogo.'; }
    if (s.v > SAVE_VERSION) { return 'Backup de uma versão mais nova do jogo.'; }
    s.slot = slot;
    keepBefore(slot);
    if (!T.store.set(SLOT_KEY + slot, JSON.stringify(s))) { return 'Sem espaço para gravar neste aparelho.'; }
    return '';
  };
  G.deleteSlot = function (slot) { T.store.del(SLOT_KEY + slot); T.store.del(SLOT_KEY + slot + '_bak'); };

  function migrate(s) {
    /* versionamento do formato de salvamento: futuras migracoes entram aqui */
    if (!s.flags) { s.flags = {}; }
    if (!s.nextStructId) { s.nextStructId = (s.structs ? s.structs.length : 0) + 1; }
    if (!s.res) { s.res = {}; }
    /* itens/estatisticas novos em saves antigos entram zerados (evita undefined < n) */
    var di = defaultInv(), k;
    if (!s.inv) { s.inv = {}; }
    for (k in di) { if (di.hasOwnProperty(k) && typeof s.inv[k] !== 'number') { s.inv[k] = 0; } }
    var ds = { workshop: 0, tools2: 0, farmbuilt: 0, planted: 0, harvest: 0, fish: 0, storage: 0, stored: 0, camp: 0, warriors: 0, raid: 0, raiders: 0, visit: 0, gifts: 0, sold: 0, houses: 0, alliance: 0, hall: 0, techs: 0, pop: 0, monument: 0, met: 0, choice: 0, resolved: 0 };
    if (!s.stats) { s.stats = {}; }
    for (k in ds) { if (ds.hasOwnProperty(k) && typeof s.stats[k] !== 'number') { s.stats[k] = 0; } }
    if (!s.skills) { s.skills = {}; }
    if (!s.workers) { s.workers = []; }
    if (!s.nextWorkerId) { s.nextWorkerId = s.workers.length + 1; }
    if (!s.warriors) { s.warriors = []; }
    if (!s.nextWarriorId) { s.nextWarriorId = s.warriors.length + 1; }
    if (!s.raid) { s.raid = { state: 'idle', t: 0, left: 0 }; }
    if (!s.tribes) { s.tribes = {}; }
    if (!s.techs) { s.techs = {}; }
    if (!s.war) { s.war = { state: 'idle', left: 0 }; }
    if (!s.map) { s.map = newMap(s.civ); }
    if (!s.map.owned) { s.map.owned = {}; }
    if (!s.pois) { s.pois = {}; }
    if (!s.dog) { s.dog = { has: false }; }
    if (typeof s.stats.dog !== 'number') { s.stats.dog = 0; }
    if (typeof s.stats.pois !== 'number') { s.stats.pois = 0; }
    if (!s.dynasty) { s.dynasty = { heirs: 0, events: 0, won: false, spouse: '', careDay: -1, successions: 0 }; }
    if (typeof s.dynasty.careDay !== 'number') { s.dynasty.careDay = -1; }
    if (typeof s.dynasty.successions !== 'number') { s.dynasty.successions = 0; }
    if (typeof s.dynasty.spouse !== 'string') { s.dynasty.spouse = ''; }
    if (!s.army) { s.army = { lanc: 0, arq: 0, clav: 0 }; }
    if (typeof s.stats.conquered !== 'number') { s.stats.conquered = 0; }
    if (typeof s.player.sp !== 'number') {
      var spent = 0, sk;
      for (sk in s.skills) { if (s.skills.hasOwnProperty(sk)) { spent += s.skills[sk]; } }
      s.player.sp = Math.max(0, s.player.level - 1 - spent);
    }
    s.v = SAVE_VERSION;
    return s;
  }

  G.newGame = function (slot, o) { keepBefore(slot); start(newState(slot, o), true); if (T.Cloud) { T.Cloud.freshGame(); } };
  /* mundo de vitrine para a tela inicial (nao salva nada) */
  G.startDemo = function () {
    var st = newState(0, { name: 'Vitrine', civ: 'guarani', cls: 'explorador', skin: 1, cloth: 0 });
    st.seed = 1337; st.time = 8 * 60;
    G.state = st; G.world = Wd.generate(1337); G.running = false; G.demo = true;
    G.act = null; G.build = null; G.target = null; G.floaters = [];
    spawnNpcs(); spawnAnimals(); G.raiders = [];
  };
  G.loadGame = function (slot) {
    var raw = T.store.get(SLOT_KEY + slot), s = null;
    try { s = raw ? JSON.parse(raw) : null; } catch (e) { s = null; }
    if (!s) {
      var bak = T.store.get(SLOT_KEY + slot + '_bak');
      try { s = bak ? JSON.parse(bak) : null; } catch (e2) { s = null; }
      if (s) { G.ui.toast('Salvamento principal danificado: backup anterior recuperado.'); }
    }
    if (!s) { return false; }
    start(migrate(s), false);
    return true;
  };

  function start(st, fresh) {
    G.state = st;
    G.world = Wd.generate(st.seed);
    var i;
    for (i = 0; i < G.world.res.length; i++) {
      var r = G.world.res[i], sv = st.res[r.id];
      if (sv) { r.dead = true; r.t = sv.t; }
    }
    G.act = null; G.build = null; G.target = null; G.fade = null; G.floaters = [];
    G.input.ix = 0; G.input.iy = 0;
    G.cam.yaw = 0.5; G.cam.pitch = G.fpv ? 0.05 : 0.62; G.cam.dist = 9.5;
    G.cam.x = st.player.x; G.cam.z = st.player.z;
    spawnNpcs(); spawnAnimals(); spawnRaiders();
    G.running = true;
    autosaveT = 0; questT = 0;
    if (fresh) { G.save(false); }
    G.ui.refresh();
  }

  /* ------------------------------------------------------------------ NPCs e animais */
  function spawnNpcs() {
    G.npcs = [
      { id: 'yara', name: 'Anciã Yara', role: 'Anciã da comunidade', x: -2.5, z: 0.5, hx: -2.5, hz: 0.5, pal: { skin: [150, 104, 72], cloth: [150, 70, 60], hair: [200, 200, 205] }, st: 'idle', t: 2, yaw: 2, phase: 0, mv: 0, act: 0 },
      { id: 'jaci', name: 'Jaci', role: 'Pescadora', x: 8, z: 8, hx: 8, hz: 8, pal: { skin: [160, 112, 76], cloth: [52, 120, 150], hair: [26, 18, 14] }, st: 'idle', t: 1, yaw: 4, phase: 0, mv: 0, act: 0 },
      { id: 'kaua', name: 'Kauã', role: 'Caçador', x: -12, z: 7, hx: -12, hz: 7, pal: { skin: [140, 96, 64], cloth: [60, 120, 70], hair: [20, 14, 10] }, st: 'idle', t: 3, yaw: 1, phase: 0, mv: 0, act: 0 }
    ];
    spawnWorkers(); spawnWarriors(); spawnTribes(); spawnStrangers(); spawnPois(); spawnRingTribes(); spawnDog(); G.spawnSpouse(); spawnFleet(); spawnGuests();
  }
  function workerPal(i) {
    var sk = D.SKIN_TONES[i % D.SKIN_TONES.length], cl = D.CLOTH_COLORS[(i * 2 + 1) % D.CLOTH_COLORS.length];
    return { skin: sk, cloth: cl, hair: [26, 18, 14] };
  }
  /* recria no mundo os trabalhadores salvos (posicao nao e salva: reaparecem no deposito) */
  function spawnWorkers() {
    var st = G.state, i;
    if (!st || !st.workers) { return; }
    for (i = 0; i < st.workers.length; i++) { G.npcs.push(makeWorker(st.workers[i])); }
  }
  function makeWorker(w) {
    var sto = nearestStorage(G.state.player.x, G.state.player.z), bx = sto ? sto.x : Wd.START.x, bz = sto ? sto.z : Wd.START.z;
    return { id: 'w' + w.id, wid: w.id, worker: true, task: w.task, name: w.name, role: 'Trabalhador', x: bx + 1.5, z: bz + 1.5, hx: bx, hz: bz, pal: workerPal(w.id),
      st: 'idle', t: 1, yaw: 0, phase: 0, mv: 0, act: 0, job: null, carry: null };
  }
  function randomSpot(minFromStart, nearRiver, region) {
    for (var i = 0; i < 80; i++) {
      var x, z;
      if (region) {
        x = region.xmin + Math.random() * (region.xmax - region.xmin); z = (Math.random() * 2 - 1) * (Wd.HS - 6);
      } else if (nearRiver) {
        z = (Math.random() * 2 - 1) * (Wd.HS - 6);
        var side = Math.random() < 0.5 ? -1 : 1;
        x = Wd.riverX(z) + side * (Wd.riverHalf(z) + 1.5 + Math.random() * 5);
      } else {
        x = (Math.random() * 2 - 1) * (Wd.HS - 6); z = (Math.random() * 2 - 1) * (Wd.HS - 6);
      }
      if (Math.abs(x) > Wd.HS - 5 || Math.abs(z) > Wd.HS - 5) { continue; }
      if (Wd.terrainAt(x, z) === TERR.WATER) { continue; }
      var dx = x - Wd.START.x, dz = z - Wd.START.z;
      if (dx * dx + dz * dz < minFromStart * minFromStart) { continue; }
      return { x: x, z: z };
    }
    return { x: 20, z: 30 };
  }
  function makeAnimal(kind, region) {
    var p = region ? randomSpot(30, false, region) : (kind === 'jaguar' ? randomSpot(38, false) : randomSpot(14, true));
    var cap = kind === 'capybara';
    var big = kind === 'tapir', ema = kind === 'ema';
    if (big) { kind = 'capybara'; cap = true; }
    if (ema) { kind = 'capybara'; cap = true; }
    return { kind: kind, big: big, ema: ema, region: region || null, x: p.x, z: p.z, yaw: Math.random() * 6.28, hp: big ? 70 : (ema ? 14 : (cap ? 18 : 48)), maxhp: big ? 70 : (ema ? 14 : (cap ? 18 : 48)), st: 'idle', t: Math.random() * 3, tx: p.x, tz: p.z, phase: 0, mv: 0, atk: 0, flash: 0, dead: false, respawn: 0, hostile: !cap, drop: big ? 6 : (ema ? 3 : (cap ? 2 : 3)), xp: big ? 60 : (ema ? 20 : (cap ? 12 : 40)) };
  }
  function spawnAnimals() {
    G.animals = [];
    var i;
    for (i = 0; i < 10; i++) { G.animals.push(makeAnimal('capybara')); }
    for (i = 0; i < 4; i++) { G.animals.push(makeAnimal('jaguar')); }
    for (i = 0; i < 4; i++) { G.animals.push(makeAnimal('tapir')); }
    /* fauna dos biomas do anel (v0.27) */
    for (i = 0; i < D.BIOME.emas; i++) { G.animals.push(makeAnimal('ema', D.BIOME.cerrado)); }
    for (i = 0; i < D.BIOME.capsVarzea; i++) { G.animals.push(makeAnimal('capybara', D.BIOME.varzea)); }
    for (i = 0; i < D.BIOME.tapirsVarzea; i++) { G.animals.push(makeAnimal('tapir', D.BIOME.varzea)); }
    spawnPoiGuards();
  }

  /* ------------------------------------------------------------------ utilidades */
  G.res = function (id) { return G.world.res[id]; };
  function hasTool(t) { return G.state.inv[t] > 0; }
  function floater(x, y, z, text, color) {
    G.floaters.push({ x: x, y: y, z: z, text: text, t: 0, c: color || '#fff' });
    if (G.floaters.length > 14) { G.floaters.shift(); }
  }
  G.floater = floater;
  function addItem(id, n, silent) {
    var st = G.state;
    st.inv[id] = (st.inv[id] || 0) + n;
    if (!silent && G.sound) { G.sound('pickup'); }
    if (!silent) { floater(st.player.x, 2.4, st.player.z, '+' + n + ' ' + D.ITEMS[id].name, '#ffe9a8'); }
    G.ui.refresh();
  }
  G.addXp = function (n) {
    var p = G.state.player;
    p.xp += n;
    var lv = false;
    while (p.xp >= D.xpNeeded(p.level)) {
      p.xp -= D.xpNeeded(p.level); p.level++; p.maxhp += 4; p.hp = Math.min(p.maxhp, p.hp + 20); p.sp = (p.sp || 0) + 1; lv = true;
    }
    if (lv) { G.ui.toast('Nível ' + p.level + '! Você ganhou 1 ponto de habilidade (Mochila → Habilidades).'); floater(p.x, 2.8, p.z, 'NÍVEL ' + p.level, '#ffd54a'); }
    G.ui.refresh();
  };
  /* nivel (0-3) de uma habilidade */
  function sk(id) { return (G.state.skills && G.state.skills[id]) || 0; }
  G.skill = sk;
  G.learnSkill = function (id) {
    var st = G.state, p = st.player, def = null, i;
    for (i = 0; i < D.SKILLS.length; i++) { if (D.SKILLS[i].id === id) { def = D.SKILLS[i]; } }
    if (!def) { return false; }
    if (!(p.sp > 0)) { G.ui.toast('Sem pontos de habilidade. Suba de nível para ganhar mais.'); return false; }
    if (sk(id) >= D.SKILL_MAX) { G.ui.toast(def.name + ' já está no nível máximo.'); return false; }
    st.skills[id] = sk(id) + 1; p.sp--;
    if (id === 'resistente') { p.maxhp += 8; p.hp += 8; }
    G.ui.toast(def.name + ' nível ' + st.skills[id] + '!');
    G.save(false); G.ui.refresh();
    return true;
  };
  function forward(yaw) { return { x: Math.sin(yaw), z: Math.cos(yaw) }; }

  /* colisao: empurra o circulo (x,z,r) para fora dos obstaculos */
  function pushOut(x, z, r, out) {
    var it, i, o;
    for (it = 0; it < 2; it++) {
      var list = G.world.resGrid.query(x, z, r + 3);
      for (i = 0; i < list.length; i++) {
        o = list[i];
        if (o.dead) { continue; }
        var dx = x - o.x, dz = z - o.z, rr = o.r + r, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) {
          var d = Math.sqrt(d2) || 0.001;
          x = o.x + dx / d * rr; z = o.z + dz / d * rr;
        }
      }
      var ss = G.state.structs;
      for (i = 0; i < ss.length; i++) {
        var s = ss[i], sr = (D.COLL[s.type] || 0) + r;
        if (sr <= r) { continue; }
        var sx = x - s.x, sz = z - s.z, sd2 = sx * sx + sz * sz;
        if (sd2 < sr * sr) { var sd = Math.sqrt(sd2) || 0.001; x = s.x + sx / sd * sr; z = s.z + sz / sd * sr; }
      }
    }
    var th = G.tribeStructs;
    for (i = 0; i < th.length; i++) {
      var hs = th[i], hr = (D.COLL[hs.type] || 0) + r;
      if (hr <= r) { continue; }
      var hx2 = x - hs.x, hz2 = z - hs.z, hd2 = hx2 * hx2 + hz2 * hz2;
      if (hd2 < hr * hr) { var hd = Math.sqrt(hd2) || 0.001; x = hs.x + hx2 / hd * hr; z = hs.z + hz2 / hd * hr; }
    }
    var lim = Wd.HS - 1.2;
    out.x = clamp(x, -lim, lim); out.z = clamp(z, -lim, lim);
  }
  var tmp = { x: 0, z: 0 };

  /* ------------------------------------------------------------------ hora/ambiente */
  G.sunLevel = function () {
    var tm = G.state.time / 1440;
    return Math.sin((tm - 0.25) * Math.PI * 2);
  };
  G.isNight = function () { return G.sunLevel() < -0.05; };
  G.clockText = function () {
    var m = Math.floor(G.state.time), h = Math.floor(m / 60) % 24, mm = m % 60;
    return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
  };

  /* ------------------------------------------------------------------ missoes */
  G.currentQuest = function () {
    var id = G.state.quest.id;
    for (var i = 0; i < D.QUESTS.length; i++) { if (D.QUESTS[i].id === id) { return D.QUESTS[i]; } }
    return null;
  };
  G.questProgress = function () {
    var q = G.currentQuest(), st = G.state, out = { quest: q, objs: [], all: true };
    if (!q) { return out; }
    for (var i = 0; i < q.objectives.length; i++) {
      var o = q.objectives[i], cur = Math.min(o.target, st.stats[o.key] || 0);
      var done = cur >= o.target;
      if (!done) { out.all = false; }
      out.objs.push({ t: o.t, cur: cur, target: o.target, done: done });
    }
    return out;
  };
  function checkQuest() {
    var st = G.state;
    st.stats.tools = (hasTool('axe') ? 1 : 0) + (hasTool('pick') ? 1 : 0);
    st.stats.tools2 = (hasTool('rod') ? 1 : 0) + (hasTool('hoe') ? 1 : 0);
    st.stats.warriors = st.warriors.length;
    var hn = 0, hi, anyAlly = 0, tk;
    for (hi = 0; hi < st.structs.length; hi++) { if (st.structs[hi].type === 'house' && st.structs[hi].prog >= 1) { hn++; } }
    st.stats.houses = hn;
    for (tk in st.tribes) { if (st.tribes.hasOwnProperty(tk) && st.tribes[tk].ally) { anyAlly = 1; } }
    st.stats.alliance = anyAlly;
    st.stats.techs = G.techCount();
    st.stats.pop = st.workers.length + st.warriors.length;
    var tw = 0;
    for (hi = 0; hi < st.structs.length; hi++) { if (st.structs[hi].type === 'tower') { tw++; } }
    st.stats.towers = tw;
    st.stats.expl = Math.max(0, G.mapCount('explored') - 1);
    st.stats.lands = st.stats.gland = G.goalValue('land');
    st.stats.gprest = G.goalValue('prest'); st.stats.gheirs = st.dynasty.heirs;
    st.stats.heir1 = st.dynasty.heirs; st.stats.wed = st.dynasty.spouse ? 1 : 0;
    if (!st.stats.river && Wd.riverDist(st.player.x, st.player.z) < 5) {
      st.stats.river = 1; G.ui.toast('Você chegou ao rio. A água é vida.'); G.addXp(10); G.ui.refresh();
    }
    var qp = G.questProgress();
    if (qp.quest && qp.all && !st.quest.done) {
      st.quest.done = true;
      var rw = qp.quest.reward, k;
      G.addXp(rw.xp);
      for (k in rw.items) { if (rw.items.hasOwnProperty(k)) { addItem(k, rw.items[k], true); } }
      G.ui.questDone(qp.quest);
      G.save(false);
    }
  }

  /* ------------------------------------------------------------------ acoes */
  G.craft = function (id) {
    var rec = null, i, st = G.state;
    for (i = 0; i < D.RECIPES.length; i++) { if (D.RECIPES[i].id === id) { rec = D.RECIPES[i]; } }
    if (!rec) { return false; }
    if (st.inv[id] > 0) { G.ui.toast('Você já possui ' + D.ITEMS[id].name + '.'); return false; }
    if (rec.needs && !G.nearStruct(rec.needs, 7)) { G.ui.toast('Fique perto de uma oficina pronta para fabricar isto.'); return false; }
    for (var k in rec.cost) { if (rec.cost.hasOwnProperty(k) && st.inv[k] < rec.cost[k]) { G.ui.toast('Faltam materiais para fabricar.'); return false; } }
    for (k in rec.cost) { if (rec.cost.hasOwnProperty(k)) { st.inv[k] -= rec.cost[k]; } }
    st.inv[id] = 1;
    G.ui.toast(D.ITEMS[id].name + ' fabricado!');
    floater(st.player.x, 2.4, st.player.z, D.ITEMS[id].name, '#ffe9a8');
    G.addXp(12);
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  /* estrutura pronta do tipo dado dentro do alcance (ou null) */
  G.nearStruct = function (type, dist) {
    var st = G.state, p = st.player, i, best = null, bd = dist * dist;
    for (i = 0; i < st.structs.length; i++) {
      var s = st.structs[i];
      if (s.type !== type || (s.prog !== undefined && s.prog < 1)) { continue; }
      var d = (s.x - p.x) * (s.x - p.x) + (s.z - p.z) * (s.z - p.z);
      if (d <= bd) { bd = d; best = s; }
    }
    return best;
  };
  /* construcoes avancadas ficam liberadas ao concluir o Capitulo I */
  G.buildUnlocked = function (def) {
    var q = G.state.quest;
    return !def.gate || q.done || q.id !== 'q_abrigo';
  };
  /* Capitulo II: aceito conversando com Yara depois de concluir o I */
  G.startQuest2 = function () {
    var st = G.state;
    if (st.quest.id === 'q_colheita') { return false; }
    st.quest = { id: 'q_colheita', done: false };
    addItem('seed', 3, true);
    G.ui.toast('Missão iniciada: A primeira colheita. Yara lhe deu 3 sementes.');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  /* Capitulo III: aceito conversando com Yara depois de concluir o II */
  G.startQuest3 = function () {
    var st = G.state;
    if (st.quest.id === 'q_guerreiros') { return false; }
    st.quest = { id: 'q_guerreiros', done: false };
    G.ui.toast('Missão iniciada: A defesa da aldeia. Construa um campo de treino.');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  /* ---- capitulos VII a X: abertos por Yara, na ordem ---- */
  G.nextChapter = function () {
    var i, q = G.state.quest;
    if (!q.done) { return null; }
    for (i = 0; i < D.QUESTS.length - 1; i++) { if (D.QUESTS[i].id === q.id) { return D.QUESTS[i + 1]; } }
    return null;
  };
  G.startChapter = function (id) {
    var st = G.state, nx = G.nextChapter();
    if (!nx || nx.id !== id || !nx.intro) { return false; }
    st.quest = { id: id, done: false };
    if (id === 'q_retorno') { st.siege = { state: 'idle', wave: 0, left: 0, t: 0, boss: false }; spawnFleet(); }
    G.ui.toast(nx.start);
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  /* VII: Kaua conta o que viu, depois das expedicoes */
  G.hearRumor = function () {
    var st = G.state;
    if (st.quest.id !== 'q_caminhos' || st.stats.rumor || (st.stats.expl || 0) < 4) { return false; }
    st.stats.rumor = 1; G.addXp(40); checkQuest(); G.ui.refresh(); G.save(false); return true;
  };
  /* VIII: o que ensinar ao herdeiro (efeito permanente) */
  G.teachHeir = function (id) {
    var st = G.state;
    if (st.quest.id !== 'q_herdeiros' || st.flags.teach || st.dynasty.heirs < 1) { return false; }
    st.flags.teach = id; st.stats.teach = 1;
    if (id === 'palavra') { st.player.prestige += 10; st.player.rep += 5; }
    G.addXp(60); G.ui.toast('Seu herdeiro guardará este ensinamento.');
    checkQuest(); G.ui.refresh(); G.save(false); return true;
  };
  /* IX: destino do comandante vencido */
  G.chooseFate = function (id) {
    var st = G.state;
    if (st.quest.id !== 'q_retorno' || st.flags.fate || !st.siege || st.siege.state !== 'done') { return false; }
    st.flags.fate = id; st.stats.fate = 1;
    if (id === 'poupar') { st.player.rep += 10; } else { st.player.prestige += 10; }
    checkQuest(); G.ui.refresh(); G.save(false); return true;
  };
  /* X: grande conselho e final */
  G.councilWhy = function () {
    var i, g;
    if (G.state.quest.id !== 'q_legado') { return 'Ainda não é a hora do grande conselho.'; }
    for (i = 0; i < D.GOALS.length; i++) { g = D.GOALS[i]; if (G.goalValue(g.id) < g.need) { return 'Ainda falta: ' + g.t + ' (' + G.goalValue(g.id) + '/' + g.need + ').'; } }
    return '';
  };
  G.chooseEnding = function (id) {
    var st = G.state, why = G.councilWhy();
    if (why) { G.ui.toast(why); return false; }
    if (st.flags.ending) { return false; }
    st.flags.ending = id; st.flags.endDay = st.day; st.stats.council = 1; st.dynasty.won = true;
    checkQuest(); G.ui.refresh(); G.save(false); return true;
  };
  /* deposito: guarda tudo exceto ferramentas / retira tudo */
  G.storeAll = function (s) {
    var st = G.state, k, n = 0;
    if (!s.inv) { s.inv = {}; }
    for (k in D.ITEMS) {
      if (D.ITEMS.hasOwnProperty(k) && !D.ITEMS[k].tool && st.inv[k] > 0) { s.inv[k] = (s.inv[k] || 0) + st.inv[k]; n += st.inv[k]; st.inv[k] = 0; }
    }
    if (n > 0) { st.stats.stored = 1; G.addXp(5); checkQuest(); G.save(false); }
    G.ui.refresh();
    return n;
  };
  G.takeAll = function (s) {
    var st = G.state, k, n = 0;
    if (!s.inv) { return 0; }
    for (k in s.inv) { if (s.inv.hasOwnProperty(k) && s.inv[k] > 0) { st.inv[k] = (st.inv[k] || 0) + s.inv[k]; n += s.inv[k]; s.inv[k] = 0; } }
    if (n > 0) { G.save(false); }
    G.ui.refresh();
    return n;
  };
  G.canAfford = function (cost) {
    for (var k in cost) { if (cost.hasOwnProperty(k) && !(G.state.inv[k] >= cost[k])) { return false; } }
    return true;
  };

  G.useItem = function (id) {
    var st = G.state, it = D.ITEMS[id], p = st.player;
    if (!it || !(st.inv[id] > 0) || it.tool) { return false; }
    if (it.food === undefined) { return false; }
    st.inv[id]--;
    p.food = Math.min(100, p.food + it.food);
    if (it.water) { p.water = Math.min(100, p.water + it.water); }
    if (it.hp) { p.hp = Math.min(p.maxhp, p.hp + it.hp); }
    floater(p.x, 2.4, p.z, '+' + it.food + ' fome', '#9be37a');
    G.ui.refresh();
    return true;
  };

  function startAct(type, dur, target) {
    G.act = { type: type, dur: dur, t: 0, hit: false, target: target };
  }

  function faceTo(x, z) {
    var p = G.state.player;
    p.yaw = Math.atan2(x - p.x, z - p.z);
  }

  /* repeat = true quando o botao/tecla esta sendo SEGURADO: so repete trabalho, nunca abre conversa */
  G.interact = function (repeat) {
    if (!G.running || G.act || G.build || G.fade) { return; }
    var tg = G.target;
    if (!tg) { return; }
    if (repeat && tg.kind === 'npc') { return; }
    var st = G.state;
    switch (tg.kind) {
      case 'res':
        faceTo(tg.ref.x, tg.ref.z);
        startAct(tg.ref.type === 'rock' ? 'mine' : (tg.ref.type === 'bush' ? 'pick' : 'chop'), tg.ref.type === 'bush' ? 0.7 : 0.8, tg.ref);
        break;
      case 'water':
        if (tg.fish) { faceTo(st.player.x + Math.sin(st.player.yaw) * 2, st.player.z + Math.cos(st.player.yaw) * 2); startAct('fish', 2.2, null); }
        else { startAct('drink', 1.3, null); }
        break;
      case 'poi':
        G.lootPoi(tg.ref);
        break;
      case 'dog':
        G.adoptDog();
        break;
      case 'npc':
        faceTo(tg.ref.x, tg.ref.z);
        tg.ref.yaw = Math.atan2(st.player.x - tg.ref.x, st.player.z - tg.ref.z);
        G.ui.dialog(tg.ref); break;
      case 'struct':
        faceTo(tg.ref.x, tg.ref.z);
        if (tg.ref.type === 'house') {
          if (tg.ref.prog < 1) { startAct('build', 0.9, tg.ref); }
          else { G.rest(); }
        } else if (tg.ref.type === 'fire') {
          if (!tg.ref.lit) { startAct('light', 1.0, tg.ref); }
          else { startAct('cook', 1.1, tg.ref); }
        } else if (tg.ref.type === 'farm') {
          if (tg.ref.stage === 0) {
            if (!(st.inv.seed > 0)) { G.ui.toast('Você precisa de sementes. Colha frutas nos arbustos: às vezes vêm sementes.'); return; }
            startAct('plant', 1.0, tg.ref);
          } else if (tg.ref.stage === 2) { startAct('harvest', 1.1, tg.ref); }
        } else if (tg.ref.type === 'storage') {
          if (!repeat) { G.ui.storage(tg.ref); }
        } else if (tg.ref.type === 'workshop') {
          if (!repeat) { G.ui.workshop(); }
        } else if (tg.ref.type === 'camp' || tg.ref.type === 'hall') {
          if (!repeat) { G.ui.village(); }
        }
        break;
    }
  };

  function weaponDamage() {
    var st = G.state, base = 4;
    if (hasTool('spear')) { base = 11; } else if (hasTool('axe')) { base = 7; }
    return base + st.attrs.forca * 0.7 + 2 * sk('cacador') + (G.hasTech('armas') ? 3 : 0);
  }
  G.attack = function () {
    if (!G.running || G.act || G.build || G.fade) { return; }
    startAct('attack', 0.5, null);
    if (G.sound) { G.sound('attack'); }
  };
  G.equipped = function () {
    var a = G.act;
    if (a) {
      if (a.type === 'chop' && hasTool('axe')) { return 'axe'; }
      if (a.type === 'mine' && hasTool('pick')) { return 'pick'; }
      if (a.type === 'attack') { return hasTool('spear') ? 'spear' : (hasTool('axe') ? 'axe' : null); }
      if (a.type === 'build') { return 'hammer'; }
      if (a.type === 'fish') { return hasTool('rod') ? 'rod' : null; }
      if (a.type === 'plant' || a.type === 'harvest') { return hasTool('hoe') ? 'hoe' : null; }
    }
    return hasTool('spear') ? 'spear' : null;
  };

  function applyHit() {
    var a = G.act, st = G.state, p = st.player, r = a.target, i;
    if ((a.type === 'chop' || a.type === 'mine') && G.sound) { G.sound(a.type); }
    if (a.type === 'chop') {
      if (r.dead) { return; }
      var dmg = (hasTool('axe') ? 1 : 0.5) * (1 + 0.25 * sk('lenhador'));
      r.hp -= dmg; r.shake = 0.35;
      p.energy = Math.max(0, p.energy - 1.5);
      if (r.hp <= 0.01) {
        r.dead = true; r.t = 160 + Math.random() * 60; st.res[r.id] = { t: r.t };
        var n = hasTool('axe') ? r.yield : Math.max(1, Math.round(r.yield * 0.5));
        if (st.attrs.forca >= 6) { n++; }
        addItem('wood', n); st.stats.wood += n; G.addXp(5 + n);
        G.ui.toast('Árvore derrubada: +' + n + ' madeira.');
        checkQuest();
      } else { floater(r.x, 2.2, r.z, hasTool('axe') ? 'toc!' : 'toc', '#ddd'); G.addXp(1); }
    } else if (a.type === 'mine') {
      if (r.dead) { return; }
      var d2 = (hasTool('pick') ? 1 : 0.5) * (1 + 0.25 * sk('minerador'));
      r.hp -= d2; r.shake = 0.35;
      p.energy = Math.max(0, p.energy - 1.5);
      if (r.hp <= 0.01) {
        r.dead = true; r.t = 200 + Math.random() * 60; st.res[r.id] = { t: r.t };
        var m = hasTool('pick') ? r.yield : 1;
        if (st.attrs.forca >= 6) { m++; }
        addItem('stone', m); st.stats.stone += m; G.addXp(5 + m);
        G.ui.toast('Pedra extraída: +' + m + '.');
        checkQuest();
      } else { floater(r.x, 1.6, r.z, 'clac!', '#ddd'); G.addXp(1); }
    } else if (a.type === 'pick') {
      if (r.dead) { return; }
      r.dead = true; r.t = 110 + Math.random() * 40; st.res[r.id] = { t: r.t };
      var b = r.yield + sk('coletor'); addItem('berry', b); st.stats.food += b; G.addXp(4);
      if (Math.random() < 0.4 + 0.1 * sk('coletor')) { addItem('seed', 1, true); G.ui.toast('Frutas colhidas: +' + b + ' e 1 semente.'); }
      else { G.ui.toast('Frutas colhidas: +' + b + '.'); }
      checkQuest();
    } else if (a.type === 'drink') {
      p.water = Math.min(100, p.water + 38);
      floater(p.x, 2.4, p.z, '+38 água', '#7fd0ff');
      if (!st.stats.river) { st.stats.river = 1; }
    } else if (a.type === 'build') {
      var s = a.target;
      s.prog = Math.min(1, s.prog + 0.2);
      p.energy = Math.max(0, p.energy - 2);
      floater(s.x, 2.6, s.z, Math.round(s.prog * 100) + '%', '#ffe9a8');
      if (s.prog >= 1) {
        st.stats.house = 1; G.addXp(40); G.ui.toast('Moradia concluída! Aproxime-se para descansar.');
        checkQuest(); G.save(false);
      }
    } else if (a.type === 'light') {
      a.target.lit = true; st.stats.fire = 1; G.addXp(15);
      G.ui.toast('A fogueira está acesa.'); checkQuest(); G.save(false);
    } else if (a.type === 'cook') {
      if (st.inv.meat > 0) { st.inv.meat--; st.inv.cooked++; floater(p.x, 2.4, p.z, 'Carne assada', '#ffe9a8'); G.addXp(4); G.ui.refresh(); }
      else if (st.inv.fish > 0) { st.inv.fish--; st.inv.grilled++; floater(p.x, 2.4, p.z, 'Peixe assado', '#ffe9a8'); G.addXp(4); G.ui.refresh(); }
    } else if (a.type === 'fish') {
      var hr = Math.floor(st.time / 60) % 24;
      var golden = (hr >= 5 && hr < 8) || (hr >= 17 && hr < 19) ? 0.15 : 0;   // amanhecer/entardecer: peixe mais ativo
      var bait = 0;
      if (st.inv.berry > 0) { st.inv.berry--; bait = 0.12; }                    // fruta como isca (consome 1)
      var chance = Math.min(0.97, 0.45 + st.attrs.sobrevivencia * 0.05 + 0.08 * sk('pescador') + golden + bait);
      if (Math.random() < chance) {
        if (Math.random() < 0.08) {                                             // captura rara
          var ns = 2 + Math.floor(Math.random() * 3);
          addItem('fish', 3); addItem('shell', ns); st.stats.fish = 1; st.stats.food += 3; G.addXp(30);
          G.ui.toast('Tucunaré dourado! +3 peixes e +' + ns + ' conchas.'); checkQuest(); G.save(false);
          G.ui.refresh(); return;
        }
        var nf = (Math.random() < 0.25 + st.attrs.sobrevivencia * 0.02) ? 2 : 1;
        if (G.sound) { G.sound('fish'); } addItem('fish', nf); st.stats.fish = 1; st.stats.food += nf; G.addXp(8);
        G.ui.toast('Você pescou ' + nf + (nf > 1 ? ' peixes!' : ' peixe!')); checkQuest(); G.save(false);
      } else { floater(p.x, 2.2, p.z, 'Nada mordeu...', '#ddd'); }
    } else if (a.type === 'plant') {
      var f = a.target;
      if (f.stage === 0 && st.inv.seed > 0) {
        st.inv.seed--; f.stage = 1; f.grow = 0; st.stats.planted = 1; G.addXp(10);
        floater(f.x, 1.4, f.z, 'Plantado!', '#9be37a'); G.ui.toast('Mandioca plantada. Leva cerca de 3 minutos (ou uma noite de descanso).');
        checkQuest(); G.ui.refresh(); G.save(false);
      }
    } else if (a.type === 'harvest') {
      var fh = a.target;
      if (fh.stage === 2) {
        var ym = 3 + (hasTool('hoe') ? 2 : 0) + (st.cls === 'agricultor' ? 1 : 0) + sk('lavrador') + (G.hasTech('agri') ? 1 : 0);
        addItem('manioc', ym); addItem('seed', 1, true); st.stats.harvest = 1; G.addXp(20);
        fh.stage = 0; fh.grow = 0;
        G.ui.toast('Colheita: +' + ym + ' mandioca e 1 semente.'); checkQuest(); G.save(false);
      }
    } else if (a.type === 'attack') {
      var fw = forward(p.yaw), dmgA = weaponDamage();
      for (i = 0; i < G.animals.length; i++) {
        var an = G.animals[i];
        if (an.dead) { continue; }
        var dx = an.x - p.x, dz = an.z - p.z, dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 2.3 && (dx * fw.x + dz * fw.z) / (dist || 1) > 0.2) {
          an.hp -= dmgA; an.flash = 0.25; an.hostile = true; an.st = an.kind === 'capybara' ? 'flee' : 'chase';
          floater(an.x, 1.5, an.z, '-' + Math.round(dmgA), '#ff9a8a');
          if (an.hp <= 0) { killAnimal(an); }
          G.bonk = 0.12;
        }
      }
      for (i = 0; i < G.raiders.length; i++) {
        var rd = G.raiders[i];
        if (rd.dead) { continue; }
        var rx = rd.x - p.x, rz = rd.z - p.z, rdist = Math.sqrt(rx * rx + rz * rz);
        if (rdist < 2.4 && (rx * fw.x + rz * fw.z) / (rdist || 1) > 0.1) { hitRaider(rd, dmgA); G.bonk = 0.12; }
      }
    }
  }

  function killAnimal(an) {
    an.dead = true; an.respawn = 90 + Math.random() * 60;
    var st = G.state;
    var dr = an.drop + (sk('cacador') >= 3 ? 1 : 0);
    addItem('meat', dr); st.stats.food += dr; st.stats.kills++;
    G.addXp(an.xp);
    G.ui.toast((an.kind === 'jaguar' ? 'Onça' : (an.big ? 'Anta' : (an.ema ? 'Ema' : 'Capivara'))) + ' abatida: +' + dr + ' carne.');
    checkQuest();
  }

  G.damagePlayer = function (n) {
    var p = G.state.player;
    p.hp -= n; G.hurt = 0.4; if (G.sound) { G.sound('hurt'); }
    floater(p.x, 2.4, p.z, '-' + Math.round(n), '#ff6a6a');
    if (p.hp <= 0) { faint(); }
  };
  function faint() {
    var st = G.state, p = st.player;
    if (st.dynasty.heirs > 0) {   /* sucessao: o herdeiro assume a aldeia e cuida de voce */
      p.hp = Math.round(p.maxhp * 0.85); p.food = Math.max(p.food, 60); p.water = Math.max(p.water, 60); st.dynasty.successions++;
      G.ui.toast('Seu herdeiro assumiu a aldeia enquanto você se recuperava.');
    } else { p.hp = Math.round(p.maxhp * 0.6); p.food = Math.max(p.food, 35); p.water = Math.max(p.water, 35); }
    p.x = Wd.START.x; p.z = Wd.START.z; G.act = null; G.build = null;
    st.time = (st.time + 240) % 1440;
    for (var i = 0; i < G.animals.length; i++) { if (G.animals[i].kind === 'jaguar') { G.animals[i].st = 'idle'; } }
    G.ui.died();
    G.save(false);
  }

  G.rest = function () {
    var st = G.state, p = st.player, near = false, i;
    if (siegeOn()) { G.ui.toast('Ninguém dorme durante o cerco!'); return false; }
    for (i = 0; i < st.structs.length; i++) {
      var s = st.structs[i];
      if (s.type === 'house' && s.prog >= 1 && Math.sqrt((s.x - p.x) * (s.x - p.x) + (s.z - p.z) * (s.z - p.z)) < 5) { near = true; }
    }
    if (!near) { G.ui.toast('Aproxime-se de uma moradia pronta para descansar.'); return false; }
    G.fade = { t: 0, dur: 1.8, done: false };
    return true;
  };
  /* faz as plantacoes avancarem 'mins' minutos de jogo */
  function growFarms(mins) {
    var ss = G.state.structs, i;
    for (i = 0; i < ss.length; i++) {
      if (ss[i].type === 'farm' && ss[i].stage === 1) {
        ss[i].grow += mins * (1 + 0.15 * sk('lavrador') + (G.hasTech('agri') ? 0.3 : 0)) / D.GROW_MIN;
        if (ss[i].grow >= 1) { ss[i].grow = 1; ss[i].stage = 2; }
      }
    }
  }
  function finishRest() {
    var st = G.state, p = st.player;
    var t = st.time, wake = 7 * 60;
    growFarms(t < wake ? wake - t : 1440 - t + wake);
    if (t < wake) { st.time = wake; } else { st.time = wake; st.day++; newDay(); }
    p.energy = 100; p.hp = Math.min(p.maxhp, p.hp + 35);
    p.food = Math.max(10, p.food - 12); p.water = Math.max(10, p.water - 12);
    st.stats.rest = 1; G.addXp(25);
    G.ui.toast('Você descansou. Um novo dia começa.');
    checkQuest(); G.save(false);
  }

  /* ------------------------------------------------------------------ construcao */
  G.startBuild = function (id) {
    var def = null, i;
    for (i = 0; i < D.BUILDS.length; i++) { if (D.BUILDS[i].id === id) { def = D.BUILDS[i]; } }
    if (!def || !G.buildUnlocked(def)) { G.ui.toast('Conclua o Capítulo I para liberar esta construção.'); return false; }
    if (def.needTech && G.techCount() < def.needTech) { G.ui.toast('Pesquise ' + def.needTech + ' tecnologias na Casa do Conselho para liberar esta construção.'); return false; }
    if (!G.canAfford(def.cost)) { G.ui.toast('Faltam materiais para construir.'); return false; }
    G.build = { id: id, def: def, rot: G.state.player.yaw, x: 0, z: 0, valid: false, why: '' };
    G.act = null;
    updateBuildGhost();
    return true;
  };
  G.cancelBuild = function () { G.build = null; G.ui.refresh(); };
  G.rotateBuild = function () { if (G.build) { G.build.rot += Math.PI / 4; } };

  function updateBuildGhost() {
    var b = G.build, p = G.state.player, fw = forward(G.cam.yaw + Math.PI);
    var camFw = { x: -Math.sin(G.cam.yaw), z: -Math.cos(G.cam.yaw) };
    var d = b.def.radius + 2.0;
    b.x = Math.round((p.x + camFw.x * d) * 2) / 2;
    b.z = Math.round((p.z + camFw.z * d) * 2) / 2;
    b.valid = true; b.why = '';
    var r = b.def.radius, i, o;
    if (Math.abs(b.x) > Wd.HS - 4 || Math.abs(b.z) > Wd.HS - 4) { b.valid = false; b.why = 'Fora dos limites da região.'; return; }
    var pts = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]];
    for (i = 0; i < pts.length; i++) {
      if (Wd.terrainAt(b.x + pts[i][0], b.z + pts[i][1]) === TERR.WATER) { b.valid = false; b.why = 'Não é possível construir na água.'; return; }
    }
    var list = G.world.resGrid.query(b.x, b.z, r + 3);
    for (i = 0; i < list.length; i++) {
      o = list[i];
      if (o.dead) { continue; }
      var dx = o.x - b.x, dz = o.z - b.z, rr = o.r + r;
      if (dx * dx + dz * dz < rr * rr) { b.valid = false; b.why = 'Há uma árvore ou pedra no caminho.'; return; }
    }
    var ss = G.state.structs;
    for (i = 0; i < ss.length; i++) {
      var sx = ss[i].x - b.x, sz = ss[i].z - b.z, sr = (D.CLEAR[ss[i].type] || 0.9) + r;
      if (sx * sx + sz * sz < sr * sr) { b.valid = false; b.why = 'Muito perto de outra construção.'; return; }
    }
    if (!G.canAfford(b.def.cost)) { b.valid = false; b.why = 'Materiais insuficientes.'; }
  }

  G.confirmBuild = function () {
    var b = G.build, st = G.state;
    if (!b) { return false; }
    if (!b.valid) { G.ui.toast(b.why || 'Local inválido.'); return false; }
    for (var k in b.def.cost) { if (b.def.cost.hasOwnProperty(k)) { st.inv[k] -= b.def.cost[k]; } }
    var s = { id: st.nextStructId++, type: b.id, x: b.x, z: b.z, rot: b.rot, prog: b.id === 'house' ? 0 : 1, lit: false };
    if (b.id === 'farm') { s.stage = 0; s.grow = 0; }
    if (b.id === 'storage') { s.inv = {}; }
    st.structs.push(s);
    var keep = false;
    if (b.id === 'house') { st.stats.site = 1; G.ui.toast('Local escolhido. Aproxime-se e use "Construir" para levantar as paredes.'); }
    else if (b.id === 'fire') { G.ui.toast('Fogueira montada. Use "Acender".'); }
    else if (b.id === 'workshop') { st.stats.workshop = 1; G.ui.toast('Oficina pronta. Fique perto dela e abra "Fabricar".'); }
    else if (b.id === 'farm') { st.stats.farmbuilt = 1; G.ui.toast('Área de cultivo pronta. Use "Plantar" (precisa de sementes).'); }
    else if (b.id === 'storage') { st.stats.storage = 1; G.ui.toast('Depósito pronto. Aproxime-se para guardar recursos.'); }
    else if (b.id === 'hall') { st.stats.hall = 1; G.ui.toast('Casa do Conselho erguida. Abra Mochila → Aldeia para pesquisar tecnologias.'); }
    else if (b.id === 'monument') { st.stats.monument = 1; G.ui.toast('O monumento da aldeia foi erguido!'); }
    else if (b.id === 'camp') { st.stats.camp = 1; G.ui.toast('Campo de treino erguido. Abra Mochila → Aldeia para recrutar guerreiros.'); }
    else if (b.id === 'fence') { keep = G.canAfford(b.def.cost); }
    G.addXp(b.id === 'fence' ? 2 : 10);
    if (!keep) { G.build = null; }
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };

  /* ------------------------------------------------------------------ alvo de interacao */
  function findTarget() {
    var st = G.state, p = st.player, best = null, bestScore = 1e9, i, fw = forward(p.yaw);
    var list = G.world.resGrid.query(p.x, p.z, 4);
    for (i = 0; i < list.length; i++) {
      var o = list[i];
      if (o.dead) { continue; }
      var dx = o.x - p.x, dz = o.z - p.z, d = Math.sqrt(dx * dx + dz * dz);
      var reach = o.r + 1.5;
      if (d > reach) { continue; }
      var facing = (dx * fw.x + dz * fw.z) / (d || 1);
      var score = d - facing * 0.6;
      if (score < bestScore) {
        var lbl, ic;
        if (o.type === 'tree') { lbl = 'Cortar árvore'; ic = 'axe'; }
        else if (o.type === 'palm') { lbl = 'Cortar palmeira'; ic = 'axe'; }
        else if (o.type === 'rock') { lbl = 'Quebrar pedra'; ic = 'pick'; }
        else { lbl = 'Colher frutas'; ic = 'berry'; }
        best = { kind: 'res', ref: o, label: lbl, icon: ic }; bestScore = score;
      }
    }
    for (i = 0; i < st.structs.length; i++) {
      var s = st.structs[i], sdx = s.x - p.x, sdz = s.z - p.z, sd = Math.sqrt(sdx * sdx + sdz * sdz);
      var sreach = (D.COLL[s.type] || 1.2) + 1.6;
      if (sd > sreach) { continue; }
      var lb = null, icn = null;
      if (s.type === 'house') {
        if (s.prog < 1) { lb = 'Construir (' + Math.round(s.prog * 100) + '%)'; icn = 'hammer'; } else { lb = 'Descansar'; icn = 'bed'; }
      } else if (s.type === 'fire') {
        if (!s.lit) { lb = 'Acender fogueira'; icn = 'fire'; } else if (st.inv.meat > 0) { lb = 'Cozinhar carne'; icn = 'meat'; }
        else if (st.inv.fish > 0) { lb = 'Assar peixe'; icn = 'fish'; }
      } else if (s.type === 'farm') {
        if (s.stage === 0) { lb = 'Plantar mandioca'; icn = 'seed'; }
        else if (s.stage === 2) { lb = 'Colher mandioca'; icn = 'manioc'; }
      } else if (s.type === 'storage') { lb = 'Abrir depósito'; icn = 'bag'; }
      else if (s.type === 'workshop') { lb = 'Usar oficina'; icn = 'hammer'; }
      else if (s.type === 'camp') { lb = 'Comandar guerreiros'; icn = 'sword'; }
      else if (s.type === 'hall') { lb = 'Consultar conselho'; icn = 'scroll'; }
      if (lb && sd - 2.0 < bestScore) { best = { kind: 'struct', ref: s, label: lb, icon: icn }; bestScore = sd - 2.0; }
    }
    for (i = 0; i < G.pois.length; i++) {
      var po = G.pois[i], pdx = po.x - p.x, pdz = po.z - p.z, pd = Math.sqrt(pdx * pdx + pdz * pdz);
      if (!G.poiLooted(po.id) && pd < 3.2 && pd - 1.0 < bestScore) { best = { kind: 'poi', ref: po, label: 'Vasculhar: ' + D.POI.names[po.kind], icon: 'bag' }; bestScore = pd - 1.0; }
    }
    if (G.stray) {
      var sdx = G.stray.x - p.x, sdz = G.stray.z - p.z, sd = Math.sqrt(sdx * sdx + sdz * sdz);
      if (sd < 3 && sd - 1.0 < bestScore) { best = { kind: 'dog', ref: G.stray, label: 'Oferecer carne ao cão', icon: 'meat' }; bestScore = sd - 1.0; }
    }
    for (i = 0; i < G.npcs.length; i++) {
      var n = G.npcs[i], ndx = n.x - p.x, ndz = n.z - p.z, nd = Math.sqrt(ndx * ndx + ndz * ndz);
      if (nd < 2.6 && nd - 0.6 < bestScore) { best = { kind: 'npc', ref: n, label: 'Conversar', icon: 'talk' }; bestScore = nd - 0.6; }
    }
    if (!best) {
      var ax = p.x + fw.x * 1.6, az = p.z + fw.z * 1.6;
      if (Wd.riverDist(ax, az) < 0.4 || Wd.riverDist(p.x, p.z) < 0.4) {
        /* com a vara e sem muita sede, a acao vira pescar */
        if (hasTool('rod') && st.player.water >= 70) { best = { kind: 'water', fish: true, label: 'Pescar', icon: 'fish' }; }
        else { best = { kind: 'water', label: 'Beber água', icon: 'drop' }; }
      }
    }
    G.target = best;
  }

  /* ------------------------------------------------------------------ IA */
  /* ------------------------------------------------------------------ trabalhadores */
  function nearestStorage(x, z) {
    var ss = G.state.structs, i, best = null, bd = 1e12;
    for (i = 0; i < ss.length; i++) {
      if (ss[i].type !== 'storage') { continue; }
      var d = (ss[i].x - x) * (ss[i].x - x) + (ss[i].z - z) * (ss[i].z - z);
      if (d < bd) { bd = d; best = ss[i]; }
    }
    return best;
  }
  G.workerCap = function () {
    var n = 0, i, ss = G.state.structs;
    for (i = 0; i < ss.length; i++) { if (ss[i].type === 'house' && ss[i].prog >= 1) { n++; } }
    var lead = G.hasTech('lideranca') ? 2 : 0;
    return Math.min(D.WORKER_MAX + lead, n * 2 + lead);
  };
  G.workerCount = function () { return G.state.workers.length; };
  G.canHire = function () {
    var q = G.state.quest;
    if (q.id === 'q_abrigo') { return 'Conclua o Capítulo I para chamar trabalhadores.'; }
    if (!nearestStorage(0, 0)) { return 'Construa um depósito: é lá que os trabalhadores guardam o que colhem.'; }
    if (G.workerCount() >= G.workerCap()) { return 'Sem moradia livre: cada moradia pronta abriga 2 trabalhadores.'; }
    if (!G.canAfford(D.WORKER_COST)) { return 'Faltam 8 madeira para equipar o trabalhador.'; }
    return '';
  };
  G.hireWorker = function (task) {
    var st = G.state, why = G.canHire();
    if (why) { G.ui.toast(why); return false; }
    var w = { id: st.nextWorkerId++, name: D.WORKER_NAMES[(st.nextWorkerId - 2) % D.WORKER_NAMES.length], task: task };
    for (var k in D.WORKER_COST) { if (D.WORKER_COST.hasOwnProperty(k)) { st.inv[k] -= D.WORKER_COST[k]; } }
    st.workers.push(w); G.npcs.push(makeWorker(w));
    st.stats.hired = (st.stats.hired || 0) + 1;
    G.addXp(15); G.ui.toast(w.name + ' agora trabalha na aldeia.'); G.ui.refresh(); G.save(false);
    return true;
  };
  function findNpcByWid(wid) { for (var i = 0; i < G.npcs.length; i++) { if (G.npcs[i].wid === wid) { return G.npcs[i]; } } return null; }
  function releaseClaim(n) { if (n.job && n.job.ref) { n.job.ref.claim = null; } n.job = null; }
  G.setWorkerTask = function (wid, task) {
    var i, st = G.state, n = findNpcByWid(wid);
    for (i = 0; i < st.workers.length; i++) { if (st.workers[i].id === wid) { st.workers[i].task = task; } }
    if (n) { n.task = task; releaseClaim(n); n.st = n.carry ? 'back' : 'idle'; n.t = 0.5; }
    G.ui.refresh(); G.save(false);
  };
  G.dismissWorker = function (wid) {
    var i, st = G.state, n = findNpcByWid(wid);
    for (i = st.workers.length - 1; i >= 0; i--) { if (st.workers[i].id === wid) { st.workers.splice(i, 1); } }
    if (n) { releaseClaim(n); G.npcs.splice(G.npcs.indexOf(n), 1); }
    G.ui.toast('Trabalhador dispensado.'); G.ui.refresh(); G.save(false);
  };
  /* procura o proximo servico conforme a tarefa */
  function findJob(n, sto) {
    var kinds = { wood: ['tree', 'palm'], stone: ['rock'], berry: ['bush'] }[n.task], i, best = null, bd = 1e12;
    if (n.task === 'farm') {
      var ss = G.state.structs;
      for (i = 0; i < ss.length; i++) {
        var f = ss[i];
        if (f.type !== 'farm' || f.claim) { continue; }
        var ok = f.stage === 2 || (f.stage === 0 && sto.inv && sto.inv.seed > 0);
        if (!ok) { continue; }
        var dd = (f.x - n.x) * (f.x - n.x) + (f.z - n.z) * (f.z - n.z);
        if (dd < bd) { bd = dd; best = f; }
      }
      return best ? { kind: 'farm', ref: best, x: best.x, z: best.z, reach: 0.6 } : null;
    }
    var list = G.world.resGrid.query(sto.x, sto.z, 30);
    for (i = 0; i < list.length; i++) {
      var o = list[i];
      if (o.dead || o.claim || kinds.indexOf(o.type) < 0) { continue; }
      var d2 = (o.x - n.x) * (o.x - n.x) + (o.z - n.z) * (o.z - n.z);
      if (d2 < bd) { bd = d2; best = o; }
    }
    return best ? { kind: 'res', ref: best, x: best.x, z: best.z, reach: best.r + 1.1 } : null;
  }
  function updateWorker(n, dt) {
    var st = G.state, sto = nearestStorage(n.x, n.z), d;
    n.mv = 0;
    if (n.act > 0 && n.st !== 'work') { n.act = 0; }
    if (!sto) { n.st = 'idle'; return; }
    n.hx = sto.x; n.hz = sto.z;
    if (n.st === 'idle') {
      n.t -= dt;
      if (n.t > 0) { return; }
      if (n.carry) { n.st = 'back'; return; }
      n.job = findJob(n, sto);
      if (n.job) { n.job.ref.claim = n.wid; n.st = 'go'; n.t = 25; } else { n.t = 3; }
    } else if (n.st === 'go') {
      n.t -= dt;
      var jr = n.job.ref;
      if ((jr.dead && n.job.kind === 'res') || n.t <= 0) { releaseClaim(n); n.st = 'idle'; n.t = 1; return; }
      d = moveEntity(n, n.job.x, n.job.z, 1.9, dt, 0.35);
      if (d <= n.job.reach + 0.2) { n.st = 'work'; n.t = n.job.kind === 'farm' ? 1.6 : 2.6; n.yaw = Math.atan2(n.job.x - n.x, n.job.z - n.z); }
    } else if (n.st === 'work') {
      n.t -= dt; n.act = 1;
      if (n.t > 0) { return; }
      n.act = 0;
      var j = n.job, r = j.ref;
      if (j.kind === 'res' && !r.dead) {
        r.dead = true; r.t = 160 + Math.random() * 60; st.res[r.id] = { t: r.t };
        n.carry = r.type === 'rock' ? { item: 'stone', n: r.yield } : (r.type === 'bush' ? { item: 'berry', n: r.yield, seed: Math.random() < 0.3 } : { item: 'wood', n: r.yield });
      } else if (j.kind === 'farm') {
        if (r.stage === 2) { r.stage = 0; r.grow = 0; n.carry = { item: 'manioc', n: 3 + (G.hasTech('agri') ? 1 : 0), seed: true }; }
        else if (r.stage === 0 && sto.inv && sto.inv.seed > 0) { sto.inv.seed--; r.stage = 1; r.grow = 0; }
      }
      releaseClaim(n);
      n.st = n.carry ? 'back' : 'idle'; n.t = 1;
    } else if (n.st === 'back') {
      d = moveEntity(n, sto.x, sto.z, 1.9, dt, 0.35);
      if (d <= 1.7) {
        if (n.carry) {
          if (!sto.inv) { sto.inv = {}; }
          sto.inv[n.carry.item] = (sto.inv[n.carry.item] || 0) + n.carry.n;
          if (n.carry.seed) { sto.inv.seed = (sto.inv.seed || 0) + 1; }
          st.stats.delivered = (st.stats.delivered || 0) + n.carry.n;
          floater(n.x, 2.2, n.z, '+' + n.carry.n + ' ' + D.ITEMS[n.carry.item].name, '#cfe8ff');
          n.carry = null; G.ui.refresh();
        }
        n.st = 'idle'; n.t = 1.2;
      }
    }
  }

  function moveEntity(e, tx, tz, speed, dt, rad) {
    var dx = tx - e.x, dz = tz - e.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.05) { return d; }
    var step = Math.min(d, speed * dt);
    var nx = e.x + dx / d * step, nz = e.z + dz / d * step;
    pushOut(nx, nz, rad, tmp);
    e.x = tmp.x; e.z = tmp.z;
    e.yaw = Math.atan2(dx, dz);
    e.phase += dt * speed * 2.2;
    e.mv = Math.min(1, speed / 3);
    return d;
  }
  /* anda ate o alvo contornando obstaculos: se esbarrar e nao sair do lugar, desvia para um lado por um instante */
  function walkTo(e, tx, tz, speed, dt, rad) {
    var ox = e.x, oz = e.z, dx = tx - ox, dz = tz - oz, d = Math.sqrt(dx * dx + dz * dz), a, mx, mz;
    if (e.dodge > 0) {
      e.dodge -= dt; a = Math.atan2(dx, dz) + e.side * 1.45;
      moveEntity(e, ox + Math.sin(a) * 4, oz + Math.cos(a) * 4, speed, dt, rad);
    } else { moveEntity(e, tx, tz, speed, dt, rad); }
    mx = e.x - ox; mz = e.z - oz;
    if (d > 0.6 && Math.sqrt(mx * mx + mz * mz) < speed * dt * 0.35) { e.stuck = (e.stuck || 0) + dt; } else if (e.stuck > 0) { e.stuck -= dt * 0.5; }
    if (e.stuck > 0.35) { e.stuck = 0; e.tries = (e.tries || 0) + 1; e.side = e.tries % 2 ? 1 : -1; e.dodge = 0.7 + Math.min(4, e.tries * 0.35); }
    return d;
  }
  function updateNpc(n, dt) {
    n.t -= dt; n.mv = 0;
    if (n.act > 0) { n.act -= dt; }
    if (n.st === 'idle') {
      if (n.t <= 0) {
        if (Math.random() < 0.35) { n.st = 'work'; n.t = 2 + Math.random() * 3; n.yaw = Math.random() * 6.28; }
        else {
          var a = Math.random() * 6.28, r = 2 + Math.random() * 5;
          var tx = n.hx + Math.cos(a) * r, tz = n.hz + Math.sin(a) * r;
          if (Wd.terrainAt(tx, tz) !== TERR.WATER) { n.tx = tx; n.tz = tz; n.st = 'walk'; n.t = 8; } else { n.t = 1; }
        }
      }
    } else if (n.st === 'walk') {
      var d = moveEntity(n, n.tx, n.tz, 1.3, dt, 0.35);
      if (d < 0.3 || n.t <= 0) { n.st = 'idle'; n.t = 1.5 + Math.random() * 3; }
    } else if (n.st === 'work') {
      n.act = 1;
      if (n.t <= 0) { n.st = 'idle'; n.t = 1 + Math.random() * 2; n.act = 0; }
    }
  }
  function updateAnimal(a, dt) {
    var p = G.state.player, dx = p.x - a.x, dz = p.z - a.z, d = Math.sqrt(dx * dx + dz * dz);
    a.t -= dt; a.mv = 0;
    if (a.flash > 0) { a.flash -= dt; }
    if (a.atk > 0) { a.atk -= dt; }
    if (a.kind === 'capybara') {
      if (d < 6 && a.st !== 'flee') { a.st = 'flee'; a.t = 3; }
      if (a.st === 'flee') {
        moveEntity(a, a.x - dx / (d || 1) * 5, a.z - dz / (d || 1) * 5, a.ema ? 6.4 : 4.2, dt, 0.4);
        if (a.t <= 0 && d > 9) { a.st = 'idle'; a.t = 2; }
      } else if (a.st === 'idle') {
        if (a.t <= 0) { var ang = Math.random() * 6.28, rr = 3 + Math.random() * 5; a.tx = a.x + Math.cos(ang) * rr; a.tz = a.z + Math.sin(ang) * rr; a.st = 'walk'; a.t = 6; }
      } else if (a.st === 'walk') {
        var dd = moveEntity(a, a.tx, a.tz, 1.2, dt, 0.4);
        if (dd < 0.3 || a.t <= 0) { a.st = 'idle'; a.t = 2 + Math.random() * 4; }
      }
    } else {
      var night = G.isNight();
      var aggro = night ? 13 : 8;
      if (G.hidden) { aggro *= D.DOG.hideAggro; }
      if (a.st === 'chase' && G.hidden && d > D.DOG.loseDist) { a.st = 'idle'; a.t = 3; }
      if (a.hp < a.maxhp * 0.25) { a.st = 'flee'; }
      if (a.st === 'chase') {
        if (d > aggro + 8) { a.st = 'idle'; a.t = 3; }
        else if (d > 1.4) { moveEntity(a, p.x, p.z, 4.6, dt, 0.5); }
        else { a.yaw = Math.atan2(dx, dz); if (a.atk <= 0) { a.atk = 1.4; G.damagePlayer(6 + (night ? 3 : 0)); } }
      } else if (a.st === 'flee') {
        moveEntity(a, a.x - dx / (d || 1) * 6, a.z - dz / (d || 1) * 6, 4.8, dt, 0.5);
        if (d > 20) { a.st = 'idle'; a.t = 4; a.hp = Math.min(a.maxhp, a.hp + 10); }
      } else if (a.st === 'idle') {
        if (d < aggro && Wd.riverDist(p.x, p.z) > -1) { a.st = 'chase'; }
        else if (a.t <= 0) { var an2 = Math.random() * 6.28, r2 = 4 + Math.random() * 8; a.tx = a.x + Math.cos(an2) * r2; a.tz = a.z + Math.sin(an2) * r2; a.st = 'walk'; a.t = 8; }
      } else if (a.st === 'walk') {
        if (d < aggro) { a.st = 'chase'; }
        else { var d3 = moveEntity(a, a.tx, a.tz, 1.6, dt, 0.5); if (d3 < 0.3 || a.t <= 0) { a.st = 'idle'; a.t = 2 + Math.random() * 4; } }
      }
    }
  }



  /* ------------------------------------------------------------------ povos vizinhos, comercio e alianca (Capitulo IV) */
  function tribeSpot(t) {
    var r, a, x, z;
    for (r = 0; r <= 14; r += 2) {
      for (a = 0; a < 12; a++) {
        x = t.x + Math.cos(a * 0.5236) * r; z = t.z + Math.sin(a * 0.5236) * r;
        if (Math.abs(x) > Wd.HS - 12 || Math.abs(z) > Wd.HS - 12) { continue; }
        if (Wd.terrainAt(x, z) === TERR.WATER || Wd.riverDist(x, z) < 8) { continue; }
        return { x: x, z: z };
      }
    }
    return { x: t.x, z: t.z };
  }
  /* ---- locais de interesse (v0.15): ruinas e acampamentos abandonados no anel externo, com guardas (oncas) ---- */
  function spawnPois() {
    var rnd = T.rng((G.state.seed || 1337) + 4242), tries, i, j, x, z, kind, list = [], ok, o, an, dx, dz;
    G.pois = [];
    for (tries = 0; tries < 4000 && list.length < D.POI.count; tries++) {
      x = (rnd() * 2 - 1) * (Wd.HS - 14); z = (rnd() * 2 - 1) * (Wd.HS - 14);
      if (Math.abs(x) < D.POI.minFromStart && Math.abs(z) < D.POI.minFromStart) { continue; }
      if (Wd.riverDist(x, z) < 6) { continue; }
      ok = true;
      for (j = 0; j < list.length; j++) { dx = list[j].x - x; dz = list[j].z - z; if (dx * dx + dz * dz < D.POI.minApart * D.POI.minApart) { ok = false; break; } }
      for (j = 0; ok && j < D.TRIBES.length; j++) { if (D.TRIBES[j].ring) { continue; } dx = (D.TRIBES[j].cx || D.TRIBES[j].x) - x; dz = (D.TRIBES[j].cz || D.TRIBES[j].z) - z; if (dx * dx + dz * dz < 30 * 30) { ok = false; } }
      if (!ok) { continue; }
      kind = list.length % 2 ? 'abcamp' : 'ruin';
      list.push({ id: 'p' + list.length, kind: kind, x: x, z: z });
    }
    for (i = 0; i < list.length; i++) {
      o = list[i];
      for (j = 0; j < G.world.res.length; j++) {
        var r = G.world.res[j], rx = r.x - o.x, rz = r.z - o.z;
        if (rx * rx + rz * rz < 4.5 * 4.5 && !G.state.res[r.id]) { r.dead = true; }
      }
      G.pois.push(o);
      G.tribeStructs.push({ type: o.kind, x: o.x, z: o.z, rot: i * 0.9, prog: 1, poi: o.id });
    }
  }
  /* as oncas-guarda sao criadas junto com os demais animais (spawnAnimals roda depois de spawnNpcs) */
  function spawnPoiGuards() {
    var i, j, o, an;
    for (i = 0; i < G.pois.length; i++) {
      o = G.pois[i];
      for (j = 0; j < D.POI.guards[o.kind]; j++) {
        an = makeAnimal('jaguar'); an.x = o.x + Math.cos(j * 3.1 + i) * 7; an.z = o.z + Math.sin(j * 3.1 + i) * 7; an.tx = an.x; an.tz = an.z;
        G.animals.push(an);
      }
    }
  }

  /* ------------------------------------------------------------------ cao companheiro e furtividade (v0.18) */
  function newDog(x, z, stray) { return { dog: true, stray: !!stray, x: x, z: z, yaw: 0, phase: 0, mv: 0, flash: 0, atk: 0, bark: 0, t: 0, tx: x, tz: z }; }
  function spawnDog() {
    var st = G.state, rnd = T.rng((st.seed || 1337) + 7777), i, a, r, x, z;
    G.dog = null; G.stray = null; G.hidden = false;
    if (st.dog && st.dog.has) { G.dog = newDog(st.player.x + 1.5, st.player.z + 1.5, false); return; }
    for (i = 0; i < 300; i++) {
      a = rnd() * 6.2832; r = D.DOG.strayMin + rnd() * (D.DOG.strayMax - D.DOG.strayMin);
      x = Wd.START.x + Math.cos(a) * r; z = Wd.START.z + Math.sin(a) * r;
      if (Math.abs(x) > Wd.HS - 8 || Math.abs(z) > Wd.HS - 8) { continue; }
      if (Wd.terrainAt(x, z) === TERR.WATER || Wd.riverDist(x, z) < 3) { continue; }
      G.stray = newDog(x, z, true); return;
    }
  }
  G.adoptDog = function () {
    var st = G.state;
    if (!G.stray || (st.dog && st.dog.has)) { return false; }
    if (!(st.inv.meat > 0 || st.inv.cooked > 0)) { G.ui.toast('O cão desconfia. Leve carne para ganhar a confiança dele.'); return false; }
    if (st.inv.meat > 0) { st.inv.meat--; } else { st.inv.cooked--; }
    st.dog = { has: true }; st.stats.dog = 1;
    G.dog = newDog(G.stray.x, G.stray.z, false); G.stray = null;
    G.addXp(25); G.ui.toast('O cão confiou em você e agora o acompanha! Ele avisa e ataca perigos.');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  /* oculto = nao esta correndo e ha arvore/arbusto/palmeira a menos de D.DOG.hideRadius */
  function computeHidden() {
    var p = G.state.player, rs = G.world.res, i, r, dx, dz, R2 = D.DOG.hideRadius * D.DOG.hideRadius;
    if (G.input && G.input.run && p.energy > 6) { return false; }
    for (i = 0; i < rs.length; i++) {
      r = rs[i];
      if (r.dead || r.type === 'rock') { continue; }
      dx = r.x - p.x; if (dx > 3 || dx < -3) { continue; }
      dz = r.z - p.z;
      if (dx * dx + dz * dz <= R2) { return true; }
    }
    return false;
  }
  function updateDog(dt) {
    var d = G.dog, p = G.state.player, dx, dz, dist, near, tg, i;
    G.hideT = (G.hideT || 0) - dt;
    if (G.hideT <= 0) {
      G.hideT = 0.25;
      var h = computeHidden();
      if (h !== G.hidden) { G.hidden = h; floater(p.x, 2.6, p.z, h ? 'Escondido' : 'Visível', h ? '#9be37a' : '#ddd'); }
    }
    if (G.stray) { G.stray.mv = 0; }
    if (!d) { return; }
    d.mv = 0; if (d.atk > 0) { d.atk -= dt; } if (d.bark > 0) { d.bark -= dt; }
    dx = p.x - d.x; dz = p.z - d.z; dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > 20) { d.x = p.x + 1.5; d.z = p.z + 1.5; return; }
    near = enemiesNear(p.x, p.z, D.DOG.alertRange);
    if (near.length && d.bark <= 0) { d.bark = 9; floater(d.x, 1.2, d.z, 'Au! Au!', '#ffe9a8'); if (G.sound) { G.sound('bark'); } G.ui.toast('O cão rosna: perigo por perto!'); }
    tg = null;
    for (i = 0; i < near.length; i++) { if (near[i].d < D.DOG.fightRange * D.DOG.fightRange) { tg = near[i]; break; } }
    if (tg) {
      var e = tg.raider || tg.animal, ex = e.x - d.x, ez = e.z - d.z, edd = Math.sqrt(ex * ex + ez * ez);
      if (edd > 1.3) { moveEntity(d, e.x, e.z, 5.4, dt, 0.3); }
      else { d.yaw = Math.atan2(ex, ez); if (d.atk <= 0) { d.atk = D.DOG.biteEvery; hurtEnemy(tg, D.DOG.bite); } }
    } else if (dist > 3) { moveEntity(d, p.x, p.z, dist > 8 ? 5.6 : 3.4, dt, 0.3); }
  }
  G.poiLooted = function (id) { return !!(G.state.pois && G.state.pois[id]); };
  G.lootPoi = function (o) {
    var st = G.state, loot = D.POI.loot[o.kind], k, n, parts = [];
    if (G.poiLooted(o.id)) { return false; }
    st.pois[o.id] = true; st.stats.pois++;
    for (k in loot) { if (loot.hasOwnProperty(k)) { n = loot[k][0] + Math.floor(Math.random() * (loot[k][1] - loot[k][0] + 1)); st.inv[k] = (st.inv[k] || 0) + n; parts.push('+' + n + ' ' + (D.ITEMS[k] ? D.ITEMS[k].name : k)); } }
    st.player.prestige += 2; G.addXp(D.POI.xp[o.kind]);
    G.ui.toast(D.POI.names[o.kind] + ' vasculhada: ' + parts.join(', ') + '.');
    G.ui.refresh(); G.save(false);
    return true;
  };
  /* cria a aldeia de cada povo: moradias, fogueira e o cacique; limpa o mato ao redor */
  function spawnTribes() {
    var i, t;
    G.tribeStructs = [];
    for (i = 0; i < D.TRIBES.length; i++) {
      t = D.TRIBES[i]; if (t.ring) { continue; }
      buildVillage(t, i, tribeSpot(t));
    }
  }
  /* aldeias do anel externo: criadas depois dos locais de interesse para nao colidir com eles */
  function spawnRingTribes() {
    var i, t, a, sp, ok, j, dx, dz, base, r, cand;
    for (i = 0; i < D.TRIBES.length; i++) {
      t = D.TRIBES[i]; if (!t.ring) { continue; }
      sp = null;
      for (r = 0; r < 40 && !sp; r += 8) {
        for (a = 0; a < 8 && !sp; a++) {
          base = { x: clamp(t.x + Math.cos(a * 0.785) * r, -(Wd.HS - 18), Wd.HS - 18), z: clamp(t.z + Math.sin(a * 0.785) * r, -(Wd.HS - 18), Wd.HS - 18) };
          cand = tribeSpot(base);
          ok = Math.abs(cand.x) <= Wd.HS - 12 && Math.abs(cand.z) <= Wd.HS - 12 && Wd.terrainAt(cand.x, cand.z) !== TERR.WATER;
          for (j = 0; ok && j < G.pois.length; j++) { dx = G.pois[j].x - cand.x; dz = G.pois[j].z - cand.z; if (dx * dx + dz * dz < 26 * 26) { ok = false; } }
          if (ok) { sp = cand; }
        }
      }
      buildVillage(t, i, sp || { x: clamp(t.x, -(Wd.HS - 18), Wd.HS - 18), z: clamp(t.z, -(Wd.HS - 18), Wd.HS - 18) });
    }
  }
  function buildVillage(t, i, sp) {
    var j, h, ang;
    {
      t.cx = sp.x; t.cz = sp.z; // centro real (apos ajuste de terreno)
      for (j = 0; j < G.world.res.length; j++) {
        var o = G.world.res[j], dx = o.x - sp.x, dz = o.z - sp.z;
        if (dx * dx + dz * dz < 8.5 * 8.5 && !(G.state.res[o.id])) { o.dead = true; }
      }
      for (j = 0; j < 3; j++) {
        ang = j * 2.094 + i;
        h = { type: 'house', x: sp.x + Math.cos(ang) * 5.2, z: sp.z + Math.sin(ang) * 5.2, rot: ang + 1.57, prog: 1 };
        G.tribeStructs.push(h);
      }
      G.tribeStructs.push({ type: 'fire', x: sp.x, z: sp.z, rot: 0, prog: 1, lit: true });
      G.npcs.push({ id: t.id, chief: true, tribe: t.tribe, name: t.name, role: t.tribe, x: sp.x + 1.6, z: sp.z + 1.2, hx: sp.x + 1.6, hz: sp.z + 1.2,
        pal: { skin: D.SKIN_TONES[t.skin], cloth: t.cloth, cloth2: [235, 220, 170], hair: [22, 16, 12] }, st: 'idle', t: 2, yaw: 3, phase: 0, mv: 0, act: 0 });
    }
  }
  G.tribe = function (id) {
    var st = G.state;
    if (!st.tribes[id]) { st.tribes[id] = { rel: 0, met: false, ally: false }; }
    return st.tribes[id];
  };
  G.tribeDef = function (id) { for (var i = 0; i < D.TRIBES.length; i++) { if (D.TRIBES[i].id === id) { return D.TRIBES[i]; } } return null; };
  G.meetTribe = function (id) {
    var t = G.tribe(id);
    if (!t.met) { t.met = true; G.state.stats.visit = 1; G.addXp(30); G.ui.toast('Você conheceu o ' + G.tribeDef(id).tribe + '.'); checkQuest(); G.save(false); }
  };
  G.giftCan = function (g) { return G.state.inv[g.item] >= g.n; };
  G.giveGift = function (id, idx) {
    var st = G.state, g = D.GIFTS[idx], t = G.tribe(id);
    if (!g || !G.giftCan(g)) { G.ui.toast('Você não tem o suficiente para esse presente.'); return false; }
    st.inv[g.item] -= g.n; t.rel = Math.min(100, t.rel + g.rel);
    st.stats.gifts++; G.addXp(12);
    G.ui.toast('Presente aceito. Confiança com o ' + G.tribeDef(id).tribe + ': ' + t.rel + '/100.');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  function sellValue(id, o) { return Math.round(o.shells * (1 + (G.tribe(id).ally ? 0.25 : 0) + (G.hasTech('comercio') ? 0.2 : 0))); }
  G.sellValue = sellValue;
  G.sell = function (id, idx) {
    var st = G.state, o = D.SELL[idx];
    if (!o || st.inv[o.item] < o.n) { G.ui.toast('Você não tem ' + o.n + ' de ' + D.ITEMS[o.item].name.toLowerCase() + '.'); return false; }
    var v = sellValue(id, o);
    st.inv[o.item] -= o.n; st.inv.shell += v;
    st.stats.sold++; G.tribe(id).rel = Math.min(100, G.tribe(id).rel + 2); G.addXp(8);
    G.ui.toast('Troca feita: +' + v + ' colares de conchas.');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  G.buy = function (id, idx) {
    var st = G.state, o = D.BUY[idx];
    if (!o || st.inv.shell < o.cost) { G.ui.toast('Faltam colares de conchas (' + (o ? o.cost : 0) + ').'); return false; }
    st.inv.shell -= o.cost; st.inv[o.item] += o.n;
    st.stats.sold++; G.tribe(id).rel = Math.min(100, G.tribe(id).rel + 2); G.addXp(6);
    G.ui.toast('Comprado: ' + o.n + ' ' + D.ITEMS[o.item].name.toLowerCase() + '.');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  G.allyWhy = function (id) {
    var t = G.tribe(id);
    if (t.ally) { return 'Já são aliados.'; }
    if (t.rel < D.ALLY_REL) { return 'Falta confiança: ' + t.rel + '/' + D.ALLY_REL + '. Ofereça presentes e faça trocas.'; }
    if (G.state.inv.shell < D.ALLY_COST) { return 'A aliança exige ' + D.ALLY_COST + ' colares de conchas como oferenda.'; }
    return '';
  };
  G.proposeAlliance = function (id) {
    var why = G.allyWhy(id), st = G.state;
    if (why) { G.ui.toast(why); return false; }
    st.inv.shell -= D.ALLY_COST; G.tribe(id).ally = true;
    st.player.rep += 10; st.player.prestige += 5; G.addXp(80);
    G.ui.toast('Aliança selada com o ' + G.tribeDef(id).tribe + '! Eles enviarão tributo todo dia.');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  G.allyCount = function () { var n = 0, k; for (k in G.state.tribes) { if (G.state.tribes.hasOwnProperty(k) && G.state.tribes[k].ally) { n++; } } return n; };
  /* Etapa 09: manutencao (1 colar a cada 3 soldados) e producao de bens dos territorios conquistados */
  G.armyUpkeep = function () { return Math.ceil(G.armyCount() / D.ECON.upkeepUnits) * D.ECON.upkeepShell; };
  G.landGoods = function () {
    var g = {}, k, o = G.state.map.owned, d;
    for (k in o) { if (o.hasOwnProperty(k) && o[k]) { d = G.stateDef(k); var it = D.ECON.good[d.reg]; g[it] = (g[it] || 0) + D.ECON.goodPerVal * d.val; } }
    return g;
  };
  G.income = function () { return (G.state.map ? G.mapTribute() : 0) + G.allyCount() * (D.ALLY_TRIBUTE + (G.hasTech('comercio') ? 1 : 0)) + ((G.state.flags.path === 'paz' && G.state.stats.resolved) ? D.PEACE_TRIBUTE : 0); };
  function econDay() {
    var st = G.state, up = G.armyUpkeep(), g = G.landGoods(), k, i, u;
    for (k in g) { if (g.hasOwnProperty(k)) { st.inv[k] = (st.inv[k] || 0) + g[k]; } }
    if (G.armyCount() > 0) {
      if (st.inv.shell >= up) { st.inv.shell -= up; G.ui.toast('Manutenção do exército: -' + up + ' colares.'); }
      else {
        st.inv.shell = 0;
        for (i = 0; i < D.UNITS.length; i++) { u = D.UNITS[i].id; if (st.army[u] > 0) { st.army[u]--; G.ui.toast('Sem colares para pagar o exército: um soldado desertou.'); break; } }
      }
    }
  }
  /* ---- dinastia, eventos e vitoria (Etapas 10-11) ---- */
  /* o conjuge vive na aldeia (perto do inicio) apos o casamento */
  G.spawnSpouse = function () {
    var sp = G.state && G.state.dynasty && G.state.dynasty.spouse, i, td;
    for (i = G.npcs.length - 1; i >= 0; i--) { if (G.npcs[i].spouse) { G.npcs.splice(i, 1); } }
    if (!sp) { return; }
    td = G.tribeDef(sp);
    G.npcs.push({ id: 'spouse', spouse: true, name: D.MARRY.names[sp] || 'Cônjuge', role: 'Cônjuge · ' + (td ? td.tribe : ''), x: Wd.START.x + 3, z: Wd.START.z + 3, hx: Wd.START.x + 3, hz: Wd.START.z + 3,
      pal: { skin: D.SKIN_TONES[(td && td.skin) || 1] || [150, 104, 72], cloth: (td && td.cloth) || [200, 150, 40], hair: [24, 16, 12] }, st: 'idle', t: 2, yaw: 1, phase: 0, mv: 0, act: 0 });
  };
  /* cuidados do conjuge: cura completa, uma vez por dia */
  G.spouseCare = function () {
    var st = G.state, p = st.player;
    if (!st.dynasty.spouse) { return false; }
    if (st.dynasty.careDay === st.day) { G.ui.toast('Hoje você já recebeu cuidados. Volte amanhã.'); return false; }
    st.dynasty.careDay = st.day;
    p.hp = p.maxhp; p.energy = Math.max(p.energy, 80); p.food = Math.max(p.food, 60); p.water = Math.max(p.water, 60);
    G.ui.toast('Cuidados do cônjuge: vida, energia, fome e sede restauradas.'); G.ui.refresh(); G.save(false); return true;
  };
  G.maxHeirs = function () { return D.DYN.maxHeirs + (G.state.dynasty.spouse ? D.MARRY.extraHeirs : 0); };
  /* casamento diplomatico com um povo aliado: +prestigio, +1 vaga de herdeiro e prestigio diario */
  G.marryWhy = function (id) {
    var st = G.state, t = G.tribe(id);
    if (st.dynasty.spouse) { return 'Sua casa já selou um casamento.'; }
    if (!t.ally) { return 'Só é possível casar com um povo aliado.'; }
    if (!G.canAfford(D.MARRY.cost)) { return 'Faltam presentes de casamento: ' + D.MARRY.cost.shell + ' colares e ' + D.MARRY.cost.manioc + ' mandioca.'; }
    return '';
  };
  G.marry = function (id) {
    var st = G.state, why = G.marryWhy(id), k, t;
    if (why) { G.ui.toast(why); return false; }
    for (k in D.MARRY.cost) { if (D.MARRY.cost.hasOwnProperty(k)) { st.inv[k] -= D.MARRY.cost[k]; } }
    st.dynasty.spouse = id; t = G.tribe(id); t.rel = 100;
    st.player.prestige += D.MARRY.prest; st.player.rep += D.MARRY.rep; G.addXp(80);
    if (G.sound) { G.sound('quest'); }
    G.ui.toast('Casamento selado com o ' + G.tribeDef(id).tribe + '! A dinastia ganha prestígio e uma vaga de herdeiro.');
    G.spawnSpouse();
    G.checkVictory(); G.ui.refresh(); G.save(false); return true;
  };
  G.heirWhy = function () {
    var st = G.state;
    if (st.dynasty.heirs >= G.maxHeirs()) { return 'Sua dinastia já tem herdeiros demais.'; }
    if (!G.canAfford(D.DYN.heirCost)) { return 'Faltam 20 colares e 10 mandioca para a cerimônia.'; }
    return '';
  };
  G.haveHeir = function () {
    var st = G.state, why = G.heirWhy(), k;
    if (why) { G.ui.toast(why); return false; }
    for (k in D.DYN.heirCost) { if (D.DYN.heirCost.hasOwnProperty(k)) { st.inv[k] -= D.DYN.heirCost[k]; } }
    st.dynasty.heirs++; st.player.rep += 5; st.player.prestige += 5; G.addXp(60);
    G.ui.toast('Nasceu um herdeiro! A dinastia cresce e rende prestígio diário.');
    G.checkVictory(); G.ui.refresh(); G.save(false); return true;
  };
  G.goalValue = function (id) {
    var st = G.state;
    if (id === 'land') { return G.mapCount('allied') + (G.landCount() - 1); }
    if (id === 'prest') { return Math.floor(st.player.prestige); }
    if (id === 'heirs') { return st.dynasty.heirs; }
    if (id === 'techs') { return G.techCount(); }
    return 0;
  };
  G.goalsDone = function () { var n = 0, i; for (i = 0; i < D.GOALS.length; i++) { if (G.goalValue(D.GOALS[i].id) >= D.GOALS[i].need) { n++; } } return n; };
  G.checkVictory = function () {
    var st = G.state;
    if (st.dynasty.won || st.quest.id === 'q_legado' || G.goalsDone() < D.GOALS.length) { return false; } /* no Capitulo X quem conclui e o grande conselho */
    st.dynasty.won = true; G.addXp(500);
    if (G.ui.victory) { G.ui.victory(); }
    G.save(false); return true;
  };
  G.eventDef = function (id) { for (var i = 0; i < D.EVENTS.length; i++) { if (D.EVENTS[i].id === id) { return D.EVENTS[i]; } } return null; };
  G.eventWhy = function (id, opt) {
    var o = G.eventDef(id)[opt];
    if (o.cost && !G.canAfford(o.cost)) { return 'Faltam materiais para esta escolha.'; }
    return '';
  };
  G.resolveEvent = function (id, opt) {
    var st = G.state, o = G.eventDef(id)[opt], k;
    if (G.eventWhy(id, opt)) { G.ui.toast(G.eventWhy(id, opt)); return false; }
    if (o.cost) { for (k in o.cost) { if (o.cost.hasOwnProperty(k)) { st.inv[k] -= o.cost[k]; } } }
    if (o.gain) { for (k in o.gain) { if (o.gain.hasOwnProperty(k)) { st.inv[k] = (st.inv[k] || 0) + o.gain[k]; } } }
    if (o.rep) { st.player.rep += o.rep; }
    if (o.prest) { st.player.prestige += o.prest; }
    st.dynasty.events++; G.ui.refresh(); G.save(false); return true;
  };
  function dailyEvent() {
    var st = G.state, ev;
    if (st.dynasty.heirs > 0) { st.player.prestige += st.dynasty.heirs * D.DYN.heirPrestige; }
    if (st.dynasty.spouse) { st.player.prestige += D.MARRY.dailyPrest; }
    G.checkVictory();
    if (st.flags.teach === 'troca') { st.inv.shell += 2; }
    if (!siegeOn() && Math.random() < D.DYN.eventChance && G.ui.event) { ev = D.EVENTS[Math.floor(Math.random() * D.EVENTS.length)]; G.ui.event(ev); }
  }
  /* a cada novo dia, aliados enviam tributo */
  function newDay() {
    var n = G.allyCount(), mt = G.state.map ? G.mapTribute() : 0;
    if (G.state.map && G.state.army) { econDay(); }
    if (G.state.dynasty && G.mapAvailable()) { dailyEvent(); }
    if (mt > 0) {
      G.state.inv.shell += mt;
      G.ui.toast('Tributo dos territórios aliados: +' + mt + ' colares de conchas.');
    }
    if (G.state.flags.path === 'paz' && G.state.stats.resolved && G.state.inv) {
      G.state.inv.shell += D.PEACE_TRIBUTE;
      G.ui.toast('Comércio com os estrangeiros: +' + D.PEACE_TRIBUTE + ' colares de conchas.');
    }
    if (n > 0 && G.state.inv) {
      var tv = n * (D.ALLY_TRIBUTE + (G.hasTech('comercio') ? 1 : 0));
      G.state.inv.shell += tv;
      G.ui.toast('Tributo dos aliados: +' + tv + ' colares de conchas.');
    }
  }
  /* ------------------------------------------------------------------ mapa estrategico do Brasil (Etapa 07) */
  G.stateDef = function (id) { for (var i = 0; i < D.STATES.length; i++) { if (D.STATES[i].id === id) { return D.STATES[i]; } } return null; };
  /* liberado ao concluir o Capitulo IV */
  G.mapAvailable = function () {
    var q = G.state.quest, i, idx = 0;
    for (i = 0; i < D.QUESTS.length; i++) { if (D.QUESTS[i].id === q.id) { idx = i; } }
    return idx > D.MAP.unlockIdx || (idx === D.MAP.unlockIdx && q.done);
  };
  function mapNear(id) {
    var d = G.stateDef(id), m = G.state.map, k, o;
    for (k in m.explored) { if (m.explored.hasOwnProperty(k) && m.explored[k]) { o = G.stateDef(k); if (o && o.id !== id && Math.abs(o.c - d.c) <= 1 && Math.abs(o.r - d.r) <= 1) { return true; } } }
    return false;
  }
  /* home | allied | explored | frontier (pode ser explorado) | unknown */
  G.stateStatus = function (id) {
    var m = G.state.map;
    if (id === m.home) { return 'home'; }
    if (m.owned[id]) { return 'owned'; }
    if (m.allied[id]) { return 'allied'; }
    if (m.explored[id]) { return 'explored'; }
    return mapNear(id) ? 'frontier' : 'unknown';
  };
  G.exploreWhy = function (id) {
    var st = G.state, s = G.stateStatus(id);
    if (!G.mapAvailable()) { return 'O mapa é liberado ao concluir o Capítulo IV.'; }
    if (s === 'unknown') { return 'Longe demais: explore os territórios vizinhos primeiro.'; }
    if (s !== 'frontier') { return 'Território já explorado.'; }
    if (!G.canAfford(D.MAP.exploreCost)) { return 'A expedição custa 2 colares de conchas.'; }
    return '';
  };
  G.exploreState = function (id) {
    var st = G.state, why = G.exploreWhy(id), k;
    if (why) { G.ui.toast(why); return false; }
    for (k in D.MAP.exploreCost) { if (D.MAP.exploreCost.hasOwnProperty(k)) { st.inv[k] -= D.MAP.exploreCost[k]; } }
    st.map.explored[id] = true; G.addXp(20);
    G.ui.toast('Expedição concluída: ' + G.stateDef(id).name + ' explorado.');
    G.ui.refresh(); G.save(false);
    return true;
  };
  G.relCost = function (id) { return D.MAP.relCost * G.stateDef(id).val; };
  G.relWhy = function (id) {
    var s = G.stateStatus(id);
    if (!G.mapAvailable()) { return 'O mapa é liberado ao concluir o Capítulo IV.'; }
    if (s === 'home') { return 'Este é o seu território.'; }
    if (s === 'allied') { return 'Já são aliados.'; }
    if (s !== 'explored') { return 'Explore o território antes de estabelecer relações.'; }
    if (G.state.inv.shell < G.relCost(id)) { return 'Faltam colares de conchas: ' + G.relCost(id) + '.'; }
    return '';
  };
  G.relState = function (id) {
    var st = G.state, why = G.relWhy(id);
    if (why) { G.ui.toast(why); return false; }
    st.inv.shell -= G.relCost(id); st.map.allied[id] = true;
    st.player.prestige += G.stateDef(id).val; G.addXp(40 + 10 * G.stateDef(id).val);
    G.ui.toast('Relações estabelecidas com o povo ' + G.stateDef(id).ref + ' (' + G.stateDef(id).name + ').');
    G.ui.refresh(); G.save(false);
    return true;
  };
  G.mapCount = function (kind) {
    var n = 0, k, m = G.state.map, src = kind === 'allied' ? m.allied : m.explored;
    for (k in src) { if (src.hasOwnProperty(k) && src[k]) { n++; } }
    return n;
  };
  /* tributo diario dos territorios aliados: ceil(riqueza / 2) colares cada */
  G.mapTribute = function () {
    var t = 0, k, m = G.state.map;
    for (k in m.owned) { if (m.owned.hasOwnProperty(k) && m.owned[k]) { t += G.stateDef(k).val; } }
    for (k in m.allied) { if (m.allied.hasOwnProperty(k) && m.allied[k]) { t += Math.ceil(G.stateDef(k).val / 2); } }
    return t;
  };

  /* ------------------------------------------------------------------ exercito e conquista (Etapa 08) */
  G.landCount = function () { var n = 1, k, o = G.state.map.owned; for (k in o) { if (o.hasOwnProperty(k) && o[k]) { n++; } } return n; };
  G.campCount = function () { var n = 0, ss = G.state.structs, i; for (i = 0; i < ss.length; i++) { if (ss[i].type === 'camp') { n++; } } return n; };
  G.armyCap = function () { return D.ARMY.baseCap + D.ARMY.capPerLand * G.landCount() + D.ARMY.capPerCamp * G.campCount(); };
  G.armyCount = function () { var n = 0, i; for (i = 0; i < D.UNITS.length; i++) { n += G.state.army[D.UNITS[i].id] || 0; } return n; };
  G.unitDef = function (id) { for (var i = 0; i < D.UNITS.length; i++) { if (D.UNITS[i].id === id) { return D.UNITS[i]; } } return null; };
  G.armyPower = function () {
    var p = { atk: 0, def: 0, hp: 0 }, i, u, n, mult = 1 + (G.hasTech('armas') ? D.ARMY.techAtk : 0);
    for (i = 0; i < D.UNITS.length; i++) { u = D.UNITS[i]; n = G.state.army[u.id] || 0; p.atk += u.atk * n * mult; p.def += u.def * n; p.hp += u.hp * n; }
    return p;
  };
  G.trainWhy = function (id) {
    var u = G.unitDef(id);
    if (!u) { return 'Unidade desconhecida.'; }
    if (!G.campCount()) { return 'Construa um campo de treino para formar tropas.'; }
    if (G.armyCount() >= G.armyCap()) { return 'Exército no limite (' + G.armyCap() + '). Conquiste territórios ou construa outro campo.'; }
    if (!G.canAfford(u.cost)) { return 'Faltam materiais para treinar.'; }
    return '';
  };
  G.train = function (id) {
    var st = G.state, why = G.trainWhy(id), u = G.unitDef(id), k;
    if (why) { G.ui.toast(why); return false; }
    for (k in u.cost) { if (u.cost.hasOwnProperty(k)) { st.inv[k] -= u.cost[k]; } }
    st.army[id] = (st.army[id] || 0) + 1; G.addXp(4);
    G.ui.refresh(); G.save(false);
    return true;
  };
  G.dismissUnit = function (id) {
    if ((G.state.army[id] || 0) > 0) { G.state.army[id]--; G.ui.refresh(); G.save(false); return true; }
    return false;
  };
  /* distancia em territorios ate o inicial */
  G.stateDist = function (id) {
    var a = G.stateDef(id), h = G.stateDef(G.state.map.home);
    return Math.max(Math.abs(a.c - h.c), Math.abs(a.r - h.r));
  };
  G.enemyFor = function (id) { var e = D.enemyOf(G.stateDef(id).val, G.stateDist(id)); return e; };
  function adjOwned(id) {
    var d = G.stateDef(id), m = G.state.map, k, o;
    var list = [m.home], kk;
    for (kk in m.owned) { if (m.owned.hasOwnProperty(kk) && m.owned[kk]) { list.push(kk); } }
    for (k = 0; k < list.length; k++) { o = G.stateDef(list[k]); if (o.id !== id && Math.abs(o.c - d.c) <= 1 && Math.abs(o.r - d.r) <= 1) { return true; } }
    return false;
  }
  G.attackWhy = function (id) {
    var s = G.stateStatus(id);
    if (!G.mapAvailable()) { return 'O mapa é liberado ao concluir o Capítulo IV.'; }
    if (s === 'home' || s === 'owned') { return 'Este território já é seu.'; }
    if (s === 'allied') { return 'Aliados não podem ser atacados.'; }
    if (s === 'unknown' || s === 'frontier') { return 'Explore o território antes de atacar.'; }
    if (!adjOwned(id)) { return 'Só dá para atacar territórios vizinhos aos seus.'; }
    if (G.armyCount() < 1) { return 'Você não tem tropas. Treine unidades em Exército.'; }
    return '';
  };
  /* simulacao em rodadas; devolve o relatorio completo (a interface apenas reproduz) */
  function simBattle(a, e) {
    var aHP = a.hp, dHP = e.hp, aHP0 = a.hp, dHP0 = e.hp, rounds = [], r, rd1, rd2, dmgD, dmgA;
    for (r = 1; r <= D.ARMY.rounds && aHP > 0 && dHP > 0; r++) {
      rd1 = 0.85 + Math.random() * 0.3; rd2 = 0.85 + Math.random() * 0.3;
      dmgD = Math.max(1, a.atk * Math.max(0, aHP / aHP0) * rd1 - e.def * D.ARMY.defSoak);
      dmgA = Math.max(1, e.atk * Math.max(0, dHP / dHP0) * rd2 - a.def * D.ARMY.defSoak);
      dHP -= dmgD; aHP -= dmgA;
      rounds.push({ aHp: Math.max(0, aHP), dHp: Math.max(0, dHP), dmgA: Math.round(dmgA), dmgD: Math.round(dmgD) });
    }
    return { rounds: rounds, win: (dHP / dHP0) < (aHP / aHP0) || (dHP <= 0 && aHP > 0), aLeft: Math.max(0, aHP / aHP0), dLeft: Math.max(0, dHP / dHP0) };
  }
  G.attackState = function (id) {
    var st = G.state, why = G.attackWhy(id), def = G.stateDef(id), a = G.armyPower(), e = G.enemyFor(id), i, u, lost = {}, out;
    if (why) { G.ui.toast(why); return null; }
    out = simBattle(a, e);
    var aCount0 = G.armyCount();
    var frac = 1 - out.aLeft;
    for (i = 0; i < D.UNITS.length; i++) {
      u = D.UNITS[i]; var n = st.army[u.id] || 0, l = Math.min(n, Math.max(0, Math.ceil(n * frac - 0.05)));
      st.army[u.id] = n - l; lost[u.id] = l;
    }
    var rep = { id: id, name: def.name, win: out.win, rounds: out.rounds, aHP0: a.hp, dHP0: e.hp, atk: Math.round(a.atk), enemyAtk: e.atk, lost: lost, loot: 0, aCount: aCount0, eCount: Math.max(3, Math.min(14, Math.round(Math.min(14, aCount0) * e.hp / Math.max(1, a.hp)))) };
    if (out.win) {
      st.map.owned[id] = true; st.stats.conquered++;
      rep.loot = D.ARMY.lootPerVal * def.val; st.inv.shell += rep.loot;
      st.player.prestige += 2 * def.val; st.player.rep += def.val; G.addXp(100 + 40 * def.val);
      G.ui.toast('Vitória! ' + def.name + ' agora faz parte do seu território.');
    } else {
      G.addXp(15); G.ui.toast('Derrota em ' + def.name + '. Reforce o exército e tente de novo.');
    }
    G.lastBattle = rep;
    G.ui.refresh(); G.save(false);
    return rep;
  };

  /* ------------------------------------------------------------------ tecnologias e eras (Capitulo V) */
  G.hasTech = function (id) { return !!(G.state && G.state.techs && G.state.techs[id]); };
  G.techCount = function () { var n = 0, k; if (!G.state || !G.state.techs) { return 0; } for (k in G.state.techs) { if (G.state.techs.hasOwnProperty(k) && G.state.techs[k]) { n++; } } return n; };
  G.techDef = function (id) { for (var i = 0; i < D.TECHS.length; i++) { if (D.TECHS[i].id === id) { return D.TECHS[i]; } } return null; };
  G.hasHall = function () { var ss = G.state.structs, i; for (i = 0; i < ss.length; i++) { if (ss[i].type === 'hall') { return true; } } return false; };
  G.researchWhy = function (id) {
    var t = G.techDef(id);
    if (!t) { return 'Tecnologia desconhecida.'; }
    if (G.hasTech(id)) { return 'Já pesquisada.'; }
    if (!G.hasHall()) { return 'Construa a Casa do Conselho para pesquisar.'; }
    if (!G.canAfford(t.cost)) { return 'Faltam materiais para pesquisar.'; }
    return '';
  };
  G.research = function (id) {
    var st = G.state, why = G.researchWhy(id), t = G.techDef(id), k;
    if (why) { G.ui.toast(why); return false; }
    for (k in t.cost) { if (t.cost.hasOwnProperty(k)) { st.inv[k] -= t.cost[k]; } }
    st.techs[id] = true;
    if (id === 'ervas') { st.player.maxhp += 10; st.player.hp += 10; }
    st.player.prestige += 2; G.addXp(40);
    G.ui.toast('Tecnologia pesquisada: ' + t.name + '.');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  /* capitulos concluidos -> era atual */
  G.era = function () {
    var q = G.state.quest, i, idx = 0;
    for (i = 0; i < D.QUESTS.length; i++) { if (D.QUESTS[i].id === q.id) { idx = i; } }
    return D.ERAS[Math.min(D.ERAS.length - 1, idx + (q.done ? 1 : 0))];
  };
  /* ------------------------------------------------------------------ estrangeiros (Capitulo VI) */
  G.strangerSpot = { x: D.STRANGERS.x, z: D.STRANGERS.z };
  /* o acampamento aparece quando a missao comeca e continua depois dela */
  function spawnStrangers() {
    var st = G.state, i, r, a, x, z, sp = null, h;
    if (!st || !st.flags.strangersCamp) { return; }
    for (r = 0; r <= 14 && !sp; r += 2) {
      for (a = 0; a < 12 && !sp; a++) {
        x = D.STRANGERS.x + Math.cos(a * 0.5236) * r; z = D.STRANGERS.z + Math.sin(a * 0.5236) * r;
        if (Math.abs(x) > Wd.HS - 10 || Math.abs(z) > Wd.HS - 10) { continue; }
        if (Wd.terrainAt(x, z) === TERR.WATER || Wd.riverDist(x, z) < 6) { continue; }
        sp = { x: x, z: z };
      }
    }
    sp = sp || { x: D.STRANGERS.x, z: D.STRANGERS.z };
    G.strangerSpot = sp;
    for (i = 0; i < G.world.res.length; i++) { var o = G.world.res[i]; if ((o.x - sp.x) * (o.x - sp.x) + (o.z - sp.z) * (o.z - sp.z) < 9 * 9 && !st.res[o.id]) { o.dead = true; } }
    G.tribeStructs.push({ type: 'ship', x: sp.x, z: sp.z - 4.5, rot: 0.3, prog: 1 });
    for (i = 0; i < 2; i++) { G.tribeStructs.push({ type: 'house', x: sp.x + (i ? 5.5 : -5.5), z: sp.z + 1.5, rot: i ? 0.6 : -0.6, prog: 1 }); }
    G.tribeStructs.push({ type: 'fire', x: sp.x, z: sp.z + 1, rot: 0, prog: 1, lit: true });
    if (st.war.state === 'active') { return; } // soldados hostis entram por spawnRaiders
    if (st.flags.path === 'guerra') { return; }
    var spal = { skin: D.SKIN_TONES[0], cloth: [150, 154, 164], cloth2: [140, 36, 36], hair: [120, 80, 40] };
    G.npcs.push({ id: 'duarte', chief: false, stranger: true, name: D.STRANGERS.name, role: 'Capitão do navio', x: sp.x + 1.4, z: sp.z + 2.4, hx: sp.x + 1.4, hz: sp.z + 2.4,
      pal: { skin: D.SKIN_TONES[0], cloth: [40, 60, 120], cloth2: [200, 170, 60], hair: [60, 40, 24] }, st: 'idle', t: 2, yaw: 3, phase: 0, mv: 0, act: 0 });
    for (i = 0; i < 2; i++) {
      G.npcs.push({ id: 'soldado' + i, stranger: true, name: 'Soldado', role: 'Soldado estrangeiro', x: sp.x + (i ? 2.8 : -2.4), z: sp.z + 3, hx: sp.x + (i ? 2.8 : -2.4), hz: sp.z + 3,
        pal: spal, st: 'idle', t: 2 + i, yaw: 3, phase: 0, mv: 0, act: 0 });
    }
  }
  G.meetStrangers = function () {
    var st = G.state;
    if (!st.stats.met) { st.stats.met = 1; G.addXp(40); G.ui.toast('Você encontrou os estrangeiros do mar.'); checkQuest(); G.save(false); }
  };
  /* paz: presentes ao capitao; guerra: soldados do acampamento atacam */
  G.chooseStrangers = function (path) {
    var st = G.state, i;
    if (st.flags.path) { return false; }
    st.flags.path = path; st.stats.choice = 1;
    if (path === 'guerra') {
      st.war = { state: 'active', left: D.WAR.n };
      for (i = G.npcs.length - 1; i >= 0; i--) { if (G.npcs[i].stranger) { G.npcs.splice(i, 1); } }
      for (i = 0; i < D.WAR.n; i++) { G.raiders.push(makeRaider(D.WAR.n, i, true)); }
      G.ui.toast('Os estrangeiros pegam em armas! Derrote os ' + D.WAR.n + ' soldados.');
    } else {
      G.ui.toast('Você estende a mão ao capitão. Entregue presentes para firmar a paz.');
    }
    G.addXp(30); checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  G.peaceWhy = function () {
    var st = G.state;
    if (st.flags.path !== 'paz') { return 'Escolha a paz primeiro.'; }
    if (st.stats.resolved) { return 'A paz já foi selada.'; }
    if (!G.canAfford(D.PEACE_COST)) { return 'Faltam presentes: 10 colares de conchas e 5 mandioca.'; }
    return '';
  };
  G.sealPeace = function () {
    var st = G.state, why = G.peaceWhy(), k;
    if (why) { G.ui.toast(why); return false; }
    for (k in D.PEACE_COST) { if (D.PEACE_COST.hasOwnProperty(k)) { st.inv[k] -= D.PEACE_COST[k]; } }
    st.stats.resolved = 1; st.player.rep += 15; st.player.prestige += 10; G.addXp(90);
    G.ui.toast('Paz selada! Os estrangeiros comerciarão com a aldeia (+' + D.PEACE_TRIBUTE + ' colares por dia).');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  function endWar() {
    var st = G.state;
    st.war.state = 'done'; st.stats.resolved = 1;
    st.inv.shell += D.WAR.loot; st.player.rep += 5; st.player.prestige += 8; G.addXp(120);
    G.ui.toast('Os estrangeiros foram expulsos! Despojos: +' + D.WAR.loot + ' colares de conchas.');
    checkQuest(); G.save(false);
  }
  G.startQuest6 = function () {
    var st = G.state;
    if (st.quest.id === 'q_estrangeiros') { return false; }
    st.quest = { id: 'q_estrangeiros', done: false };
    st.flags.strangersCamp = true;
    spawnStrangers();
    G.ui.toast('Missão iniciada: Velas no horizonte. Um navio encalhou ao norte.');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  G.startQuest5 = function () {
    var st = G.state;
    if (st.quest.id === 'q_ascensao') { return false; }
    st.quest = { id: 'q_ascensao', done: false };
    G.ui.toast('Missão iniciada: A era do conhecimento. Construa a Casa do Conselho.');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  G.startQuest4 = function () {
    var st = G.state;
    if (st.quest.id === 'q_nacao') { return false; }
    st.quest = { id: 'q_nacao', done: false };
    G.ui.toast('Missão iniciada: Povos do rio. Procure os povos vizinhos (veja Mochila → Aldeia).');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };

  /* ------------------------------------------------------------------ guerreiros e invasores (Capitulo III) */
  function warriorPal(i) {
    var sk = D.SKIN_TONES[(i + 1) % D.SKIN_TONES.length];
    return { skin: sk, cloth: [150, 40, 36], cloth2: [235, 220, 170], hair: [20, 14, 10] };
  }
  function raiderPal(i) {
    return { skin: D.SKIN_TONES[(i + 2) % D.SKIN_TONES.length], cloth: [52, 52, 64], cloth2: [120, 30, 30], hair: [10, 8, 8] };
  }
  function nearestCamp(x, z) {
    var ss = G.state.structs, i, best = null, bd = 1e9;
    for (i = 0; i < ss.length; i++) {
      if (ss[i].type !== 'camp') { continue; }
      var d = (ss[i].x - x) * (ss[i].x - x) + (ss[i].z - z) * (ss[i].z - z);
      if (d < bd) { bd = d; best = ss[i]; }
    }
    return best;
  }
  function makeWarrior(w) {
    var camp = nearestCamp(G.state.player.x, G.state.player.z), bx = camp ? camp.x : Wd.START.x, bz = camp ? camp.z : Wd.START.z;
    return { id: 'g' + w.id, wid: w.id, warrior: true, name: w.name, role: 'Guerreiro', x: bx + 1.8, z: bz + 1.2, hx: bx, hz: bz, pal: warriorPal(w.id),
      st: 'idle', t: 1, yaw: 0, phase: 0, mv: 0, act: 0, hp: 70, maxhp: 70, down: 0, atk: 0, tool: 'spear' };
  }
  function spawnWarriors() {
    var st = G.state, i;
    if (!st || !st.warriors) { return; }
    for (i = 0; i < st.warriors.length; i++) { G.npcs.push(makeWarrior(st.warriors[i])); }
  }
  G.warriorCap = function () {
    var ss = G.state.structs, i, n = 0;
    for (i = 0; i < ss.length; i++) { if (ss[i].type === 'camp') { n++; } }
    var lead = G.hasTech('lideranca') ? 2 : 0;
    return Math.min(D.WARRIOR_MAX + lead, n * 3 + lead);
  };
  G.warriorCount = function () { return G.state.warriors.length; };
  G.canRecruit = function () {
    var q = G.state.quest;
    if (q.id === 'q_abrigo') { return 'Conclua o Capítulo I para recrutar guerreiros.'; }
    if (!nearestCamp(0, 0)) { return 'Construa um campo de treino: é onde os guerreiros se reúnem.'; }
    if (G.warriorCount() >= G.warriorCap()) { return 'Cada campo de treino abriga 3 guerreiros. Construa outro para ter mais.'; }
    if (!G.canAfford(D.WARRIOR_COST)) { return 'Faltam 6 madeira e 4 pedra para armar um guerreiro.'; }
    return '';
  };
  G.recruitWarrior = function () {
    var st = G.state, why = G.canRecruit();
    if (why) { G.ui.toast(why); return false; }
    var w = { id: st.nextWarriorId++, name: D.WARRIOR_NAMES[(st.nextWarriorId - 2) % D.WARRIOR_NAMES.length] };
    for (var k in D.WARRIOR_COST) { if (D.WARRIOR_COST.hasOwnProperty(k)) { st.inv[k] -= D.WARRIOR_COST[k]; } }
    st.warriors.push(w); G.npcs.push(makeWarrior(w));
    G.addXp(20); G.ui.toast(w.name + ' jurou defender a aldeia.');
    checkQuest(); G.ui.refresh(); G.save(false);
    return true;
  };
  G.dismissWarrior = function (id) {
    var st = G.state, i;
    for (i = st.warriors.length - 1; i >= 0; i--) { if (st.warriors[i].id === id) { st.warriors.splice(i, 1); } }
    for (i = G.npcs.length - 1; i >= 0; i--) { if (G.npcs[i].warrior && G.npcs[i].wid === id) { G.npcs.splice(i, 1); } }
    G.ui.refresh(); G.save(false);
  };

  /* invasores: nao sao salvos individualmente, apenas quantos restam (st.raid.left) */
  function makeRaider(n, idx, stranger) {
    if (stranger) {
      var sp = G.strangerSpot;
      return { raider: true, stranger: true, aggro: false, name: 'Soldado estrangeiro', x: sp.x + Math.cos(idx * 1.05) * 3.5, z: sp.z + Math.sin(idx * 1.05) * 3.5, yaw: 0, pal: { skin: D.SKIN_TONES[0], cloth: [150, 154, 164], cloth2: [140, 36, 36], hair: [120, 80, 40] },
        phase: 0, mv: 0, act: 0, hp: D.WAR.hp, maxhp: D.WAR.hp, dmg: D.WAR.dmg, speed: D.WAR.speed, atk: 0, flash: 0, dead: false, tool: 'spear' };
    }
    var a = (idx / Math.max(1, n)) * 1.6 - 0.8 + 2.4, r = 38;
    var x = Wd.START.x + Math.cos(a) * r, z = Wd.START.z + Math.sin(a) * r;
    x = clamp(x, -Wd.HS + 6, Wd.HS - 6); z = clamp(z, -Wd.HS + 6, Wd.HS - 6);
    if (Wd.terrainAt(x, z) === TERR.WATER) { x = Wd.START.x - 30; z = Wd.START.z + 14; }
    return { raider: true, name: 'Invasor', x: x, z: z, yaw: 0, pal: raiderPal(idx), phase: 0, mv: 0, act: 0, hp: D.RAID.hp, maxhp: D.RAID.hp, atk: 0, flash: 0, dead: false, tool: 'spear' };
  }
  function spawnRaiders() {
    var st = G.state, i;
    G.raiders = [];
    if (st && st.raid && st.raid.state === 'active') { for (i = 0; i < st.raid.left; i++) { G.raiders.push(makeRaider(st.raid.left, i)); } }
    if (st && st.war && st.war.state === 'active') { for (i = 0; i < st.war.left; i++) { G.raiders.push(makeRaider(st.war.left, i, true)); } }
    if (st && st.siege && st.siege.state === 'active') { spawnWave(); }
  }
  /* ---- defesas da base (v0.16): torres atiram; armadilhas disparam uma vez ---- */
  function enemiesNear(x, z, r) {
    var out = [], i, e, dx, dz;
    for (i = 0; i < G.raiders.length; i++) { e = G.raiders[i]; if (!e.dead) { dx = e.x - x; dz = e.z - z; if (dx * dx + dz * dz <= r * r) { out.push({ raider: e, d: dx * dx + dz * dz }); } } }
    for (i = 0; i < G.animals.length; i++) { e = G.animals[i]; if (!e.dead && e.hostile) { dx = e.x - x; dz = e.z - z; if (dx * dx + dz * dz <= r * r) { out.push({ animal: e, d: dx * dx + dz * dz }); } } }
    out.sort(function (a, b) { return a.d - b.d; });
    return out;
  }
  function hurtEnemy(h, dmg) {
    if (h.raider) { hitRaider(h.raider, dmg); }
    else { h.animal.hp -= dmg; h.animal.flash = 0.25; floater(h.animal.x, 1.6, h.animal.z, '-' + Math.round(dmg), '#ff9a8a'); if (h.animal.hp <= 0) { killAnimal(h.animal); } }
  }
  function updateDefenses(dt) {
    var ss = G.state.structs, i, s, near;
    for (i = ss.length - 1; i >= 0; i--) {
      s = ss[i];
      if (s.type === 'tower') {
        s.cd = (s.cd || 0) - dt;
        if (s.cd <= 0) {
          near = enemiesNear(s.x, s.z, D.DEF.towerRange);
          if (near.length) { s.cd = D.DEF.towerEvery; s.shot = 0.25; if (G.sound) { G.sound('tower'); } hurtEnemy(near[0], D.DEF.towerDmg); } else { s.cd = 0.3; }
        }
        if (s.shot > 0) { s.shot -= dt; }
      } else if (s.type === 'trap') {
        near = enemiesNear(s.x, s.z, D.DEF.trapRadius);
        if (near.length) {
          floater(s.x, 1.2, s.z, 'ARMADILHA!', '#ffd54a');
          hurtEnemy(near[0], D.DEF.trapDmg);
          ss.splice(i, 1);
          G.ui.refresh();
        }
      }
    }
  }
  function hitRaider(rd, dmg) {
    rd.hp -= dmg; rd.flash = 0.25;
    floater(rd.x, 1.9, rd.z, '-' + Math.round(dmg), '#ff9a8a');
    if (rd.hp <= 0 && !rd.dead) {
      rd.dead = true;
      var st = G.state;
      st.stats.kills++; st.stats.raiders++;
      if (rd.siege) { siegeKill(rd); return; }
      if (rd.stranger) {
        st.war.left = Math.max(0, st.war.left - 1);
        G.addXp(35); G.ui.toast('Soldado estrangeiro derrotado!');
        if (st.war.left <= 0) { endWar(); }
        return;
      }
      st.raid.left = Math.max(0, st.raid.left - 1);
      G.addXp(25); G.ui.toast('Invasor derrotado!');
      if (st.raid.left <= 0) { endRaid(); }
    }
  }
  function endRaid() {
    var st = G.state;
    st.raid.state = 'done'; st.stats.raid = 1;
    G.addXp(40); st.player.rep += 5;
    G.ui.toast('Os invasores recuaram. A aldeia está a salvo!');
    checkQuest(); G.save(false);
  }
  function raiderTarget(rd) {
    var p = G.state.player, best = { x: p.x, z: p.z, w: null, d: Math.sqrt((p.x - rd.x) * (p.x - rd.x) + (p.z - rd.z) * (p.z - rd.z)) }, i, n, d;
    for (i = 0; i < G.npcs.length; i++) {
      n = G.npcs[i];
      if (!n.warrior || n.down > 0) { continue; }
      d = Math.sqrt((n.x - rd.x) * (n.x - rd.x) + (n.z - rd.z) * (n.z - rd.z));
      if (d < best.d) { best = { x: n.x, z: n.z, w: n, d: d }; }
    }
    return best;
  }
  function updateRaider(rd, dt) {
    rd.mv = 0;
    if (rd.flash > 0) { rd.flash -= dt; }
    if (rd.atk > 0) { rd.atk -= dt; }
    if (rd.act > 0) { rd.act -= dt; }
    var t = raiderTarget(rd), dmgR = rd.dmg || D.RAID.dmg;
    if (rd.stranger && !rd.aggro) { if (t.d > 22) { return; } rd.aggro = true; }
    if (t.d > 1.5) { walkTo(rd, t.x, t.z, rd.speed || D.RAID.speed, dt, 0.4); }
    else {
      rd.yaw = Math.atan2(t.x - rd.x, t.z - rd.z);
      if (rd.atk <= 0) {
        rd.atk = 1.3; rd.act = 0.5;
        if (t.w) { t.w.hp -= dmgR + 1; floater(t.w.x, 1.8, t.w.z, '-' + (dmgR + 1), '#ff6a6a'); if (t.w.hp <= 0) { t.w.down = 25; t.w.hp = 0; t.w.st = 'idle'; } }
        else { G.damagePlayer(dmgR); }
      }
    }
  }
  /* guerreiro: segue o jogador, ataca invasores e onças proximas; ferido, cai e volta ao campo */
  function updateWarrior(n, dt) {
    var p = G.state.player, i, tgt = null, td = 1e9, d, e;
    n.mv = 0;
    if (n.atk > 0) { n.atk -= dt; }
    if (n.act > 0) { n.act -= dt; }
    if (n.down > 0) {
      n.down -= dt;
      if (n.down <= 0) { n.hp = n.maxhp; var c = nearestCamp(n.x, n.z); if (c) { n.x = c.x + 1.8; n.z = c.z + 1.2; } }
      return;
    }
    for (i = 0; i < G.raiders.length; i++) {
      e = G.raiders[i];
      if (e.dead) { continue; }
      d = Math.sqrt((e.x - n.x) * (e.x - n.x) + (e.z - n.z) * (e.z - n.z));
      if (d < td && d < 26) { td = d; tgt = e; }
    }
    if (!tgt) {
      for (i = 0; i < G.animals.length; i++) {
        e = G.animals[i];
        if (e.dead || e.kind !== 'jaguar' || e.st !== 'chase') { continue; }
        d = Math.sqrt((e.x - n.x) * (e.x - n.x) + (e.z - n.z) * (e.z - n.z));
        if (d < td && d < 14) { td = d; tgt = e; }
      }
    }
    if (tgt) {
      if (td > 1.6) { walkTo(n, tgt.x, tgt.z, 3.6, dt, 0.35); }
      else {
        n.yaw = Math.atan2(tgt.x - n.x, tgt.z - n.z);
        if (n.atk <= 0) {
          n.atk = 1.1; n.act = 0.5;
          var dmg = 8 + (hasTool('spear') ? 2 : 0) + (G.hasTech('armas') ? 4 : 0) + (G.state.flags.teach === 'lanca' ? 3 : 0);
          if (tgt.raider) { hitRaider(tgt, dmg); }
          else { tgt.hp -= dmg; tgt.flash = 0.25; floater(tgt.x, 1.5, tgt.z, '-' + dmg, '#ff9a8a'); if (tgt.hp <= 0) { killAnimal(tgt); } }
        }
      }
      return;
    }
    var dp = Math.sqrt((p.x - n.x) * (p.x - n.x) + (p.z - n.z) * (p.z - n.z));
    var ang = n.wid * 2.1, ox = p.x + Math.cos(ang) * 3.2, oz = p.z + Math.sin(ang) * 3.2;
    if (dp > 5) { walkTo(n, ox, oz, dp > 14 ? 5.2 : 3.4, dt, 0.35); }
    if (n.hp < n.maxhp) { n.hp = Math.min(n.maxhp, n.hp + dt * 1.5); }
  }
  /* ciclo da invasao: aviso -> ataque -> fim */
  function updateRaid(dt) {
    var st = G.state, r = st.raid, i;
    if (st.quest.id !== 'q_guerreiros' || st.quest.done) { return; }
    if (r.state === 'idle') {
      if (st.stats.camp && st.warriors.length >= 3) {
        r.state = 'warn'; r.t = D.RAID.delay;
        G.ui.toast('Batedores avisam: invasores se aproximam! Preparem-se.');
      }
    } else if (r.state === 'warn') {
      r.t -= dt;
      if (r.t <= 0) {
        r.state = 'active'; r.left = D.RAID.n; G.raiders = [];
        for (i = 0; i < D.RAID.n; i++) { G.raiders.push(makeRaider(D.RAID.n, i)); }
        G.ui.toast('Os invasores chegaram! Defenda a aldeia.');
      }
    }
  }

  /* ------------------------------------------------------------------ o grande cerco (Capitulo IX)
   * st.siege: { state: idle | pause | active | done, wave (0-2), left (soldados), boss (vencido?), t }. Os inimigos nao sao salvos um a um. */
  function siegeOn() { var s = G.state && G.state.siege; return !!s && (s.state === 'active' || s.state === 'pause'); }
  G.siegeOn = siegeOn;
  function spawnFleet() {
    var st = G.state, sp = G.strangerSpot, i, x, z;
    if (!st || st.quest.id !== 'q_retorno' || !st.siege || st.siege.state === 'done') { return; }
    for (i = 0; i < 3; i++) {
      x = sp.x - 15 + i * 15; z = sp.z - 13;
      G.tribeStructs.push({ type: 'ship', fleet: true, x: x, z: z, rot: 0.2 - i * 0.2, prog: 1 });
    }
  }
  /* quem luta ao seu lado: marujos de Duarte (paz) ou guerreiros dos povos aliados (guerra) */
  function spawnGuests() {
    var st = G.state, i, paz = st && st.flags.path !== 'guerra', w, td, al = [];
    for (i = G.npcs.length - 1; i >= 0; i--) { if (G.npcs[i].guest) { G.npcs.splice(i, 1); } }
    if (!siegeOn()) { return; }
    for (i = 0; i < D.TRIBES.length; i++) { if (st.tribes[D.TRIBES[i].id] && st.tribes[D.TRIBES[i].id].ally) { al.push(D.TRIBES[i]); } }
    for (i = 0; i < D.SIEGE.guests; i++) {
      w = makeWarrior({ id: 900 + i, name: '' }); w.guest = true;
      td = al.length ? al[i % al.length] : D.TRIBES[0];
      w.name = paz ? 'Marujo de Duarte' : 'Guerreiro do ' + td.tribe; w.role = 'Veio ajudar na defesa';
      w.pal = paz ? { skin: D.SKIN_TONES[0], cloth: [40, 60, 120], cloth2: [200, 170, 60], hair: [60, 40, 24] } : { skin: D.SKIN_TONES[td.skin], cloth: td.cloth, cloth2: [235, 220, 170], hair: [20, 14, 10] };
      w.x = Wd.START.x + 2 + i * 1.4; w.z = Wd.START.z + 4;
      G.npcs.push(w);
    }
  }
  function spawnWave() {
    var s = G.state.siege, i, n = s.left + (s.wave === 2 && !s.boss ? 1 : 0), r, b = D.SIEGE.boss;
    G.raiders = [];
    for (i = 0; i < n; i++) {
      r = makeRaider(n, i); r.siege = true; r.name = 'Soldado da frota'; r.hp = r.maxhp = D.SIEGE.hp; r.dmg = D.SIEGE.dmg; r.speed = D.SIEGE.speed;
      r.pal = { skin: D.SKIN_TONES[0], cloth: [120, 124, 134], cloth2: [140, 36, 36], hair: [70, 50, 30] };
      if (s.wave === 2 && !s.boss && i === n - 1) {
        r.bossMan = true; r.name = b.name; r.hp = r.maxhp = b.hp; r.dmg = b.dmg; r.speed = b.speed;
        r.pal = { skin: D.SKIN_TONES[0], cloth: [120, 24, 30], cloth2: [220, 180, 70], hair: [200, 200, 205] };
      }
      G.raiders.push(r);
    }
  }
  G.beaconWhy = function () {
    var st = G.state;
    if (st.quest.id !== 'q_retorno' || st.stats.beacon) { return 'O sinal já foi aceso.'; }
    if ((st.stats.towers || 0) < 2) { return 'Erga 2 torres de vigia primeiro.'; }
    if (st.warriors.length < 5) { return 'Reúna 5 guerreiros primeiro.'; }
    return '';
  };
  G.lightBeacon = function () {
    var st = G.state, why = G.beaconWhy();
    if (why) { G.ui.toast(why); return false; }
    st.stats.beacon = 1; st.siege = { state: 'pause', wave: 0, left: 0, t: 10, boss: false };
    spawnGuests();
    if (G.sound) { G.sound('horn'); }
    G.ui.toast('O sinal está aceso. A frota se move! A primeira investida vem aí.');
    checkQuest(); G.ui.refresh(); G.save(false); return true;
  };
  function updateSiege(dt) {
    var s = G.state.siege;
    if (!s || s.state !== 'pause') { return; }
    s.t -= dt;
    if (s.t > 0) { return; }
    s.state = 'active'; s.left = D.SIEGE.waves[s.wave]; s.boss = false;
    spawnWave();
    if (G.sound) { G.sound('horn'); }
    G.ui.toast(s.wave === 2 ? 'Última investida! O Comandante Falcão lidera o ataque.' : (s.wave + 1) + 'ª investida: ' + s.left + ' soldados avançam sobre a aldeia!');
    G.ui.refresh(); G.save(false);
  }
  function siegeKill(rd) {
    var st = G.state, s = st.siege, i;
    if (rd.bossMan) {
      s.boss = true; s.left = 0; G.addXp(200);
      for (i = 0; i < G.raiders.length; i++) { G.raiders[i].dead = true; } /* sem comandante, os demais se rendem */
    } else {
      s.left = Math.max(0, s.left - 1); G.addXp(30); G.ui.toast('Soldado da frota derrotado!');
    }
    if (s.left > 0 || (s.wave === 2 && !s.boss)) { return; }
    st.stats.siege = s.wave + 1;
    if (s.wave < 2) {
      s.wave++; s.state = 'pause'; s.t = D.SIEGE.pause;
      G.ui.toast('A investida foi rechaçada! Respire: outra vem em instantes.');
      G.ui.refresh(); G.save(false); return;
    }
    s.state = 'done'; st.inv.shell += D.SIEGE.loot; st.player.prestige += 15; st.player.rep += 10;
    for (i = G.tribeStructs.length - 1; i >= 0; i--) { if (G.tribeStructs[i].fleet) { G.tribeStructs.splice(i, 1); } }
    spawnGuests();
    checkQuest(); G.ui.refresh(); G.save(false);
    if (G.ui.siegeWon) { G.ui.siegeWon(); }
  }

  /* ------------------------------------------------------------------ atualizacao principal */
  G.update = function (dt) {
    if (!G.running) { return; }
    var st = G.state, p = st.player, i;
    st.playtime += dt;
    if (G.hurt > 0) { G.hurt -= dt; }
    if (G.bonk > 0) { G.bonk -= dt; }

    /* transicao de descanso */
    if (G.fade) {
      G.fade.t += dt;
      if (!G.fade.done && G.fade.t >= G.fade.dur * 0.5) { G.fade.done = true; finishRest(); }
      if (G.fade.t >= G.fade.dur) { G.fade = null; }
    }

    /* tempo */
    st.time += dt * 4;
    if (st.time >= 1440) { st.time -= 1440; st.day++; newDay(); }

    /* movimento */
    var inp = G.input, moving = false, speedNow = 0;
    var mag = Math.sqrt(inp.ix * inp.ix + inp.iy * inp.iy);
    if (!G.act && !G.fade && mag > 0.12) {
      if (mag > 1) { inp.ix /= mag; inp.iy /= mag; mag = 1; }
      var s = Math.sin(G.cam.yaw), c = Math.cos(G.cam.yaw);
      var mx = -s * inp.iy + c * inp.ix, mz = -c * inp.iy - s * inp.ix;
      var wantRun = inp.run && p.energy > 6;
      var sp = (wantRun ? 5.6 * (1 + 0.04 * sk('corredor')) : 3.2) * Math.min(1, mag);
      if (p.energy <= 0) { sp *= 0.7; }
      if (Wd.terrainAt(p.x, p.z) === TERR.WATER) { sp *= 0.55; }
      var tgt = Math.atan2(mx, mz), dy = tgt - p.yaw;
      while (dy > Math.PI) { dy -= 6.2832; } while (dy < -Math.PI) { dy += 6.2832; }
      p.yaw += dy * Math.min(1, dt * 14);
      var nx = p.x + mx / (mag || 1) * sp * dt * (mag > 0 ? 1 : 0), nz = p.z + mz / (mag || 1) * sp * dt;
      var ox = p.x, oz = p.z;
      pushOut(nx, nz, 0.38, tmp);
      p.x = tmp.x; p.z = tmp.z;
      speedNow = sp; moving = true;
      st.stats.steps += Math.sqrt((p.x - ox) * (p.x - ox) + (p.z - oz) * (p.z - oz));
      if (wantRun) { p.energy = Math.max(0, p.energy - dt * 1.4 * (1 - 0.2 * sk('corredor'))); }
      G.pAnim.phase += dt * sp * 2.3;
    }
    var mvT = moving ? Math.min(1, speedNow / 3.2) : 0;
    G.pAnim.mv += (mvT - G.pAnim.mv) * Math.min(1, dt * 10);

    /* 1a pessoa: o jogador sempre olha para onde a camera aponta */
    if (G.fpv) { p.yaw = G.cam.yaw + Math.PI; }
    /* camera suave */
    G.cam.x += (p.x - G.cam.x) * Math.min(1, dt * 9);
    G.cam.z += (p.z - G.cam.z) * Math.min(1, dt * 9);

    /* acao em andamento */
    if (G.act) {
      var a = G.act;
      a.t += dt;
      if (!a.hit && a.t >= a.dur * 0.55) { a.hit = true; applyHit(); }
      if (a.t >= a.dur) {
        G.act = null;
        /* repeticao enquanto o botao estiver pressionado */
        if (inp.interact && !G.build) { findTarget(); G.interact(true); }
        else if (inp.attack && !G.build) { G.attack(); }
      }
    } else if (!G.build && !G.fade) {
      if (inp.attack) { G.attack(); }
      else if (inp.interact) { findTarget(); G.interact(true); }
    }

    /* sobrevivencia */
    p.food = Math.max(0, p.food - dt * 0.12);
    p.water = Math.max(0, p.water - dt * 0.17);
    if (!moving && !G.act) { p.energy = Math.min(100, p.energy + dt * 0.5); } else { p.energy = Math.max(0, p.energy - dt * 0.04); }
    if (p.food <= 0 || p.water <= 0) { p.hp -= dt * 1.2; if (p.hp <= 0) { faint(); } }
    else if (p.food > 45 && p.water > 45 && p.hp < p.maxhp) { p.hp = Math.min(p.maxhp, p.hp + dt * 0.6 * (G.hasTech('ervas') ? 1.6 : 1)); }

    /* plantacoes */
    for (i = 0; i < st.structs.length; i++) {
      var sf = st.structs[i];
      if (sf.type === 'farm' && sf.stage === 1) {
        sf.grow += dt * 4 * (1 + 0.15 * sk('lavrador') + (G.hasTech('agri') ? 0.3 : 0)) / D.GROW_MIN;
        if (sf.grow >= 1) { sf.grow = 1; sf.stage = 2; G.ui.toast('A mandioca está pronta para colher!'); G.ui.refresh(); }
      }
    }

    /* construcao e alvo */
    if (G.build) { updateBuildGhost(); G.target = null; }
    else if (!G.act) { findTarget(); }

    /* recursos renascendo */
    questT += dt;
    var res = G.world.res;
    if (questT >= 1) {
      for (var key in st.res) {
        if (st.res.hasOwnProperty(key)) {
          var rr = res[key]; st.res[key].t -= questT; rr.t = st.res[key].t;
          if (rr.t <= 0) { rr.dead = false; rr.hp = rr.maxhp; delete st.res[key]; }
        }
      }
      checkQuest();
      questT = 0;
    }
    for (i = 0; i < res.length; i++) { if (res[i].shake > 0) { res[i].shake -= dt; } }

    /* NPCs e animais */
    for (i = 0; i < G.npcs.length; i++) {
      if (G.npcs[i].worker) { updateWorker(G.npcs[i], dt); } else if (G.npcs[i].warrior) { updateWarrior(G.npcs[i], dt); } else { updateNpc(G.npcs[i], dt); }
    }
    updateRaid(dt); updateSiege(dt);
    for (i = 0; i < G.raiders.length; i++) { if (!G.raiders[i].dead) { updateRaider(G.raiders[i], dt); } }
    updateDefenses(dt);
    updateDog(dt);
    if (T.Audio) { T.Audio.update(dt, G.isNight() ? 1 : 0, moving, speedNow); }
    for (i = 0; i < G.animals.length; i++) {
      var an = G.animals[i];
      if (an.dead) {
        an.respawn -= dt;
        if (an.respawn <= 0) { G.animals[i] = makeAnimal(an.big ? 'tapir' : (an.ema ? 'ema' : an.kind), an.region); }
      } else { updateAnimal(an, dt); }
    }

    /* textos flutuantes */
    for (i = G.floaters.length - 1; i >= 0; i--) { G.floaters[i].t += dt; if (G.floaters[i].t > 1.4) { G.floaters.splice(i, 1); } }

    /* salvamento automatico */
    autosaveT += dt;
    if (autosaveT >= 25) { autosaveT = 0; G.save(false); }
  };

  /* depuracao para testes automatizados */
  G.debugTeleport = function (x, z) { var p = G.state.player; p.x = x; p.z = z; G.cam.x = x; G.cam.z = z; };
  G.nearestRes = function (type, ax, az) {
    var best = null, bd = 1e9;
    for (var i = 0; i < G.world.res.length; i++) {
      var o = G.world.res[i];
      if (o.type !== type || o.dead) { continue; }
      var d = (o.x - ax) * (o.x - ax) + (o.z - az) * (o.z - az);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  };
})();
