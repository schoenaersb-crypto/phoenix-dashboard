#!/usr/bin/env node
// Lunch à valider : décide s'il faut écrire à Bastien aujourd'hui et prépare le mail (chantiers 21f63n7rup et mwp625lhho).
// Lecture seule : lit lunch-propose.json, lunch.json et le bandeau publié du site, n'envoie rien. L'agent Évolution du QG envoie le mail (voir QG.md).
//   node outils/relance-lunch.js [--valide] [--choix-site] [--deja-dossier] [--deja-relance] [--deja-ecart] [--site=annonces.json] [--maintenant=AAAA-MM-JJTHH:MM]
// Heure = heure de Madrid. Sortie : {envoyer, type: 'dossier'|'relance'|'ecart'|null, raison, site, joindre, objet, html}
// --choix-site : Bastien a gardé le menu du site (vaut réponse ; plus d'alerte sur l'écart).
// --site=<fichier> : lire ce fichier au lieu du site en ligne (tests).
'use strict';
const SITE = 'https://schoenaersb-crypto.github.io/brasserie-phoenix-site/data/annonces.json';
const fs = require('fs'), path = require('path');
const { semaineDates, lireSite } = require('./lunch-site.js');
const BOITE = 'brasseriephoenixrestaurant@gmail.com';

