/* TEX ORIGINS - cloud.js
 * Salvamento na nuvem e placar (Supabase). OPCIONAL: o jogo funciona 100% sem este arquivo.
 * ES5 puro, XMLHttpRequest. Usa apenas a chave PUBLICA (publishable) do projeto; nenhum segredo aqui.
 * O jogo em andamento e copiado sozinho a cada 2 minutos (desligavel em Ajustes); nunca por cima de um jogo mais avancado.
 * O jogador guarda um "codigo de nuvem" aleatorio; o servidor so armazena o hash (SHA-256) dele.
 * Todo o acesso passa por funcoes RPC (cloud_save, cloud_load, submit_score, top_scores); as tabelas nao tem acesso direto.
 */
(function () {
  'use strict';
  var T = window.TEX, G = T.Game;
  var URL_BASE = 'https://vmzfqtfkwcwqsyjxzmby.supabase.co';
  var PUB_KEY = 'sb_publishable_E7I5RRYrtMDS3l4aWmCf9Q_m4jPp72t';
  var CODE_KEY = 'texorigins_cloud_code';
  var C = T.Cloud = {};

  function randomCode() {
    var chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', out = 'TEX-', i, n = 28, arr = null, c = window.crypto || window.msCrypto;
    if (c && c.getRandomValues && window.Uint8Array) { arr = new Uint8Array(n); c.getRandomValues(arr); }
    for (i = 0; i < n; i++) {
      out += chars.charAt((arr ? arr[i] : Math.floor(Math.random() * 256)) % chars.length);
      if (i % 7 === 6 && i < n - 1) { out += '-'; }
    }
    return out;
  }
  /* codigo de nuvem deste aparelho (criado na primeira vez que for pedido) */
  C.code = function () {
    var c = T.store.get(CODE_KEY);
    if (!c) { c = randomCode(); T.store.set(CODE_KEY, c); }
    return c;
  };
  C.setCode = function (c) {
    var m = /TEX-[A-Z0-9]{7}(?:-[A-Z0-9]{7}){3}/.exec(String(c || '').toUpperCase().replace(/\s+/g, '')), old = T.store.get(CODE_KEY);
    if (!m) { return false; }
    if (old && old !== m[0]) { T.store.set(CODE_KEY + '_anterior', old); }
    T.store.set(CODE_KEY, m[0]); C.resetChecks(); return true;
  };
  function rpc(name, args, cb) {
    var x;
    try { x = new XMLHttpRequest(); } catch (e) { cb('Rede indisponível.'); return; }
    x.open('POST', URL_BASE + '/rest/v1/rpc/' + name, true);
    x.setRequestHeader('Content-Type', 'application/json');
    x.setRequestHeader('apikey', PUB_KEY);
    x.timeout = 45000; /* o banco gratuito hiberna: a primeira resposta pode demorar */
    x.onreadystatechange = function () {
      var r;
      if (x.readyState !== 4) { return; }
      if (x.status >= 200 && x.status < 300) {
        try { r = x.responseText ? JSON.parse(x.responseText) : null; } catch (e2) { cb('Resposta inválida.'); return; }
        cb(null, r);
      } else { cb(x.status ? 'Erro do servidor (' + x.status + ').' : 'Sem conexão com a internet.'); }
    };
    x.ontimeout = function () { /* readyState 4 ja trata */ };
    try { x.send(JSON.stringify(args)); } catch (e3) { cb('Falha ao enviar.'); }
  }
  /* cada espaco (1 a 3) tem a sua copia na nuvem: codigo + "/" + espaco; "/1a" guarda o jogo anterior daquele espaco */
  function slotKey(slot, old) { return C.code() + '/' + slot + (old ? 'a' : ''); }
  function brief(s) { return s && s.player ? { name: s.name, level: s.player.level, day: s.day, cls: s.cls, savedAt: s.savedAt, playtime: s.playtime || 0, created: s.created } : null; }
  C.fetch = function (slot, cb) {
    rpc('cloud_load', { p_key: slotKey(slot) }, function (err, data) { cb(err, data, brief(data)); });
  };
  /* traz a copia da nuvem para o espaco; o jogo que estava nele fica guardado (G.undoSlot) */
  C.load = function (slot, cb) {
    C.fetch(slot, function (err, data) {
      var msg;
      if (err) { cb(err); return; }
      if (!data) { cb('Não há cópia na nuvem para o espaço ' + slot + '.'); return; }
      msg = G.importSave(JSON.stringify(data), slot);
      if (!msg) { checked[slot] = data.created; }
      cb(msg || null);
    });
  };

  /* ---- copia automatica ---- */
  var AUTO_KEY = 'texorigins_cloud_auto', EVERY = 120000, checked = {}, busy = false, again = null, fails = 0, nextTry = 0, sent = {};
  C.status = { state: 'idle', at: 0, msg: '', remote: null, slot: 0 };
  C.onchange = function () {};
  /* em desenvolvimento (localhost) nao envia sozinho, para nao encher a nuvem real com jogos de teste */
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname) && !window.TEX_CLOUD_TEST;
  C.isAuto = function () { return !LOCAL && T.store.get(AUTO_KEY) !== '0'; };
  C.setAuto = function (on) { T.store.set(AUTO_KEY, on ? '1' : '0'); if (on) { nextTry = 0; } C.onchange(); };
  function setStatus(state, msg, remote, slot) {
    C.status.state = state; C.status.msg = msg || ''; C.status.remote = remote || null; C.status.slot = slot || 0;
    if (state === 'ok') { C.status.at = Date.now(); }
    C.onchange();
  }
  /* compara com o que esta na nuvem antes do primeiro envio, para nunca apagar um jogo mais avancado de outro aparelho */
  function verdict(st, r) {
    if (!r) { return 'send'; }
    if (r.created === st.created) { return r.playtime > (st.playtime || 0) + 30 ? 'ahead' : 'send'; }
    if (r.playtime < 60) { return 'send'; }
    return (st.playtime || 0) < 300 && sentFresh === st.created ? 'archive' : 'other';
  }
  var sentFresh = 0;
  C.freshGame = function () { if (G.state) { sentFresh = G.state.created; nextTry = 0; } };
  function push(slot, data, cb) {
    rpc('cloud_save', { p_key: slotKey(slot), p_data: data }, function (err) {
      if (!err) { sent[slot] = data.created + ':' + Math.floor(data.playtime || 0); }
      cb(err);
    });
  }
  C.save = function (cb, force) {
    var st, slot;
    cb = cb || function () {};
    if (!G.state || !G.running) { cb('Nenhum jogo em andamento.'); return; }
    if (busy) { again = { cb: cb, force: force }; return; }
    /* fotografia do jogo agora: se o jogador sair no meio do envio, vai o estado certo */
    G.save(false);
    st = JSON.parse(JSON.stringify(G.state)); slot = st.slot;
    if (!slot) { cb('Nenhum jogo em andamento.'); return; }
    busy = true; if (C.status.state !== 'ok') { setStatus('sending'); }
    function done(err, kind, remote) {
      busy = false;
      if (kind) { setStatus(kind, err, remote, slot); }
      else if (err) { fails++; nextTry = Date.now() + Math.min(600000, 30000 * Math.pow(2, fails - 1)); setStatus('error', err); }
      else { fails = 0; nextTry = Date.now() + EVERY; checked[slot] = st.created; setStatus('ok'); }
      cb(err || null);
      if (again) { var a = again; again = null; C.save(a.cb, a.force); }
    }
    if (force || checked[slot] === st.created) { push(slot, st, done); return; }
    C.fetch(slot, function (err, data, r) {
      var v;
      if (err) { done(err); return; }
      v = verdict(st, r);
      if (v === 'send') { push(slot, st, done); }
      else if (v === 'archive') {
        rpc('cloud_save', { p_key: slotKey(slot, true), p_data: data }, function (e2) { if (e2) { done(e2); } else { push(slot, st, done); } });
      } else {
        nextTry = Date.now() + 3600000;
        done(v === 'ahead' ? 'A nuvem tem este mesmo jogo mais avançado, salvo em outro aparelho.' : 'A nuvem guarda outro jogo neste espaço.', 'conflict', r);
      }
    });
  };
  /* chamado de tempos em tempos e nos momentos importantes (capitulo concluido, sair do jogo) */
  C.auto = function (now) {
    var st = G.state;
    if (!C.isAuto() || !st || !G.running || !st.slot || busy || C.status.state === 'conflict' && C.status.slot === st.slot) { return; }
    if (!now && Date.now() < nextTry) { return; }
    if (sent[st.slot] === st.created + ':' + Math.floor(st.playtime || 0)) { return; }
    if (C.status.state === 'conflict') { C.status.state = 'idle'; }
    C.save();
  };
  /* ao fechar ou trocar de pagina o navegador cancela o XMLHttpRequest em curso. O fetch com keepalive continua
   * depois de a pagina fechar (limite de 64 KB). So serve se este jogo ja foi comparado com a nuvem; senao, envio comum. */
  var leftKey = '';
  C.leave = function () {
    var st = G.state, slot, key, body;
    if (!C.isAuto() || !st || !G.running || !st.slot) { return; }
    slot = st.slot; key = st.created + ':' + Math.floor(st.playtime || 0);
    if (sent[slot] === key || leftKey === key) { return; }
    if (C.status.state === 'conflict' && C.status.slot === slot) { return; }
    body = JSON.stringify({ p_key: slotKey(slot), p_data: st });
    if (checked[slot] !== st.created || !window.fetch || !window.Request || !('keepalive' in window.Request.prototype) || unescape(encodeURIComponent(body)).length > 60000) { C.auto(true); return; }
    leftKey = key;
    window.fetch(URL_BASE + '/rest/v1/rpc/cloud_save', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: PUB_KEY }, body: body }).then(function (r) {
      if (r.ok) { sent[slot] = key; if (!busy) { nextTry = Date.now() + EVERY; setStatus('ok'); } } else { leftKey = ''; }
    }, function () { leftKey = ''; });
  };
  /* o jogo ficou parado em segundo plano: outro aparelho pode ter avancado; compara de novo antes do proximo envio */
  C.recheck = function () { checked = {}; leftKey = ''; };
  C.resetChecks = function () { checked = {}; sent = {}; nextTry = 0; fails = 0; C.status.state = 'idle'; C.status.at = 0; };
  C.link = function () { return window.location.href.split('#')[0].split('?')[0] + '#nuvem=' + C.code(); };
  C.submit = function (cb) {
    var st = G.state, lands;
    if (!st) { cb('Nenhum jogo em andamento.'); return; }
    lands = G.goalValue ? G.goalValue('land') : 0;
    rpc('submit_score', { p_key: C.code(), p_name: st.name, p_civ: st.civ, p_prestige: Math.floor(st.player.prestige), p_lands: lands, p_heirs: st.dynasty ? st.dynasty.heirs : 0, p_won: !!(st.dynasty && st.dynasty.won) }, function (err) { cb(err); });
  };
  C.top = function (cb) { rpc('top_scores', { p_limit: 10 }, cb); };
})();
