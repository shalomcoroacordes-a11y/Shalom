/* El trabajador solamente guarda archivos públicos de SHALOM Offline.
   No intercepta el administrador ni almacena respuestas privadas de Supabase. */
const VERSION = "shalom-offline-shell-v43-repertoires";
const ASSETS = [
  "./offline.html",
  "./offline.css",
  "./offline.js",
  "./mobile/src/catalog-delta-core.js",
  "./mobile/src/catalog-incremental-sync.js",
  "./mobile/src/studio-catalog.js",
  "./mobile/src/song-versions-core.js",
  "./offline-capo.js",
  "./song-chords.js",
  "./assets/fonts/inter.css",
  "./assets/fonts/InterVariable.woff2",
  "./score-layout.js",
  "./score-reader.css",
  "./score-reader.js",
  "./mobile/src/section-reader-core.js",
  "./section-reader-web.js",
  "./section-reader-web.css",
  "./studio-lab.html",
  "./studio.css",
  "./studio-core.js",
  "./studio-guitar.js",
  "./studio-codec.js",
  "./studio-reader-cues.js",
  "./song-reader-cues-web.js",
  "./song-reader-cues.css",
  "./studio-collections.js",
  "./studio-save-state.js",
  "./studio-reading-geometry.js",
  "./studio-collection-web.js",
  "./studio-collection-web.css",
  "./studio-entry.js",
  "./studio-lab.js",
  "./studio-score-view.js",
  "./favicon.svg",
  "./site.webmanifest"
];
const ASSET_PATHS = new Set(ASSETS.map((path) => new URL(path, self.registration.scope).pathname));
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION)
    .then((cache) => cache.addAll(ASSETS.map(path=>new Request(new URL(path,self.registration.scope),{cache:"reload"}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all([
    caches.keys().then((keys) => Promise.all(keys
      .filter((key) => key.startsWith("shalom-offline-shell-") && key !== VERSION)
      .map((key) => caches.delete(key)))),
    self.clients.claim()
  ]));
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const url = new URL(request.url);
  // Prefer the current public page. On a failed navigation only, use the
  // installed reader and its existing snapshot. Never cache the network page.
  if (request.mode === "navigate" && url.pathname === new URL("./repertorios.html", self.registration.scope).pathname) {
    event.respondWith(fetch(request).catch(async error => {
      const cache = await caches.open(VERSION);
      const fallback = await cache.match(new URL("./offline.html", self.registration.scope).href);
      if (!fallback) throw error;
      return fallback;
    }));
    return;
  }
  if (!ASSET_PATHS.has(url.pathname)) return;
  event.respondWith(caches.open(VERSION).then(async (cache) => {
    const saved = await cache.match(request, { ignoreSearch: true });
    if (saved) return saved;
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  }));
});
