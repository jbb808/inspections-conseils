/* Calculs, observations automatiques et mise en lignes du texte */
'use strict';
var CORE = (function () {
  var R = (typeof REF !== 'undefined') ? REF : require('./referentiel.js');

  function round2(x) { return Math.round(x * 100) / 100; }
  function fmtNum(x) {
    if (x === null || x === undefined || isNaN(x)) return '';
    var s = (Math.round(x * 100) / 100).toString();
    return s.replace('.', ',');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    if (p.length !== 3) return iso;
    return p[2] + '/' + p[1] + '/' + p[0];
  }
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  function fmtDateLongue(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    return parseInt(p[2], 10) + (p[2] === '01' ? 'er' : '') + ' ' + MOIS[parseInt(p[1], 10) - 1] + ' ' + p[0];
  }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  /* notes : { C:[niveaux], I:[...], A:[...] } niveaux 0..5 ou null
     nonEvalue : { C:bool, A:bool }                                          */
  function totaux(notes, nonEvalue) {
    nonEvalue = nonEvalue || {};
    var res = { complet: true, manquants: [] };
    ['C', 'I', 'A'].forEach(function (k) {
      var arr = (notes && notes[k]) || [];
      var n = k === 'C' ? R.CENSEUR.length : k === 'I' ? R.IPR_FLAT.length : R.AP.length;
      var t = 0, faits = 0;
      for (var i = 0; i < n; i++) {
        var v = arr[i];
        if (v !== null && v !== undefined && v !== '') { t += R.POINTS[v]; faits++; }
        else if (!nonEvalue[k]) { res.manquants.push(k + (i + 1)); }
      }
      res[k] = round2(t);
      res['n' + k] = faits;
      res['max' + k] = R.MAX[k];
      if (!nonEvalue[k] && faits < n) res.complet = false;
    });
    var maxTot = R.MAX.I + (nonEvalue.C ? 0 : R.MAX.C) + (nonEvalue.A ? 0 : R.MAX.A);
    res.total = round2(res.I + (nonEvalue.C ? 0 : res.C) + (nonEvalue.A ? 0 : res.A));
    res.maxTotal = maxTot;
    res.note = round2(res.total * 20 / maxTot);
    res.appreciation = R.appreciation(res.note);
    return res;
  }

  /* Par colonne (niveau) d'un volet : nombre de cases cochées et somme des points (nombre x valeur) */
  function tauxColonnes(notes, k) {
    var arr = (notes && notes[k]) || [];
    var n = k === 'C' ? R.CENSEUR.length : k === 'I' ? R.IPR_FLAT.length : R.AP.length;
    var cpt = [0, 0, 0, 0, 0, 0], faits = 0;
    for (var i = 0; i < n; i++) {
      var v = arr[i];
      if (v !== null && v !== undefined && v !== '') { cpt[v]++; faits++; }
    }
    return { nombres: cpt, faits: faits, sommes: cpt.map(function (x, l) { return round2(x * R.POINTS[l]); }), taux: cpt.map(function (x) { return faits ? Math.round(x * 1000 / faits) / 10 : 0; }) };
  }
  function fmtTaux(t) { return String(t).replace('.', ',') + ' %'; }

  /* ---------- mise en lignes ---------- */
  // Nombre de caractères par ligne du bulletin selon la taille de police (demi-points Word)
  var CAPACITE = { 18: 128, 16: 144, 14: 164 };
  var LIGNES = 5;

  function wrapItems(items, maxChars) {
    var lines = [];
    items.forEach(function (it) {
      it = (it || '').replace(/\s+/g, ' ').trim();
      if (!it) return;
      var words = it.split(' ');
      var cur = '- ';
      var first = true;
      words.forEach(function (w) {
        var test = cur + (cur === '- ' || cur === '  ' ? '' : ' ') + w;
        if (test.length > maxChars && cur.trim() !== '-' && cur.trim() !== '') {
          lines.push(cur);
          cur = '  ' + w;
          first = false;
        } else {
          cur = test;
        }
      });
      lines.push(cur);
    });
    return lines;
  }

  /* Choisit la plus grande police qui tient en 5 lignes */
  function miseEnPage(items) {
    var tailles = [18, 16, 14];
    for (var i = 0; i < tailles.length; i++) {
      var l = wrapItems(items, CAPACITE[tailles[i]]);
      if (l.length <= LIGNES) return { sz: tailles[i], lignes: l, ok: true };
    }
    var last = wrapItems(items, CAPACITE[14]);
    return { sz: 14, lignes: last, ok: false };
  }

  /* ---------- observations automatiques ---------- */
  // Priorité d'affichage par rubrique (la leçon observée d'abord)
  var PRIO_RUB = { 4: 0, 5: 1, 0: 2, 1: 3, 3: 4, 2: 5 };

  function genObservations(notes, ctx) {
    ctx = ctx || {};
    var I = (notes && notes.I) || [];
    var items = R.IPR_FLAT.map(function (c, i) { return { c: c, i: i, v: I[i] }; })
      .filter(function (x) { return x.v !== null && x.v !== undefined && x.v !== ''; });
    function prio(x) { return PRIO_RUB[x.c.ri] * 100 + x.i; }

    function remplir(cands, champ, budget) {
      var res = [];
      for (var k = 0; k < cands.length; k++) {
        var essai = res.concat([cands[k].c[champ]]);
        if (wrapItems(essai, CAPACITE[18]).length <= budget) res = essai;
      }
      return res;
    }

    // Aspects positifs : Excellent puis Très bon, puis Bon si nécessaire
    var forts = items.filter(function (x) { return x.v >= 4; })
      .sort(function (a, b) { return (b.v - a.v) || (prio(a) - prio(b)); });
    var bons = items.filter(function (x) { return x.v === 3; }).sort(function (a, b) { return prio(a) - prio(b); });
    var candPos = forts.concat(forts.length < 3 ? bons : []);
    var pos = remplir(candPos, 'pos', LIGNES);

    // Aspects négatifs : Médiocre et Passable, puis Assez bon (à consolider)
    var faibles = items.filter(function (x) { return x.v <= 1; })
      .sort(function (a, b) { return (a.v - b.v) || (prio(a) - prio(b)); });
    var moyens = items.filter(function (x) { return x.v === 2; }).sort(function (a, b) { return prio(a) - prio(b); });
    var candNeg = faibles.map(function (x) { return { c: { t: x.c.neg }, src: x }; })
      .concat(moyens.map(function (x) { return { c: { t: x.c.moy }, src: x }; }));
    var neg = [];
    var negSrc = [];
    candNeg.forEach(function (x) {
      var essai = neg.concat([x.c.t]);
      if (wrapItems(essai, CAPACITE[18]).length <= LIGNES) { neg = essai; negSrc.push(x.src); }
    });

    // Conseils : un conseil par point faible retenu, puis points à consolider restants
    var candCon = negSrc.slice();
    faibles.concat(moyens).forEach(function (x) { if (candCon.indexOf(x) < 0) candCon.push(x); });
    var con = remplir(candCon, 'con', LIGNES);

    // Compléments liés au contexte
    if (ctx.digitalisee === 'non') {
      var cd = "Préparer et dispenser des leçons digitalisées en s'appuyant sur les ressources du AI DLC.";
      if (con.join(' ').indexOf('digitalis') < 0 && wrapItems(con.concat([cd]), CAPACITE[18]).length <= LIGNES) con.push(cd);
    }
    if (ctx.note !== undefined && ctx.note < 10) {
      var cs = "Bénéficier d'un suivi rapproché de l'animateur pédagogique en vue d'une contre-visite.";
      if (wrapItems(con.concat([cs]), CAPACITE[18]).length <= LIGNES) con.push(cs);
    }
    if (!con.length && pos.length) {
      var ce = "Maintenir ce niveau d'exigence et partager les bonnes pratiques au sein du département.";
      con.push(ce);
    }
    if (!neg.length && items.length) {
      neg.push("Aucune insuffisance majeure relevée pendant la leçon.");
    }
    return { pos: pos, neg: neg, con: con };
  }

  /* Trimestre d'une date selon le calendrier paramétré */
  function trimestreDe(iso, cal) {
    if (!iso || !cal) return null;
    if (cal.t2 && iso < cal.t2) return 1;
    if (cal.t3 && iso < cal.t3) return 2;
    return 3;
  }

  return {
    round2: round2, fmtNum: fmtNum, fmtDate: fmtDate, fmtDateLongue: fmtDateLongue, todayISO: todayISO,
    totaux: totaux, tauxColonnes: tauxColonnes, fmtTaux: fmtTaux, wrapItems: wrapItems, miseEnPage: miseEnPage, CAPACITE: CAPACITE, LIGNES: LIGNES,
    genObservations: genObservations, trimestreDe: trimestreDe
  };
})();
if (typeof module !== 'undefined') module.exports = CORE;
