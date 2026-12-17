/* Application : Inspections-Conseils IPR Informatique (hors ligne) */
'use strict';
(function () {
  var S = { etabs: [], ens: [], insps: [], cfg: null };
  var vue = document.getElementById('vue');
  var NIV = REF.NIVEAUX, AB = REF.ABREV;

  var CFG_DEFAUT = {
    id: 'config',
    nomIPR: 'Dr. BAKONGA Jean Bernard',
    nomICR: 'Dr. DJOKO Martin',
    lieu: 'Yaoundé',
    annee: '2026-2027',
    cal: { t1: '2026-09-07', t2: '2026-11-30', t3: '2027-03-08', fin: '2027-06-11' },
    logo: TEMPLATES.logoDefaut,
    derniereSauvegarde: null
  };

  /* ---------- utilitaires ---------- */
  function h(s) {
    return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function toast(msg, err) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.className = 'toast visible' + (err ? ' erreur' : '');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.className = 'toast'; }, 3200);
  }
  function now() { return new Date().toISOString(); }
  function telecharger(blob, nom) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = nom; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }
  function nomFichier(s) { return norm(s).replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 50) || 'document'; }
  function etabDe(id) { return S.etabs.find(function (e) { return e.id === id; }) || null; }
  function ensDe(id) { return S.ens.find(function (e) { return e.id === id; }) || null; }
  function trimestreLib(t) { return t === 1 ? '1er trimestre' : t ? t + 'e trimestre' : ''; }
  function departements() {
    var set = {};
    S.etabs.forEach(function (e) { if (e.departement) set[e.departement] = 1; });
    S.insps.forEach(function (i) { if (i.departement) set[i.departement] = 1; });
    return Object.keys(set).sort();
  }
  function totI(i) { return CORE.totaux(i.notes, i.nonEvalue); }
  function sauverCfg() { return DB.put('reglages', S.cfg); }

  /* ---------- navigation ---------- */
  var nav = document.getElementById('nav');
  document.getElementById('menuBtn').onclick = function () { nav.classList.toggle('ouvert'); };
  window.addEventListener('hashchange', router);
  function router() {
    nav.classList.remove('ouvert');
    var hash = (location.hash || '#accueil').slice(1);
    var parts = hash.split('/');
    var v = parts[0];
    $$('#nav a').forEach(function (a) { a.classList.toggle('actif', a.getAttribute('data-v') === v); });
    window.scrollTo(0, 0);
    var routes = {
      accueil: vAccueil, nouvelle: vNouvelle, inspection: function () { vInspection(parts[1], parts[2]); },
      inspections: vInspections, enseignants: vEnseignants, enseignant: function () { vEnseignant(parts[1]); },
      etablissements: vEtablissements, memento: vMemento, stats: vStats, sauvegarde: vSauvegarde, parametres: vParametres, aide: vAide
    };
    (routes[v] || vAccueil)();
  }

  /* ================= ACCUEIL ================= */
  function vAccueil() {
    var annee = S.cfg.annee;
    var insA = S.insps.filter(function (i) { return i.annee === annee; });
    var brouillons = S.insps.filter(function (i) { return i.statut !== 'finalise'; });
    var notes = insA.filter(function (i) { return totI(i).nI > 0; }).map(function (i) { return totI(i).note; });
    var moy = notes.length ? CORE.fmtNum(notes.reduce(function (a, b) { return a + b; }, 0) / notes.length) : '-';
    var tAct = CORE.trimestreDe(CORE.todayISO(), S.cfg.cal);
    var rappel = '';
    var ds = S.cfg.derniereSauvegarde;
    if (S.insps.length && FD.etat !== 'actif' && (!ds || (Date.now() - new Date(ds).getTime()) > 7 * 864e5)) {
      rappel = '<div class="alerte">Aucune sauvegarde depuis ' + (ds ? 'le ' + CORE.fmtDate(ds.slice(0, 10)) : 'le début') +
        '. <a href="#sauvegarde">Faire une sauvegarde maintenant</a> pour ne rien perdre.</div>';
    }
    var recents = S.insps.slice().sort(function (a, b) { return (b.updatedAt || '').localeCompare(a.updatedAt || ''); }).slice(0, 8);
    vue.innerHTML = '<h1>Tableau de bord</h1>' + rappel +
      (S.ens.length ? '' : '<div class="alerte verte">Pour commencer, importez votre fichier du personnel dans <a href="#enseignants">Enseignants</a>, puis créez une <a href="#nouvelle">nouvelle inspection</a>.</div>') +
      '<div class="grille">' +
      kpi(insA.length, 'inspections en ' + h(annee)) + kpi(moy, 'note moyenne sur 20') +
      kpi(brouillons.length, 'bulletins en brouillon') + kpi(S.ens.length, 'enseignants au fichier') + '</div>' +
      '<div class="actions"><a class="btn" href="#nouvelle">+ Nouvelle inspection</a>' +
      '<a class="btn sec" href="#memento">Générer le Memento</a>' +
      '<span class="aide" style="align-self:center">Période en cours : ' + h(trimestreLib(tAct)) + ' ' + h(annee) + '</span></div>' +
      '<h2>Dernières inspections</h2>' + tableInspections(recents) +
      (S.insps.length > 8 ? '<p><a href="#inspections">Voir toutes les inspections</a></p>' : '');
    lierTableInspections();
  }
  function kpi(v, l) { return '<div class="kpi"><b>' + h(v) + '</b><span>' + l + '</span></div>'; }

  function tableInspections(list) {
    if (!list.length) return '<p class="aide">Aucune inspection pour le moment.</p>';
    return '<div class="tableau-wrap"><table class="tab"><thead><tr><th>Date</th><th>Enseignant</th><th>Établissement</th><th>Classe</th><th class="num">Note/20</th><th>Appréciation</th><th>État</th></tr></thead><tbody>' +
      list.map(function (i) {
        var t = totI(i);
        return '<tr class="cliquable" data-id="' + h(i.id) + '"><td>' + h(CORE.fmtDate(i.date)) + '</td><td>' + h(i.ens && i.ens.nom) +
          (i.ens && i.ens.fonction === 'AP' ? ' <span class="badge ap">AP</span>' : '') + '</td><td>' + h(i.etabNom) + '</td><td>' + h(i.classe) +
          '</td><td class="num">' + (t.nI ? CORE.fmtNum(t.note) : '') + '</td><td>' + (t.nI ? h(t.appreciation) : '') + '</td><td>' +
          (i.statut === 'finalise' ? '<span class="badge ok">Finalisé</span>' : '<span class="badge brouillon">Brouillon</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function lierTableInspections() {
    $$('tr.cliquable[data-id]').forEach(function (tr) {
      tr.onclick = function () { location.hash = '#inspection/' + tr.getAttribute('data-id'); };
    });
  }

  /* ================= INSPECTIONS (liste) ================= */
  var filtreInsp = { q: '', dept: '', trim: '', statut: '', annee: '' };
  function vInspections() {
    if (!filtreInsp.annee) filtreInsp.annee = S.cfg.annee;
    var annees = {}; S.insps.forEach(function (i) { annees[i.annee] = 1; }); annees[S.cfg.annee] = 1;
    vue.innerHTML = '<h1>Inspections</h1><div class="carte"><div class="grille">' +
      '<label class="champ"><span>Rechercher</span><input type="search" id="fq" placeholder="Nom, établissement, matricule" value="' + h(filtreInsp.q) + '"></label>' +
      sel('fa', 'Année scolaire', Object.keys(annees).sort().reverse(), filtreInsp.annee, 'Toutes') +
      sel('fd', 'Département', departements(), filtreInsp.dept, 'Tous') +
      sel('ft', 'Période', [['1', '1er trimestre'], ['2', '2e trimestre'], ['3', '3e trimestre']], filtreInsp.trim, 'Toute l\'année') +
      sel('fs', 'État', [['brouillon', 'Brouillon'], ['finalise', 'Finalisé']], filtreInsp.statut, 'Tous') +
      '</div></div><div id="listeI"></div>';
    function maj() {
      filtreInsp.q = $('#fq').value; filtreInsp.annee = $('#fa').value; filtreInsp.dept = $('#fd').value;
      filtreInsp.trim = $('#ft').value; filtreInsp.statut = $('#fs').value;
      var q = norm(filtreInsp.q);
      var l = S.insps.filter(function (i) {
        if (filtreInsp.annee && i.annee !== filtreInsp.annee) return false;
        if (filtreInsp.dept && i.departement !== filtreInsp.dept) return false;
        if (filtreInsp.trim && String(i.trimestre) !== filtreInsp.trim) return false;
        if (filtreInsp.statut && (i.statut || 'brouillon') !== filtreInsp.statut) return false;
        if (q) {
          var t = norm([i.ens && i.ens.nom, i.ens && i.ens.matricule, i.etabNom, i.classe, i.titreLecon].join(' '));
          if (t.indexOf(q) < 0) return false;
        }
        return true;
      }).sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
      $('#listeI').innerHTML = '<p class="aide">' + l.length + ' inspection(s)</p>' + tableInspections(l);
      lierTableInspections();
    }
    ['#fq', '#fa', '#fd', '#ft', '#fs'].forEach(function (s) { $(s).addEventListener('input', maj); });
    maj();
  }
  function sel(id, label, opts, val, vide) {
    return '<label class="champ"><span>' + label + '</span><select id="' + id + '">' + (vide !== undefined ? '<option value="">' + h(vide) + '</option>' : '') +
      opts.map(function (o) {
        var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
        return '<option value="' + h(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + h(l) + '</option>';
      }).join('') + '</select></label>';
  }

  /* ================= NOUVELLE INSPECTION ================= */
  function nouvelleInspection(ensId) {
    var d = CORE.todayISO();
    var i = {
      id: DB.uid('insp'), annee: S.cfg.annee, date: d, trimestre: CORE.trimestreDe(d, S.cfg.cal), statut: 'brouillon',
      ensId: null, ens: { fonction: 'Enseignant' }, etabId: null, etabNom: '', departement: '',
      classe: '', effectif: '', autresClasses: '', heureDebut: '', duree: '', chargeHoraire: '', titreLecon: '', typeLecon: '', digitalisee: '',
      derniereDate: '', derniereNote: '', derniereAuto: true,
      notes: { C: [], I: [], A: [] }, nonEvalue: { C: false, A: false }, saisieC: 'tablette', saisieA: 'tablette',
      obs: { pos: [], neg: [], con: [] }, obsModifiees: false, dateFait: '',
      createdAt: now(), updatedAt: now()
    };
    if (ensId) choisirEnseignant(i, ensDe(ensId));
    return i;
  }
  function vNouvelle() {
    var i = nouvelleInspection();
    S.insps.push(i);
    DB.put('inspections', i).then(function () { location.replace('#inspection/' + i.id + '/id'); });
  }
  function choisirEnseignant(i, e) {
    if (!e) return;
    i.ensId = e.id;
    i.ens = {
      nom: e.nom || '', sexe: e.sexe || '', fonction: e.fonction || 'Enseignant', dateNaissance: e.dateNaissance || '', lieuNaissance: e.lieuNaissance || '',
      tel: e.tel || '', matricule: e.matricule || '', grade: e.grade || '', diplomeAcad: e.diplomeAcad || e.diplomeEntree || '', diplomeEntree: e.diplomeEntree || '',
      diplomePro: e.diplomePro || '', specialite: e.specialite || '', anciennete: e.anciennete || ''
    };
    var et = etabDe(e.etabId);
    if (et) { i.etabId = et.id; i.etabNom = et.nom; i.departement = et.departement || ''; }
    if (!i.autresClasses && e.classes) i.autresClasses = e.classes;
    majDerniere(i);
  }
  function majDerniere(i) {
    if (!i.ensId || i.derniereAuto === false) return;
    var prec = S.insps.filter(function (x) { return x.id !== i.id && x.ensId === i.ensId && x.date && x.date < (i.date || '9999'); })
      .sort(function (a, b) { return b.date.localeCompare(a.date); })[0];
    if (prec) {
      var t = totI(prec);
      i.derniereDate = prec.date; i.derniereNote = t.nI ? String(t.note) : '';
    }
  }

  /* ================= ÉDITEUR D'INSPECTION ================= */
  var ETAPES = [['id', 'Identification'], ['C', 'Censeur / SG'], ['I', 'IPR'], ['A', 'AP'], ['obs', 'Observations'], ['fin', 'Bulletin']];
  var cur = null, timerSauve = null;

  function sauverInsp(immediat) {
    if (!cur) return Promise.resolve();
    cur.updatedAt = now();
    cur.trimestre = CORE.trimestreDe(cur.date, S.cfg.cal);
    var el = $('#etatSauve'); if (el) el.textContent = 'Enregistrement…';
    clearTimeout(timerSauve);
    var faire = function () {
      var insp = cur;
      return syncEnseignant(insp).then(function () { return DB.put('inspections', insp); }).then(function () {
        var e2 = $('#etatSauve'); if (e2) e2.textContent = 'Enregistré à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      }).catch(function (err) { toast('Erreur d\'enregistrement : ' + err.message, true); });
    };
    if (immediat) return faire();
    timerSauve = setTimeout(faire, 500);
    return Promise.resolve();
  }
  // Reporte les informations de l'enseignant saisies dans le bulletin vers son fichier
  function syncEnseignant(i) {
    var n = (i.ens && i.ens.nom || '').trim();
    if (!n) return Promise.resolve();
    var e = i.ensId ? ensDe(i.ensId) : null;
    if (!e) {
      e = { id: DB.uid('ens'), createdAt: now() };
      S.ens.push(e); i.ensId = e.id;
    }
    ['nom', 'sexe', 'fonction', 'dateNaissance', 'lieuNaissance', 'tel', 'matricule', 'grade', 'diplomeAcad', 'diplomePro', 'specialite', 'anciennete'].forEach(function (k) {
      if (i.ens[k] !== undefined && String(i.ens[k]).trim() !== '') e[k] = i.ens[k];
    });
    if (i.etabId) e.etabId = i.etabId;
    e.updatedAt = now();
    return DB.put('enseignants', e);
  }

  function vInspection(id, etape) {
    cur = S.insps.find(function (x) { return x.id === id; });
    if (!cur) { vue.innerHTML = '<p>Inspection introuvable.</p>'; return; }
    etape = etape || 'id';
    var t = totI(cur);
    vue.innerHTML = '<div class="entete-insp"><h1>' + (cur.ens && cur.ens.nom ? h(cur.ens.nom) : 'Nouvelle inspection') + '</h1>' +
      '<span class="sauve" id="etatSauve">' + (cur.statut === 'finalise' ? 'Bulletin finalisé' : 'Brouillon enregistré automatiquement') + '</span></div>' +
      '<div class="etapes">' + ETAPES.map(function (e) {
        var pt = '';
        if (e[0] === 'C') pt = cur.nonEvalue.C ? 'NE' : CORE.fmtNum(t.C) + '/30';
        if (e[0] === 'I') pt = CORE.fmtNum(t.I) + '/99';
        if (e[0] === 'A') pt = cur.nonEvalue.A ? 'NE' : CORE.fmtNum(t.A) + '/6';
        if (e[0] === 'fin' && t.nI) pt = CORE.fmtNum(t.note) + '/20';
        return '<button data-e="' + e[0] + '" class="' + (e[0] === etape ? 'actif' : '') + '">' + e[1] + (pt ? '<span class="pt">' + pt + '</span>' : '') + '</button>';
      }).join('') + '</div><div id="corpsEtape"></div>' +
      '<div class="actions" id="navEtapes"></div>';
    $$('.etapes button').forEach(function (b) {
      b.onclick = function () { sauverInsp(true); location.hash = '#inspection/' + cur.id + '/' + b.getAttribute('data-e'); };
    });
    var idx = ETAPES.findIndex(function (e) { return e[0] === etape; });
    var navH = '';
    if (idx > 0) navH += '<a class="btn sec" href="#inspection/' + cur.id + '/' + ETAPES[idx - 1][0] + '">&larr; ' + ETAPES[idx - 1][1] + '</a>';
    if (idx < ETAPES.length - 1) navH += '<a class="btn" href="#inspection/' + cur.id + '/' + ETAPES[idx + 1][0] + '">' + ETAPES[idx + 1][1] + ' &rarr;</a>';
    $('#navEtapes').innerHTML = navH;
    $$('#navEtapes a').forEach(function (a) { a.addEventListener('click', function () { sauverInsp(true); }); });
    var corps = $('#corpsEtape');
    if (etape === 'id') etapeIdentification(corps);
    else if (etape === 'C' || etape === 'I' || etape === 'A') etapeNotation(corps, etape);
    else if (etape === 'obs') etapeObservations(corps);
    else etapeFin(corps);
  }

  function champ(path, label, type, extra) {
    var v = getPath(cur, path);
    type = type || 'text';
    return '<label class="champ"><span>' + label + '</span><input type="' + type + '" data-f="' + path + '" value="' + h(v) + '"' + (extra || '') + '></label>';
  }
  function getPath(o, p) { return p.split('.').reduce(function (a, k) { return a ? a[k] : undefined; }, o); }
  function setPath(o, p, v) {
    var ks = p.split('.'), last = ks.pop();
    var t = ks.reduce(function (a, k) { if (!a[k]) a[k] = {}; return a[k]; }, o);
    t[last] = v;
  }
  function lierChamps(root) {
    $$('[data-f]', root).forEach(function (el) {
      var ev = (el.tagName === 'SELECT' || el.type === 'radio' || el.type === 'date') ? 'change' : 'input';
      el.addEventListener(ev, function () {
        if (el.type === 'radio' && !el.checked) return;
        var p = el.getAttribute('data-f');
        setPath(cur, p, el.value);
        if (p === 'derniereDate' || p === 'derniereNote') cur.derniereAuto = false;
        if (p === 'date') { majDerniere(cur); var dd = $('[data-f="derniereDate"]'); if (dd) { dd.value = cur.derniereDate || ''; $('[data-f="derniereNote"]').value = cur.derniereNote || ''; } }
        if (p === 'ens.nom') { var t1 = $('.entete-insp h1'); if (t1) t1.textContent = el.value || 'Nouvelle inspection'; }
        sauverInsp();
      });
      if (ev === 'input' && el.type !== 'radio') el.addEventListener('change', function () { sauverInsp(); });
    });
  }

  function etapeIdentification(corps) {
    var e = cur.ens || {};
    corps.innerHTML =
      '<div class="carte"><h2 style="margin-top:0">Enseignant inspecté</h2>' +
      '<label class="champ"><span>Rechercher dans le fichier (nom ou matricule)</span><input type="search" id="rechEns" placeholder="Tapez au moins 2 lettres…" autocomplete="off"></label>' +
      '<div id="resEns"></div>' +
      (cur.ensId ? '<p class="aide">Fiche liée au fichier des enseignants. Les modifications faites ici mettent la fiche à jour.</p>' :
        '<p class="aide">Enseignant absent du fichier ? Remplissez simplement les champs : il sera ajouté automatiquement.</p>') +
      '<div class="grille-3">' +
      champ('ens.nom', 'Nom et prénom du professeur') +
      '<label class="champ"><span>Fonction</span><select data-f="ens.fonction"><option' + (e.fonction !== 'AP' ? ' selected' : '') + '>Enseignant</option><option value="AP"' + (e.fonction === 'AP' ? ' selected' : '') + '>Animateur pédagogique (AP)</option></select></label>' +
      '<label class="champ"><span>Sexe</span><select data-f="ens.sexe"><option value=""></option><option' + (e.sexe === 'M' ? ' selected' : '') + '>M</option><option' + (e.sexe === 'F' ? ' selected' : '') + '>F</option></select></label>' +
      champ('ens.dateNaissance', 'Date de naissance', 'date') + champ('ens.lieuNaissance', 'Lieu de naissance') + champ('ens.tel', 'Téléphone', 'tel') +
      champ('ens.matricule', 'Matricule') + champ('ens.grade', 'Grade') + champ('ens.anciennete', 'Ancienneté', 'text', ' placeholder="ex. 8 ans"') +
      champ('ens.diplomeAcad', 'Diplôme universitaire') + champ('ens.diplomePro', 'Diplôme professionnel') + champ('ens.specialite', 'Spécialité') +
      '</div></div>' +
      '<div class="carte"><h2 style="margin-top:0">Visite</h2><div class="grille-3">' +
      champ('date', 'Date de l\'inspection', 'date') +
      '<label class="champ"><span>Établissement</span><input list="lstEtab" id="etabSaisie" value="' + h(cur.etabNom) + '" placeholder="Choisir ou saisir"></label>' +
      '<datalist id="lstEtab">' + S.etabs.slice().sort(function (a, b) { return a.nom.localeCompare(b.nom); }).map(function (x) { return '<option value="' + h(x.nom) + '">' + h(x.departement || '') + '</option>'; }).join('') + '</datalist>' +
      '<label class="champ"><span>Département</span><input list="lstDept" data-f="departement" value="' + h(cur.departement) + '"></label>' +
      '<datalist id="lstDept">' + departements().map(function (d) { return '<option value="' + h(d) + '">'; }).join('') + '</datalist>' +
      champ('classe', 'Classe') + champ('effectif', 'Effectif', 'number', ' min="0"') + champ('autresClasses', 'Autres classes tenues') +
      champ('heureDebut', 'Heure de début', 'time') + champ('duree', 'Durée de la leçon', 'text', ' placeholder="ex. 55 min"') + champ('chargeHoraire', 'Charge horaire hebdomadaire', 'text', ' placeholder="ex. 18 h"') +
      '</div><div class="grille-2" style="margin-top:.8rem">' + champ('titreLecon', 'Titre de la leçon') +
      '<div class="grille-2"><div><span class="aide">Type de leçon</span><div class="radios">' + radio('typeLecon', 'Théorique') + radio('typeLecon', 'Pratique') + '</div></div>' +
      '<div><span class="aide">Leçon digitalisée</span><div class="radios">' + radio('digitalisee', 'oui', 'Oui') + radio('digitalisee', 'non', 'Non') + '</div></div></div>' +
      '</div></div>' +
      '<div class="carte"><h2 style="margin-top:0">Dernière inspection</h2><p class="aide">Remplie automatiquement à partir de l\'historique de l\'enseignant. Vous pouvez la corriger.</p><div class="grille-3">' +
      champ('derniereDate', 'Date', 'date') + champ('derniereNote', 'Note sur 20', 'text', ' inputmode="decimal"') + '</div></div>';
    lierChamps(corps);
    var rech = $('#rechEns'), res = $('#resEns');
    rech.addEventListener('input', function () {
      var q = norm(rech.value);
      if (q.length < 2) { res.innerHTML = ''; return; }
      var l = S.ens.filter(function (x) { return norm(x.nom + ' ' + (x.matricule || '')).indexOf(q) >= 0; }).slice(0, 30);
      res.innerHTML = l.length ? '<div class="recherche-res">' + l.map(function (x) {
        var et = etabDe(x.etabId);
        return '<div data-id="' + h(x.id) + '"><b>' + h(x.nom) + '</b> ' + (x.fonction === 'AP' ? '<span class="badge ap">AP</span> ' : '') +
          '<span class="aide">' + h([x.matricule, x.grade, et && et.nom].filter(Boolean).join(' · ')) + '</span></div>';
      }).join('') + '</div>' : '<p class="aide">Aucun résultat. Saisissez l\'enseignant dans les champs ci-dessous.</p>';
      $$('#resEns [data-id]').forEach(function (d) {
        d.onclick = function () {
          choisirEnseignant(cur, ensDe(d.getAttribute('data-id')));
          sauverInsp(true).then(function () { vInspection(cur.id, 'id'); toast('Enseignant sélectionné'); });
        };
      });
    });
    var es = $('#etabSaisie');
    es.addEventListener('change', function () {
      var v = es.value.trim();
      var et = S.etabs.find(function (x) { return norm(x.nom) === norm(v); });
      if (et) { cur.etabId = et.id; cur.etabNom = et.nom; cur.departement = et.departement || cur.departement; $('[data-f="departement"]').value = cur.departement; }
      else if (v) {
        et = { id: DB.uid('etab'), nom: v, departement: cur.departement || '', arrondissement: '', secteur: 'Public', createdAt: now(), updatedAt: now() };
        S.etabs.push(et); DB.put('etablissements', et);
        cur.etabId = et.id; cur.etabNom = v; toast('Établissement ajouté au fichier');
      }
      sauverInsp();
    });
    $('[data-f="departement"]').addEventListener('change', function () {
      var et = etabDe(cur.etabId);
      if (et && !et.departement && cur.departement) { et.departement = cur.departement; DB.put('etablissements', et); }
    });
  }
  function radio(path, val, lib) {
    return '<label><input type="radio" name="r_' + path + '" data-f="' + path + '" value="' + h(val) + '"' + (getPath(cur, path) === val ? ' checked' : '') + '> ' + h(lib || val) + '</label>';
  }

  function etapeNotation(corps, k) {
    var titres = { C: 'Évaluation par le Censeur ou le Surveillant Général', I: 'Évaluation par l\'IPR', A: 'Évaluation par l\'Animateur pédagogique' };
    var html = '<div class="carte"><h2 style="margin-top:0">' + titres[k] + '</h2>' +
      '<p class="aide">Barème : Médiocre 0 ; Passable 1,5 ; Assez bon 2 ; Bon 2,25 ; Très bon 2,5 ; Excellent 3. Touchez une case pour la cocher, touchez-la de nouveau pour l\'effacer.</p>';
    if (k !== 'I') {
      var sk = k === 'C' ? 'saisieC' : 'saisieA';
      html += '<div class="grille-2"><div><span class="aide">Mode de saisie</span><div class="radios">' +
        radio(sk, 'tablette', 'Saisi sur cet appareil') + radio(sk, 'papier', 'Recopié d\'une fiche papier') + '</div></div>' +
        '<label class="radios" style="align-self:end"><label><input type="checkbox" id="nonEval"' + (cur.nonEvalue[k] ? ' checked' : '') + '> Volet non évalué (exclu du total)</label></label></div>';
    }
    var crit = k === 'C' ? REF.CENSEUR.map(function (l) { return { lib: l }; }) : k === 'A' ? REF.AP.map(function (l) { return { lib: l }; }) : REF.IPR_FLAT;
    var rubCour = null;
    crit.forEach(function (c, i) {
      if (k === 'I' && c.rub !== rubCour) { rubCour = c.rub; html += '<div class="rubrique">' + h(c.rub) + '</div>'; }
      var v = cur.notes[k][i];
      html += '<div class="critere" data-i="' + i + '"><div class="lib">' + h(c.lib) + '</div><div class="niveaux">' +
        NIV.map(function (n, l) {
          return '<button type="button" data-l="' + l + '" class="n' + l + (v === l ? ' sel' : '') + '">' + AB[l] + '<small>' + CORE.fmtNum(REF.POINTS[l]) + '</small></button>';
        }).join('') + '</div></div>';
    });
    html += '</div><div class="sous-total" id="sousTotal"></div>';
    corps.innerHTML = html;
    lierChamps(corps);
    var ne = $('#nonEval');
    if (ne) ne.onchange = function () { cur.nonEvalue[k] = ne.checked; sauverInsp(); majSousTotal(); };
    $$('.critere', corps).forEach(function (row) {
      var i = parseInt(row.getAttribute('data-i'), 10);
      $$('button', row).forEach(function (b) {
        b.onclick = function () {
          var l = parseInt(b.getAttribute('data-l'), 10);
          cur.notes[k][i] = (cur.notes[k][i] === l) ? null : l;
          $$('button', row).forEach(function (bb) { bb.classList.toggle('sel', parseInt(bb.getAttribute('data-l'), 10) === cur.notes[k][i]); });
          if (k === 'I' && !cur.obsModifiees) cur.obsAAjuster = true;
          sauverInsp(); majSousTotal();
        };
      });
    });
    function majSousTotal() {
      var t = totI(cur);
      var n = crit.length, faits = t['n' + k];
      var tc = CORE.tauxColonnes(cur.notes, k);
      $('#sousTotal').innerHTML = '<span>Total du volet : ' + CORE.fmtNum(t[k]) + ' / ' + REF.MAX[k] + '</span><span>' + faits + ' / ' + n + ' critères notés</span>' +
        '<span>Note globale provisoire : ' + (t.nI ? CORE.fmtNum(t.note) + '/20' : '-') + '</span>' +
        '<div class="taux-col">' + NIV.map(function (nv, l) { return '<span class="n' + l + '"><b>' + AB[l] + '</b> ' + CORE.fmtNum(tc.sommes[l]) + '</span>'; }).join('') + '</div>';
      var bt = $('.etapes button[data-e="' + k + '"] .pt');
      if (bt) bt.textContent = (k !== 'I' && cur.nonEvalue[k]) ? 'NE' : CORE.fmtNum(t[k]) + '/' + REF.MAX[k];
      var bf = $('.etapes button[data-e="fin"]');
      if (bf && t.nI) { var sp = bf.querySelector('.pt'); if (!sp) { sp = document.createElement('span'); sp.className = 'pt'; bf.appendChild(sp); } sp.textContent = CORE.fmtNum(t.note) + '/20'; }
    }
    majSousTotal();
  }

  /* ----- observations ----- */
  var LIB_OBS = { pos: 'Aspects positifs', neg: 'Aspects négatifs', con: 'Conseils par rapport à l\'ensemble de la leçon' };
  function proposer() {
    var t = totI(cur);
    cur.obs = CORE.genObservations(cur.notes, { digitalisee: cur.digitalisee, note: t.note });
    cur.obsModifiees = false; cur.obsAAjuster = false;
  }
  function etapeObservations(corps) {
    var t = totI(cur);
    var vide = !cur.obs || (!cur.obs.pos.length && !cur.obs.neg.length && !cur.obs.con.length);
    if (t.nI && (vide || (cur.obsAAjuster && !cur.obsModifiees))) { proposer(); sauverInsp(); }
    var html = '';
    if (!t.nI) html += '<div class="alerte">Notez d\'abord le volet IPR : les observations sont proposées à partir de ces notes.</div>';
    html += '<div class="actions"><button class="btn sec" id="btnProposer">Proposer à nouveau à partir du volet IPR</button>' +
      '<span class="aide" style="align-self:center">Chaque bloc tient sur 5 lignes du bulletin. La police est réduite automatiquement si besoin.</span></div>';
    ['pos', 'neg', 'con'].forEach(function (k) {
      html += '<div class="carte obs-bloc" data-k="' + k + '"><div class="entete-insp"><h2 style="margin:0">' + LIB_OBS[k] + '</h2><span class="jauge" id="j_' + k + '"></span></div>' +
        '<div class="obs-items" id="it_' + k + '"></div>' +
        '<div class="actions"><button class="btn sec petit" data-add="' + k + '">+ Ajouter une ligne</button>' +
        '<select class="banque" data-bk="' + k + '" style="max-width:420px"><option value="">Ajouter depuis la banque de phrases…</option>' + optionsBanque(k) + '</select></div></div>';
    });
    corps.innerHTML = html;
    ['pos', 'neg', 'con'].forEach(dessinerItems);
    $('#btnProposer').onclick = function () {
      if (cur.obsModifiees && !confirm('Remplacer vos observations modifiées par une nouvelle proposition ?')) return;
      proposer(); sauverInsp(); ['pos', 'neg', 'con'].forEach(dessinerItems); toast('Observations proposées');
    };
    $$('[data-add]').forEach(function (b) {
      b.onclick = function () { var k = b.getAttribute('data-add'); cur.obs[k].push(''); cur.obsModifiees = true; dessinerItems(k); var tas = $$('#it_' + k + ' textarea'); if (tas.length) tas[tas.length - 1].focus(); };
    });
    $$('.banque').forEach(function (s) {
      s.onchange = function () {
        if (!s.value) return;
        var k = s.getAttribute('data-bk');
        cur.obs[k].push(s.value); cur.obsModifiees = true; s.value = ''; sauverInsp(); dessinerItems(k);
      };
    });
  }
  function optionsBanque(k) {
    var champs = k === 'pos' ? ['pos'] : k === 'neg' ? ['neg', 'moy'] : ['con'];
    var html = '';
    REF.IPR.forEach(function (r) {
      html += '<optgroup label="' + h(r.rub) + '">';
      r.items.forEach(function (it) { champs.forEach(function (c) { html += '<option value="' + h(it[c]) + '">' + h(it[c]) + '</option>'; }); });
      html += '</optgroup>';
    });
    return html;
  }
  function dessinerItems(k) {
    var box = $('#it_' + k);
    box.innerHTML = cur.obs[k].map(function (txt, n) {
      return '<div class="obs-ligne"><textarea data-n="' + n + '" rows="1">' + h(txt) + '</textarea>' +
        '<button class="btn danger petit" data-del="' + n + '" title="Supprimer">&times;</button></div>';
    }).join('') || '<p class="aide">Aucune ligne.</p>';
    $$('textarea', box).forEach(function (ta) {
      ta.addEventListener('input', function () { cur.obs[k][parseInt(ta.getAttribute('data-n'), 10)] = ta.value; cur.obsModifiees = true; jauge(k); sauverInsp(); });
    });
    $$('[data-del]', box).forEach(function (b) {
      b.onclick = function () { cur.obs[k].splice(parseInt(b.getAttribute('data-del'), 10), 1); cur.obsModifiees = true; sauverInsp(); dessinerItems(k); };
    });
    jauge(k);
  }
  function jauge(k) {
    var mp = CORE.miseEnPage(cur.obs[k]);
    var j = $('#j_' + k);
    if (!j) return;
    j.className = 'jauge' + (mp.ok ? '' : ' ko');
    j.textContent = mp.ok ? (mp.lignes.length + ' / 5 lignes, police ' + (mp.sz / 2) + ' pt') : 'Trop long : ' + mp.lignes.length + ' lignes pour 5. Raccourcissez le texte.';
  }

  /* ----- fin : récapitulatif et bulletin ----- */
  function etapeFin(corps) {
    var t = totI(cur);
    var alertes = [];
    if (!cur.ens || !cur.ens.nom) alertes.push('Le nom de l\'enseignant n\'est pas renseigné.');
    if (!cur.etabNom) alertes.push('L\'établissement n\'est pas renseigné.');
    if (!t.complet) alertes.push(t.manquants.length + ' critère(s) non noté(s) : ' + resumeManquants(t.manquants) + '.');
    ['pos', 'neg', 'con'].forEach(function (k) { if (!CORE.miseEnPage(cur.obs[k] || []).ok) alertes.push('Le bloc « ' + LIB_OBS[k] + ' » dépasse 5 lignes.'); });
    corps.innerHTML = '<div class="carte"><h2 style="margin-top:0">Récapitulatif</h2><div class="recap">' +
      kpi(cur.nonEvalue.C ? 'NE' : CORE.fmtNum(t.C) + '/30', 'Censeur / SG') + kpi(CORE.fmtNum(t.I) + '/99', 'IPR') +
      kpi(cur.nonEvalue.A ? 'NE' : CORE.fmtNum(t.A) + '/6', 'AP') + kpi(CORE.fmtNum(t.total) + '/' + t.maxTotal, 'Total global') +
      kpi(t.nI ? CORE.fmtNum(t.note) + '/20' : '-', 'Note sur 20') + kpi(t.nI ? t.appreciation : '-', 'Appréciation') + '</div>' +
      '<h3>Somme par colonne</h3><div class="tableau-wrap"><table class="tab"><thead><tr><th>Volet</th>' + NIV.map(function (nv) { return '<th class="num">' + nv + '</th>'; }).join('') + '<th class="num">Total</th></tr></thead><tbody>' +
      [['C', 'Censeur / SG'], ['I', 'IPR'], ['A', 'AP']].map(function (v) {
        var tc = CORE.tauxColonnes(cur.notes, v[0]);
        return '<tr><td>' + v[1] + '</td>' + tc.sommes.map(function (x) { return '<td class="num">' + (tc.faits ? CORE.fmtNum(x) : '') + '</td>'; }).join('') + '<td class="num"><b>' + (tc.faits ? CORE.fmtNum(totI(cur)[v[0]]) : '') + '</b></td></tr>';
      }).join('') + '</tbody></table></div>' +
      (alertes.length ? '<div class="alerte">' + alertes.map(h).join('<br>') + '</div>' : '<div class="alerte verte">Bulletin complet, prêt à être généré.</div>') +
      '<div class="grille-3">' + champ('dateFait', 'Date de signature (Fait à ' + h(S.cfg.lieu) + ', le…)', 'date') + '</div>' +
      '<div class="actions"><button class="btn" id="btnWord">Télécharger le bulletin Word</button>' +
      (cur.statut === 'finalise' ? '<button class="btn sec" id="btnStatut">Repasser en brouillon</button>' : '<button class="btn sec" id="btnStatut">Marquer comme finalisé</button>') +
      '<button class="btn danger" id="btnSuppr">Supprimer</button></div>' +
      '<p class="aide">Le fichier Word reprend exactement le modèle officiel sur 3 pages. Vous pouvez le retoucher dans Word avant impression.</p></div>';
    lierChamps(corps);
    $('#btnWord').onclick = function () {
      var b = this; b.disabled = true; b.textContent = 'Génération…';
      sauverInsp(true).then(function () { return DOCGEN.bulletin(cur, S.cfg); }).then(function (blob) {
        telecharger(blob, 'Bulletin_' + nomFichier(cur.ens && cur.ens.nom) + '_' + (cur.date || '') + '.docx');
        toast('Bulletin généré');
      }).catch(function (e) { toast('Erreur : ' + e.message, true); }).then(function () { b.disabled = false; b.textContent = 'Télécharger le bulletin Word'; });
    };
    $('#btnStatut').onclick = function () {
      if (cur.statut !== 'finalise' && alertes.length && !confirm('Le bulletin n\'est pas complet. Le marquer quand même comme finalisé ?')) return;
      cur.statut = cur.statut === 'finalise' ? 'brouillon' : 'finalise';
      if (cur.statut === 'finalise') cur.finaliseLe = now();
      sauverInsp(true).then(function () { vInspection(cur.id, 'fin'); });
    };
    $('#btnSuppr').onclick = function () {
      if (!confirm('Supprimer définitivement cette inspection ?')) return;
      var id = cur.id; cur = null;
      S.insps = S.insps.filter(function (x) { return x.id !== id; });
      DB.del('inspections', id).then(function () { toast('Inspection supprimée'); location.hash = '#inspections'; });
    };
  }
  function resumeManquants(m) {
    var g = { C: 0, I: 0, A: 0 };
    m.forEach(function (x) { g[x[0]]++; });
    return [g.C ? 'Censeur ' + g.C : '', g.I ? 'IPR ' + g.I : '', g.A ? 'AP ' + g.A : ''].filter(Boolean).join(', ');
  }

  /* ================= ENSEIGNANTS ================= */
  var filtreEns = { q: '', dept: '', fonction: '' };
  function vEnseignants() {
    vue.innerHTML = '<h1>Enseignants</h1>' +
      '<div class="actions"><button class="btn" id="btnNouvEns">+ Ajouter un enseignant</button>' +
      '<label class="btn sec">Importer le fichier du personnel (Excel)<input type="file" id="fichXlsx" accept=".xlsx,.xls" class="cache"></label></div>' +
      '<div id="zoneImport"></div>' +
      '<div class="carte"><div class="grille">' +
      '<label class="champ"><span>Rechercher</span><input type="search" id="eq" value="' + h(filtreEns.q) + '" placeholder="Nom, matricule, établissement"></label>' +
      sel('ed', 'Département', departements(), filtreEns.dept, 'Tous') +
      sel('ef', 'Fonction', [['Enseignant', 'Enseignant'], ['AP', 'Animateur pédagogique']], filtreEns.fonction, 'Toutes') +
      '</div></div><div id="listeE"></div>';
    function maj() {
      filtreEns.q = $('#eq').value; filtreEns.dept = $('#ed').value; filtreEns.fonction = $('#ef').value;
      var q = norm(filtreEns.q);
      var l = S.ens.filter(function (e) {
        var et = etabDe(e.etabId);
        if (filtreEns.dept && (!et || et.departement !== filtreEns.dept)) return false;
        if (filtreEns.fonction && (e.fonction || 'Enseignant') !== filtreEns.fonction) return false;
        if (q && norm([e.nom, e.matricule, et && et.nom].join(' ')).indexOf(q) < 0) return false;
        return true;
      }).sort(function (a, b) { return (a.nom || '').localeCompare(b.nom || ''); });
      var aff = l.slice(0, 300);
      $('#listeE').innerHTML = '<p class="aide">' + l.length + ' enseignant(s)' + (l.length > 300 ? ', 300 premiers affichés : affinez la recherche' : '') + '</p>' +
        '<div class="tableau-wrap"><table class="tab"><thead><tr><th>Nom et prénom</th><th>Matricule</th><th>Grade</th><th>Établissement</th><th>Département</th><th class="num">Inspections</th><th class="num">Dernière note</th></tr></thead><tbody>' +
        aff.map(function (e) {
          var et = etabDe(e.etabId);
          var ins = S.insps.filter(function (i) { return i.ensId === e.id; }).sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
          var dn = ins.length && totI(ins[0]).nI ? CORE.fmtNum(totI(ins[0]).note) : '';
          return '<tr class="cliquable" data-e="' + h(e.id) + '"><td>' + h(e.nom) + (e.fonction === 'AP' ? ' <span class="badge ap">AP</span>' : '') + '</td><td>' + h(e.matricule) + '</td><td>' + h(e.grade) +
            '</td><td>' + h(et && et.nom) + '</td><td>' + h(et && et.departement) + '</td><td class="num">' + ins.length + '</td><td class="num">' + dn + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      $$('tr[data-e]').forEach(function (tr) { tr.onclick = function () { location.hash = '#enseignant/' + tr.getAttribute('data-e'); }; });
    }
    ['#eq', '#ed', '#ef'].forEach(function (s) { $(s).addEventListener('input', maj); });
    maj();
    $('#btnNouvEns').onclick = function () {
      var e = { id: DB.uid('ens'), nom: '', fonction: 'Enseignant', createdAt: now(), updatedAt: now(), nouveau: true };
      S.ens.push(e); location.hash = '#enseignant/' + e.id;
    };
    $('#fichXlsx').onchange = function (ev) { var f = ev.target.files[0]; if (f) lireExcel(f); ev.target.value = ''; };
  }

  function vEnseignant(id) {
    var e = ensDe(id);
    if (!e) { vue.innerHTML = '<p>Enseignant introuvable.</p>'; return; }
    var ins = S.insps.filter(function (i) { return i.ensId === e.id; }).sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    function c(k, l, t) { return '<label class="champ"><span>' + l + '</span><input type="' + (t || 'text') + '" data-k="' + k + '" value="' + h(e[k]) + '"></label>'; }
    vue.innerHTML = '<p><a href="#enseignants">&larr; Enseignants</a></p><h1>' + h(e.nom || 'Nouvel enseignant') + '</h1>' +
      '<div class="carte"><div class="grille-3">' + c('nom', 'Nom et prénom') +
      '<label class="champ"><span>Fonction</span><select data-k="fonction"><option' + (e.fonction !== 'AP' ? ' selected' : '') + '>Enseignant</option><option value="AP"' + (e.fonction === 'AP' ? ' selected' : '') + '>Animateur pédagogique (AP)</option></select></label>' +
      '<label class="champ"><span>Sexe</span><select data-k="sexe"><option value=""></option><option' + (e.sexe === 'M' ? ' selected' : '') + '>M</option><option' + (e.sexe === 'F' ? ' selected' : '') + '>F</option></select></label>' +
      c('matricule', 'Matricule') + c('grade', 'Grade') + c('anciennete', 'Ancienneté') +
      c('dateNaissance', 'Date de naissance', 'date') + c('lieuNaissance', 'Lieu de naissance') + c('tel', 'Téléphone', 'tel') +
      c('diplomeAcad', 'Diplôme universitaire le plus élevé') + c('diplomePro', 'Diplôme professionnel') + c('specialite', 'Spécialité') +
      c('classes', 'Classes tenues') + c('langue', 'Langue') +
      '<label class="champ"><span>Établissement</span><select data-k="etabId"><option value=""></option>' +
      S.etabs.slice().sort(function (a, b) { return a.nom.localeCompare(b.nom); }).map(function (x) { return '<option value="' + h(x.id) + '"' + (x.id === e.etabId ? ' selected' : '') + '>' + h(x.nom) + ' (' + h(x.departement || '') + ')</option>'; }).join('') +
      '</select></label></div>' +
      '<div class="actions"><button class="btn" id="btnSauveEns">Enregistrer</button><button class="btn sec" id="btnInspEns">+ Nouvelle inspection de cet enseignant</button>' +
      (ins.length ? '' : '<button class="btn danger" id="btnSupprEns">Supprimer</button>') + '</div></div>' +
      '<h2>Historique des inspections</h2>' + tableInspections(ins);
    lierTableInspections();
    function lire() {
      $$('[data-k]').forEach(function (el) { e[el.getAttribute('data-k')] = el.value.trim(); });
      delete e.nouveau; e.updatedAt = now();
    }
    $('#btnSauveEns').onclick = function () {
      lire();
      if (!e.nom) { toast('Le nom est obligatoire', true); return; }
      var doublon = e.matricule && matriculeValide(e.matricule) && S.ens.find(function (x) { return x.id !== e.id && norm(x.matricule) === norm(e.matricule); });
      if (doublon && !confirm('Le matricule ' + e.matricule + ' existe déjà pour ' + doublon.nom + '. Enregistrer quand même ?')) return;
      DB.put('enseignants', e).then(function () { toast('Enseignant enregistré'); vEnseignant(e.id); });
    };
    $('#btnInspEns').onclick = function () {
      lire(); if (!e.nom) { toast('Saisissez d\'abord le nom', true); return; }
      DB.put('enseignants', e).then(function () {
        var i = nouvelleInspection(e.id); S.insps.push(i);
        return DB.put('inspections', i).then(function () { location.hash = '#inspection/' + i.id + '/id'; });
      });
    };
    var bs = $('#btnSupprEns');
    if (bs) bs.onclick = function () {
      if (!confirm('Supprimer cet enseignant du fichier ?')) return;
      S.ens = S.ens.filter(function (x) { return x.id !== e.id; });
      DB.del('enseignants', e.id).then(function () { location.hash = '#enseignants'; });
    };
  }
  function matriculeValide(m) { return /[0-9]{3,}/.test(String(m || '')); }

  /* ----- import Excel du fichier du personnel ----- */
  function lireExcel(f) {
    var zone = $('#zoneImport');
    zone.innerHTML = '<div class="carte">Lecture du fichier…</div>';
    var r = new FileReader();
    r.onload = function () {
      try {
        var wb = XLSX.read(new Uint8Array(r.result), { type: 'array', cellDates: true });
        var lignes = [];
        var bilan = [];
        wb.SheetNames.forEach(function (sn) {
          var rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '', raw: false });
          var hi = rows.findIndex(function (row) { return row.some(function (c) { return /NOMS?\s+ET\s+PRENOMS?/.test(norm(c)); }); });
          if (hi < 0) { bilan.push(sn + ' : aucune colonne « NOMS ET PRENOMS », feuille ignorée'); return; }
          var hdr = rows[hi].map(function (c, j) { return norm(c) || norm(hi > 0 ? rows[hi - 1][j] : ''); });
          function col(re) { return hdr.findIndex(function (x) { return re.test(x); }); }
          var C = {
            dept: col(/^DEPARTEMENT/), arr: col(/^ARRONDISSEMENT/), etab: col(/^ETABLISSEMENT/), nom: col(/NOMS? ET PRENOMS?/),
            classes: col(/^CLASSES/), sexe: col(/^SEXE/), matr: col(/^MATRICULE/), grade: col(/^GRADE/), pro: col(/^PROFESSIONNEL|DIPLOMES?$/),
            entree: col(/^UNIVERSITAIRE/), spec: col(/^SPECIALITE/), acad: col(/^DIPLOME ACADEMIQUE/), fonc: col(/^FONCTION/), langue: col(/^LANGUE/)
          };
          var secteur = /PRIV/.test(norm(sn)) ? 'Privé' : 'Public';
          var last = { dept: '', arr: '', etab: '' };
          var n = 0;
          for (var k = hi + 1; k < rows.length; k++) {
            var row = rows[k];
            function v(c) { return c >= 0 ? String(row[c] || '').replace(/\s+/g, ' ').trim() : ''; }
            ['dept', 'arr', 'etab'].forEach(function (x) { var val = v(C[x]); if (val) last[x] = val; });
            var nom = v(C.nom);
            if (!nom || /^X+$/.test(nom)) continue;
            var fo = norm(v(C.fonc));
            lignes.push({
              nom: nom, dept: last.dept, arr: last.arr, etab: last.etab, secteur: secteur,
              classes: v(C.classes), sexe: (norm(v(C.sexe))[0] === 'F' ? 'F' : norm(v(C.sexe))[0] === 'M' ? 'M' : ''),
              matricule: matriculeValide(v(C.matr)) ? v(C.matr) : '', grade: /^\/?$/.test(v(C.grade)) ? '' : v(C.grade),
              diplomePro: v(C.pro), diplomeEntree: v(C.entree), specialite: v(C.spec), diplomeAcad: v(C.acad) || v(C.entree),
              fonction: /(^|[^A-Z])AP([^A-Z]|$)/.test(fo) ? 'AP' : 'Enseignant', fonctionBrute: v(C.fonc), langue: v(C.langue)
            });
            n++;
          }
          bilan.push(sn + ' : ' + n + ' enseignant(s) (' + secteur.toLowerCase() + ')');
        });
        var etabsN = {}; lignes.forEach(function (l) { if (l.etab) etabsN[norm(l.etab)] = 1; });
        var nouveaux = lignes.filter(function (l) { return !trouverEns(l); }).length;
        zone.innerHTML = '<div class="carte"><h2 style="margin-top:0">Import : ' + h(f.name) + '</h2><p>' + bilan.map(h).join('<br>') + '</p>' +
          '<p><b>' + lignes.length + '</b> enseignants lus, dont <b>' + nouveaux + '</b> nouveaux et <b>' + (lignes.length - nouveaux) + '</b> déjà présents (mis à jour). ' +
          Object.keys(etabsN).length + ' établissements.</p>' +
          '<div class="actions"><button class="btn" id="btnImporter">Importer</button><button class="btn sec" id="btnAnnulerImp">Annuler</button></div></div>';
        $('#btnAnnulerImp').onclick = function () { zone.innerHTML = ''; };
        $('#btnImporter').onclick = function () { importer(lignes).then(function (m) { zone.innerHTML = '<div class="alerte verte">' + h(m) + '</div>'; vEnseignantsRefresh(); }); };
      } catch (err) {
        zone.innerHTML = '<div class="alerte rouge">Impossible de lire ce fichier : ' + h(err.message) + '</div>';
      }
    };
    r.readAsArrayBuffer(f);
  }
  function vEnseignantsRefresh() { var z = $('#zoneImport').innerHTML; vEnseignants(); $('#zoneImport').innerHTML = z; }
  function trouverEtab(nom, dept) {
    return S.etabs.find(function (x) { return norm(x.nom) === norm(nom) && (!dept || !x.departement || norm(x.departement) === norm(dept)); });
  }
  function trouverEns(l) {
    if (l.matricule) {
      var m = S.ens.find(function (x) { return x.matricule && norm(x.matricule) === norm(l.matricule); });
      if (m) return m;
    }
    var et = trouverEtab(l.etab, l.dept);
    return S.ens.find(function (x) { return norm(x.nom) === norm(l.nom) && (!et || !x.etabId || x.etabId === et.id); });
  }
  function importer(lignes) {
    var etabsMaj = [], ensMaj = [], nNouv = 0, nMaj = 0;
    lignes.forEach(function (l) {
      var et = null;
      if (l.etab) {
        et = trouverEtab(l.etab, l.dept);
        if (!et) {
          et = { id: DB.uid('etab'), nom: l.etab, departement: l.dept, arrondissement: l.arr, secteur: l.secteur, createdAt: now() };
          S.etabs.push(et);
        } else {
          if (!et.departement) et.departement = l.dept;
          if (!et.arrondissement) et.arrondissement = l.arr;
          if (!et.secteur) et.secteur = l.secteur;
        }
        et.updatedAt = now();
        if (etabsMaj.indexOf(et) < 0) etabsMaj.push(et);
      }
      var e = trouverEns(l);
      if (!e) { e = { id: DB.uid('ens'), createdAt: now() }; S.ens.push(e); nNouv++; } else nMaj++;
      ['nom', 'classes', 'sexe', 'matricule', 'grade', 'diplomePro', 'diplomeEntree', 'specialite', 'diplomeAcad', 'fonction', 'langue'].forEach(function (k) {
        if (l[k]) e[k] = l[k];
      });
      if (et) e.etabId = et.id;
      e.updatedAt = now();
      if (ensMaj.indexOf(e) < 0) ensMaj.push(e);
    });
    return DB.putMany('etablissements', etabsMaj).then(function () { return DB.putMany('enseignants', ensMaj); }).then(function () {
      return 'Import terminé : ' + nNouv + ' enseignant(s) ajouté(s), ' + nMaj + ' mis à jour, ' + etabsMaj.length + ' établissement(s).';
    });
  }

  /* ================= ÉTABLISSEMENTS ================= */
  function vEtablissements() {
    var l = S.etabs.slice().sort(function (a, b) { return ((a.departement || '') + a.nom).localeCompare((b.departement || '') + b.nom); });
    vue.innerHTML = '<h1>Établissements</h1>' +
      '<div class="carte"><h2 style="margin-top:0">Ajouter ou modifier</h2><div class="grille">' +
      '<input type="hidden" id="etId"><label class="champ"><span>Nom</span><input type="text" id="etNom"></label>' +
      '<label class="champ"><span>Département</span><input list="lstDept2" id="etDept"></label>' +
      '<datalist id="lstDept2">' + departements().map(function (d) { return '<option value="' + h(d) + '">'; }).join('') + '</datalist>' +
      '<label class="champ"><span>Arrondissement</span><input type="text" id="etArr"></label>' +
      '<label class="champ"><span>Secteur</span><select id="etSect"><option>Public</option><option>Privé</option></select></label></div>' +
      '<div class="actions"><button class="btn" id="btnEt">Enregistrer</button><button class="btn sec" id="btnEtVider">Vider</button></div></div>' +
      '<p class="aide">' + l.length + ' établissement(s). Touchez une ligne pour la modifier.</p>' +
      '<div class="tableau-wrap"><table class="tab"><thead><tr><th>Établissement</th><th>Département</th><th>Arrondissement</th><th>Secteur</th><th class="num">Enseignants</th><th class="num">Inspections</th></tr></thead><tbody>' +
      l.map(function (e) {
        return '<tr class="cliquable" data-et="' + h(e.id) + '"><td>' + h(e.nom) + '</td><td>' + h(e.departement) + '</td><td>' + h(e.arrondissement) + '</td><td>' + h(e.secteur) +
          '</td><td class="num">' + S.ens.filter(function (x) { return x.etabId === e.id; }).length + '</td><td class="num">' + S.insps.filter(function (x) { return x.etabId === e.id; }).length + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    $$('tr[data-et]').forEach(function (tr) {
      tr.onclick = function () {
        var e = etabDe(tr.getAttribute('data-et'));
        $('#etId').value = e.id; $('#etNom').value = e.nom; $('#etDept').value = e.departement || ''; $('#etArr').value = e.arrondissement || ''; $('#etSect').value = e.secteur || 'Public';
        window.scrollTo(0, 0);
      };
    });
    $('#btnEtVider').onclick = function () { ['#etId', '#etNom', '#etDept', '#etArr'].forEach(function (s) { $(s).value = ''; }); };
    $('#btnEt').onclick = function () {
      var nom = $('#etNom').value.trim();
      if (!nom) { toast('Le nom est obligatoire', true); return; }
      var e = etabDe($('#etId').value);
      if (!e) { e = { id: DB.uid('etab'), createdAt: now() }; S.etabs.push(e); }
      e.nom = nom; e.departement = $('#etDept').value.trim().toUpperCase(); e.arrondissement = $('#etArr').value.trim(); e.secteur = $('#etSect').value; e.updatedAt = now();
      // met à jour le nom et le département dans les inspections liées
      var lies = S.insps.filter(function (i) { return i.etabId === e.id; });
      lies.forEach(function (i) { i.etabNom = e.nom; i.departement = e.departement; i.updatedAt = now(); });
      DB.put('etablissements', e).then(function () { return DB.putMany('inspections', lies); }).then(function () { toast('Établissement enregistré'); vEtablissements(); });
    };
  }

  /* ================= MEMENTO ================= */
  function filtrerPeriode(annee, periode, dept) {
    return S.insps.filter(function (i) {
      if (i.annee !== annee) return false;
      if (periode && String(i.trimestre) !== periode) return false;
      if (dept && i.departement !== dept) return false;
      return true;
    });
  }
  function vMemento() {
    var annees = {}; S.insps.forEach(function (i) { annees[i.annee] = 1; }); annees[S.cfg.annee] = 1;
    var tAct = CORE.trimestreDe(CORE.todayISO(), S.cfg.cal);
    vue.innerHTML = '<h1>Memento des inspections-conseils</h1>' +
      '<p class="aide">Le Memento récapitule les décisions des bulletins à l\'attention de l\'Inspecteur Coordonnateur Régional, par département, en deux tableaux : animateurs pédagogiques puis enseignants.</p>' +
      '<div class="carte"><div class="grille">' +
      sel('ma', 'Année scolaire', Object.keys(annees).sort().reverse(), S.cfg.annee) +
      sel('mp', 'Période', [['1', '1er trimestre'], ['2', '2e trimestre'], ['3', '3e trimestre']], String(tAct), 'Toute l\'année') +
      sel('md', 'Département', departements(), '', 'Tous (un département par page)') +
      '<label class="champ"><span>Date du document</span><input type="date" id="mdate" value="' + CORE.todayISO() + '"></label>' +
      '<label class="champ"><span>Bulletins pris en compte</span><select id="mst"><option value="">Tous</option><option value="finalise">Finalisés seulement</option></select></label>' +
      '</div><div class="actions"><button class="btn" id="btnMemento">Télécharger le Memento Word</button></div></div><div id="apercuM"></div>';
    function liste() {
      var l = filtrerPeriode($('#ma').value, $('#mp').value, $('#md').value);
      if ($('#mst').value) l = l.filter(function (i) { return i.statut === 'finalise'; });
      return l.sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); });
    }
    function apercu() {
      var l = liste();
      var g = grouper(l);
      $('#apercuM').innerHTML = '<h2>Aperçu</h2>' + (g.length ? g.map(function (x) {
        return '<h3>Département : ' + h(x.departement || 'non renseigné') + ' (' + x.inspections.length + ')</h3>' + tableInspections(x.inspections);
      }).join('') : '<p class="aide">Aucune inspection pour cette sélection.</p>');
      lierTableInspections();
    }
    function grouper(l) {
      var m = {};
      l.forEach(function (i) { var d = i.departement || ''; (m[d] = m[d] || []).push(i); });
      return Object.keys(m).sort().map(function (d) { return { departement: d, inspections: m[d] }; });
    }
    ['#ma', '#mp', '#md', '#mst'].forEach(function (s) { $(s).addEventListener('change', apercu); });
    apercu();
    $('#btnMemento').onclick = function () {
      var l = liste();
      var g = grouper(l);
      if (!g.length) { if (!confirm('Aucune inspection pour cette sélection. Générer un Memento vierge ?')) return; g = [{ departement: $('#md').value, inspections: [] }]; }
      var p = $('#mp').value;
      var b = this; b.disabled = true;
      DOCGEN.memento(g, { annee: $('#ma').value, periode: p ? trimestreLib(parseInt(p, 10)) : '', dateFait: $('#mdate').value }, S.cfg).then(function (blob) {
        telecharger(blob, 'Memento_' + nomFichier($('#md').value || 'Tous_departements') + '_' + (p ? 'T' + p : 'Annee') + '_' + $('#ma').value + '.docx');
        toast('Memento généré');
      }).catch(function (e) { toast('Erreur : ' + e.message, true); }).then(function () { b.disabled = false; });
    };
  }

  /* ================= STATISTIQUES ================= */
  function vStats() {
    var annees = {}; S.insps.forEach(function (i) { annees[i.annee] = 1; }); annees[S.cfg.annee] = 1;
    vue.innerHTML = '<h1>Statistiques</h1><div class="carte"><div class="grille">' +
      sel('sa', 'Année scolaire', Object.keys(annees).sort().reverse(), S.cfg.annee) +
      sel('sp', 'Période', [['1', '1er trimestre'], ['2', '2e trimestre'], ['3', '3e trimestre']], '', 'Toute l\'année') +
      sel('sd', 'Département', departements(), '', 'Tous') +
      '</div><div class="actions"><button class="btn sec" id="btnXls">Exporter les inspections (Excel)</button></div></div><div id="zs"></div>';
    function calc() {
      var l = filtrerPeriode($('#sa').value, $('#sp').value, $('#sd').value);
      var notees = l.filter(function (i) { return totI(i).nI > 0; });
      var notes = notees.map(function (i) { return totI(i).note; });
      var moy = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; };
      var dig = l.filter(function (i) { return i.digitalisee === 'oui'; }).length;
      var ensInsp = {}; l.forEach(function (i) { if (i.ensId) ensInsp[i.ensId] = 1; });
      var html = '<div class="grille">' + kpi(l.length, 'inspections') + kpi(notes.length ? CORE.fmtNum(moy(notes)) : '-', 'note moyenne /20') +
        kpi(l.length ? Math.round(dig * 100 / l.length) + ' %' : '-', 'leçons digitalisées (' + dig + ')') +
        kpi(Object.keys(ensInsp).length, 'enseignants inspectés') + '</div>';
      // appréciations
      var rep = {}; REF.APPRECIATIONS.forEach(function (a) { rep[a.lib] = 0; });
      notees.forEach(function (i) { rep[totI(i).appreciation]++; });
      html += '<div class="grille-2"><div class="carte"><h2 style="margin-top:0">Répartition des appréciations</h2>' +
        REF.APPRECIATIONS.map(function (a) { return barre(a.lib, rep[a.lib], notees.length || 1, rep[a.lib] + ''); }).join('') + '</div>';
      // par département
      var parD = {};
      notees.forEach(function (i) { var d = i.departement || 'non renseigné'; (parD[d] = parD[d] || []).push(totI(i).note); });
      html += '<div class="carte"><h2 style="margin-top:0">Note moyenne par département</h2>' +
        (Object.keys(parD).sort().map(function (d) { var m = moy(parD[d]); return barre(d + ' (' + parD[d].length + ')', m, 20, CORE.fmtNum(m), m < 10); }).join('') || '<p class="aide">Aucune donnée.</p>') + '</div></div>';
      // par établissement
      var parE = {};
      notees.forEach(function (i) { var d = i.etabNom || 'non renseigné'; (parE[d] = parE[d] || []).push(totI(i).note); });
      var et = Object.keys(parE).map(function (d) { return [d, moy(parE[d]), parE[d].length]; }).sort(function (a, b) { return b[1] - a[1]; });
      html += '<div class="carte"><h2 style="margin-top:0">Note moyenne par établissement</h2>' +
        (et.length ? '<div class="tableau-wrap"><table class="tab"><thead><tr><th>Établissement</th><th class="num">Inspections</th><th class="num">Moyenne /20</th></tr></thead><tbody>' +
          et.map(function (x) { return '<tr><td>' + h(x[0]) + '</td><td class="num">' + x[2] + '</td><td class="num">' + CORE.fmtNum(x[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="aide">Aucune donnée.</p>') + '</div>';
      // critères IPR
      var crit = REF.IPR_FLAT.map(function (c, k) {
        var v = l.map(function (i) { return i.notes.I[k]; }).filter(function (x) { return x !== null && x !== undefined && x !== ''; }).map(function (x) { return REF.POINTS[x]; });
        return { lib: c.lib, rub: c.rub, m: moy(v), n: v.length };
      }).filter(function (c) { return c.n; });
      var tri = crit.slice().sort(function (a, b) { return a.m - b.m; });
      html += '<div class="grille-2"><div class="carte"><h2 style="margin-top:0">Critères IPR les plus faibles</h2>' +
        (tri.slice(0, 8).map(function (c) { return barre(c.lib, c.m, 3, CORE.fmtNum(c.m) + '/3', true); }).join('') || '<p class="aide">Aucune donnée.</p>') + '</div>' +
        '<div class="carte"><h2 style="margin-top:0">Critères IPR les mieux réussis</h2>' +
        (tri.slice(-8).reverse().map(function (c) { return barre(c.lib, c.m, 3, CORE.fmtNum(c.m) + '/3'); }).join('') || '<p class="aide">Aucune donnée.</p>') + '</div></div>';
      // rubriques
      var rubs = REF.IPR.map(function (r) {
        var v = crit.filter(function (c) { return c.rub === r.rub; });
        return { lib: r.rub, m: v.length ? moy(v.map(function (c) { return c.m; })) : null };
      }).filter(function (r) { return r.m !== null; });
      html += '<div class="carte"><h2 style="margin-top:0">Moyenne par rubrique du volet IPR</h2>' +
        (rubs.map(function (r) { return barre(r.lib, r.m, 3, CORE.fmtNum(r.m) + '/3', r.m < 2); }).join('') || '<p class="aide">Aucune donnée.</p>') + '</div>';
      $('#zs').innerHTML = html;
      return l;
    }
    ['#sa', '#sp', '#sd'].forEach(function (s) { $(s).addEventListener('change', calc); });
    calc();
    $('#btnXls').onclick = function () {
      var l = filtrerPeriode($('#sa').value, $('#sp').value, $('#sd').value);
      var rows = l.map(function (i) {
        var t = totI(i);
        var r = {
          'Date': CORE.fmtDate(i.date), 'Trimestre': i.trimestre, 'Département': i.departement, 'Établissement': i.etabNom,
          'Nom et prénom': i.ens && i.ens.nom, 'Fonction': i.ens && i.ens.fonction, 'Matricule': i.ens && i.ens.matricule, 'Grade': i.ens && i.ens.grade,
          'Classe': i.classe, 'Titre de la leçon': i.titreLecon, 'Type': i.typeLecon, 'Digitalisée': i.digitalisee,
          'Censeur /30': i.nonEvalue.C ? 'NE' : t.C, 'IPR /99': t.I, 'AP /6': i.nonEvalue.A ? 'NE' : t.A, 'Total': t.total, 'Total max': t.maxTotal,
          'Note /20': t.note, 'Appréciation': t.appreciation, 'Aspects positifs': (i.obs.pos || []).join(' | '),
          'Aspects négatifs': (i.obs.neg || []).join(' | '), 'Conseils': (i.obs.con || []).join(' | '), 'État': i.statut === 'finalise' ? 'Finalisé' : 'Brouillon'
        };
        REF.IPR_FLAT.forEach(function (c, k) { var v = i.notes.I[k]; r['IPR ' + (k + 1) + ' ' + c.lib] = (v === null || v === undefined || v === '') ? '' : REF.POINTS[v]; });
        return r;
      });
      var ws = XLSX.utils.json_to_sheet(rows);
      var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Inspections');
      var out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      telecharger(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Inspections_' + $('#sa').value + '.xlsx');
    };
  }
  function barre(lib, v, max, txt, faible) {
    var p = Math.max(0, Math.min(100, (v || 0) * 100 / max));
    return '<div class="barre-stat"><span>' + h(lib) + '</span><div class="piste"><div class="rempli' + (faible ? ' faible' : '') + '" style="width:' + p + '%"></div></div><span class="num">' + h(txt) + '</span></div>';
  }

  /* ================= SAUVEGARDE ================= */
  function vSauvegarde() {
    var ds = S.cfg.derniereSauvegarde;
    vue.innerHTML = '<h1>Sauvegarde, stockage et transfert</h1>' +
      '<div class="carte"><h2 style="margin-top:0">1. Fichier de données (recommandé sur clé USB)</h2>' +
      '<p>Liez l\'application à un fichier <b>.json</b> placé où vous voulez (clé USB, dossier Documents). Toutes vos données y sont écrites <b>automatiquement</b> après chaque modification. ' +
      'Sur un autre ordinateur, ouvrez ce même fichier : vos données sont reprises et l\'enregistrement continue dedans.</p>' +
      '<p>État : <span id="etatFichier">' + etatFichierHtml() + '</span></p>' +
      (FS_OK ? '<div class="actions"><button class="btn" id="btnCreerFD">Créer un fichier de données</button>' +
        '<button class="btn sec" id="btnOuvrirFD">Ouvrir un fichier de données existant</button>' +
        (FD.handle ? '<button class="btn danger" id="btnDelierFD">Délier le fichier</button>' : '') + '</div>' :
        '<div class="alerte">Ce navigateur (tablette, téléphone ou Firefox) ne permet pas l\'écriture automatique dans un fichier. Utilisez la sauvegarde ci-dessous : elle produit le même fichier.</div>') +
      '</div>' +
      '<div class="carte"><h2 style="margin-top:0">2. Sauvegarde manuelle</h2><p>Crée un fichier contenant tous vos enseignants, établissements, inspections et réglages. ' +
      'Envoyez-le sur l\'autre appareil (câble, clé USB, Bluetooth, WhatsApp, courriel).</p>' +
      '<p class="aide">Dernière sauvegarde manuelle : ' + (ds ? CORE.fmtDate(ds.slice(0, 10)) + ' à ' + new Date(ds).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'jamais') + '</p>' +
      '<div class="actions"><button class="btn" id="btnExport">Télécharger la sauvegarde</button>' +
      (navigator.canShare ? '<button class="btn sec" id="btnPartager">Partager la sauvegarde</button>' : '') + '</div></div>' +
      '<div class="carte"><h2 style="margin-top:0">3. Restaurer ou fusionner</h2><p>Choisissez un fichier de sauvegarde ou de données. Les données sont <b>fusionnées</b> : pour une même fiche, la version la plus récente est conservée. Rien n\'est effacé.</p>' +
      '<div class="actions"><label class="btn sec">Choisir un fichier<input type="file" id="fichJson" accept=".json,application/json" class="cache"></label></div><div id="resImport"></div></div>' +
      '<div class="carte"><h2 style="margin-top:0">4. Où sont stockées les choses ?</h2><div class="tableau-wrap"><table class="tab"><thead><tr><th></th><th>Contenu</th><th>État</th></tr></thead><tbody>' +
      '<tr><td><b>Cache de l\'application</b></td><td>Les fichiers du programme (pages, styles, modèles Word vierges). Il permet d\'ouvrir l\'application sans Internet. Il ne contient aucune donnée.</td><td id="stCache">…</td></tr>' +
      '<tr><td><b>Base de données</b> (IndexedDB « ' + h(DB.NOM) + ' »)</td><td>Vos données : ' + S.ens.length + ' enseignants, ' + S.etabs.length + ' établissements, ' + S.insps.length + ' inspections, réglages. Créée automatiquement au premier lancement.</td><td id="stBase">…</td></tr>' +
      '<tr><td><b>Fichier de données</b></td><td>Copie complète de la base, tenue à jour automatiquement, que vous pouvez sauvegarder et transporter.</td><td>' + etatFichierHtml() + '</td></tr>' +
      '</tbody></table></div></div>';
    etatCache().then(function (s) { $('#stCache').textContent = s.texte + (s.n ? ' (' + s.n + ' fichiers)' : ''); });
    var est = navigator.storage && navigator.storage.estimate ? navigator.storage.estimate() : Promise.resolve(null);
    var per = navigator.storage && navigator.storage.persisted ? navigator.storage.persisted() : Promise.resolve(false);
    Promise.all([est, per]).then(function (r) {
      var t = (r[1] ? 'Stockage persistant accordé' : 'Stockage standard') + (r[0] ? ', ' + Math.round(r[0].usage / 1024) + ' Ko utilisés' : '');
      $('#stBase').textContent = t;
    });
    var bc = $('#btnCreerFD');
    if (bc) bc.onclick = function () {
      creerFichierDonnees().then(function () { toast('Fichier de données créé et lié'); vSauvegarde(); }).catch(function (e) { if (e.name !== 'AbortError') toast('Erreur : ' + e.message, true); });
    };
    var bo = $('#btnOuvrirFD');
    if (bo) bo.onclick = function () {
      ouvrirFichierDonnees().then(function (m) { toast('Fichier de données ouvert et lié'); vSauvegarde(); if (m) $('#resImport').innerHTML = '<div class="alerte verte">' + h(m) + '</div>'; })
        .catch(function (e) { if (e.name !== 'AbortError') toast('Erreur : ' + e.message, true); });
    };
    var bd = $('#btnDelierFD');
    if (bd) bd.onclick = function () {
      if (!confirm('Délier le fichier de données ? Le fichier n\'est pas effacé, mais il ne sera plus mis à jour.')) return;
      delierFichier().then(vSauvegarde);
    };
    $('#btnExport').onclick = function () { exporter().then(function (r) { telecharger(r.blob, r.nom); }); };
    var bp = $('#btnPartager');
    if (bp) bp.onclick = function () {
      exporter().then(function (r) {
        var file = new File([r.blob], r.nom, { type: 'application/json' });
        if (navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: r.nom });
        telecharger(r.blob, r.nom);
      }).catch(function () { });
    };
    $('#fichJson').onchange = function (ev) {
      var f = ev.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var d = JSON.parse(rd.result);
          if (d.app !== 'ipr-inspections-conseils') throw new Error('ce fichier n\'est pas une sauvegarde de cette application');
          fusionner(d).then(function (m) { $('#resImport').innerHTML = '<div class="alerte verte">' + h(m) + '</div>'; });
        } catch (e) { $('#resImport').innerHTML = '<div class="alerte rouge">Fichier illisible : ' + h(e.message) + '</div>'; }
      };
      rd.readAsText(f); ev.target.value = '';
    };
  }

  /* ================= AIDE ================= */
  function vAide() {
    vue.innerHTML = '<h1>Aide : installation, lancement, sauvegarde et transfert</h1>' +
      '<div class="carte"><h2 style="margin-top:0">Deux façons d\'utiliser l\'application</h2><div class="grille-2">' +
      '<div><h3>Version autonome (dossier ou clé USB)</h3><ol>' +
      '<li>Copiez le dossier <b>InspectionsConseils</b> sur l\'ordinateur ou sur une clé USB.</li>' +
      '<li>Double-cliquez sur <b>Lancer Inspections.bat</b> (Windows) : l\'application s\'ouvre dans sa propre fenêtre. Vous pouvez aussi ouvrir <b>index.html</b> avec Edge ou Chrome.</li>' +
      '<li>Aucune installation, aucun Internet, aucun compte : la base de données se crée seule au premier lancement.</li>' +
      '<li>Sur clé USB, liez un <b>fichier de données</b> placé sur la clé (menu Sauvegarde) : vos données voyagent avec la clé.</li></ol></div>' +
      '<div><h3>Version Web installable (lien)</h3><ol>' +
      '<li>Ouvrez le lien de l\'application une première fois avec Internet. Tout le programme est téléchargé automatiquement (le badge en haut indique « Prêt hors ligne »).</li>' +
      '<li>Installez-la : sur Windows, menu de Edge ou Chrome puis « Installer l\'application » ; sur Android, menu de Chrome puis « Ajouter à l\'écran d\'accueil » ; sur iPad, bouton Partager puis « Sur l\'écran d\'accueil ».</li>' +
      '<li>Ensuite elle s\'ouvre comme une application, sans Internet.</li></ol></div></div></div>' +
      '<div class="carte"><h2 style="margin-top:0">Où sont vos données ?</h2><ul>' +
      '<li><b>Base de données</b> de l\'appareil (IndexedDB) : créée automatiquement, conservée après fermeture du navigateur et redémarrage de l\'ordinateur.</li>' +
      '<li><b>Fichier de données</b> (.json) : copie tenue à jour automatiquement sur ordinateur (Edge ou Chrome), à mettre sur clé USB ou à sauvegarder.</li>' +
      '<li>Le <b>cache</b> ne contient que le programme, jamais vos données. Vider le cache du navigateur n\'efface pas la base, mais « effacer les données des sites » l\'efface : gardez toujours un fichier de données ou une sauvegarde.</li>' +
      '<li>Aucune donnée n\'est envoyée sur Internet. Le lien Web sert seulement à télécharger le programme.</li></ul></div>' +
      '<div class="carte"><h2 style="margin-top:0">Sauvegarder et transférer</h2><ol>' +
      '<li><b>Avec un fichier de données</b> (ordinateur) : Sauvegarde, puis « Créer un fichier de données ». Sur l\'autre ordinateur : « Ouvrir un fichier de données existant ». Au lancement suivant, cliquez sur « Reconnecter le fichier » si l\'application le demande.</li>' +
      '<li><b>Avec une sauvegarde</b> (tous appareils, dont tablette) : Sauvegarde, puis « Télécharger » ou « Partager la sauvegarde ». Sur l\'autre appareil : « Choisir un fichier ». Les données sont fusionnées, la version la plus récente de chaque fiche est gardée.</li>' +
      '<li>Faites une sauvegarde au moins une fois par semaine. L\'accueil vous le rappelle si aucun fichier de données n\'est lié.</li></ol></div>' +
      '<div class="carte"><h2 style="margin-top:0">Questions fréquentes</h2><ul>' +
      '<li><b>La clé USB change de lettre (E:, F:…)</b> : ce n\'est pas grave, rouvrez le fichier de données de la clé.</li>' +
      '<li><b>Un autre ordinateur, mes données n\'apparaissent pas</b> : chaque ordinateur a sa propre base. Ouvrez le fichier de données ou une sauvegarde pour les reprendre.</li>' +
      '<li><b>Le bulletin Word</b> : il reprend le modèle officiel sur 3 pages et reste modifiable dans Word.</li></ul></div>';
  }

  function exporter() {
    var d = new Date();
    var data = { app: 'ipr-inspections-conseils', version: 1, exporteLe: d.toISOString(), etablissements: S.etabs, enseignants: S.ens, inspections: S.insps, reglages: S.cfg };
    var nom = 'Sauvegarde_Inspections_' + CORE.todayISO() + '_' + String(d.getHours()).padStart(2, '0') + 'h' + String(d.getMinutes()).padStart(2, '0') + '.json';
    S.cfg.derniereSauvegarde = d.toISOString();
    return sauverCfg().then(function () { return { blob: new Blob([JSON.stringify(data)], { type: 'application/json' }), nom: nom }; });
  }
  function fusionner(d) {
    var stats = { etablissements: [0, 0], enseignants: [0, 0], inspections: [0, 0] };
    var map = { etablissements: 'etabs', enseignants: 'ens', inspections: 'insps' };
    var ops = [];
    Object.keys(map).forEach(function (store) {
      var arr = S[map[store]], aEcrire = [];
      (d[store] || []).forEach(function (o) {
        if (!o || !o.id) return;
        var ex = arr.find(function (x) { return x.id === o.id; });
        if (!ex) { arr.push(o); aEcrire.push(o); stats[store][0]++; }
        else if ((o.updatedAt || '') > (ex.updatedAt || '')) { arr[arr.indexOf(ex)] = o; aEcrire.push(o); stats[store][1]++; }
      });
      ops.push(DB.putMany(store, aEcrire));
    });
    if (d.reglages) {
      ['nomIPR', 'nomICR', 'lieu'].forEach(function (k) { if (!S.cfg[k] && d.reglages[k]) S.cfg[k] = d.reglages[k]; });
      ops.push(sauverCfg());
    }
    return Promise.all(ops).then(function () {
      return 'Fusion terminée. Inspections : ' + stats.inspections[0] + ' ajoutée(s), ' + stats.inspections[1] + ' mise(s) à jour. Enseignants : ' +
        stats.enseignants[0] + ' ajouté(s), ' + stats.enseignants[1] + ' mis à jour. Établissements : ' + stats.etablissements[0] + ' ajouté(s), ' + stats.etablissements[1] + ' mis à jour.';
    });
  }

  /* ================= PARAMÈTRES ================= */
  function vParametres() {
    var c = S.cfg;
    vue.innerHTML = '<h1>Paramètres</h1><div class="carte"><h2 style="margin-top:0">Signataires et lieu</h2><div class="grille-3">' +
      '<label class="champ"><span>Inspecteur Pédagogique Régional</span><input type="text" id="pIPR" value="' + h(c.nomIPR) + '"></label>' +
      '<label class="champ"><span>Inspecteur Coordonnateur Régional</span><input type="text" id="pICR" value="' + h(c.nomICR) + '"></label>' +
      '<label class="champ"><span>Lieu (Fait à…)</span><input type="text" id="pLieu" value="' + h(c.lieu) + '"></label></div></div>' +
      '<div class="carte"><h2 style="margin-top:0">Année scolaire et trimestres</h2><p class="aide">Chaque trimestre couvre 12 semaines d\'activités pédagogiques. Une inspection est rangée dans le trimestre de sa date.</p><div class="grille">' +
      '<label class="champ"><span>Année scolaire</span><input type="text" id="pAnnee" value="' + h(c.annee) + '" placeholder="2026-2027"></label>' +
      '<label class="champ"><span>Début du 1er trimestre</span><input type="date" id="pT1" value="' + h(c.cal.t1) + '"></label>' +
      '<label class="champ"><span>Début du 2e trimestre</span><input type="date" id="pT2" value="' + h(c.cal.t2) + '"></label>' +
      '<label class="champ"><span>Début du 3e trimestre</span><input type="date" id="pT3" value="' + h(c.cal.t3) + '"></label>' +
      '<label class="champ"><span>Fin de l\'année</span><input type="date" id="pFin" value="' + h(c.cal.fin) + '"></label></div></div>' +
      '<div class="carte"><h2 style="margin-top:0">Logo de la Délégation</h2><p><img id="pLogoImg" src="' + h(c.logo && c.logo.dataUrl) + '" alt="logo" style="height:90px;border:1px solid #ddd;border-radius:6px;padding:4px;background:#fff"></p>' +
      '<div class="actions"><label class="btn sec">Changer le logo (PNG ou JPG)<input type="file" id="pLogo" accept="image/png,image/jpeg" class="cache"></label>' +
      '<button class="btn sec" id="pLogoDef">Logo d\'origine</button></div></div>' +
      '<div class="actions"><button class="btn" id="pSauve">Enregistrer les paramètres</button></div>' +
      '<div class="carte"><h2 style="margin-top:0">Zone sensible</h2><p class="aide">Efface toutes les données de cet appareil. Faites d\'abord une sauvegarde.</p>' +
      '<button class="btn danger" id="pRaz">Effacer toutes les données</button></div>' +
      '<p class="aide">Version 2.1, fonctionne entièrement hors ligne. Données conservées uniquement sur cet appareil.</p>';
    var logo = c.logo;
    $('#pLogo').onchange = function (ev) {
      var f = ev.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var img = new Image();
        img.onload = function () {
          // réduit le logo à 400 px de haut au plus pour alléger les documents
          var hmax = 400, ratio = Math.min(1, hmax / img.height);
          var cv = document.createElement('canvas'); cv.width = Math.round(img.width * ratio); cv.height = Math.round(img.height * ratio);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          logo = { dataUrl: cv.toDataURL('image/png'), w: cv.width, h: cv.height };
          $('#pLogoImg').src = logo.dataUrl;
        };
        img.src = rd.result;
      };
      rd.readAsDataURL(f);
    };
    $('#pLogoDef').onclick = function () { logo = TEMPLATES.logoDefaut; $('#pLogoImg').src = logo.dataUrl; };
    $('#pSauve').onclick = function () {
      c.nomIPR = $('#pIPR').value.trim(); c.nomICR = $('#pICR').value.trim(); c.lieu = $('#pLieu').value.trim() || 'Yaoundé';
      c.annee = $('#pAnnee').value.trim(); c.cal = { t1: $('#pT1').value, t2: $('#pT2').value, t3: $('#pT3').value, fin: $('#pFin').value };
      c.logo = logo;
      // recalcule le trimestre des inspections de l'année en cours
      var maj = S.insps.filter(function (i) { return i.annee === c.annee; });
      maj.forEach(function (i) { i.trimestre = CORE.trimestreDe(i.date, c.cal); });
      sauverCfg().then(function () { return DB.putMany('inspections', maj); }).then(function () { toast('Paramètres enregistrés'); });
    };
    $('#pRaz').onclick = function () {
      if (!confirm('Effacer TOUTES les données de cet appareil ? Cette action est définitive.')) return;
      if (prompt('Pour confirmer, tapez EFFACER') !== 'EFFACER') return;
      Promise.all(DB.STORES.map(DB.clear)).then(function () { location.hash = '#accueil'; location.reload(); });
    };
  }

  /* ================= FICHIER DE DONNÉES LOCAL ================= */
  // Base de données dans un fichier choisi par l'utilisateur (clé USB, Documents…).
  // L'application l'écrit automatiquement après chaque modification.
  var FD = { handle: null, etat: 'aucun', nom: '', derniere: null, timer: null, enCours: false };
  var FS_OK = typeof window.showSaveFilePicker === 'function' && typeof window.showOpenFilePicker === 'function';
  var CACHE_APP = 'ipr-inspections-v5';
  var TYPES_FD = [{ description: 'Données Inspections-Conseils', accept: { 'application/json': ['.json'] } }];

  function donneesCompletes() {
    return { app: 'ipr-inspections-conseils', version: 2, exporteLe: new Date().toISOString(), etablissements: S.etabs, enseignants: S.ens, inspections: S.insps, reglages: S.cfg };
  }
  function ecrireFichier() {
    if (!FD.handle || FD.etat !== 'actif') return Promise.resolve();
    if (FD.enCours) { planifierEcriture(); return Promise.resolve(); }
    FD.enCours = true;
    return FD.handle.createWritable().then(function (w) {
      return w.write(JSON.stringify(donneesCompletes())).then(function () { return w.close(); });
    }).then(function () {
      FD.derniere = new Date(); FD.enCours = false; majBandeau();
    }).catch(function (e) {
      FD.enCours = false; FD.etat = 'erreur'; FD.erreur = e.message; majBandeau();
    });
  }
  function planifierEcriture() { clearTimeout(FD.timer); FD.timer = setTimeout(ecrireFichier, 1500); }
  DB.onChange(function () { if (FD.etat === 'actif') planifierEcriture(); });

  function lireFichierEtFusionner(handle) {
    return handle.getFile().then(function (f) { return f.text(); }).then(function (txt) {
      if (!txt.trim()) return 'Fichier vide : il sera rempli avec les données de cet appareil.';
      var d = JSON.parse(txt);
      if (d.app !== 'ipr-inspections-conseils') throw new Error('ce fichier n\'appartient pas à cette application');
      return fusionner(d);
    });
  }
  function lierFichier(handle, lireAvant) {
    FD.handle = handle; FD.nom = handle.name; FD.etat = 'actif';
    var p = lireAvant ? lireFichierEtFusionner(handle) : Promise.resolve('');
    return p.then(function (msg) {
      return DB.put('reglages', { id: 'fichierDonnees', handle: handle, nom: handle.name, lieLe: now() }).then(function () { return ecrireFichier(); }).then(function () { majBandeau(); return msg; });
    });
  }
  function creerFichierDonnees() {
    return window.showSaveFilePicker({ suggestedName: 'Donnees_Inspections_IPR.json', types: TYPES_FD })
      .then(function (h) { return lierFichier(h, false); });
  }
  function ouvrirFichierDonnees() {
    return window.showOpenFilePicker({ types: TYPES_FD, multiple: false }).then(function (hs) {
      var h = hs[0];
      return h.requestPermission({ mode: 'readwrite' }).then(function (perm) {
        if (perm !== 'granted') throw new Error('autorisation d\'écriture refusée');
        return lierFichier(h, true);
      });
    });
  }
  function reconnecterFichier() {
    if (!FD.handle) return Promise.resolve();
    return FD.handle.requestPermission({ mode: 'readwrite' }).then(function (perm) {
      if (perm !== 'granted') throw new Error('autorisation refusée');
      return lierFichier(FD.handle, true);
    });
  }
  function delierFichier() {
    FD.handle = null; FD.etat = 'aucun'; FD.nom = '';
    return DB.del('reglages', 'fichierDonnees').then(majBandeau);
  }
  function initFichier(rec) {
    if (!rec || !rec.handle || !FS_OK) return Promise.resolve();
    FD.handle = rec.handle; FD.nom = rec.nom;
    return rec.handle.queryPermission({ mode: 'readwrite' }).then(function (perm) {
      if (perm === 'granted') return lierFichier(rec.handle, true).then(function () { });
      FD.etat = 'a-reconnecter';
    }).catch(function () { FD.etat = 'a-reconnecter'; });
  }
  function majBandeau() {
    var b = document.getElementById('bandeau');
    if (!b) return;
    if (FD.etat === 'a-reconnecter') {
      b.innerHTML = '<div class="alerte">Fichier de données « ' + h(FD.nom) + ' » : cliquez pour autoriser l\'application à l\'utiliser de nouveau. ' +
        '<button class="btn petit" id="btnReco">Reconnecter le fichier</button> <button class="btn sec petit" id="btnRecoNon">Plus tard</button></div>';
      $('#btnReco').onclick = function () {
        reconnecterFichier().then(function (m) { toast('Fichier de données reconnecté'); if (m) toast(m); router(); })
          .catch(function (e) { toast('Reconnexion impossible : ' + e.message + '. Vérifiez que la clé USB est branchée.', true); });
      };
      $('#btnRecoNon').onclick = function () { b.innerHTML = ''; };
    } else if (FD.etat === 'erreur') {
      b.innerHTML = '<div class="alerte rouge">Écriture impossible dans le fichier de données « ' + h(FD.nom) + ' » (' + h(FD.erreur || '') +
        '). Vos données restent enregistrées dans l\'application. Vérifiez la clé USB puis <button class="btn petit" id="btnReco2">Réessayer</button></div>';
      $('#btnReco2').onclick = function () { reconnecterFichier().then(function () { toast('Fichier de données reconnecté'); }).catch(function (e) { toast(e.message, true); }); };
    } else b.innerHTML = '';
    var e = document.getElementById('etatFichier');
    if (e) e.innerHTML = etatFichierHtml();
  }
  function etatFichierHtml() {
    if (!FS_OK) return '<span class="badge">Non disponible sur ce navigateur</span>';
    if (FD.etat === 'actif') return '<span class="badge ok">Actif</span> ' + h(FD.nom) + (FD.derniere ? ', écrit à ' + FD.derniere.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '');
    if (FD.etat === 'a-reconnecter') return '<span class="badge brouillon">À reconnecter</span> ' + h(FD.nom);
    if (FD.etat === 'erreur') return '<span class="badge brouillon">Erreur</span> ' + h(FD.nom);
    return '<span class="badge">Aucun fichier lié</span>';
  }

  /* état hors ligne : cache des ressources */
  function etatCache() {
    if (location.protocol === 'file:') return Promise.resolve({ mode: 'local', texte: 'Version autonome (dossier ou clé USB)', n: null });
    if (!('caches' in window)) return Promise.resolve({ mode: 'aucun', texte: 'Cache non disponible', n: 0 });
    return caches.open(CACHE_APP).then(function (c) { return c.keys(); }).then(function (k) {
      var pret = k.length >= 14;
      return { mode: pret ? 'pret' : 'prepa', texte: pret ? 'Prêt hors ligne' : 'Préparation hors ligne…', n: k.length };
    });
  }
  function majEtatReseau() {
    etatCache().then(function (s) {
      var el = document.getElementById('etatReseau');
      el.textContent = s.texte + (navigator.onLine ? '' : ' · sans Internet');
      if (s.mode === 'prepa') setTimeout(majEtatReseau, 2000);
    });
  }
  window.addEventListener('online', majEtatReseau);
  window.addEventListener('offline', majEtatReseau);

  /* ================= DÉMARRAGE ================= */
  DB.ouvrir().then(function () {
    return Promise.all([DB.all('etablissements'), DB.all('enseignants'), DB.all('inspections'), DB.all('reglages')]);
  }).then(function (r) {
    S.etabs = r[0]; S.ens = r[1]; S.insps = r[2];
    S.cfg = r[3].find(function (x) { return x.id === 'config'; });
    if (!S.cfg) { S.cfg = JSON.parse(JSON.stringify(CFG_DEFAUT)); sauverCfg(); }
    // supprime les brouillons restés entièrement vides
    var vides = S.insps.filter(function (i) {
      var n = i.notes || {};
      var aucuneNote = ['C', 'I', 'A'].every(function (k) { return !(n[k] || []).some(function (v) { return v !== null && v !== undefined && v !== ''; }); });
      return i.statut !== 'finalise' && !(i.ens && i.ens.nom) && !i.etabNom && !i.classe && !i.titreLecon && aucuneNote;
    });
    vides.forEach(function (i) { DB.del('inspections', i.id); });
    S.insps = S.insps.filter(function (i) { return vides.indexOf(i) < 0; });
    S.insps.forEach(function (i) {
      i.notes = i.notes || { C: [], I: [], A: [] }; i.nonEvalue = i.nonEvalue || { C: false, A: false }; i.obs = i.obs || { pos: [], neg: [], con: [] };
    });
    DB.persister().then(function (ok) { S.persistant = ok; });
    var rec = r[3].find(function (x) { return x.id === 'fichierDonnees'; });
    return initFichier(rec).then(function () { router(); majBandeau(); majEtatReseau(); });
  }).catch(function (e) {
    vue.innerHTML = '<div class="alerte rouge">Impossible d\'ouvrir le stockage local : ' + h(e.message) + '</div>';
  });

  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    var avaitControleur = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(function () { });
    // une nouvelle version vient d'être installée : recharge une fois pour l'afficher
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (avaitControleur && !window.__recharge) { window.__recharge = true; toast('Mise à jour installée'); setTimeout(function () { location.reload(); }, 800); }
    });
  }
})();
