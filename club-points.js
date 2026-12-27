/* Phoenix — « Mes points et mes tickets », dans l'espace du Club (27/12/2026).
   PhxPoints.monte(bloc, club, appel, apres) ; club vient de client_fiche. */
(function(){
  'use strict';
  /* Le QR d'un ticket ouvre espace.html#t=CODE : on garde le code le temps que le client se connecte. */
  var CLE = 'phx_ticket', m = /[#&]t=([A-Z0-9]{10})\b/i.exec(location.hash);
  if(m){
    try{ localStorage.setItem(CLE, JSON.stringify({ c:m[1].toUpperCase(), t:Date.now() })); }catch(e){}
    try{ history.replaceState(null, '', location.pathname + location.search); }catch(e){}
  }
  function enAttente(){
    try{ var a = JSON.parse(localStorage.getItem(CLE)||'null'); if(a && Date.now()-a.t < 864e5) return a.c; localStorage.removeItem(CLE); }catch(e){}
    return '';
  }
  function oublie(){ try{ localStorage.removeItem(CLE); }catch(e){} }
  var ERR = {
    'ticket inconnu':'Ce ticket n\'est pas encore arrivé, ou le code est faux. Réessayez dans quelques minutes.',
    'deja ajoute':'Ce ticket est déjà dans votre espace.',
    'ticket deja utilise':'Ce ticket a déjà été ajouté par un autre membre.',
    'ticket trop ancien':'Ce ticket a plus de 30 jours, il ne peut plus être ajouté.',
    'trop de tickets':'Trois tickets par jour au maximum. Revenez demain.'
  };
  function eur(v){ return Number(v||0).toFixed(2).replace('.',',')+' €'; }
  function jour(s){ return s ? s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4) : ''; }
  var MESSAGE = null;

  function monte(bloc, club, appel, apres){
    if(!bloc || !club || !club.regles) return;
    var r = club.regles, bons = Math.floor(club.points / r.palier), reste = r.palier - club.points % r.palier;
    bloc.innerHTML = '<div class="carte" style="text-align:center">'
      + '<div class="etiq" style="justify-content:center">Vos points</div>'
      + '<div style="font-size:46px;line-height:1.1" id="ptsN"></div>'
      + '<p style="font-size:14px;line-height:1.6;margin:8px 0 0" id="ptsQ"></p>'
      + '<label for="ptsC" style="text-align:left">Ajouter un ticket</label>'
      + '<input id="ptsC" type="text" maxlength="14" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code imprimé sur le ticket">'
      + '<button class="plein" id="ptsOk">Ajouter mes points</button>'
      + '<div class="msg" id="ptsM" aria-live="polite"></div>'
      + '<div id="ptsL" style="text-align:left"></div>'
      + '<label class="coche" style="text-align:left"><input type="checkbox" id="ptsH"><span>Retenir mes habitudes : ma table, ce que nous buvons et mangeons, pour mieux m\'accueillir. '
      + 'Seule l\'équipe du restaurant les voit. Si je décoche, elles sont effacées.</span></label>'
      + '<div class="msg" id="ptsHM" aria-live="polite"></div></div>';
    var q = function(i){ return bloc.querySelector('#'+i); };
    q('ptsN').textContent = club.points;
    q('ptsQ').textContent = (bons ? 'Soit ' + bons*r.valeur + ' € à déduire de votre prochaine addition. '
      : 'Encore ' + reste + (reste > 1 ? ' points' : ' point') + ' pour ' + r.valeur + ' € de remise. ') + '1 € payé = ' + r.parEuro + ' point, ' + r.palier + ' points = ' + r.valeur + ' €. Non cumulable avec une promotion sur la même addition.';
    (club.tickets||[]).forEach(function(x){
      var d = document.createElement('div'); d.style.cssText = 'display:flex;justify-content:space-between;font-size:14px;padding:7px 0';
      var a = document.createElement('span'), b = document.createElement('span');
      a.textContent = jour(x.date) + ' · ' + eur(x.total); b.textContent = '+' + x.points + (x.utilises ? ' / −' + x.utilises : '');
      d.appendChild(a); d.appendChild(b); q('ptsL').appendChild(d);
    });
    function dit(t, ok){ q('ptsM').className = 'msg ' + (ok ? 'ok' : 'err'); q('ptsM').textContent = t; }
    if(MESSAGE){ dit(MESSAGE, true); MESSAGE = null; }
    function ajoute(code){
      code = String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
      if(code.length !== 10){ dit('Le code du ticket a dix caractères.'); return; }
      q('ptsOk').disabled = true;
      appel({ action:'client_ticket', code:code }).catch(function(){ return null; }).then(function(j){
        q('ptsOk').disabled = false;
        if(j && j.ok){ oublie(); MESSAGE = '+' + j.points + ' points ajoutés.' + (j.promo ? ' Et une promotion pour la prochaine fois !' : ''); apres(j); return; }
        var e = j && j.error; if(ERR[e] && e !== 'ticket inconnu') oublie();
        q('ptsC').value = code; dit(ERR[e] || 'Pas de réponse. Réessayez dans un instant.');
      });
    }
    q('ptsOk').onclick = function(){ ajoute(q('ptsC').value); };
    q('ptsH').checked = !!club.habitudes;
    q('ptsH').onchange = function(){
      var c = q('ptsH'), v = c.checked; c.disabled = true;
      appel({ action:'client_habitudes', accord:v }).catch(function(){ return null; }).then(function(j){
        c.disabled = false; var ok = j && j.ok; if(ok) club.habitudes = v; else c.checked = !v;
        q('ptsHM').className = 'msg ' + (ok ? 'ok' : 'err');
        q('ptsHM').textContent = ok ? (v ? 'C\'est noté, merci.' : 'Vos habitudes sont effacées.') : 'Pas de réponse. Réessayez.';
      });
    };
    var t = enAttente(); if(t) ajoute(t);
  }
  window.PhxPoints = { monte:monte };
})();
