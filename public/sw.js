/* 오프라인: 화면 파일은 캐시 먼저, 덱(cards.json·examples.json)은 네트워크 먼저(실패하면 캐시), 기록 API는 손대지 않는다.
   파일을 바꾸면 VERSION을 올린다 — 옛 캐시는 activate 때 지운다. */
var VERSION = 'qz-v1';
var SHELL = ['./', 'index.html', 'quiz.js', 'srs.js', 'manifest.webmanifest', 'icon.svg'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.indexOf('/api/') >= 0) return;
  var deck = /\/(cards|examples)\.json$/.test(u.pathname);
  var net = fetch(e.request).then(function (r) {
    if (r.ok) { var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, copy); }); }
    return r;
  });
  e.respondWith(deck
    ? net.catch(function () { return caches.match(e.request); })
    : caches.match(e.request, { ignoreSearch: true }).then(function (hit) { return hit || net; }));
});
