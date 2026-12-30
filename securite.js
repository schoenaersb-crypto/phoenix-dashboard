/* Phoenix — identité de l'appareil.
   Ajoute aux appels vers notre moteur un identifiant propre à cet appareil et, pour la
   caisse, la clé reçue à la connexion. Si ce fichier manque, les pages marchent comme avant. */
(function () {
  'use strict';
  if (!window.fetch || window.PHX_SECU) return;
  window.PHX_SECU = 1;
  var MOTEUR = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec(\?|$)/;
  var CAISSE = { caisse_vente: 1, caisse_z: 1, caisse_carte_equipe: 1, pointage: 1, carte_lire: 1, carte_vente: 1, carte_annule: 1, carte_resas: 1 };
  function lit(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function ecrit(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function cle() {
    var c = lit('phx_cle_appareil');
    if (c.length < 32 && window.crypto && crypto.getRandomValues) {
      var o = new Uint8Array(24); crypto.getRandomValues(o);
      c = Array.prototype.map.call(o, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      ecrit('phx_cle_appareil', c);
    }
    return c;
  }
  var origine = window.fetch;
  window.fetch = function (url, opt) {
    var corps = null;
    try {
      if (typeof url === 'string' && MOTEUR.test(url) && opt && typeof opt.body === 'string') {
        corps = JSON.parse(opt.body);
        if (corps && typeof corps === 'object' && !Array.isArray(corps)) {
          corps.cle_appareil = cle();
          if (CAISSE[corps.action]) { var j = lit('phx_jeton_caisse'); if (j) corps.jeton_caisse = j; }
          opt = Object.assign({}, opt, { body: JSON.stringify(corps) });
        } else corps = null;
      }
    } catch (e) { corps = null; }
    var p = origine.call(window, url, opt);
    if (corps && corps.action === 'caisse_login') {
      p.then(function (r) { return r.clone().json(); })
       .then(function (r) { if (r && r.ok && r.jeton) ecrit('phx_jeton_caisse', r.jeton); })
       .catch(function () {});
    }
    return p;
  };
})();
