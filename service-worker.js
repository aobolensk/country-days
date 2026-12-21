const CACHE_NAME = "country-days";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./sync.js",
  "./google-drive.js",
  "./build-info.js",
  "./manifest.webmanifest",
  "./src/account.js",
  "./src/calendar.js",
  "./src/countries.js",
  "./src/csv.js",
  "./src/dashboard.js",
  "./src/dates.js",
  "./src/editor.js",
  "./src/i18n.js",
  "./src/locales/de.js",
  "./src/locales/ru.js",
  "./src/locales/zh.js",
  "./src/map.js",
  "./src/places.js",
  "./src/stays.js",
  "./src/ui.js",
  "./icons/icon.svg",
  "./icons/journey.svg",
  "./icons/ui.svg",
  "./icons/world.svg",
  "https://cdn.jsdelivr.net/npm/dexie@4/dist/dexie.min.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS.map((url) => new Request(url, { cache: "no-cache" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("country-days-v"))
          .map((key) => caches.delete(key).catch(() => false))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || request.headers.has("Authorization") || request.cache === "no-store"
    || url.origin === "https://www.googleapis.com" || url.origin === "https://accounts.google.com"
    || url.origin === "https://vector.openstreetmap.org") {
    return;
  }

  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: "no-cache" });
      if (response.ok || response.type === "opaque") {
        event.waitUntil(
          caches.open(CACHE_NAME)
            .then((cache) => cache.put(request, response.clone()))
            .catch(() => {})
        );
      }
      return response;
    } catch (error) {
      const cached = await caches.open(CACHE_NAME)
        .then(async (cache) => await cache.match(request)
          || (request.mode === "navigate" && await cache.match("./index.html")))
        .catch(() => null);
      if (cached) {
        return cached;
      }
      throw error;
    }
  })());
});
