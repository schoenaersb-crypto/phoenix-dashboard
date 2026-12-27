/* Phoenix — le QR de la carte du Club, dessiné sur le téléphone, sans rien demander à un autre site.
   Volontairement minimal : QR version 1, correction M, alphanumérique, masque 0. Suffit pour le code
   de six caractères (20 au plus). Même contenu que la carte Google : le code seul.
   PhxQR.svg('K7M4RD') → '<svg…>', ou '' si le texte ne convient pas. */
(function(g){
  'use strict';
  var ALPHA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:', N = 21, DONNEES = 16, CORR = 10;
  function mots(t){
    var b = '', i;
    function met(v, n){ b += (v + (1 << n)).toString(2).slice(1); }
    met(2, 4); met(t.length, 9);
    for(i = 0; i < t.length; i += 2){
      if(i + 1 < t.length) met(ALPHA.indexOf(t[i]) * 45 + ALPHA.indexOf(t[i+1]), 11);
      else met(ALPHA.indexOf(t[i]), 6);
    }
    b += '0000'.slice(0, Math.max(0, DONNEES * 8 - b.length));
    while(b.length % 8) b += '0';
    var m = [];
    for(i = 0; i < b.length; i += 8) m.push(parseInt(b.slice(i, i + 8), 2));
    for(i = 0; m.length < DONNEES; i++) m.push(i % 2 ? 0x11 : 0xEC);
    return m;
  }
  function mul(a, b){ var r = 0; for(; b; b >>= 1){ if(b & 1) r ^= a; a = a << 1 ^ (a & 128 ? 0x11D : 0); } return r; }
  function correction(m){
    var gen = [1], x = 1, i, j;
    for(i = 0; i < CORR; i++){
      var n = gen.concat(0);
      for(j = 0; j < gen.length; j++) n[j + 1] ^= mul(gen[j], x);
      gen = n; x = mul(x, 2);
    }
    var r = m.concat(new Array(CORR).fill(0));
    for(i = 0; i < m.length; i++){ var c = r[i]; if(c) for(j = 0; j < gen.length; j++) r[i + j] ^= mul(gen[j], c); }
    return m.concat(r.slice(m.length));
  }
  function grille(t){
    var q = [], i, j;
    for(i = 0; i < N; i++) q.push(new Array(N).fill(null));
    [[0,0],[0,N-7],[N-7,0]].forEach(function(p){
      for(i = -1; i < 8; i++) for(j = -1; j < 8; j++){
        var y = p[0] + i, x = p[1] + j;
        if(y < 0 || x < 0 || y >= N || x >= N) continue;
        q[y][x] = i >= 0 && i < 7 && j >= 0 && j < 7 && (i % 6 === 0 || j % 6 === 0 || (i > 1 && i < 5 && j > 1 && j < 5));
      }
    });
    for(i = 8; i < N - 8; i++) q[6][i] = q[i][6] = i % 2 === 0;
    var f = '101010000010010';                     /* correction M, masque 0 */
    for(i = 0; i < 15; i++){
      var v = f[i] === '1';
      if(i < 6) q[8][i] = v; else if(i === 6) q[8][7] = v; else if(i === 7) q[8][8] = v;
      else if(i === 8) q[7][8] = v; else q[14 - i][8] = v;
      if(i < 7) q[N - 1 - i][8] = v; else q[8][N - 15 + i] = v;
    }
    q[N - 8][8] = true;
    var bits = correction(mots(t)).map(function(m){ return (m + 256).toString(2).slice(1); }).join(''), k = 0, haut = true;
    for(var x = N - 1; x > 0; x -= 2){
      if(x === 6) x--;
      for(i = 0; i < N; i++){
        var y = haut ? N - 1 - i : i;
        for(j = 0; j < 2; j++) if(q[y][x - j] === null) q[y][x - j] = (bits[k++] === '1') !== ((y + x - j) % 2 === 0);
      }
      haut = !haut;
    }
    return q;
  }
  function svg(t){
    t = String(t || '').toUpperCase();
    if(!t || t.length > 20 || t.split('').some(function(c){ return ALPHA.indexOf(c) < 0; })) return '';
    var d = '';
    grille(t).forEach(function(l, y){ l.forEach(function(v, x){ if(v) d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z'; }); });
    var c = N + 8;
    return '<svg viewBox="0 0 ' + c + ' ' + c + '" shape-rendering="crispEdges" role="img" aria-label="QR ' + t.replace(/[^A-Z0-9 ]/g, '') + '">'
      + '<path fill="#fff" d="M0 0h' + c + 'v' + c + 'H0z"/><path fill="#0B1E2C" d="' + d + '"/></svg>';
  }
  g.PhxQR = { svg:svg, grille:grille };
})(typeof window !== 'undefined' ? window : globalThis);
