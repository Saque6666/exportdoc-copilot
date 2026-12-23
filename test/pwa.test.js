import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs"; import { createApp, VERSION } from "../src/server.js";
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("PWA manifest: installable shape, icons exist on disk", () => {
  const m = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(m.display, "standalone"); assert.equal(m.scope, "/");
  assert.ok(m.name.includes("ExportDoc")); assert.ok(m.short_name);
  assert.ok(m.start_url.startsWith("/")); assert.ok(m.theme_color); assert.ok(m.background_color);
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes("192x192") && sizes.includes("512x512"), "needs 192+512 icons");
  assert.ok(m.icons.some((i) => i.purpose === "maskable"), "needs maskable icon");
  for (const i of m.icons) {
    const f = new URL("../public" + i.src, import.meta.url);
    assert.ok(existsSync(f), "icon missing: " + i.src);
    const buf = readFileSync(f);
    assert.equal(buf.subarray(1, 4).toString(), "PNG", i.src + " is not a PNG");
    const dim = buf.readUInt32BE(16);
    assert.equal(dim, Number(i.sizes.split("x")[0]), i.src + " dimensions");
  }
  for (const s of m.shortcuts) assert.ok(s.url.startsWith("/#/"), "shortcut url " + s.url);
});

test("PWA offline checker copy is byte-identical to src/checker.js", () => {
  assert.equal(read("public/checker.js"), read("src/checker.js"));
});

test("PWA service worker: versioned shell cache, API network-first, POST untouched", () => {
  const sw = read("public/sw.js");
  assert.match(sw, /exportdoc-v0\.3\.0/);
  for (const a of ["/offline.html", "/manifest.webmanifest", "/checker.js", "/icons/icon-192.png"])
    assert.ok(sw.includes(a), "shell cache missing " + a);
  assert.match(sw, /startsWith\("\/api\/"\)/);           // API branch
  assert.match(sw, /method !== "GET"/);                  // never cache POST checks
  assert.match(sw, /caches\.delete/);                    // old caches cleaned on activate
  assert.ok(read("public/offline.html").includes("offline"));
});

test("PWA over HTTP: manifest/sw/icons/checker served, health reports pwa+version", async () => {
  const srv = createApp(); await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const health = await (await fetch(base + "/api/health")).json();
    assert.equal(health.version, "0.3.0"); assert.equal(health.version, VERSION);
    assert.equal(health.pwa, true); assert.equal(health.mode, "shadow-only");
    const man = await fetch(base + "/manifest.webmanifest");
    assert.match(man.headers.get("content-type"), /manifest\+json/);
    assert.equal((await man.json()).short_name, "ExportDoc");
    const sw = await fetch(base + "/sw.js");
    assert.match(sw.headers.get("content-type"), /javascript/);
    assert.equal(sw.headers.get("service-worker-allowed"), "/");
    assert.match(sw.headers.get("cache-control"), /no-cache/);
    for (const p of ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png", "/offline.html", "/checker.js"]) {
      const r = await fetch(base + p); assert.equal(r.status, 200, p); await r.arrayBuffer();
    }
    assert.match((await fetch(base + "/icons/icon-192.png")).headers.get("content-type"), /image\/png/);
    const html = await (await fetch(base + "/")).text();
    for (const marker of ['rel="manifest"', "apple-touch-icon", "theme-color", "Install app",
      "Add to Home Screen", "beforeinstallprompt", "serviceWorker", "offline",
      "🏠 Home", "New check", "History", "Templates", "Help / Guide",
      "not a customs authority", "any country", "Save as template", "Share report"])
      assert.ok(html.includes(marker), "missing app-shell marker: " + marker);
  } finally { srv.close(); }
});
