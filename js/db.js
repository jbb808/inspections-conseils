/* Stockage local hors ligne (IndexedDB) */
'use strict';
var DB = (function () {
  var NOM = 'ipr-inspections-conseils';
  var VERSION = 1;
  var STORES = ['etablissements', 'enseignants', 'inspections', 'reglages'];
  var db = null;
  var ecouteurs = [];
  function signaler(store) { if (store !== 'reglages') ecouteurs.forEach(function (f) { try { f(store); } catch (e) { } }); }
  function onChange(f) { ecouteurs.push(f); }

  function ouvrir() {
    return new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) { reject(new Error('Ce navigateur ne permet pas le stockage local.')); return; }
      var req = indexedDB.open(NOM, VERSION);
      req.onupgradeneeded = function (e) {
        var d = e.target.result;
        STORES.forEach(function (s) {
          if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
        });
      };
      req.onsuccess = function () { db = req.result; resolve(db); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function tx(store, mode) { return db.transaction(store, mode).objectStore(store); }
  function all(store) {
    return new Promise(function (resolve, reject) {
      var r = tx(store, 'readonly').getAll();
      r.onsuccess = function () { resolve(r.result || []); };
      r.onerror = function () { reject(r.error); };
    });
  }
  function put(store, obj) {
    return new Promise(function (resolve, reject) {
      var r = tx(store, 'readwrite').put(obj);
      r.onsuccess = function () { signaler(store); resolve(obj); };
      r.onerror = function () { reject(r.error); };
    });
  }
  function putMany(store, arr) {
    return new Promise(function (resolve, reject) {
      var t = db.transaction(store, 'readwrite');
      var s = t.objectStore(store);
      arr.forEach(function (o) { s.put(o); });
      t.oncomplete = function () { if (arr.length) signaler(store); resolve(arr.length); };
      t.onerror = function () { reject(t.error); };
    });
  }
  function del(store, id) {
    return new Promise(function (resolve, reject) {
      var r = tx(store, 'readwrite').delete(id);
      r.onsuccess = function () { signaler(store); resolve(); };
      r.onerror = function () { reject(r.error); };
    });
  }
  function clear(store) {
    return new Promise(function (resolve, reject) {
      var r = tx(store, 'readwrite').clear();
      r.onsuccess = function () { resolve(); };
      r.onerror = function () { reject(r.error); };
    });
  }
  function uid(prefix) {
    return (prefix || 'x') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }
  function persister() {
    if (navigator.storage && navigator.storage.persist) {
      return navigator.storage.persist().catch(function () { return false; });
    }
    return Promise.resolve(false);
  }
  return { onChange: onChange, NOM: NOM, ouvrir: ouvrir, all: all, put: put, putMany: putMany, del: del, clear: clear, uid: uid, persister: persister, STORES: STORES };
})();
