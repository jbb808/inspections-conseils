/* Service worker : met l'application en cache pour un usage hors ligne */
var CACHE = 'ipr-inspections-v5';
var FICHIERS = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/vendor/jszip.min.js', 'js/vendor/xlsx.full.min.js', 'js/referentiel.js', 'js/core.js', 'js/templates.js', 'js/docgen.js', 'js/db.js', 'js/app.js'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FICHIERS.map(function (f) { return new Request(f, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  var page = e.request.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname);
  if (page) {
    // page : réseau d'abord (pour recevoir les mises à jour), cache si hors ligne
    e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(function (resp) {
      if (resp.ok) { var c2 = resp.clone(); caches.open(CACHE).then(function (c) { c.put('index.html', c2); }); }
      return resp;
    }).catch(function () { return caches.match('index.html'); }));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) {
    return r || fetch(e.request).then(function (resp) {
      if (resp.ok && url.origin === location.origin) {
        var copie = resp.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copie); });
      }
      return resp;
    });
  }).catch(function () { return caches.match('index.html'); }));
});
