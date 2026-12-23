import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { installPopupDecision, isIOSDevice, INSTALL_COOLDOWN_DAYS } from "../public/assets/app.js";
import { createApp, PAGES } from "../src/server.js";
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const DAY = 864e5, NOW = 1_800_000_000_000;
const base = { standalone: false, installed: false, dismissedAt: 0, dismissCount: 0,
  now: NOW, hasPrompt: true, ios: false, shownThisSession: false,
  engaged: true, delayElapsed: false };

test("install popup decision: engagement/delay, cooldown, standalone, platform", () => {
  assert.equal(installPopupDecision(base), "native");
  assert.equal(installPopupDecision({ ...base, engaged: false }), "none",
    "no popup before engagement or delay");
  assert.equal(installPopupDecision({ ...base, engaged: false, delayElapsed: true }), "native");
  assert.equal(installPopupDecision({ ...base, standalone: true }), "none");
  assert.equal(installPopupDecision({ ...base, installed: true }), "none");
  assert.equal(installPopupDecision({ ...base, shownThisSession: true }), "none");
  assert.equal(installPopupDecision({ ...base, hasPrompt: false, ios: true }), "ios");
  assert.equal(installPopupDecision({ ...base, hasPrompt: false, ios: false }), "none",
    "nothing to offer on browsers without a prompt (manual buttons remain)");
  assert.equal(installPopupDecision({ ...base, dismissedAt: NOW - DAY }), "none",
    "dismissal starts the cooldown");
  assert.equal(installPopupDecision(
    { ...base, dismissedAt: NOW - (INSTALL_COOLDOWN_DAYS + 1) * DAY }), "native",
    "popup may return after the cooldown");
  assert.equal(installPopupDecision(
    { ...base, dismissedAt: NOW - (INSTALL_COOLDOWN_DAYS + 1) * DAY, dismissCount: 3 }), "none",
    "repeat dismissals get a longer cooldown");
});

test("iOS detection: iPhone, iPadOS desktop UA, not Windows/Android", () => {
  assert.equal(isIOSDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Safari/604.1", 5, "iPhone"), true);
  assert.equal(isIOSDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", 5, "MacIntel"), true);
  assert.equal(isIOSDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", 0, "MacIntel"), false);
  assert.equal(isIOSDevice("Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/126", 5, "Linux armv8l"), false);
  assert.equal(isIOSDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126", 0, "Win32"), false);
});

test("install wiring: capture prompt, popup, userChoice, appinstalled, iOS steps", () => {
  const app = read("public/assets/app.js");
  for (const m of ["beforeinstallprompt", "e.preventDefault(); deferredPrompt = e",
    "p.prompt()", "p.userChoice", "appinstalled", "exportdoc.install",
    "Add to Home Screen", "display-mode: standalone", "navigator.standalone",
    "dialog.install-pop", "markEngaged", "INSTALL_DELAY_MS", "Not now"])
    assert.ok(app.includes(m), "app.js missing install marker: " + m);
  // engagement hooks: sample load + completed check
  assert.match(app, /markEngaged\("sample"\)/);
  assert.match(app, /markEngaged\("check"\)/);
});

test("manifest: screenshots + display_override, files exist at declared sizes", () => {
  const m = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(m.display, "standalone");
  assert.ok(m.display_override.includes("standalone"));
  assert.equal(m.prefer_related_applications, false);
  assert.ok(m.screenshots.length >= 2);
  const forms = m.screenshots.map((s) => s.form_factor);
  assert.ok(forms.includes("narrow") && forms.includes("wide"));
  for (const s of m.screenshots) {
    const f = new URL("../public" + s.src, import.meta.url);
    assert.ok(existsSync(f), "screenshot missing: " + s.src);
    const buf = readFileSync(f);
    assert.equal(buf.subarray(1, 4).toString(), "PNG", s.src);
    const [w, h] = s.sizes.split("x").map(Number);
    assert.equal(buf.readUInt32BE(16), w, s.src + " width");
    assert.equal(buf.readUInt32BE(20), h, s.src + " height");
    assert.ok(s.label, s.src + " needs a label");
  }
});

test("service worker API handling: health/errors never cached, samples cached, POST untouched", () => {
  const sw = read("public/sw.js");
  assert.match(sw, /cacheable = url\.pathname === "\/api\/samples"/);
  assert.match(sw, /cacheable && res\.ok/);
  assert.match(sw, /method !== "GET"/);
  assert.ok(!sw.includes('c.put(e.request, copy);\n          return res;'),
    "old cache-everything API branch must be gone");
});

test("responsive shell: viewport, drawer, bottom nav, table wraps, CSS guards", async () => {
  const css = read("public/assets/app.css");
  for (const m of ["[hidden]{display:none!important}", ".table-wrap{overflow-x:auto;",
    "dialog.install-pop", "@media(pointer:coarse)", "min-width:701px",
    "max-width:560px", "prefers-reduced-motion", ":focus-visible",
    "env(safe-area-inset-bottom)", "minmax(min(240px,100%)"])
    assert.ok(css.includes(m), "css missing responsive marker: " + m);
  const srv = createApp(); await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;
  try {
    for (const route of Object.keys(PAGES)) {
      const html = await (await fetch(baseUrl + route)).text();
      for (const m of ['name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"',
        'id="menuBtn"', 'class="mobilenav"', 'id="sidebar"', 'class="menu-label"'])
        assert.ok(html.includes(m), `${route} missing responsive shell marker: ${m}`);
      // every static table is wrapped for phone scrolling
      assert.equal((html.match(/<table>/g) || []).length,
        (html.match(/table-wrap"><table>/g) || []).length,
        route + " has an unwrapped table");
    }
    for (const p of ["/screenshots/phone-home.png", "/screenshots/desktop-dashboard.png"]) {
      const r = await fetch(baseUrl + p);
      assert.equal(r.status, 200, p);
      assert.match(r.headers.get("content-type"), /image\/png/);
      await r.arrayBuffer();
    }
  } finally { srv.close(); }
});
