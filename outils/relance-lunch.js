#!/usr/bin/env node
// Lunch à valider : décide s'il faut écrire à Bastien aujourd'hui et prépare le mail (chantiers 21f63n7rup et mwp625lhho).
// Lecture seule : lit lunch-propose.json, lunch.json et le bandeau publié du site, n'envoie rien. L'agent Évolution du QG envoie le mail (voir QG.md).
//   node outils/relance-lunch.js [--valide] [--deja-dossier] [--deja-relance] [--deja-ecart] [--site=annonces.json] [--maintenant=AAAA-MM-JJTHH:MM]
// Heure = heure de Madrid. Sortie : {envoyer, type: 'dossier'|'relance'|'ecart'|null, raison, site, joindre, objet, html}
// --site=<fichier> : lire ce fichier au lieu du site en ligne (tests).
'use strict';
const SITE = 'https://schoenaersb-crypto.github.io/brasserie-phoenix-site/data/annonces.json';
const fs = require('fs'), path = require('path');
const BOITE = 'brasseriephoenixrestaurant@gmail.com';

function maintenantMadrid(d) {            // "AAAA-MM-JJTHH:MM" à Madrid
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' }).format(d || new Date()).replace(' ', 'T');
}
const jourSemaine = j => new Date(j + 'T12:00:00Z').getUTCDay();      // 0 = dimanche
const plus = (j, n) => new Date(Date.parse(j + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const ech = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
// « du 17 au 22 décembre 2026 » → { du: '2026-12-17', au: '2026-12-22' } ; null si le texte n'est pas complet (jamais de date devinée)
function semaineDates(t) {
  const x = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
  const m = /^du (\d{1,2})(?:er)?(?: ([a-z]+))?(?: (\d{4}))? au (\d{1,2})(?:er)? ([a-z]+) (\d{4})$/.exec(x);
  if (!m) return null;
  const m2 = MOIS.indexOf(m[5]), m1 = m[2] ? MOIS.indexOf(m[2]) : m2;
  if (m1 < 0 || m2 < 0) return null;
  const a2 = +m[6], a1 = m[3] ? +m[3] : (m1 > m2 ? a2 - 1 : a2), j = (a, mo, d) => a + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  return { du: j(a1, m1, m[1]), au: j(a2, m2, m[4]) };
}

// Mots qui comptent, sans accents ni pluriel : « Croquettes champignons et manchego » → croquette, champignon, manchego
const VIDES = ['les', 'des', 'aux', 'par', 'sur', 'une', 'son', 'ses', 'avec', 'dans', 'sous', 'pour'];
const mots = t => String(t || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(x => x.length > 2 && !VIDES.includes(x)).map(x => x.replace(/[sx]$/, ''));
// Un plat du bandeau (souvent raccourci) est le même si TOUS ses mots sont dans le plat proposé
const memePlat = (site, propose) => { const a = mots(site), b = mots(propose); return a.length > 0 && a.every(x => b.includes(x)); };

// Lit le bandeau du site (annonces.json) et le compare à la proposition. Au moindre doute on ne suppose rien.
//   meme : même menu · ecart : autre menu pour des jours de la même semaine · autre-semaine · sans-date : semaine inconnue
//   absent : aucun lunch affiché · illisible : site en panne, ou une annonce parle de lunch sans qu'on sache la lire
function lireSite(brut, p) {
  let j; try { j = typeof brut === 'string' ? JSON.parse(brut) : brut; } catch (e) { j = null; }
  if (!j || typeof j !== 'object' || !Array.isArray(j.annonces)) return { etat: 'illisible' };
  if (j.actif === false) return { etat: 'absent' };
  const vus = [];
  for (const a of j.annonces) {
    if (!a || a.actif === false || !/lunch|formule du midi|menu du jour|d[ée]jeuner|almuerzo/i.test(JSON.stringify(a.texte || ''))) continue;
    const texte = a.texte && typeof a.texte.fr === 'string' ? a.texte.fr.trim() : '';
    const m = /formule\s+lunch([^:]*):\s*(.+)$/is.exec(texte), plats = m ? m[2].split('·').map(x => x.trim()).filter(Boolean) : [], q = p.plats;
    if (plats.length < 3) { vus.push({ etat: 'illisible' }); continue; }
    const tete = m[1].replace(/\([^)]*\)/g, '').replace(/\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+/gi, '');
    const flou = x => memePlat(x, q[0].nom) && memePlat(x, q[1].nom);      // « patate douce » seule convient aux deux plats : on ne conclut pas
    const pareil = plats.length === 4 && !flou(plats[1]) && !flou(plats[2]) && memePlat(plats[0], p.entree) && memePlat(plats[3], p.dessert) &&
      ((memePlat(plats[1], q[0].nom) && memePlat(plats[2], q[1].nom)) || (memePlat(plats[1], q[1].nom) && memePlat(plats[2], q[0].nom)));
    const d = /du\s+\d{1,2}(?:er)?(?:\s+\p{L}+)?(?:\s+\d{4})?\s+au\s+\d{1,2}(?:er)?\s+\p{L}+(\s+\d{4})?/iu.exec(tete);
    const essais = !d ? [] : (d[1] ? [d[0]] : [d[0] + ' ' + p.au.slice(0, 4), d[0] + ' ' + p.du.slice(0, 4)]).map(semaineDates).filter(Boolean);
    if (!essais.length && /\d/.test(tete)) { vus.push({ etat: 'illisible' }); continue; }      // une date est écrite, mais pas lisible
    const touche = essais.some(s => s.du <= p.au && s.au >= p.du), exacte = essais.some(s => s.du === p.du && s.au === p.au);
    const etat = !essais.length ? (pareil ? 'meme' : 'sans-date') : !touche ? 'autre-semaine' : pareil && exacte ? 'meme' : 'ecart';
    vus.push({ etat, texte, plats });
  }
  for (const e of ['ecart', 'illisible', 'meme', 'sans-date', 'autre-semaine']) { const v = vus.find(x => x.etat === e); if (v) return v; }
  return { etat: 'absent' };
}

function decider(p, lunch, maintenant, o) {
  o = o || {};
  let site = { etat: 'illisible' };
  const non = raison => ({ envoyer: false, type: null, raison: raison + (site.etat === 'ecart' ? ' ; ATTENTION, le site affiche un autre menu pour cette semaine : le dire à Bastien dans le compte rendu' : ''), site });
  const jour = maintenant.slice(0, 10), js = jourSemaine(jour);
  if (js !== 1 && js !== 2) return non('rien à envoyer ce jour-là (lundi : dossier, mardi : relance)');
  const jeudi = plus(jour, 4 - js);
  const plats = p && Array.isArray(p.plats) ? p.plats : [];
  if (!p || !p.semaine || !p.entree || !p.dessert || plats.length !== 2 || plats.some(x => !x || !x.type || !x.nom)) return non('lunch-propose.json incomplet : le mettre à jour d’abord');
  if (p.du !== jeudi) return non('lunch-propose.json ne porte pas la semaine du ' + jeudi + ' : le mettre à jour d’abord');
  const s = semaineDates(p.semaine), caisse = semaineDates(lunch && lunch.semaine);
  if (!s || s.du !== p.du || s.au !== p.au) return non('lunch-propose.json : « semaine », « du » et « au » ne concordent pas, le mettre à jour d’abord');
  site = lireSite(o.site, p);
  if (caisse && caisse.au >= p.au) return non('lunch déjà en caisse');
  if (o.valide) return non('déjà validé par Bastien');
  if (site.etat === 'ecart') {            // deux menus différents : on demande lequel garder, jamais un accord sur un seul
    if (o.dejaEcart) return { envoyer: false, type: null, raison: 'question « site ou dossier ? » déjà envoyée aujourd’hui', site };
    const joindre = js === 1 && !o.dejaDossier;
    return Object.assign({ envoyer: true, type: 'ecart', raison: 'le site affiche un autre menu que le dossier pour cette semaine', site, joindre }, mailEcart(p, site, joindre, caisse));
  }
  if (js === 1 && o.dejaDossier) return non('dossier déjà envoyé à Bastien');
  if (js === 2 && o.dejaRelance) return non('relance déjà envoyée');
  const type = js === 1 ? 'dossier' : 'relance';
  return Object.assign({ envoyer: true, type, raison: js === 1 ? 'dossier du lundi à copier à Bastien' : 'lunch pas encore validé le mardi', site, joindre: js === 1 }, mail(p, type, site));
}

// Gmail retire les fonds (« background ») : un bouton reste lisible sans fond, texte foncé souligné et bordure.
const bouton = (lien, texte) => '<p style="margin:16px 0"><a href="' + ech(lien) + '" style="display:inline-block;color:#5c4310;border:2px solid #5c4310;padding:12px 18px;border-radius:8px;text-decoration:underline"><b>' + ech(texte) + '</b></a></p>';
const ecrire = (objet, lignes) => 'mailto:' + BOITE + '?subject=' + encodeURIComponent(objet) + '&body=' + encodeURIComponent(lignes.join('\r\n'));
const ligne = (t, v) => '<p style="margin:0 0 10px"><b>' + ech(t) + ' :</b> ' + ech(v) + '</p>';
const menu = p => ligne('Entrée', p.entree) + p.plats.map(x => ligne(x.type, x.nom)).join('') + ligne('Dessert', p.dessert);
const cadre = x => '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.45;color:#222;max-width:560px">' + x + '</div>';
const petit = x => '<p style="margin:0;color:#555;font-size:14px">' + x + '</p>';
const PIECE = ' Le dossier complet est en pièce jointe.';
const validation = (p, plus) => ecrire('Je valide le lunch ' + p.semaine + ' — Dossier production Phoenix', ['Je valide ce lunch, semaine ' + p.semaine + '.', 'Entrée : ' + p.entree]
  .concat(p.plats.map(x => x.type + ' : ' + x.nom), 'Dessert : ' + p.dessert, plus || [], 'Validation de Bastien depuis le mail'));
// Ce qui se passe sans réponse : le site n'est cité que si on l'a vraiment lu
const SANS_REPONSE = {
  meme: 'Le site affiche déjà ce menu. Sans réponse, la caisse garde le lunch actuel.',
  absent: 'Aucun lunch repéré sur le site. Sans réponse, la caisse garde le lunch actuel.',
  'autre-semaine': 'Sans réponse, le site et la caisse gardent le lunch actuel.',
  'sans-date': 'Sans réponse, le site et la caisse gardent le lunch qu’ils affichent aujourd’hui.',
  illisible: 'Sans réponse, la caisse garde le lunch actuel. Le site n’a pas pu être vérifié.',
};

function mail(p, type, site) {
  const html = cadre('<p style="margin:0 0 12px"><b>' + (type === 'relance' ? 'Pas encore validé : le' : 'Le') + ' lunch ' + ech(p.semaine) + ' attend ton accord avant mercredi 10 h 23.</b></p>' +
    menu(p) + bouton(validation(p), 'Valider ce lunch') +
    '<p style="margin:0 0 10px">Ou réponds « je valide » à ce mail. Un changement ? Écris-le dans ta réponse.</p>' +
    petit((SANS_REPONSE[site && site.etat] || SANS_REPONSE.illisible) + ' Message automatique : il ne vaut pas validation.' + (type === 'dossier' ? PIECE : '')));
  return { objet: (type === 'relance' ? 'À valider avant mercredi 10 h 23 — lunch ' : 'Lunch à valider — ') + p.semaine, html };
}

// Le site et le dossier ne disent pas la même chose : Bastien choisit. Un « je valide » seul ne dirait pas lequel.
function mailEcart(p, site, joindre, caisse) {
  const manque = site.plats.length < 4;
  const garder = ecrire('Lunch ' + p.semaine + ' : je garde le menu du site', ['Je garde le menu affiché sur le site, semaine ' + p.semaine + '. Je ne prends pas celui du dossier.', 'Menu du site : ' + site.plats.join(' · ')]
    .concat(manque ? ['Plat qui manque pour la caisse (précise poisson ou viande), ou « un seul plat » : '] : [], 'Choix de Bastien depuis le mail'));
  const html = cadre('<p style="margin:0 0 12px"><b>Le site et le dossier de production n’annoncent pas la même chose pour le lunch ' + ech(p.semaine) + '. Lequel gardes-tu ? Réponse avant mercredi 10 h 23.</b></p>' +
    '<p style="margin:18px 0 6px"><b>1. Menu affiché sur le site</b></p><p style="margin:0 0 10px">' + ech(site.texte) + '</p>' +
    (manque ? '<p style="margin:0 0 10px">La caisse attend une entrée, deux plats au choix et un dessert : ajoute ce qui manque dans le message avant de l’envoyer.</p>' : '') +
    bouton(garder, 'Garder le menu du site') +
    '<p style="margin:22px 0 6px"><b>2. Menu du dossier de production</b></p>' + menu(p) +
    bouton(validation(p, ['Il remplace le menu affiché sur le site.']), 'Prendre le menu du dossier') +
    '<p style="margin:0 0 10px">Tu peux aussi répondre à ce mail « je garde le menu du site » ou « je prends le menu du dossier ». Un simple « oui » ou « ok » ne dit pas lequel : il ne compte pas.</p>' +
    petit('Sans réponse, le site garde son menu et la caisse ' + (caisse ? 'celui de la semaine ' + ech(semaineTexte(caisse)) : 'le sien') + '. Message automatique : il ne vaut pas validation.' + (joindre ? PIECE : '')));
  return { objet: 'Lunch à choisir — ' + p.semaine + ' : site ou dossier ?', html };
}
const semaineTexte = s => 'du ' + s.du.split('-').reverse().slice(0, 2).join('/') + ' au ' + s.au.split('-').reverse().slice(0, 2).join('/');

function siteEnLigne() {                  // curl suit le proxy de la session ; panne → « illisible », jamais une supposition
  try { return require('child_process').execFileSync('curl', ['-sfL', '--max-time', '20', SITE], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; }
}

module.exports = { decider, mail, lireSite, maintenantMadrid, semaineDates };
if (require.main === module) {
  const a = process.argv.slice(2), lire = f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
  const m = a.find(x => x.startsWith('--maintenant=')), f = a.find(x => x.startsWith('--site='));
  const faux = a.filter(x => x !== m && x !== f && !['--valide', '--deja-dossier', '--deja-relance', '--deja-ecart'].includes(x));
  if (faux.length || (m && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(m.slice(13)))) { console.error('Option inconnue ou date illisible : ' + (faux.join(' ') || m)); process.exit(2); }
  console.log(JSON.stringify(decider(lire('lunch-propose.json'), lire('lunch.json'), m ? m.slice(13) : maintenantMadrid(),
    { valide: a.includes('--valide'), dejaDossier: a.includes('--deja-dossier'), dejaRelance: a.includes('--deja-relance'), dejaEcart: a.includes('--deja-ecart'), site: f ? fs.readFileSync(f.slice(7), 'utf8') : siteEnLigne() }), null, 1));
}
