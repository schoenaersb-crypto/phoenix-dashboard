/* Phoenix — « Mes points et mes tickets », dans l'espace du Club (27/12/2026).
   PhxPoints.monte(bloc, club, appel, apres, langue) ; club vient de client_fiche. */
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
  /* Textes par langue. Les limites (24 heures, un par jour, quatre par mois) sont celles du moteur :
     club.regles.tickets. Les changer ici et dans le mode d'emploi si le moteur change. */
  var T = {
  fr:{ aide:'Votre carte n\'a pas été scannée ? Ajoutez votre propre ticket dans les 24 heures : un par jour de visite, quatre par mois. Il donne des points, sans tirage de cadeau.',
    ajouter:'Ajouter un ticket', code:'Code imprimé sur le ticket', ok:'Ajouter mes points', dix:'Le code du ticket a dix caractères.',
    habitudes:'Retenir mes habitudes : ma table, ce que nous buvons et mangeons, pour mieux m\'accueillir. Seule l\'équipe du restaurant les voit. Si je décoche, elles sont effacées.',
    gagne:'Points ajoutés : {n}.', rate:'Pas de réponse. Réessayez dans un instant.',
    note:'C\'est noté, merci.', effacees:'Vos habitudes sont effacées.',
    inconnu:'Ce ticket n\'est pas encore arrivé, ou le code est faux. Réessayez dans quelques minutes.', deja:'Ce ticket est déjà dans votre espace.',
    autre:'Ce ticket a déjà été ajouté par un autre membre.', ancien:'Ce ticket a plus de 24 heures, il ne peut plus être ajouté. La prochaine fois, montrez votre carte à table.', trop:'Votre visite de ce jour-là est déjà comptée.',
    mois:'Vous avez déjà ajouté quatre tickets en 30 jours. Montrez votre carte à table pour gagner vos points.' },
  es:{ aide:'¿No escanearon su tarjeta? Añada su propio tique en las 24 horas siguientes: uno por día de visita, cuatro al mes. Da puntos, sin sorteo de regalo.',
    ajouter:'Añadir un tique', code:'Código impreso en el tique', ok:'Añadir mis puntos', dix:'El código del tique tiene diez caracteres.',
    habitudes:'Recordar mis costumbres: mi mesa, lo que bebemos y comemos, para atenderme mejor. Solo las ve el equipo del restaurante. Si desmarco la casilla, se borran.',
    gagne:'Puntos añadidos: {n}.', rate:'Sin respuesta. Inténtelo de nuevo en un momento.',
    note:'Anotado, gracias.', effacees:'Sus costumbres se han borrado.',
    inconnu:'Este tique aún no ha llegado o el código es incorrecto. Inténtelo de nuevo en unos minutos.', deja:'Este tique ya está en su espacio.',
    autre:'Otro socio ya ha añadido este tique.', ancien:'Este tique tiene más de 24 horas y ya no se puede añadir. La próxima vez, enseñe su tarjeta en la mesa.', trop:'Su visita de ese día ya está contada.',
    mois:'Ya ha añadido cuatro tiques en 30 días. Enseñe su tarjeta en la mesa para ganar sus puntos.' },
  en:{ aide:'Was your card not scanned? Add your own receipt within 24 hours: one per day of visit, four a month. It earns points, without the gift draw.',
    ajouter:'Add a receipt', code:'Code printed on the receipt', ok:'Add my points', dix:'The receipt code has ten characters.',
    habitudes:'Remember my habits: my table, what we drink and eat, to welcome me better. Only the restaurant team sees them. If I untick this box, they are deleted.',
    gagne:'Points added: {n}.', rate:'No answer. Please try again in a moment.',
    note:'Noted, thank you.', effacees:'Your habits have been deleted.',
    inconnu:'This receipt has not arrived yet, or the code is wrong. Please try again in a few minutes.', deja:'This receipt is already in your account.',
    autre:'Another member has already added this receipt.', ancien:'This receipt is more than 24 hours old and can no longer be added. Next time, show your card at the table.', trop:'Your visit that day has already been counted.',
    mois:'You have already added four receipts in 30 days. Show your card at the table to earn your points.' },
  nl:{ aide:'Is uw kaart niet gescand? Voeg uw eigen kassabon toe binnen 24 uur: één per bezoekdag, vier per maand. U krijgt punten, zonder loting van een cadeau.',
    ajouter:'Een kassabon toevoegen', code:'Code op de kassabon', ok:'Mijn punten toevoegen', dix:'De code op de kassabon heeft tien tekens.',
    habitudes:'Mijn gewoontes onthouden: mijn tafel, wat wij drinken en eten, om mij beter te ontvangen. Alleen het team van het restaurant ziet ze. Als ik dit uitvink, worden ze gewist.',
    gagne:'Punten toegevoegd: {n}.', rate:'Geen antwoord. Probeer het zo meteen opnieuw.',
    note:'Genoteerd, dank u.', effacees:'Uw gewoontes zijn gewist.',
    inconnu:'Deze kassabon is nog niet binnen, of de code is fout. Probeer het over enkele minuten opnieuw.', deja:'Deze kassabon staat al in uw account.',
    autre:'Een ander lid heeft deze kassabon al toegevoegd.', ancien:'Deze kassabon is ouder dan 24 uur en kan niet meer worden toegevoegd. Toon de volgende keer uw kaart aan tafel.', trop:'Uw bezoek van die dag is al geteld.',
    mois:'U hebt al vier kassabonnen in 30 dagen toegevoegd. Toon uw kaart aan tafel om punten te verdienen.' }
  };
  /* Erreur du moteur → clé de texte */
  var ERR = { 'ticket inconnu':'inconnu', 'deja ajoute':'deja', 'ticket deja utilise':'autre', 'ticket trop ancien':'ancien', 'trop de tickets':'trop', 'trop de tickets mois':'mois' };
  function eur(v, l){ var n = Number(v||0).toFixed(2); return l === 'en' ? '€'+n : l === 'nl' ? '€ '+n.replace('.',',') : n.replace('.',',')+' €'; }
  function jour(s){ return s ? s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4) : ''; }
  var MESSAGE = null;

  function texte(langue){
    var L = T[langue] || T.fr;
    return function(k, v){ return L[k].replace(/\{(\w)\}/g, function(_, c){ return v && v[c] != null ? v[c] : ''; }); };
  }

  function monte(bloc, club, appel, apres, langue){
    if(!bloc || !club || !club.regles) return;
    var t = texte(langue);
    bloc.innerHTML = '<div class="carte">'
      + '<div class="etiq">'+t('ajouter')+'</div>'
      + '<p class="para">'+t('aide')+'</p>'
      + '<label for="ptsC">'+t('code')+'</label>'
      + '<input id="ptsC" type="text" maxlength="14" autocomplete="off" autocapitalize="characters" spellcheck="false">'
      + '<button class="plein" id="ptsOk">'+t('ok')+'</button>'
      + '<div class="msg" id="ptsM" aria-live="polite"></div>'
      + '<div id="ptsL"></div></div>';
    var q = function(i){ return bloc.querySelector('#'+i); };
    (club.tickets||[]).forEach(function(x){
      var d = document.createElement('div'); d.style.cssText = 'display:flex;justify-content:space-between;font-size:14px;padding:7px 0';
      var a = document.createElement('span'), b = document.createElement('span');
      a.textContent = jour(x.date) + ' · ' + eur(x.total, langue); b.textContent = '+' + x.points + (x.utilises ? ' / −' + x.utilises : '');
      d.appendChild(a); d.appendChild(b); q('ptsL').appendChild(d);
    });
    function dit(x, ok){ q('ptsM').className = 'msg ' + (ok ? 'ok' : 'err'); q('ptsM').textContent = x; }
    if(MESSAGE){ dit(MESSAGE, true); MESSAGE = null; }
    function ajoute(code){
      code = String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
      if(code.length !== 10){ dit(t('dix')); return; }
      q('ptsOk').disabled = true;
      appel({ action:'client_ticket', code:code }).catch(function(){ return null; }).then(function(j){
        q('ptsOk').disabled = false;
        if(j && j.ok){ oublie(); MESSAGE = t('gagne',{n:j.points}); apres(j); return; }
        var e = j && j.error; if(ERR[e] && e !== 'ticket inconnu') oublie();
        q('ptsC').value = code; dit(t(ERR[e] || 'rate'));
      });
    }
    q('ptsOk').onclick = function(){ ajoute(q('ptsC').value); };
    var ticket = enAttente(); if(ticket) ajoute(ticket);
  }
  /* L'accord sur les habitudes, dans l'écran du compte. */
  function habitudes(bloc, club, appel, langue){
    if(!bloc || !club) return;
    var t = texte(langue), q = function(i){ return bloc.querySelector('#'+i); };
    bloc.innerHTML = '<label class="coche"><input type="checkbox" id="ptsH"><span>'+t('habitudes')+'</span></label>'
      + '<div class="msg" id="ptsHM" aria-live="polite"></div>';
    q('ptsH').checked = !!club.habitudes;
    q('ptsH').onchange = function(){
      var c = q('ptsH'), v = c.checked; c.disabled = true;
      appel({ action:'client_habitudes', accord:v }).catch(function(){ return null; }).then(function(j){
        c.disabled = false; var ok = j && j.ok; if(ok) club.habitudes = v; else c.checked = !v;
        q('ptsHM').className = 'msg ' + (ok ? 'ok' : 'err');
        q('ptsHM').textContent = t(ok ? (v ? 'note' : 'effacees') : 'rate');
      });
    };
  }
  window.PhxPoints = { monte:monte, habitudes:habitudes, enAttente:enAttente };
})();
