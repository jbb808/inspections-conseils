/* Génération des documents Word (bulletin et Memento) à partir des modèles officiels */
'use strict';
var DOCGEN = (function () {
  var R = (typeof REF !== 'undefined') ? REF : require('./referentiel.js');
  var C = (typeof CORE !== 'undefined') ? CORE : require('./core.js');
  var T = (typeof TEMPLATES !== 'undefined') ? TEMPLATES : require('./templates.js');
  var Zip = (typeof JSZip !== 'undefined') ? JSZip : require('./vendor/jszip.min.js');

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function b64ToBytes(b64) {
    if (typeof atob === 'function') {
      var bin = atob(b64), out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return Uint8Array.from(Buffer.from(b64, 'base64'));
  }
  function fill(xml, map) {
    return xml.replace(/\{\{([A-Z0-9_]+)\}\}/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : m;
    });
  }

  /* ----- logo ----- */
  function parseDataUrl(dataUrl) {
    var m = /^data:image\/(png|jpe?g);base64,(.*)$/.exec(dataUrl || '');
    if (!m) return null;
    return { ext: m[1] === 'png' ? 'png' : 'jpeg', b64: m[2] };
  }
  function drawingXml(kind, rid, cx, cy) {
    var graphic = '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
      '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:nvPicPr><pic:cNvPr id="0" name="logo"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>';
    if (kind === 'inline') {
      return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
        '<wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="901" name="Logo"/>' +
        '<wp:cNvGraphicFramePr/>' + graphic + '</wp:inline></w:drawing></w:r>';
    }
    return '<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="251659264" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1">' +
      '<wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="margin"><wp:align>center</wp:align></wp:positionH>' +
      '<wp:positionV relativeFrom="paragraph"><wp:posOffset>60000</wp:posOffset></wp:positionV>' +
      '<wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>' +
      '<wp:docPr id="902" name="Logo"/><wp:cNvGraphicFramePr/>' + graphic + '</wp:anchor></w:drawing></w:r>';
  }
  function logoSize(logo, hauteurEmu) {
    var ratio = (logo && logo.w && logo.h) ? logo.w / logo.h : 143 / 162;
    return { cx: Math.round(hauteurEmu * ratio), cy: hauteurEmu };
  }
  function addLogo(zip, docXml, logo, kind, hauteurEmu) {
    var img = parseDataUrl(logo && logo.dataUrl);
    if (!img) return Promise.resolve(docXml.replace('{{LOGO}}', ''));
    var rid = 'rIdLogoIPR';
    var name = 'media/logo_ipr.' + (img.ext === 'png' ? 'png' : 'jpeg');
    zip.file('word/' + name, b64ToBytes(img.b64));
    return zip.file('word/_rels/document.xml.rels').async('string').then(function (rels) {
      rels = rels.replace('</Relationships>',
        '<Relationship Id="' + rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="' + name + '"/></Relationships>');
      zip.file('word/_rels/document.xml.rels', rels);
      return zip.file('[Content_Types].xml').async('string');
    }).then(function (ct) {
      var ext = img.ext === 'png' ? 'png' : 'jpeg';
      if (ct.indexOf('Extension="' + ext + '"') < 0) {
        ct = ct.replace('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="' + ext + '" ContentType="image/' + ext + '"/>');
      }
      zip.file('[Content_Types].xml', ct);
      var s = logoSize(logo, hauteurEmu);
      return docXml.replace('{{LOGO}}', drawingXml(kind, rid, s.cx, s.cy));
    });
  }
  function ensureNs(xml) {
    // déclare les espaces de noms nécessaires au logo s'ils manquent
    var root = /<w:document[^>]*>/.exec(xml)[0];
    var add = '';
    if (root.indexOf('xmlns:wp=') < 0) add += ' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
    if (root.indexOf('xmlns:r=') < 0) add += ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    if (!add) return xml;
    return xml.replace(root, root.replace('<w:document', '<w:document' + add));
  }

  function output(zip) {
    var type = (typeof window !== 'undefined') ? 'blob' : 'nodebuffer';
    return zip.generateAsync({
      type: type, compression: 'DEFLATE',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  }

  /* ================= BULLETIN ================= */
  function bulletin(insp, settings) {
    settings = settings || {};
    var D = T.bulletinDefaults;
    var e = insp.ens || {};
    var tot = C.totaux(insp.notes, insp.nonEvalue);
    var map = {};
    function val(key, v) { map[key] = (v === null || v === undefined || String(v).trim() === '') ? esc(D[key]) : esc(v); }
    val('DATE', C.fmtDate(insp.date));
    val('ETAB', insp.etabNom);
    val('CLASSE', insp.classe);
    val('EFFECTIF', insp.effectif);
    val('AUTRES', insp.autresClasses);
    val('HEURE', insp.heureDebut);
    val('DUREE', insp.duree);
    val('NOM', e.nom);
    var naiss = [C.fmtDate(e.dateNaissance), e.lieuNaissance].filter(Boolean).join(' à ');
    val('NAISS', naiss);
    map.TEL = e.tel ? esc(': ' + e.tel) : esc(D.TEL);
    val('DIPL', [e.diplomeAcad || e.diplomeEntree, e.diplomePro].filter(Boolean).join(' / '));
    val('CHARGE', insp.chargeHoraire ? insp.chargeHoraire + (/h/i.test(insp.chargeHoraire) ? '' : ' h') : '');
    val('MATR', e.matricule);
    val('GRADE', e.grade);
    val('ANC', e.anciennete);
    val('LASTDATE', C.fmtDate(insp.derniereDate));
    val('LASTNOTE', insp.derniereNote ? String(insp.derniereNote).replace('.', ',') + '/20' : '');
    var titre = insp.titreLecon ? insp.titreLecon + (insp.typeLecon ? ' (' + insp.typeLecon + ')' : '') : '';
    val('TITRE', titre);
    map.TITRE2 = titre ? '' : esc(D.TITRE2);
    val('DIGIT', insp.digitalisee ? (insp.digitalisee === 'oui' ? 'Oui' : 'Non') : '');
    // espaces de séparation avec les libellés voisins
    ['EFFECTIF', 'HEURE', 'CHARGE', 'GRADE', 'LASTDATE', 'LASTNOTE'].forEach(function (k) { if (map[k] !== undefined && map[k] !== esc(D[k])) map[k] = '\u00a0' + map[k]; });
    ['NAISS', 'MATR', 'LASTDATE'].forEach(function (k) { if (map[k] !== esc(D[k])) map[k] = map[k] + '\u00a0\u00a0'; });
    function tv(k, key) { map[key] = (tot['n' + k] > 0) ? esc(C.fmtNum(tot[k])) : esc(D[key]); }
    tv('C', 'TCENS'); tv('I', 'TIPR'); tv('A', 'TAP');
    if (tot.nI > 0) map.TIPR = '\u00a0' + map.TIPR;
    if (insp.nonEvalue && insp.nonEvalue.C) map.TCENS = 'NE';
    if (insp.nonEvalue && insp.nonEvalue.A) map.TAP = 'NE';
    var aucune = tot.nC + tot.nI + tot.nA === 0;
    map.TGLOB = aucune ? esc(D.TGLOB) : esc(C.fmtNum(tot.total));
    map.NOTE20 = aucune ? esc(D.NOTE20) : esc(C.fmtNum(tot.note));
    // somme des points par colonne
    ['C', 'I', 'A'].forEach(function (k) {
      var tc = C.tauxColonnes(insp.notes, k);
      for (var l = 0; l < 6; l++) {
        var key = 'X' + k + l;
        map[key] = (tc.faits && !(insp.nonEvalue && insp.nonEvalue[k])) ? esc(C.fmtNum(tc.sommes[l])) : esc(D[key]);
      }
    });
    // cases cochées
    var counts = { C: R.CENSEUR.length, I: R.IPR_FLAT.length, A: R.AP.length };
    Object.keys(counts).forEach(function (k) {
      var arr = (insp.notes && insp.notes[k]) || [];
      for (var i = 0; i < counts[k]; i++) {
        for (var l = 0; l < 6; l++) {
          var coche = arr[i] === l;
          map['K_' + k + '_' + i + '_' + l] = coche ? 'black' : 'white [3201]';
          map['B_' + k + '_' + i + '_' + l] = coche ? '1' : '0';
        }
      }
    });
    // observations
    var obs = insp.obs || { pos: [], neg: [], con: [] };
    [['POS', obs.pos], ['NEG', obs.neg], ['CON', obs.con]].forEach(function (pair) {
      var mp = C.miseEnPage(pair[1] || []);
      for (var n = 1; n <= C.LIGNES; n++) {
        var ligne = mp.lignes[n - 1];
        if ((pair[1] || []).filter(function (x) { return x && x.trim(); }).length === 0) {
          map[pair[0] + n] = esc(D[pair[0] + n]); map['SZ_' + pair[0] + n] = '18';
        } else {
          map[pair[0] + n] = ligne ? esc(ligne) : '';
          map['SZ_' + pair[0] + n] = String(mp.sz);
        }
      }
    });
    map.LIEU = esc(settings.lieu || 'Yaoundé');
    map.DATEFAIT = insp.dateFait ? esc(C.fmtDate(insp.dateFait)) : esc(C.fmtDate(insp.date) || D.DATEFAIT);
    map.NOMIPR = esc(settings.nomIPR || '');
    map.NOMICR = esc(settings.nomICR || '');

    return Zip.loadAsync(b64ToBytes(T.bulletinDocx)).then(function (zip) {
      return zip.file('word/document.xml').async('string').then(function (xml) {
        xml = fill(xml, map);
        xml = ensureNs(xml);
        return addLogo(zip, xml, settings.logo, 'inline', 820000);
      }).then(function (xml) {
        zip.file('word/document.xml', xml);
        return output(zip);
      });
    });
  }

  /* ================= MEMENTO ================= */
  function para(ppr, rpr, runs) {
    // runs : [{t, b, i}]
    var x = '<w:p>' + ppr;
    runs.forEach(function (r) {
      var rp = rpr || '<w:rPr></w:rPr>';
      var extra = (r.b ? '<w:b/>' : '') + (r.i ? '<w:i/>' : '');
      rp = rp.replace(/<w:b\/>|<w:i\/>/g, '');
      rp = rp.replace(/(<w:rFonts[^>]*\/>)/, '$1' + extra);
      if (rp.indexOf('<w:rFonts') < 0) rp = rp.replace('<w:rPr>', '<w:rPr>' + extra);
      x += '<w:r>' + rp + '<w:t xml:space="preserve">' + esc(r.t) + '</w:t></w:r>';
    });
    return x + '</w:p>';
  }
  function stripNum(ppr) { return ppr.replace(/<w:numPr>.*?<\/w:numPr>/, ''); }
  function noBI(ppr) { return ppr.replace(/<w:b\/>|<w:i\/>/g, ''); }

  function ligneMemento(P, n, insp) {
    var e = insp.ens || {};
    var tot = C.totaux(insp.notes, insp.nonEvalue);
    var obs = insp.obs || { pos: [], neg: [], con: [] };
    var cells = [];
    function cell(i, content) { cells.push('<w:tc>' + P.tcpr[i] + content + '</w:tc>'); }
    var basePpr = noBI(P.ppr[0]);
    cell(0, para(basePpr, P.rpr[0], [{ t: String(n) }]));
    var leftPpr = noBI(P.ppr[1]).replace('<w:jc w:val="center"/>', '<w:jc w:val="left"/>');
    var c1 = para(leftPpr, P.rpr[1], [{ t: e.nom || '', b: true }]);
    c1 += para(leftPpr, P.rpr[1], [{ t: [e.grade, e.matricule].filter(Boolean).join(', ') }]);
    c1 += para(leftPpr, P.rpr[1], [{ t: [e.specialite, e.anciennete].filter(Boolean).join(', ') }]);
    cell(1, c1);
    var midPpr = noBI(P.ppr[2]);
    var c2 = para(midPpr, P.rpr[2], [{ t: insp.etabNom || '' }]);
    c2 += para(midPpr, P.rpr[2], [{ t: [insp.classe, insp.titreLecon].filter(Boolean).join(', '), i: true }]);
    cell(2, c2);
    function liste(i, arr, puce) {
      var ppr = noBI(P.ppr[i]);
      if (!puce) ppr = stripNum(ppr);
      var items = (arr || []).filter(function (x) { return x && x.trim(); });
      if (!items.length) return para(stripNum(ppr), P.rpr[i], [{ t: '' }]);
      return items.map(function (t) { return para(ppr, P.rpr[i], [{ t: puce ? t : '- ' + t }]); }).join('');
    }
    cell(3, liste(3, obs.pos, true));
    cell(4, liste(4, obs.neg, true));
    cell(5, liste(5, obs.con, false));
    var notePpr = noBI(P.ppr[6]);
    cell(6, para(notePpr, P.rpr[6], [{ t: tot.nI ? C.fmtNum(tot.note) : '' }]));
    var datePpr = noBI(P.ppr[7]);
    var c7 = para(datePpr, P.rpr[7], [{ t: C.fmtDate(insp.date) }]);
    c7 += para(datePpr, P.rpr[7], [{ t: tot.nI ? tot.appreciation : '', i: true }]);
    cell(7, c7);
    return '<w:tr>' + P.trpr + cells.join('') + '</w:tr>';
  }
  function ligneVide(P, n) {
    var cells = [];
    for (var i = 0; i < 8; i++) {
      cells.push('<w:tc>' + P.tcpr[i] + para(stripNum(noBI(P.ppr[i])), P.rpr[i], [{ t: i === 0 ? String(n) : '' }]) + '</w:tc>');
    }
    return '<w:tr>' + P.trpr + cells.join('') + '</w:tr>';
  }

  /* groupes : [{ departement, inspections:[...] }] */
  function memento(groupes, opts, settings) {
    settings = settings || {};
    opts = opts || {};
    var P = T.mementoParts;
    var blocks = groupes.map(function (g, gi) {
      var aps = g.inspections.filter(function (x) { return (x.ens && x.ens.fonction) === 'AP'; });
      var ens = g.inspections.filter(function (x) { return (x.ens && x.ens.fonction) !== 'AP'; });
      var rowsAp = aps.length ? aps.map(function (x, i) { return ligneMemento(P, i + 1, x); }).join('') : ligneVide(P, 1);
      var rowsEns = ens.length ? ens.map(function (x, i) { return ligneMemento(P, i + 1, x); }).join('') : ligneVide(P, 1);
      var b = fill(P.block, {
        ANNEE: esc(opts.annee || ''),
        PERIODE: esc(opts.periode ? ', ' + opts.periode : ''),
        DEPT: esc(g.departement || ''),
        LIEU: esc(settings.lieu || 'Yaoundé'),
        DATEFAIT: esc(C.fmtDate(opts.dateFait || C.todayISO())),
        ROWS_AP: rowsAp,
        ROWS_ENS: rowsEns
      });
      // nom de l'IPR sous le titre, après l'espace de signature
      var sig = '<w:p><w:pPr><w:jc w:val="right"/></w:pPr></w:p><w:p><w:pPr><w:jc w:val="right"/></w:pPr></w:p>' +
        '<w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial Narrow" w:hAnsi="Arial Narrow"/><w:b/><w:sz w:val="24"/></w:rPr>' +
        '<w:t xml:space="preserve">' + esc(settings.nomIPR || '') + '</w:t></w:r></w:p>';
      b += sig;
      if (gi > 0) {
        b = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' + b;
      }
      if (gi > 0) b = b.replace('{{LOGO}}', '{{LOGO' + gi + '}}');
      return b;
    });
    return Zip.loadAsync(b64ToBytes(T.mementoDocx)).then(function (zip) {
      return zip.file('word/document.xml').async('string').then(function (xml) {
        xml = xml.replace('{{BODY}}', blocks.join(''));
        xml = ensureNs(xml);
        return addLogo(zip, xml, settings.logo, 'inline', 800000);
      }).then(function (xml) {
        // logos des départements suivants (même image)
        var img = parseDataUrl(settings.logo && settings.logo.dataUrl);
        var s = logoSize(settings.logo, 800000);
        var nid = 903;
        xml = xml.replace(/\{\{LOGO\d+\}\}/g, function () {
          return img ? drawingXml('inline', 'rIdLogoIPR', s.cx, s.cy).replace('id="901"', 'id="' + (nid++) + '"') : '';
        });
        zip.file('word/document.xml', xml);
        return output(zip);
      });
    });
  }

  return { bulletin: bulletin, memento: memento, esc: esc };
})();
if (typeof module !== 'undefined') module.exports = DOCGEN;