function maintenantMadrid(d) {            // "AAAA-MM-JJTHH:MM" à Madrid
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' }).format(d || new Date()).replace(' ', 'T');
}
const jourSemaine = j => new Date(j + 'T12:00:00Z').getUTCDay();      // 0 = dimanche
const plus = (j, n) => new Date(Date.parse(j + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const ech = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function decider(p, lunch, maintenant, o) {
  o = o || {};
  let regle = !!o.choixSite, site = { etat: 'non-lu' };          // reste « non-lu » tant qu'on n'a pas comparé le bandeau
  const non = raison => ({ envoyer: false, type: null, raison: raison + (site.etat === 'ecart' && !regle ? ' ; ATTENTION, le site affiche un autre menu pour cette semaine : le dire à Bastien dans le compte rendu' : ''), site });
  if (lunch && lunch.surprise === true) return { envoyer: false, type: null, raison: 'lunch surprise : plus de menu à valider (décision de Bastien du 22/12)', site };
  const jour = maintenant.slice(0, 10), js = jourSemaine(jour);
  const enCours = js === 0 || js > 2;     // mercredi → dimanche : semaine du lunch en cours, on n'écrit que si le site dit autre chose
  const jeudi = plus(jour, js === 0 ? -3 : 4 - js);
  const plats = p && Array.isArray(p.plats) ? p.plats : [];
  if (!p || !p.semaine || !p.entree || !p.dessert || plats.length !== 2 || plats.some(x => !x || !x.type || !x.nom)) return non('lunch-propose.json incomplet : le mettre à jour d’abord');
  if (p.du !== jeudi) return non('lunch-propose.json ne porte pas la semaine du ' + jeudi + ' : le mettre à jour d’abord');
  const s = semaineDates(p.semaine), caisse = semaineDates(lunch && lunch.semaine);
  if (!s || s.du !== p.du || s.au !== p.au) return non('lunch-propose.json : « semaine », « du » et « au » ne concordent pas, le mettre à jour d’abord');
  site = lireSite(o.site, p);
  // le menu du site est déjà celui de la caisse : plus rien à signaler
  if (caisse && caisse.au >= p.au && Array.isArray(lunch.plats) && lunch.plats.length === 2 && lireSite(o.site, Object.assign({}, lunch, caisse)).etat === 'meme') regle = true;
  if (caisse && caisse.au >= p.au) return non('lunch déjà en caisse');
  if (o.choixSite) return non('Bastien a gardé le menu du site');
  if (o.valide) return non('déjà validé par Bastien');
  if (site.etat === 'ecart') {            // deux menus différents : on demande lequel garder, jamais un accord sur un seul
    if (o.dejaEcart) return { envoyer: false, type: null, raison: 'question « site ou dossier ? » déjà envoyée aujourd’hui', site };
    const joindre = js === 1 && !o.dejaDossier, aTemps = maintenant < plus(p.du, -1) + 'T10:23';
    return Object.assign({ envoyer: true, type: 'ecart', raison: 'le site affiche un autre menu que le dossier pour cette semaine', site, joindre }, mailEcart(p, site, joindre, caisse, aTemps, jour));
  }
  if (enCours) return non('rien à envoyer ce jour-là (lundi : dossier, mardi : relance, les autres jours : seulement si le site et le dossier se contredisent)');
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
    petit((SANS_REPONSE[site && site.etat] || SANS_REPONSE.illisible).replace('Le site n’a pas pu être vérifié.', site && site.texte ? 'Le menu du site n’a pas pu être comparé.' : '$&') + (site && site.texte && /^(sans-date|illisible)$/.test(site.etat) ? ' Le site affiche' + (site.etat === 'sans-date' ? ', sans dates' : '') + ' : « ' + ech(site.texte) + ' ».' : '') + ' Message automatique : il ne vaut pas validation.' + (type === 'dossier' ? PIECE : '')));
  return { objet: (type === 'relance' ? 'À valider avant mercredi 10 h 23 — lunch ' : 'Lunch à valider — ') + p.semaine, html };
}

// Le site et le dossier ne disent pas la même chose : Bastien choisit. Un « je valide » seul ne dirait pas lequel.
function mailEcart(p, site, joindre, caisse, aTemps, jour) {
  const manque = site.plats.length < 4;
  const garder = ecrire('Lunch ' + p.semaine + ' : je garde le menu du site', ['Je garde le menu affiché sur le site, semaine ' + p.semaine + '. Je ne prends pas celui du dossier.', 'Menu du site : ' + site.plats.join(' · ')]
    .concat(manque ? ['Plat qui manque pour la caisse (précise poisson ou viande), ou « un seul plat » : '] : [], 'Choix de Bastien depuis le mail'));
  const html = cadre('<p style="margin:0 0 12px"><b>Le site et le dossier de production n’annoncent pas la même chose pour le lunch ' + ech(p.semaine) + '. Lequel gardes-tu ?' + (aTemps ? ' Réponse avant mercredi 10 h 23.' : '') + '</b></p>' +
    (aTemps ? '' : '<p style="margin:0 0 12px">Après ta réponse, la caisse est mise à jour au prochain passage hors service (23 h 17).' + (p.du > jour ? '' : ' En attendant, dis les plats de vive voix à la salle.') + '</p>') +
    '<p style="margin:18px 0 6px"><b>1. Menu affiché sur le site</b></p><p style="margin:0 0 10px">' + ech(site.texte) + '</p>' +
    (manque ? '<p style="margin:0 0 10px">La caisse attend une entrée, deux plats au choix et un dessert : ajoute ce qui manque dans le message avant de l’envoyer.</p>' : '') +
    bouton(garder, 'Garder le menu du site') +
    '<p style="margin:22px 0 6px"><b>2. Menu du dossier de production</b></p>' + menu(p) +
    bouton(validation(p, ['Il remplace le menu affiché sur le site.']), 'Prendre le menu du dossier') +
    (aTemps ? '' : '<p style="margin:0 0 10px">Dans ce cas, le bandeau du site sera aussi à changer : l’agent ne le fait pas seul.</p>') +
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
  const faux = a.filter(x => x !== m && x !== f && !['--valide', '--choix-site', '--deja-dossier', '--deja-relance', '--deja-ecart'].includes(x));
  if (faux.length || (m && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(m.slice(13)))) { console.error('Option inconnue ou date illisible : ' + (faux.join(' ') || m)); process.exit(2); }
  console.log(JSON.stringify(decider(lire('lunch-propose.json'), lire('lunch.json'), m ? m.slice(13) : maintenantMadrid(),
    { valide: a.includes('--valide'), choixSite: a.includes('--choix-site'), dejaDossier: a.includes('--deja-dossier'), dejaRelance: a.includes('--deja-relance'), dejaEcart: a.includes('--deja-ecart'), site: f ? fs.readFileSync(f.slice(7), 'utf8') : siteEnLigne() }), null, 1));
}
