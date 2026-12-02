// Lyuvian service worker: keeps the app and its fonts so it opens with no signal.
// To ship an update, change VERSION and re-upload the folder.
var VERSION = "lyuvian-v14";
var CORE = ["./", "./index.html", "./reader.js", "./reader-motion.css", "./manifest.json", "./icon-192.png", "./icon-512.png", "./App%20Icon%20V1.jpg"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);

  // Prefer the current page on every online visit; fall back to the saved shell offline.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(function (r) {
        if (r && r.ok) { var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put("./index.html", copy); }); }
        return r;
      }).catch(function () { return caches.match("./index.html"); })
    );
    return;
  }

  var fontHost = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (url.origin === location.origin) {
    e.respondWith(
      fetch(req).then(function (r) {
        if (r && r.ok) { var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
        return r;
      }).catch(function () { return caches.match(req); })
    );
    return;
  }
  if (fontHost) {
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (r) {
        if (r && (r.ok || r.type === "opaque")) { var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
        return r;
      });
    }));
  }
});
