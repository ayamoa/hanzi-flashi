/* Hanzi service worker.
   Whenever style.css, app.js or the data changes:
   1. bump ?v=N in index.html;
   2. update VERSION and the versioned URLs below. */
const VERSION = "v12";
const CACHE_PREFIX = "hanzi-hsk-";
const LEGACY_CACHE_PREFIX = "hsk-mandarin-";
const CACHE_NAME = `${CACHE_PREFIX}${VERSION}`;

const BASE = new URL("./", self.location).href;
const INDEX = new URL("index.html", BASE).href;

const PRECACHE_PATHS = [
  "index.html",
  "style.css?v=12",
  "app.js?v=12",
  "manifest.json",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "fonts/inter-latin.woff2",
  "fonts/inter-latin-ext.woff2",
  "data/index.json",
  "data/HSK1.json",
  "data/HSK2.json",
  "data/HSK3.json",
  "data/HSK4.json",
  "data/HSK5.json",
  "data/HSK6.json",
];

const PRECACHE = [
  BASE,
  ...PRECACHE_PATHS.map((path) => new URL(path, BASE).href),
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                (key.startsWith(CACHE_PREFIX) ||
                  key.startsWith(LEGACY_CACHE_PREFIX)) &&
                key !== CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, copy))
            .catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;

        if (request.mode === "navigate") {
          const shell = await caches.match(INDEX);
          if (shell) return shell;
        }

        return new Response("Offline", {
          status: 503,
          statusText: "Offline",
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }),
  );
});
