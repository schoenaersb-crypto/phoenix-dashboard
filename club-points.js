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
  /* Textes par langue. {n} {v} {p} {e} : nombres venus du moteur. */
  var T = {
  fr:{ titre:'Vos points', soit:'Soit {v} € de remise sur la nourriture à votre prochaine visite.', encore:'Points manquants pour {v} € de remise : {n}.',
    regle:'1 € de nourriture = {e} point, {p} points = {v} € de remise sur la nourriture. Les boissons ne comptent pas. Non cumulable avec une promotion sur la même addition.',
    ajouter:'Ajouter un ticket', code:'Code imprimé sur le ticket', ok:'Ajouter mes points', dix:'Le code du ticket a dix caractères.',
    habitudes:'Retenir mes habitudes : ma table, ce que nous buvons et mangeons, pour mieux m\'accueillir. Seule l\'équipe du restaurant les voit. Si je décoche, elles sont effacées.',
    gagne:'Points ajoutés : {n}.', promo:'Et une promotion pour la prochaine fois !', rate:'Pas de réponse. Réessayez dans un instant.',
    note:'C\'est noté, merci.', effacees:'Vos habitudes sont effacées.',
    inconnu:'Ce ticket n\'est pas encore arrivé, ou le code est faux. Réessayez dans quelques minutes.', deja:'Ce ticket est déjà dans votre espace.',
    autre:'Ce ticket a déjà été ajouté par un autre membre.', ancien:'Ce ticket a plus de 30 jours, il ne peut plus être ajouté.', trop:'Trois tickets par jour au maximum. Revenez demain.' },
  es:{ titre:'Sus puntos', soit:'Son {v} € de descuento en la comida en su próxima visita.', encore:'Puntos que faltan para {v} € de descuento: {n}.',
    regle:'1 € de comida = {e} punto, {p} puntos = {v} € de descuento en la comida. Las bebidas no cuentan. No acumulable con una promoción en la misma cuenta.',
    ajouter:'Añadir un tique', code:'Código impreso en el tique', ok:'Añadir mis puntos', dix:'El código del tique tiene diez caracteres.',
    habitudes:'Recordar mis costumbres: mi mesa, lo que bebemos y comemos, para atenderme mejor. Solo las ve el equipo del restaurante. Si desmarco la casilla, se borran.',
    gagne:'Puntos añadidos: {n}.', promo:'¡Y una promoción para la próxima vez!', rate:'Sin respuesta. Inténtelo de nuevo en un momento.',
    note:'Anotado, gracias.', effacees:'Sus costumbres se han borrado.',
    inconnu:'Este tique aún no ha llegado o el código es incorrecto. Inténtelo de nuevo en unos minutos.', deja:'Este tique ya está en su espacio.',
    autre:'Otro socio ya ha añadido este tique.', ancien:'Este tique tiene más de 30 días y ya no se puede añadir.', trop:'Máximo tres tiques al día. Vuelva mañana.' },
  en:{ titre:'Your points', soit:'That is €{v} off food on your next visit.', encore:'Points still needed for €{v} off: {n}.',
    regle:'€1 of food = {e} point, {p} points = €{v} off food. Drinks do not count. Cannot be combined with an offer on the same bill.',
    ajouter:'Add a receipt', code:'Code printed on the receipt', ok:'Add my points', dix:'The receipt code has ten characters.',
    habitudes:'Remember my habits: my table, what we drink and eat, to welcome me better. Only the restaurant team sees them. If I untick this box, they are deleted.',
    gagne:'Points added: {n}.', promo:'And an offer for next time!', rate:'No answer. Please try again in a moment.',
    note:'Noted, thank you.', effacees:'Your habits have been deleted.',
    inconnu:'This receipt has not arrived yet, or the code is wrong. Please try again in a few minutes.', deja:'This receipt is already in your account.',
    autre:'Another member has already added this receipt.', ancien:'This receipt is more than 30 days old and can no longer be added.', trop:'Three receipts a day at most. Please come back tomorrow.' },
  nl:{ titre:'Uw punten', soit:'Dat is € {v} korting op het eten bij uw volgende bezoek.', encore:'Nog nodig voor € {v} korting: {n} punten.',
    regle:'€ 1 aan eten = {e} punt, {p} punten = € {v} korting op het eten. Dranken tellen niet mee. Niet te combineren met een aanbieding op dezelfde rekening.',
    ajouter:'Een kassabon toevoegen', code:'Code op de kassabon', ok:'Mijn punten toevoegen', dix:'De code op de kassabon heeft tien tekens.',
    habitudes:'Mijn gewoontes onthouden: mijn tafel, wat wij drinken en eten, om mij beter te ontvangen. Alleen het team van het restaurant ziet ze. Als ik dit uitvink, worden ze gewist.',
    gagne:'Punten toegevoegd: {n}.', promo:'En een aanbieding voor de volgende keer!', rate:'Geen antwoord. Probeer het zo meteen opnieuw.',
    note:'Genoteerd, dank u.', effacees:'Uw gewoontes zijn gewist.',
    inconnu:'Deze kassabon is nog niet binnen, of de code is fout. Probeer het over enkele minuten opnieuw.', deja:'Deze kassabon staat al in uw account.',
    autre:'Een ander lid heeft deze kassabon al toegevoegd.', ancien:'Deze kassabon is ouder dan 30 dagen en kan niet meer worden toegevoegd.', trop:'Maximaal drie kassabonnen per dag. Kom morgen terug.' }
  };
  /* Erreur du moteur → clé de texte */
  var ERR = { 'ticket inconnu':'inconnu', 'deja ajoute':'deja', 'ticket deja utilise':'autre', 'ticket trop ancien':'ancien', 'trop de tickets':'trop' };
  function eur(v, l){ var n = Number(v||0).toFixed(2); return l === 'en' ? '€'+n : l === 'nl' ? '€ '+n.replace('.',',') : n.replace('.',',')+' €'; }
  function jour(s){ return s ? s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4) : ''; }
  var MESSAGE = null;

  function monte(bloc, club, appel, apres, langue){
    if(!bloc || !club || !club.regles) return;
    var L = T[langue] || T.fr, t = function(k, v){
      return L[k].replace(/\{(\w)\}/g, function(_, c){ return v && v[c] != null ? v[c] : ''; }); };
    var r = club.regles, bons = Math.floor(club.points / r.palier), reste = r.palier - club.points % r.palier;
    bloc.innerHTML = '<div class="carte" style="text-align:center">'
      + '<div class="etiq" style="justify-content:center">'+t('titre')+'</div>'
      + '<div style="font-size:46px;line-height:1.1" id="ptsN"></div>'
      + '<p style="font-size:14px;line-height:1.6;margin:8px 0 0" id="ptsQ"></p>'
      + '<label for="ptsC" style="text-align:left">'+t('ajouter')+'</label>'
      + '<input id="ptsC" type="text" maxlength="14" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="'+t('code')+'">'
      + '<button class="plein" id="ptsOk">'+t('ok')+'</button>'
      + '<div class="msg" id="ptsM" aria-live="polite"></div>'
      + '<div id="ptsL" style="text-align:left"></div>'
      + '<label class="coche" style="text-align:left"><input type="checkbox" id="ptsH"><span>'+t('habitudes')+'</span></label>'
      + '<div class="msg" id="ptsHM" aria-live="polite"></div></div>';
    var q = function(i){ return bloc.querySelector('#'+i); };
    q('ptsN').textContent = club.points;
    q('ptsQ').textContent = (bons ? t('soit',{v:bons*r.valeur}) : t('encore',{n:reste, v:r.valeur}))
      + ' ' + t('regle',{e:r.parEuro, p:r.palier, v:r.valeur});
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
        if(j && j.ok){ oublie(); MESSAGE = t('gagne',{n:j.points}) + (j.promo ? ' ' + t('promo') : ''); apres(j); return; }
        var e = j && j.error; if(ERR[e] && e !== 'ticket inconnu') oublie();
        q('ptsC').value = code; dit(t(ERR[e] || 'rate'));
      });
    }
    q('ptsOk').onclick = function(){ ajoute(q('ptsC').value); };
    q('ptsH').checked = !!club.habitudes;
    q('ptsH').onchange = function(){
      var c = q('ptsH'), v = c.checked; c.disabled = true;
      appel({ action:'client_habitudes', accord:v }).catch(function(){ return null; }).then(function(j){
        c.disabled = false; var ok = j && j.ok; if(ok) club.habitudes = v; else c.checked = !v;
        q('ptsHM').className = 'msg ' + (ok ? 'ok' : 'err');
        q('ptsHM').textContent = t(ok ? (v ? 'note' : 'effacees') : 'rate');
      });
    };
    var ticket = enAttente(); if(ticket) ajoute(ticket);
  }
  window.PhxPoints = { monte:monte };
})();
