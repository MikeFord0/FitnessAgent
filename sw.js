// Service worker: caches the app's files so it opens without internet.
// Bump CACHE_VERSION whenever you change any file listed below,
// otherwise phones keep showing the old version.
const CACHE_VERSION = "v10";

const FILES = [
  "./",
  "index.html",
  "css/style.css",
  "js/store.js",
  "js/exercises.js",
  "js/program.js",
  "js/chart.js",
  "js/app.js",
  "manifest.json",
  "icons/icon-180.png",
  "icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.addAll(FILES)));
});

// Delete caches from older versions
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    )
  );
});

// Serve from cache first, fall back to the network
self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
