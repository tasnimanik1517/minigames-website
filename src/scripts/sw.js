/* MiniGames.website service worker: makes the site an installable app that opens fast and keeps the
 * games you played available when the connection drops. Pages and game frames always come from the
 * network first, so a new version of the site shows up at once; the copy kept here is only used when
 * the network is down. Files whose names carry a hash never change, so they are served from here.
 * Online rooms, voice chat and the AI endpoints are never touched. VERSION is set by the build. */
var VERSION = '__VERSION__';
var PAGES = 'mg-pages-' + VERSION, FILES = 'mg-files-' + VERSION;
var MAX_PAGES = 60, MAX_FILES = 160;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(PAGES).then(function (c) { return c.addAll(['/', '/manifest.webmanifest']); }).catch(function () {}).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return /^mg-/.test(k) && k !== PAGES && k !== FILES; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function trim(name, max) {
  return caches.open(name).then(function (c) {
    return c.keys().then(function (keys) { if (keys.length > max) return Promise.all(keys.slice(0, keys.length - max).map(function (k) { return c.delete(k); })); });
  });
}
function keep(name, max, req, res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return;
  var copy = res.clone();
  caches.open(name).then(function (c) { return c.put(req, copy); }).then(function () { return trim(name, max); }).catch(function () {});
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var p = url.pathname;
  // never: online rooms, voice chat set-up, AI crafting, invite links, the worker itself
  if (/^\/api\//.test(p) || /\/join\/[A-Za-z0-9]+\/?$/.test(p) || p === '/sw.js' || url.searchParams.has('room')) return;
  var immutable = /^\/(assets|l10n)\/.*\.[0-9a-f]{10}\./.test(p);
  var image = /\.(webp|avif|png|jpg|jpeg|svg|ico)$/.test(p);
  if (immutable) { // hashed names never change: cache first
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) { keep(FILES, MAX_FILES, req, res); return res; });
    }));
    return;
  }
  if (image) { // pictures: the kept copy at once, refreshed in the background
    e.respondWith(caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) { keep(FILES, MAX_FILES, req, res); return res; });
      if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
      return net;
    }));
    return;
  }
  // pages, game frames, games.json: network first, the kept copy when offline
  e.respondWith(fetch(req).then(function (res) {
    if (req.mode === 'navigate' || /\/game(\.html)?$/.test(p) || /games\.json$/.test(p)) keep(PAGES, MAX_PAGES, req, res);
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: req.mode === 'navigate' && url.searchParams.has('source') }).then(function (hit) {
      return hit || (req.mode === 'navigate' ? caches.match('/') : undefined) || Response.error();
    });
  }));
});
