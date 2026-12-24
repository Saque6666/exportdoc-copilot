import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createApp, PAGES, VERSION } from "../src/server.js";
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
async function withServer(fn) {
  const srv = createApp(); await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  try { await fn(`http://127.0.0.1:${srv.address().port}`); } finally { srv.close(); }
}

test("product pages: privacy/terms/about/contact/profile/notifications serve honest content", async () => {
  await withServer(async (base) => {
    const expect = {
      "/privacy": ["Privacy policy", "on this device", "No tracking", "Delete all local data"],
      "/terms": ["Terms of use", "Shadow-only", "not a customs authority", "no OCR", "SAQUE"],
      "/about": ["About ExportDoc Copilot", "SAQUE", "Singapore", "Shadow-only"],
      "/contact": ["Contact", "github.com/Saque6666/exportdoc-copilot", "Copy message"],
      "/profile": ["Profile", "Local profile only", "Take the tour", "profAvatar"],
      "/notifications": ["Notifications", "Mark all read", "generated on this device"],
      "/settings": ["Appearance", "Notifications", "setNotifyChecks", "data-appearance"],
      "/help": ["Frequently asked questions", "Glossary", "Take the tour", "HS code"],
    };
    for (const [route, markers] of Object.entries(expect)) {
      const r = await fetch(base + route);
      assert.equal(r.status, 200, route);
      const html = await r.text();
      for (const m of markers) assert.ok(html.includes(m), `${route} missing: ${m}`);
      assert.ok(!/ambur|tamil nadu/i.test(html), route + " must stay international");
    }
  });
});

test("brand + shell: logo, bell, avatar menu, footer copyright/legal on every page", async () => {
  await withServer(async (base) => {
    for (const route of Object.keys(PAGES)) {
      const html = await (await fetch(base + route)).text();
      for (const m of ["/icons/logo.svg", 'id="bellBtn"', 'id="bellPanel"', 'id="authBtn"',
        'id="profilePanel"', "ExportDoc <em>Copilot</em>",
        "© 2026 ExportDoc Copilot", "SAQUE",
        'href="/privacy"', 'href="/terms"', 'href="/about"', 'href="/contact"',
        'href="/profile"', 'href="/notifications"', "not a customs authority"])
        assert.ok(html.includes(m), `${route} missing shell marker: ${m}`);
      assert.doesNotMatch(html, /Mohammed Saque N|Founded by|Founder/, route);
    }
    const logo = await fetch(base + "/icons/logo.svg");
    assert.equal(logo.status, 200);
    assert.match(logo.headers.get("content-type"), /image\/svg\+xml/);
    assert.match(await logo.text(), /ExportDoc Copilot/);
    assert.equal((await fetch(base + "/icons/favicon-16.png")).status, 200);
  });
  // Design tokens: Harbour Teal + Signal Coral, dark theme, distinct from navy/amber.
  const css = read("public/assets/app.css");
  for (const m of ["--brand:#075e63", "--accent:#ff6b4a", 'html[data-theme="dark"]',
    ".score-ring", ".toast", ".menu-panel", ".badge-dot", ".onboard-steps", "footer.site"])
    assert.ok(css.includes(m), "css missing " + m);
  const manifest = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(manifest.theme_color, "#075e63");
  assert.ok(manifest.icons.some((i) => i.src === "/icons/logo.svg"));
  assert.ok(existsSync(new URL("../public/icons/logo.svg", import.meta.url)));
});

test("onboarding, toasts, confirms, notifications + theme live in shared app code", () => {
  const app = read("public/assets/app.js");
  for (const m of ["showOnboarding", "exportdoc.onboarded", "Try the sample with mistakes",
    "export function toast", "confirmDialog", "promptDialog", "export function notify",
    "exportdoc.notifications", "applyTheme", "renderBellBadge", "score-ring"])
    assert.ok(app.includes(m), "app.js missing " + m);
  assert.ok(!/(?<![\w.])(confirm|prompt)\(/.test(app),
    "no raw browser confirm/prompt in shared app code");
  assert.equal(VERSION, "1.1.2");
});

test("live check scoring: matching sample = 100, mismatch sample fails with fixes", async () => {
  const load = (n) => JSON.parse(read("samples/" + n));
  await withServer(async (base) => {
    const post = (b) => fetch(base + "/api/check", { method: "POST",
      headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then((r) => r.json());
    const good = await post({ invoice: load("invoice.json"), packingList: load("packing-list.json"), billOfLading: load("bill-of-lading.json") });
    assert.equal(good.ok, true); assert.equal(good.score, 100);
    const bad = await post({ invoice: load("invoice.json"), packingList: load("packing-list.mismatch.json"), billOfLading: load("bill-of-lading.mismatch.json") });
    assert.equal(bad.ok, false); assert.ok(bad.score < 100);
    assert.ok(bad.issues.every((i) => i.suggestion), "every issue carries a how-to-fix");
    const health = await (await fetch(base + "/api/health")).json();
    assert.equal(health.version, "1.1.2"); assert.equal(health.mode, "shadow-only");
    for (const r of ["/privacy", "/terms", "/contact", "/profile", "/notifications", "/about"])
      assert.ok(health.routes.includes(r), "health routes missing " + r);
  });
});
