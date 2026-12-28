/* Clavier et lecteurs d'écran, pour toutes nos pages. Rien ne dépend de ce fichier :
   s'il ne charge pas, la page marche comme avant.
   1. un contour visible quand on se déplace au clavier ;
   2. ce qui se touche du doigt s'atteint aussi avec Tab et s'ouvre avec Entrée ou Espace ;
   3. chaque champ prend pour nom le titre écrit juste au-dessus de lui ;
   4. moins de mouvement pour ceux qui l'ont demandé dans leur téléphone. */
(function () {
  'use strict';
  var d = document, NATIF = 'a[href],button,input,select,textarea,summary,label,option,canvas';
  var TOUCHER = '.w-opt,.cat-sec,.resa-item,.sync,.ticker,#cPhotoRm,.facture-head,[onclick]';
  var CHOIX = '.w-opt';                    /* un seul choix à la fois, marqué par la classe « on » */
  var numero = 0;

  var css = d.createElement('style');
  css.textContent = ':focus-visible{outline:3px solid #D4A843!important;outline-offset:2px;box-shadow:0 0 0 5px rgba(22,54,74,.55)}' +
    '[tabindex="-1"]:focus-visible{outline:0!important;box-shadow:none}' +
    '@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}';
  (d.head || d.documentElement).appendChild(css);

  function touchable(e) {
    if (e.dataset.acces || e.matches(NATIF) || e.closest('button,a[href],label') || e === d.body) return;
    /* onclick posé par la page : seulement un élément simple, pas une zone qui en contient d'autres */
    if (!e.matches(TOUCHER) && !(typeof e.onclick === 'function' && /^(DIV|SPAN|LI|B|I)$/.test(e.tagName) && e.textContent.trim() &&
        !e.querySelector('a[href],button,input,select,textarea,label'))) return;
    e.dataset.acces = '1';
    if (e.tabIndex < 0) e.tabIndex = 0;
    /* un bouton ne peut pas en contenir d'autres : dans ce cas, seulement l'accès au clavier */
    if (!e.getAttribute('role') && !e.querySelector('a[href],button,input,select,textarea')) e.setAttribute('role', 'button');
    etat(e);
  }
  function etat(e) {
    if (e.matches(CHOIX)) e.setAttribute('aria-pressed', String(e.classList.contains('on')));
    else if (e.matches('.cat-sec')) e.setAttribute('aria-expanded', String(e.classList.contains('on')));
  }
  function nomme(c) {
    if (c.type === 'hidden' || c.type === 'file' || c.hasAttribute('aria-label') || c.hasAttribute('aria-labelledby') || (c.labels && c.labels.length)) return;
    var p = c.previousElementSibling;
    if (!p && c.parentElement) p = c.parentElement.previousElementSibling;
    if (p && p.matches('.f-label,label') && p.textContent.trim()) {
      if (!p.id) p.id = 'nom-champ-' + (++numero);
      c.setAttribute('aria-labelledby', p.id);
    }
  }
  function passe(racine) {
    if (racine.nodeType !== 1) return;
    [racine].concat([].slice.call(racine.querySelectorAll('*'))).forEach(function (e) {
      if (e.matches('input,select,textarea')) nomme(e); else touchable(e);
    });
  }
  d.addEventListener('keydown', function (ev) {
    var e = ev.target;
    if ((ev.key === 'Enter' || ev.key === ' ') && !ev.repeat && e && e.dataset && e.dataset.acces) { ev.preventDefault(); e.click(); }
  });
  d.addEventListener('click', function (ev) {
    var e = ev.target.closest && ev.target.closest(CHOIX);
    if (e && e.parentElement) setTimeout(function () { [].forEach.call(e.parentElement.children, function (x) { if (x.dataset.acces) etat(x); }); }, 0);
  });

  function demarre() {
    passe(d.body);
    if (!window.MutationObserver) return;
    var attente = [];
    new MutationObserver(function (l) {
      l.forEach(function (m) { [].push.apply(attente, m.addedNodes); });
      if (attente.length && !demarre.prevu) { demarre.prevu = true; setTimeout(function () {
        demarre.prevu = false; attente.splice(0).forEach(function (n) { if (n.isConnected) passe(n); });
      }, 60); }
    }).observe(d.body, { childList: true, subtree: true });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', demarre); else demarre();
}());
