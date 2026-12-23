/* ExportDoc Copilot service worker — offline app shell.
   Static shell: cache-first (versioned). API GET: network-first, cache fallback.
   API POST /api/check is never cached; the page falls back to the on-device
   checker (/checker.js, cached) when offline. Shadow prototype: files nothing. */
const VERSION = "exportdoc-v0.3.0";
const SHELL = [
  "/", "/index.html", "/offline.html", "/manifest.webmanifest", "/checker.js",
  "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png", "/icons/favicon-32.png",
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (e.request.method !== "GET") return; // never intercept/cache POST checks
  if (url.pathname.startsWith("/api/")) {
    // Network-first for API reads (health, samples); cached copy when offline.
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy));
          return res;
        })
        .catch(() => caches.match(e.request).then((r) => r || new Response(
          JSON.stringify({ ok: false, error: "offline" }),
          { status: 503, headers: { "content-type": "application/json" } })))
    );
    return;
  }
  // App shell / static: cache-first, refresh in background, offline page for navigations.
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((cached) => {
      const network = fetch(e.request)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
          return res;
        })
        .catch(() => cached || (e.request.mode === "navigate" ? caches.match("/offline.html") : undefined));
      return cached || network;
    })
  );
});
