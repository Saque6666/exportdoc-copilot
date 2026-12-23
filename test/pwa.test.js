import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs"; import { createApp, VERSION, PAGES } from "../src/server.js";
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("PWA manifest: installable shape, clean-route shortcuts, icons exist", () => {
  const m = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(m.display, "standalone"); assert.equal(m.scope, "/");
  assert.ok(m.name.includes("ExportDoc")); assert.ok(m.short_name);
  assert.ok(m.start_url.startsWith("/dashboard"), "installed app opens the dashboard: " + m.start_url);
  assert.ok(m.theme_color); assert.ok(m.background_color);
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes("192x192") && sizes.includes("512x512"), "needs 192+512 icons");
  assert.ok(m.icons.some((i) => i.purpose === "maskable"), "needs maskable icon");
  for (const i of m.icons) {
    const f = new URL("../public" + i.src, import.meta.url);
    assert.ok(existsSync(f), "icon missing: " + i.src);
    const buf = readFileSync(f);
    if (i.type === "image/svg+xml") { assert.match(buf.toString(), /<svg/, i.src + " is not SVG"); continue; }
    assert.equal(buf.subarray(1, 4).toString(), "PNG", i.src + " is not a PNG");
    assert.equal(buf.readUInt32BE(16), Number(i.sizes.split("x")[0]), i.src + " dimensions");
  }
  assert.ok(m.shortcuts.length >= 3);
  for (const s of m.shortcuts) assert.ok(PAGES[s.url], "shortcut must be a real page route: " + s.url);
});

test("PWA offline checker copy is byte-identical to src/checker.js", () => {
  assert.equal(read("public/checker.js"), read("src/checker.js"));
});

test("PWA service worker: precaches every page route, API network-first, POST untouched", () => {
  const sw = read("public/sw.js");
  assert.match(sw, new RegExp("exportdoc-v" + VERSION.replace(/\./g, "\\.")));
  for (const route of Object.keys(PAGES)) assert.ok(sw.includes(`"${route}"`), "SW precache missing route " + route);
  for (const a of ["/manifest.webmanifest", "/checker.js", "/icons/icon-192.png",
    "/assets/app.css", "/assets/app.js", "/assets/pages/result.js"])
    assert.ok(sw.includes(a), "shell cache missing " + a);
  assert.match(sw, /startsWith\("\/api\/"\)/);           // API branch
  assert.match(sw, /method !== "GET"/);                  // never cache POST checks
  assert.match(sw, /caches\.delete/);                    // old caches cleaned on activate
  assert.match(sw, /caches\.match\("\/offline"\)/);      // offline navigation fallback
  assert.ok(read("public/views/offline.html").toLowerCase().includes("offline"));
});

test("PWA over HTTP: manifest/sw/icons/checker/assets served, health reports pwa+version", async () => {
  const srv = createApp(); await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const health = await (await fetch(base + "/api/health")).json();
    assert.equal(health.version, VERSION); assert.equal(health.pwa, true);
    assert.equal(health.mode, "shadow-only"); assert.equal(health.multipage, true);
    const man = await fetch(base + "/manifest.webmanifest");
    assert.match(man.headers.get("content-type"), /manifest\+json/);
    assert.equal((await man.json()).short_name, "ExportDoc");
    const sw = await fetch(base + "/sw.js");
    assert.match(sw.headers.get("content-type"), /javascript/);
    assert.equal(sw.headers.get("service-worker-allowed"), "/");
    assert.match(sw.headers.get("cache-control"), /no-cache/);
    for (const p of ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png",
      "/offline", "/checker.js", "/assets/app.css", "/assets/app.js", "/assets/doc-page.js",
      "/assets/pages/home.js", "/assets/pages/dashboard.js", "/assets/pages/result.js",
      "/assets/pages/settings.js"]) {
      const r = await fetch(base + p); assert.equal(r.status, 200, p); await r.arrayBuffer();
    }
    assert.match((await fetch(base + "/icons/icon-192.png")).headers.get("content-type"), /image\/png/);
    const html = await (await fetch(base + "/")).text();
    for (const marker of ['rel="manifest"', "apple-touch-icon", "theme-color", "Install app",
      "not a customs authority", "any country", 'href="/dashboard"', 'href="/settings"'])
      assert.ok(html.includes(marker), "missing app-shell marker: " + marker);
    const app = await (await fetch(base + "/assets/app.js")).text();
    for (const marker of ["Add to Home Screen", "beforeinstallprompt", "serviceWorker", "Share report", "Save as template"])
      assert.ok(app.includes(marker), "missing shared-app marker: " + marker);
  } finally { srv.close(); }
});
