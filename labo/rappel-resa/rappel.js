/* Labo — Rappels de réservation en un appui (prototype, 27/11/2026).
   Lit les lignes de l'onglet Reservations, enlève les doublons, garde le
   meilleur contact, choisit la langue du client et prépare le message de
   rappel (WhatsApp ou e-mail). RIEN n'est envoyé : c'est la personne de
   l'équipe qui appuie, et l'application WhatsApp/e-mail s'ouvre avec le texte.
   Fonctionne dans le navigateur (window.Rappel) et sous node (module.exports). */
(function (racine) {
  'use strict';

  var NOTRE_EMAIL = 'brasseriephoenixrestaurant@gmail.com';
  var NOTRE_TEL = '34744622975';
  var LANGS = ['fr', 'es', 'en', 'nl'];

  var JOURS = {
    fr: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
    es: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    nl: ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
  };
  var MOIS = {
    fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
    es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    nl: ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']
  };

  /* Date du jour à Madrid, en chaîne AAAA-MM-JJ (jamais toISOString : leçon du 26/11). */
  function aujourdhui(maintenant) {
    var d = maintenant || new Date();
    var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
    var o = {}; p.forEach(function (x) { o[x.type] = x.value; });
    return o.year + '-' + o.month + '-' + o.day;
  }
  function jourSemaine(iso) { var a = iso.split('-').map(Number); return new Date(Date.UTC(a[0], a[1] - 1, a[2], 12)).getUTCDay(); }
  function ajouterJours(iso, n) {
    var a = iso.split('-').map(Number); var d = new Date(Date.UTC(a[0], a[1] - 1, a[2] + n, 12));
    return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
  }
  function dateValide(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return false;
    var a = iso.split('-').map(Number);
    if (a[1] < 1 || a[1] > 12 || a[2] < 1 || a[2] > 31) return false;
    return ajouterJours(iso, 0) === iso;
  }

  /* Jours à rappeler aujourd'hui : demain ; le mercredi est fermé, donc le
     mardi on rappelle aussi jeudi (personne ne travaille le mercredi pour le faire). */
  function joursCibles(auj) {
    var demain = ajouterJours(auj, 1);
    var j = jourSemaine(auj);
    if (j === 3) return [];                       /* mercredi : restaurant fermé, pas de rappels */
    if (j === 2) return [ajouterJours(auj, 2)];   /* mardi : demain mercredi fermé -> jeudi */
    return [demain];
  }

  function normNom(n) {
    return String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean).sort().join(' ');
  }

  /* Contact -> {type:'wa'|'email'|'incomplet'|'aucun', valeur, motif} */
  function lireContact(c) {
    var s = String(c == null ? '' : c).trim();
    if (!s || s === '#ERROR!' || /^#[A-Z\/0!?]+/.test(s)) return { type: 'aucun', motif: s ? 'erreur du classeur (' + s + ')' : 'pas de contact' };
    if (/@/.test(s)) {
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(s)) return { type: 'aucun', motif: 'e-mail illisible' };
      if (s.toLowerCase() === NOTRE_EMAIL) return { type: 'aucun', motif: 'c\'est notre propre adresse' };
      return { type: 'email', valeur: s };
    }
    var plus = /^(\+|00)/.test(s);
    var chiffres = s.replace(/^\+/, '').replace(/^00/, '');
    if (plus) chiffres = chiffres.replace(/^(\d{1,3})\s*\(0\)\s*/, '$1');   /* « +32 (0)470… » : le (0) ne se compose pas */
    chiffres = chiffres.replace(/[\s.\-()\/]/g, '');
    if (!/^\d+$/.test(chiffres)) return { type: 'aucun', motif: 'numéro illisible' };
    if (chiffres === NOTRE_TEL) return { type: 'aucun', motif: 'c\'est notre propre numéro' };
    if (chiffres.length >= 10 && chiffres.length <= 15 && chiffres[0] !== '0' && (plus || !/^[67]\d{8}$/.test(chiffres))) return { type: 'wa', valeur: chiffres };
    /* Rien n'est deviné : un 9 chiffres en 6/7 PEUT être un mobile espagnol, l'équipe confirme d'un appui. */
    return { type: 'incomplet', valeur: s, motif: 'numéro sans indicatif pays', siEspagne: /^[67]\d{8}$/.test(chiffres) ? '34' + chiffres : '' };
  }
  function scoreContact(k) { return { wa: 3, email: 2, incomplet: 1, aucun: 0 }[k.type]; }

  function mots(liste) { return new RegExp('(?<![\\p{L}])(' + liste + ')(?![\\p{L}])', 'giu'); }
  var MOTS = {
    nl: mots('met|zonder|avond|graag|alstublieft|bedankt|personen|tafel|degustatiemenu|muzikale|nog|niet|bevestigd|hond|verjaardag|\\d+u'),
    es: mots('gracias|por favor|mesa|personas|cena|comida|perro|cumpleaños|tranquila'),
    fr: mots('merci|bonjour|chien|toujours|accepté|acceptée|personnes|svp|anniversaire|calme'),
    en: mots('please|thanks|thank you|dog|quiet|birthday|allergy|allergic|people')
  };

  /* Langue : 1) la note du client, 2) l'indicatif du numéro, 3) anglais. */
  function langue(r, contact) {
    var note = String(r.note || ''), best = '', max = 0;
    ['nl', 'es', 'fr', 'en'].forEach(function (l) { var m = note.match(MOTS[l]); var k = m ? m.length : 0; if (k > max) { max = k; best = l; } });
    if (best) return best;
    if (contact && contact.type === 'wa') {
      var v = contact.valeur;
      if (/^34/.test(v)) return 'es';
      if (/^31/.test(v)) return 'nl';
      if (/^(33|352|377)/.test(v)) return 'fr';
      if (/^32/.test(v)) return 'nl';   /* Belgique : NL par défaut, modifiable d'un appui */
      if (/^(44|353|1|46|47|45|358|49)/.test(v)) return 'en';
    }
    return 'en';
  }

  function pad(x) { return ('0' + x).slice(-2); }
  function normDate(v) {
    if (v instanceof Date && !isNaN(v)) return aujourdhui(v);
    var s = String(v == null ? '' : v).trim(), m;
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) s = m[3] + '-' + pad(m[2]) + '-' + pad(m[1]);
    else if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})T/))) s = m[1] + '-' + m[2] + '-' + m[3];
    return dateValide(s) ? s : '';
  }
  function normHeure(v) {
    if (v instanceof Date && !isNaN(v)) {
      var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(v);
      return p;
    }
    var m = String(v == null ? '' : v).trim().match(/^(\d{1,2})\s*[:hH.]\s*(\d{2})?(?::\d{2})?$/);
    if (!m) return '';
    var h = +m[1], mi = m[2] ? +m[2] : 0;
    return h < 24 && mi < 60 ? pad(h) + ':' + pad(mi) : '';
  }
  function estConfirmee(st) {
    var s = String(st || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return /^(confirmee?|confirmada|confirmado|confirmed|bevestigd)$/.test(s);
  }

  function estAValider(st) {
    var s = String(st || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return /^(a valider|sin validar|por validar|pendiente|to validate|pending)$/.test(s);
  }

  /* Lignes brutes (tableau de tableaux, en-tête compris, ou objets) -> réservations uniques. */
  function preparer(lignes) {
    var tete = null, rows = lignes || [];
    if (rows.length && Array.isArray(rows[0])) {
      tete = rows[0].map(function (h) { return String(h).trim().toLowerCase(); });
      rows = rows.slice(1).map(function (l) { var o = {}; tete.forEach(function (h, i) { o[h] = l[i]; }); return o; });
    }
    var groupes = {}, ordre = [], ignorees = [];
    rows.forEach(function (o, i) {
      var r = {
        date: normDate(o.date), heure: normHeure(o.heure), brut: String(o.date == null ? '' : o.date) + ' ' + String(o.heure == null ? '' : o.heure),
        couverts: parseInt(o.couverts, 10) || 0, nom: String(o.nom || '').trim(),
        contact: o.contact, statut: String(o.statut || '').trim(), note: String(o.note || '').trim(),
        ligne: (typeof o.ligne === 'number' && o.ligne > 1) ? o.ligne : i + 2   /* objets du QG : vrai numéro de ligne du classeur */
      };
      if (/annul|cancel/i.test(r.statut)) { ignorees.push({ ligne: r.ligne, motif: 'annulée' }); return; }
      if (!r.date || !r.heure) { ignorees.push({ ligne: r.ligne, motif: 'date ou heure illisible', nom: r.nom, brut: r.brut.trim(), date: r.date }); return; }
      var k = r.date + '|' + r.heure + '|' + normNom(r.nom);
      if (!groupes[k]) { groupes[k] = []; ordre.push(k); }
      groupes[k].push(r);
    });
    /* Ligne au nom générique (« Client », vide) : rattachée à la seule autre réservation du même créneau. */
    ordre = ordre.filter(function (k) {
      var nn = k.split('|')[2];
      if (nn && nn !== 'client') return true;
      var pref = k.split('|').slice(0, 2).join('|') + '|';
      var autres = ordre.filter(function (x) { return x !== k && x.indexOf(pref) === 0 && x.split('|')[2] && x.split('|')[2] !== 'client'; });
      if (autres.length !== 1) return true;
      groupes[autres[0]] = groupes[autres[0]].concat(groupes[k]);
      return false;
    });
    var res = ordre.map(function (k) {
      var g = groupes[k], best = null;
      g.forEach(function (r) { var c = lireContact(r.contact); if (!best || scoreContact(c) > scoreContact(best.c)) best = { r: r, c: c }; });
      var confirmee = g.some(function (r) { return estConfirmee(r.statut); });
      var notes = []; g.forEach(function (r) { if (r.note && notes.indexOf(r.note) < 0) notes.push(r.note); });
      var nom = g.map(function (r) { return r.nom; }).filter(function (n) { return n && !/^client$/i.test(n); })[0] || g[0].nom || '';
      var couverts = Math.max.apply(null, g.map(function (r) { return r.couverts; }));
      var base = { date: g[0].date, heure: g[0].heure, nom: nom, couverts: couverts, note: notes.join(' · '),
        confirmee: confirmee, contact: best.c, lignes: g.map(function (r) { return r.ligne; }),
        aValider: !confirmee && g.some(function (r) { return estAValider(r.statut); }) };
      base.langue = langue({ note: base.note }, best.c);
      return base;
    });
    return { reservations: res, ignorees: ignorees };
  }

  function prenomPoli(nom) { var n = String(nom || '').trim(); return n && !/^(client|phoenix)/i.test(n) ? n : ''; }

  function message(r, lang, auj) {
    lang = LANGS.indexOf(lang) >= 0 ? lang : 'en';
    var j = jourSemaine(r.date), a = r.date.split('-').map(Number);
    var quand = (lang === 'en' ? JOURS.en[j] + ' ' + a[2] + ' ' + MOIS.en[a[1] - 1]
      : JOURS[lang][j] + ' ' + a[2] + (lang === 'es' ? ' de ' : ' ') + MOIS[lang][a[1] - 1]);
    var demain = auj && ajouterJours(auj, 1) === r.date;
    var n = r.couverts, nom = prenomPoli(r.nom), h = r.heure;
    var adr = 'Av. Desiderio Rodríguez 37, Torrevieja';
    if (lang === 'fr') return 'Bonjour' + (nom ? ' ' + nom : '') + ', nous vous attendons ' + (demain ? 'demain, ' : '') + quand + ' à ' + h + (n ? ' pour ' + n + (n > 1 ? ' personnes' : ' personne') : '') + ' à la Brasserie Phoenix (' + adr + '). Merci de répondre OUI pour confirmer, ou de nous prévenir si vous ne pouvez pas venir. À bientôt !';
    if (lang === 'es') return 'Hola' + (nom ? ' ' + nom : '') + ', le esperamos ' + (demain ? 'mañana, ' : 'el ') + quand + ' a las ' + h + (n ? ' para ' + n + (n > 1 ? ' personas' : ' persona') : '') + ' en la Brasserie Phoenix (' + adr + '). Por favor, responda SÍ para confirmar o avísenos si no puede venir. ¡Hasta pronto!';
    if (lang === 'nl') return 'Hallo' + (nom ? ' ' + nom : '') + ', we verwachten u ' + (demain ? 'morgen, ' : 'op ') + quand + ' om ' + h + (n ? ' met ' + n + (n > 1 ? ' personen' : ' persoon') : '') + ' in Brasserie Phoenix (' + adr + '). Antwoord JA om te bevestigen, of laat het ons weten als u niet kunt komen. Tot snel!';
    return 'Hello' + (nom ? ' ' + nom : '') + ', we look forward to seeing you ' + (demain ? 'tomorrow, ' : 'on ') + quand + ' at ' + h + (n ? ' for ' + n + (n > 1 ? ' people' : ' person') : '') + ' at Brasserie Phoenix (' + adr + '). Please reply YES to confirm, or let us know if you cannot come. See you soon!';
  }
  var SUJET = { fr: 'Votre réservation à la Brasserie Phoenix', es: 'Su reserva en la Brasserie Phoenix', en: 'Your booking at Brasserie Phoenix', nl: 'Uw reservering bij Brasserie Phoenix' };

  function lien(r, lang, auj) {
    var txt = message(r, lang, auj);
    if (r.contact.type === 'wa') return 'https://wa.me/' + r.contact.valeur + '?text=' + encodeURIComponent(txt);
    if (r.contact.type === 'email') return 'mailto:' + r.contact.valeur + '?subject=' + encodeURIComponent(SUJET[lang] || SUJET.en) + '&body=' + encodeURIComponent(txt);
    return '';
  }

  /* Ce qu'il faut rappeler aujourd'hui. */
  function aRappeler(lignes, auj) {
    var p = preparer(lignes), cibles = joursCibles(auj);
    var liste = p.reservations.filter(function (r) { return cibles.indexOf(r.date) >= 0; })
      .sort(function (a, b) { return (a.date + a.heure).localeCompare(b.date + b.heure); });
    /* Seules comptent les lignes dont la date est illisible, ou lisible et à rappeler (heure manquante) : le passé n'encombre pas. */
    var illisibles = p.ignorees.filter(function (x) { return /illisible/.test(x.motif) && (!x.date || cibles.indexOf(x.date) >= 0); });
    return { auj: auj, cibles: cibles, liste: liste, ignorees: p.ignorees, illisibles: illisibles, total: p.reservations.length };
  }

  /* ── Réponse à une demande du jour même (chantier yht4rocd3v, 17/12/2026), lue par QG ▸ Journée ──
     Regroupement propre à la réponse (preparer ne suffit que pour des comptes) : une ligne annulée ou confirmée du même client
     reste visible, et deux « Client » sans nom ne sont jamais confondus. */
  function heureMadrid(maintenant) { return normHeure(maintenant || new Date()); }
  function aValiderLarge(st) {   /* « À valider », « À valider (groupe) »… mais jamais « Validée » */
    return /^(a valider|sin validar|por validar|pendiente|to validate|pending)(?![a-z])/.test(String(st || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  }
  function joursReponse(auj) {
    var d = ajouterJours(auj, 1);
    return jourSemaine(d) === 3 ? [auj, d, ajouterJours(auj, 2)] : [auj, d];   /* demain mercredi fermé : jeudi compte aussi */
  }
  function contactReponse(c) {
    var k = lireContact(c);
    return k.type === 'email' && /[?&#%,;:<>"'\s]/.test(k.valeur) ? { type: 'aucun', motif: 'e-mail illisible' } : k;   /* jamais d'adresse cachée dans le lien */
  }
  function empreinte(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function aRepondre(lignes, auj, heure) {
    var cibles = joursReponse(auj), G = {}, ordre = [], sansDate = 0;
    (lignes || []).forEach(function (o, i) {
      if (!o || typeof o !== 'object') return;
      var st = String(o.statut || ''), nn = normNom(o.nom);
      var r = { date: normDate(o.date), heure: normHeure(o.heure), couverts: parseInt(o.couverts, 10) || 0, nom: String(o.nom || '').trim(), contact: contactReponse(o.contact),
        note: String(o.note || '').trim(), annulee: /annul|cancel/i.test(st), confirmee: estConfirmee(st), aValider: aValiderLarge(st), anonyme: !nn || nn === 'client', i: i };
      if (!r.date) { if (r.aValider) sansDate++; return; }
      if (r.date < auj) return;
      var k = r.date + '|' + r.heure + '|' + (r.anonyme ? '#' + (r.contact.valeur || i) : nn);
      if (!G[k]) { G[k] = []; ordre.push(k); }
      G[k].push(r);
    });
    var liste = [], plusTard = 0;
    ordre.forEach(function (k) {
      var g = G[k], av = g.filter(function (r) { return r.aValider; }); if (!av.length) return;
      var conf = g.filter(function (r) { return r.confirmee; }), ann = g.some(function (r) { return r.annulee; });
      var dejaDit = conf.map(function (r) { return r.note; }), notes = [];
      av.forEach(function (r) { if (r.note && dejaDit.indexOf(r.note) < 0 && notes.indexOf(r.note) < 0) notes.push(r.note); });
      if (conf.length && !notes.length) return;   /* simple doublon d'une table confirmée */
      if (cibles.indexOf(g[0].date) < 0) { plusTard++; return; }
      var best = null; g.forEach(function (r) { if (!best || scoreContact(r.contact) > scoreContact(best)) best = r.contact; });
      var dern = av[av.length - 1];
      var d = { date: dern.date, heure: dern.heure, nom: dern.nom, couverts: dern.couverts || Math.max.apply(null, g.map(function (r) { return r.couverts; })), note: notes.join(' · '), contact: best };
      d.etat = ann ? 'annulee' : conf.length ? 'demande' : jourSemaine(d.date) === 3 ? 'ferme' : !d.heure ? 'heure' : (d.date === auj && d.heure <= heure) ? 'tard' : 'nouvelle';
      d.types = { nouvelle: ['oui', 'autre'], tard: ['tard'], ferme: ['ferme'], heure: ['heure'], annulee: [], demande: [] }[d.etat];
      d.langue = langue({ note: d.note }, best);
      d.cle = d.date + '|' + empreinte([d.heure, d.nom, best.valeur || '', d.couverts, d.note, conf.length, ann].join('|'));
      liste.push(d);
    });
    liste.sort(function (a, b) { return (a.date + a.heure).localeCompare(b.date + b.heure); });
    return { liste: liste, plusTard: plusTard, sansDate: sansDate };
  }
  /* Aucune heure ni disponibilité inventée : on confirme ce que le client a demandé, ou on lui demande ce qui l'arrange. */
  function messageReponse(r, type, lang, auj) {
    lang = LANGS.indexOf(lang) >= 0 ? lang : 'en';
    var j = jourSemaine(r.date), a = r.date.split('-').map(Number), n = r.couverts, nom = prenomPoli(r.nom), v = nom ? ' ' + nom : '';
    var rel = r.date === auj ? 0 : ajouterJours(auj, 1) === r.date ? 1 : 2;
    var jour = lang === 'en' ? JOURS.en[j] + ' ' + a[2] + ' ' + MOIS.en[a[1] - 1] : JOURS[lang][j] + ' ' + a[2] + (lang === 'es' ? ' de ' : ' ') + MOIS[lang][a[1] - 1];
    var quand = { fr: ["aujourd'hui, ", 'demain, ', ''], es: ['hoy, ', 'mañana, ', 'el '], en: ['today, ', 'tomorrow, ', 'on '], nl: ['vandaag, ', 'morgen, ', 'op '] }[lang][rel] + jour;
    var h = r.heure, adr = 'Av. Desiderio Rodríguez 37, Torrevieja';
    var T = {
      fr: { p: n ? ' pour ' + n + (n > 1 ? ' personnes' : ' personne') : '', h: h ? ' à ' + h : '', s: 'Bonjour' + v + ', ' },
      es: { p: n ? ' para ' + n + (n > 1 ? ' personas' : ' persona') : '', h: h ? ' a las ' + h : '', s: 'Hola' + v + ': ' },
      en: { p: n ? ' for ' + n + (n > 1 ? ' people' : ' person') : '', h: h ? ' at ' + h : '', s: 'Hello' + v + ', ' },
      nl: { p: n ? ' voor ' + n + (n > 1 ? ' personen' : ' persoon') : '', h: h ? ' om ' + h : '', s: 'Hallo' + v + ', ' }
    }[lang], q = quand + T.h + T.p;
    return T.s + {
      fr: {
        oui: 'votre table est confirmée ' + q + ', à la Brasserie Phoenix (' + adr + "). En cas d'empêchement, merci de nous prévenir. À bientôt !",
        autre: 'merci pour votre demande (' + q + "). Nous ne pouvons malheureusement pas vous recevoir à cette heure-là. Quelle autre heure ou quel autre jour vous conviendrait ? Nous sommes fermés le mercredi. L'équipe de la Brasserie Phoenix",
        tard: 'nous voyons seulement maintenant votre demande (' + q + "). Toutes nos excuses de ne pas vous avoir répondu à temps. Souhaitez-vous venir un autre jour ? Nous sommes fermés le mercredi. L'équipe de la Brasserie Phoenix",
        ferme: 'merci pour votre demande (' + q + "). Nous sommes fermés le mercredi. Quel autre jour vous conviendrait ? L'équipe de la Brasserie Phoenix",
        heure: 'merci pour votre demande (' + q + "). À quelle heure souhaitez-vous venir ? L'équipe de la Brasserie Phoenix" },
      es: {
        oui: 'su mesa está confirmada ' + q + ', en la Brasserie Phoenix (' + adr + '). Si no puede venir, avísenos, por favor. ¡Hasta pronto!',
        autre: 'gracias por su solicitud (' + q + '). Lamentablemente no podemos recibirle a esa hora. ¿Qué otra hora u otro día le vendría bien? Cerramos los miércoles. El equipo de la Brasserie Phoenix',
        tard: 'acabamos de ver su solicitud (' + q + '). Le pedimos disculpas por no haberle respondido a tiempo. ¿Le gustaría venir otro día? Cerramos los miércoles. El equipo de la Brasserie Phoenix',
        ferme: 'gracias por su solicitud (' + q + '). Cerramos los miércoles. ¿Qué otro día le vendría bien? El equipo de la Brasserie Phoenix',
        heure: 'gracias por su solicitud (' + q + '). ¿A qué hora le gustaría venir? El equipo de la Brasserie Phoenix' },
      en: {
        oui: 'your table is confirmed ' + q + ', at Brasserie Phoenix (' + adr + '). If you cannot make it, please let us know. See you soon!',
        autre: 'thank you for your request (' + q + '). Unfortunately we cannot welcome you at that time. Which other time or day would suit you? We are closed on Wednesdays. The Brasserie Phoenix team',
        tard: 'we have only just seen your request (' + q + '). We are very sorry we did not reply in time. Would you like to come another day? We are closed on Wednesdays. The Brasserie Phoenix team',
        ferme: 'thank you for your request (' + q + '). We are closed on Wednesdays. Which other day would suit you? The Brasserie Phoenix team',
        heure: 'thank you for your request (' + q + '). What time would you like to come? The Brasserie Phoenix team' },
      nl: {
        oui: 'uw tafel is bevestigd ' + q + ', bij Brasserie Phoenix (' + adr + '). Kunt u toch niet komen, laat het ons dan weten. Tot snel!',
        autre: 'bedankt voor uw aanvraag (' + q + '). Helaas kunnen we u op dat uur niet ontvangen. Welk ander uur of welke andere dag past u? Op woensdag zijn we gesloten. Het team van Brasserie Phoenix',
        tard: 'we zien uw aanvraag (' + q + ') nu pas. Onze excuses dat we niet op tijd hebben geantwoord. Wilt u graag een andere dag komen? Op woensdag zijn we gesloten. Het team van Brasserie Phoenix',
        ferme: 'bedankt voor uw aanvraag (' + q + '). Op woensdag zijn we gesloten. Welke andere dag past u? Het team van Brasserie Phoenix',
        heure: 'bedankt voor uw aanvraag (' + q + '). Hoe laat wilt u komen? Het team van Brasserie Phoenix' }
    }[lang][type];
  }
  function lienReponse(r, type, lang, auj) {
    var t = encodeURIComponent(messageReponse(r, type, lang, auj));
    if (r.contact.type === 'wa') return 'https://wa.me/' + r.contact.valeur + '?text=' + t;
    if (r.contact.type === 'email') return 'mailto:' + r.contact.valeur + '?subject=' + encodeURIComponent(SUJET[lang] || SUJET.en) + '&body=' + t;
    return '';
  }

  var API = { aujourdhui: aujourdhui, joursCibles: joursCibles, ajouterJours: ajouterJours, jourSemaine: jourSemaine,
    lireContact: lireContact, langue: langue, preparer: preparer, message: message, lien: lien, aRappeler: aRappeler,
    normNom: normNom, normHeure: normHeure, normDate: normDate, estConfirmee: estConfirmee, estAValider: estAValider, LANGS: LANGS, JOURS: JOURS, dateValide: dateValide,
    aRepondre: aRepondre, messageReponse: messageReponse, lienReponse: lienReponse, heureMadrid: heureMadrid };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else racine.Rappel = API;
})(this);
