/* ExportDoc Copilot service worker — offline multi-page app shell.
   Every page route + shared/per-page assets are precached (versioned,
   stale-while-revalidate). API GET: network-first; only successful
   /api/samples is cached (offline samples), /api/health is never cached
   (footer must show the real version / offline state), errors never cached.
   API POST /api/check is never intercepted or cached; the result page
   falls back to the
   on-device checker (/checker.js, cached) when offline.
   Live v1.2.0: real PDF/photo reading, real accounts, synced history. Pre-checker: files nothing with customs. */
const VERSION = "exportdoc-v1.2.0";
const SHELL = [
  "/", "/dashboard", "/check", "/check/invoice",
  "/check/packing-list", "/check/bill-of-lading", "/check/result", "/history",
  "/templates", "/guide", "/help", "/about",
  "/contact", "/profile", "/notifications", "/settings",
  "/privacy", "/terms", "/offline", "/assets/app.css",
  "/assets/app.js", "/assets/doc-page.js", "/assets/doc-reader.js", "/assets/field-parse.js", "/assets/pages/home.js", "/assets/pages/dashboard.js",
  "/assets/pages/check.js", "/assets/pages/invoice.js", "/assets/pages/packing-list.js", "/assets/pages/bill-of-lading.js",
  "/assets/pages/result.js", "/assets/pages/history.js", "/assets/pages/templates.js", "/assets/pages/guide.js",
  "/assets/pages/settings.js", "/assets/pages/help.js", "/assets/pages/offline.js", "/assets/pages/privacy.js",
  "/assets/pages/terms.js", "/assets/pages/about.js", "/assets/pages/contact.js", "/assets/pages/profile.js",
  "/assets/pages/notifications.js", "/manifest.webmanifest", "/checker.js", "/icons/logo.svg",
  "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png", "/icons/apple-touch-icon.png",
  "/icons/favicon-32.png", "/icons/favicon-16.png",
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
    const cacheable = url.pathname === "/api/samples";
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (cacheable && res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(e.request, copy));
          }
          return res;
        })
        .catch(async () => (cacheable ? await caches.match(e.request) : null) || new Response(
          JSON.stringify({ ok: false, error: "offline" }),
          { status: 503, headers: { "content-type": "application/json" } }))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((cached) => {
      const network = fetch(e.request)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
          return res;
        })
        .catch(() => cached || (e.request.mode === "navigate" ? caches.match("/offline") : undefined));
      return cached || network;
    })
  );
});
