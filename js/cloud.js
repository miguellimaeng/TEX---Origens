/* TEX ORIGINS - cloud.js
 * Salvamento na nuvem e placar (Supabase). OPCIONAL: o jogo funciona 100% sem este arquivo.
 * ES5 puro, XMLHttpRequest. Usa apenas a chave PUBLICA (publishable) do projeto; nenhum segredo aqui.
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
    c = String(c || '').replace(/^\s+|\s+$/g, '');
    if (c.length < 24 || c.length > 100) { return false; }
    T.store.set(CODE_KEY, c); return true;
  };
  function rpc(name, args, cb) {
    var x;
    try { x = new XMLHttpRequest(); } catch (e) { cb('Rede indisponível.'); return; }
    x.open('POST', URL_BASE + '/rest/v1/rpc/' + name, true);
    x.setRequestHeader('Content-Type', 'application/json');
    x.setRequestHeader('apikey', PUB_KEY);
    x.timeout = 15000;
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
  C.save = function (cb) {
    if (!G.state) { cb('Nenhum jogo em andamento.'); return; }
    rpc('cloud_save', { p_key: C.code(), p_data: G.state }, function (err) { cb(err); });
  };
  /* baixa o save da nuvem e grava no espaco (slot) indicado; o jogador usa "Continuar" depois */
  C.load = function (slot, cb) {
    rpc('cloud_load', { p_key: C.code() }, function (err, data) {
      var msg;
      if (err) { cb(err); return; }
      if (!data) { cb('Não há save na nuvem para este código.'); return; }
      msg = G.importSave(JSON.stringify(data), slot);
      cb(msg || null);
    });
  };
  C.submit = function (cb) {
    var st = G.state, lands;
    if (!st) { cb('Nenhum jogo em andamento.'); return; }
    lands = G.goalValue ? G.goalValue('land') : 0;
    rpc('submit_score', { p_key: C.code(), p_name: st.name, p_civ: st.civ, p_prestige: Math.floor(st.player.prestige), p_lands: lands, p_heirs: st.dynasty ? st.dynasty.heirs : 0, p_won: !!(st.dynasty && st.dynasty.won) }, function (err) { cb(err); });
  };
  C.top = function (cb) { rpc('top_scores', { p_limit: 10 }, cb); };
})();
