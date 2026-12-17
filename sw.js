/* Stoerungen - Service Worker: Netzwerk zuerst, Cache nur als Offline-Fallback.
   CACHE_NAME bei jeder neuen Version anheben (gleich wie version.json). */
var CACHE_PREFIX = 'stoerungen-';
var CACHE_NAME = CACHE_PREFIX + '1.1.1';
var ASSETS = ['./', './index.html', './manifest.json', './version.json', './lib/jspdf.umd.min.js',
  './lib/jspdf.plugin.autotable.min.js', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then(function (c) {
    return Promise.all(ASSETS.map(function (u) {
      return fetch(new Request(u, {cache: 'reload'})).then(function (r) { if (r.ok) return c.put(u, r); }).catch(function () {});
    }));
  }));
});
self.addEventListener('activate', function (e) {
  // Nur eigene alte Caches loeschen: alle Apps teilen sich dieselbe Adresse elektrokrieg.github.io
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE_NAME; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(new Promise(function (resolve) {
    var done = false;
    function finish(r) { if (!done && r) { done = true; resolve(r); } }
    function cached() {
      return caches.open(CACHE_NAME).then(function (c) {
        return c.match(req, {ignoreSearch: true}).then(function (r) {
          return r || (req.mode === 'navigate' ? c.match('./index.html') : null);
        });
      });
    }
    var t = setTimeout(function () { cached().then(finish); }, 4000);
    fetch(req, {cache: 'no-cache'}).then(function (r) {
      clearTimeout(t);
      if (r.ok) { var copy = r.clone(); caches.open(CACHE_NAME).then(function (c) { c.put(req.url.split(/[?#]/)[0], copy); }); }
      finish(r);
    }).catch(function () {
      clearTimeout(t);
      cached().then(function (r) { finish(r || Response.error()); });
    });
  }));
});
