import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createApp, PAGES, VERSION } from "../src/server.js";

const EXPECTED_ROUTES = ["/", "/dashboard", "/check", "/check/invoice", "/check/packing-list",
  "/check/bill-of-lading", "/check/result", "/history", "/templates", "/guide", "/help",
  "/about", "/contact", "/profile", "/notifications", "/settings", "/privacy", "/terms", "/offline"];
async function withServer(fn) {
  const srv = createApp(); await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  try { await fn(`http://127.0.0.1:${srv.address().port}`); } finally { srv.close(); }
}
const load = (n) => JSON.parse(readFileSync(new URL("../samples/" + n, import.meta.url), "utf8"));

test("multi-page: every route serves 200 with a distinct title and shared shell", async () => {
  assert.deepEqual(Object.keys(PAGES).sort(), [...EXPECTED_ROUTES].sort());
  await withServer(async (base) => {
    const titles = new Set();
    for (const route of EXPECTED_ROUTES) {
      const r = await fetch(base + route);
      assert.equal(r.status, 200, route);
      assert.match(r.headers.get("content-type"), /text\/html/, route);
      const html = await r.text();
      const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
      assert.ok(title && title.includes("ExportDoc Copilot"), route + " title");
      assert.ok(!titles.has(title), "duplicate title for " + route + ": " + title);
      titles.add(title);
      // Shared module nav + disclaimer + per-page JS module on every page.
      for (const marker of ['href="/dashboard"', 'href="/check"', 'href="/history"', 'href="/templates"',
        'href="/guide"', 'href="/settings"', 'href="/help"', "not a customs authority",
        "/assets/app.css", "/assets/pages/", 'rel="manifest"'])
        assert.ok(html.includes(marker), route + " missing " + marker);
      assert.ok(!/ambur|tamil nadu/i.test(html), route + " must not contain local copy");
    }
    assert.equal(titles.size, EXPECTED_ROUTES.length);
    // Trailing slash + legacy aliases resolve to the clean routes.
    assert.equal((await fetch(base + "/dashboard/")).status, 200);
    const alias = await fetch(base + "/new", { redirect: "manual" });
    assert.equal(alias.status, 302); assert.equal(alias.headers.get("location"), "/check");
    // Unknown page -> friendly 404 page; unknown API -> JSON 404.
    const nf = await fetch(base + "/no-such-page");
    assert.equal(nf.status, 404); assert.match(await nf.text(), /Page not found/);
    assert.equal((await fetch(base + "/api/nope")).status, 404);
  });
});

test("multi-page: view files, shared assets and vercel rewrites line up", () => {
  const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
  for (const [route, file] of Object.entries(PAGES))
    assert.ok(existsSync(new URL("../public/" + file, import.meta.url)), route + " -> public/" + file);
  const rewrites = Object.fromEntries(JSON.parse(read("vercel.json")).rewrites.map((r) => [r.source, r.destination]));
  for (const [route, file] of Object.entries(PAGES)) {
    if (route === "/") continue;
    assert.equal(rewrites[route], "/" + file, "vercel rewrite for " + route);
  }
  // Wizard state is sessionStorage-based; no JSON required from the user.
  const app = read("public/assets/app.js");
  assert.match(app, /sessionStorage/); assert.match(app, /exportdoc\.wizard/);
  for (const m of ["home", "dashboard", "check", "invoice", "packing-list", "bill-of-lading",
    "result", "history", "templates", "guide", "settings", "help", "offline",
    "privacy", "terms", "about", "contact", "profile", "notifications"])
    assert.ok(existsSync(new URL(`../public/assets/pages/${m}.js`, import.meta.url)), "page module " + m);
});

test("HTTP: health, samples, check mismatch + matching", async () => {
  await withServer(async (base) => {
    const health = await (await fetch(base + "/api/health")).json();
    assert.equal(health.ok, true); assert.equal(health.version, VERSION);
    assert.equal(health.multipage, true); assert.equal(health.mode, "live");
    assert.equal(health.auth, "real"); assert.ok(["blob", "not-configured"].includes(health.storage));
    assert.deepEqual(health.routes.sort(), [...EXPECTED_ROUTES].sort());
    const samples = await (await fetch(base + "/api/samples")).json();
    assert.ok(samples.matching.invoice && samples.mismatch.billOfLading);
    const post = (b) => fetch(base + "/api/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then((r) => r.json());
    const bad = await post({ invoice: load("invoice.json"), packingList: load("packing-list.mismatch.json"), billOfLading: load("bill-of-lading.mismatch.json") });
    assert.equal(bad.ok, false); assert.ok(bad.summary.errors > 0);
    const good = await post({ invoice: load("invoice.json"), packingList: load("packing-list.json"), billOfLading: load("bill-of-lading.json") });
    assert.equal(good.ok, true, JSON.stringify(good.issues)); assert.equal(good.score, 100);
  });
});

test("HTTP: extract PDF, LRLink consistency, history auth, signup storage state", async () => {
  const { deflateSync } = await import("node:zlib");
  await withServer(async (base) => {
    // Real PDF upload -> extracted fields.
    const stream = deflateSync(Buffer.from("BT /F1 12 Tf 72 720 Td (Invoice number: INV-2026-001) Tj ET\nBT /F1 11 Tf 72 700 Td (HS code: 6403.99) Tj ET", "latin1"));
    const pdf = Buffer.concat([
      Buffer.from(`%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj\n4 0 obj << /Length ${stream.length} /Filter /FlateDecode >> stream\n`, "latin1"),
      stream, Buffer.from("\nendstream endobj\n", "latin1"),
    ]);
    const ex = await fetch(base + "/api/extract", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ fileName: "invoice.pdf", mimeType: "application/pdf", dataBase64: pdf.toString("base64"), doc: "invoice" }) }).then((r) => r.json());
    assert.equal(ex.ok, true, JSON.stringify(ex));
    assert.equal(ex.fields.invoiceNumber, "INV-2026-001");
    assert.equal(ex.fields.hsCode, "6403.99");
    // Image upload is honestly refused server-side (browser OCR instead).
    const img = await fetch(base + "/api/extract", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ fileName: "scan.png", mimeType: "image/png", dataBase64: Buffer.from("x").toString("base64"), doc: "invoice" }) }).then((r) => r.json());
    assert.equal(img.ok, false); assert.equal(img.reason, "image-needs-browser-ocr");
    // LRLink: contract on GET, signal on POST (both shapes).
    const contract = await (await fetch(base + "/api/lrlink/consistency")).json();
    assert.equal(contract.contract.endpoint, "/api/lrlink/consistency");
    const sig = await fetch(base + "/api/lrlink/consistency", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ invoiceNumber: "INV-1", documents: { invoice: load("invoice.json"), packingList: load("packing-list.json"), billOfLading: load("bill-of-lading.json") } }) }).then((r) => r.json());
    assert.equal(sig.documentConsistencyScore, 100); assert.equal(sig.receivableRisk, "low");
    const sigBad = await fetch(base + "/api/lrlink/consistency", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ checkResult: { ok: false, score: 40, summary: { errors: 4, warnings: 0 }, issues: [] } }) }).then((r) => r.json());
    assert.equal(sigBad.receivableRisk, "high"); assert.equal(sigBad.recommendedAction, "do-not-advance");
    // History needs a session; without one it is 401, not a fake empty list.
    assert.equal((await fetch(base + "/api/history")).status, 401);
    // Local dev has no Blob token, so signup must answer 503 honestly.
    const su = await fetch(base + "/api/auth/signup", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "a@b.com", name: "A", password: "long-enough-1" }) });
    assert.equal(su.status, 503);
    assert.match((await su.json()).error, /not configured/i);
    // New client assets are served.
    assert.equal((await fetch(base + "/assets/doc-reader.js")).status, 200);
    assert.equal((await fetch(base + "/assets/field-parse.js")).status, 200);
    assert.equal((await fetch(base + "/field-parse.js")).status, 200);
  });
});

test("UX: wizard-shaped payload passes, real auth endpoint, bad JSON is 400", async () => {
  await withServer(async (base) => {
    const auth = await (await fetch(base + "/api/auth/me")).json();
    assert.equal(auth.authenticated, false); assert.equal(auth.mode, "real");
    const doc = (extra) => ({ invoiceNumber: "INV-1", description: "Men's leather shoes", hsCode: "6403.99",
      consignee: { name: "Rotterdam Footwear BV", country: "Netherlands" }, totalCartons: 100, ...extra });
    const r = await (await fetch(base + "/api/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
      invoice: doc({ exporter: { name: "Northgate Trading Ltd." }, totalQuantity: 1200, quantityUnit: "pairs", netWeightKg: 960, grossWeightKg: 1080, currency: "USD", totalValue: 22200 }),
      packingList: doc({ exporter: { name: "Northgate Trading Limited" }, totalQuantity: 1200, quantityUnit: "pairs", netWeightKg: 960, grossWeightKg: 1080 }),
      billOfLading: doc({ shipper: { name: "Northgate Trading Ltd" }, grossWeightKg: 1080 }) }) })).json();
    assert.equal(r.ok, true, JSON.stringify(r.issues)); assert.equal(r.score, 100);
    const bad = await fetch(base + "/api/check", { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
    assert.equal(bad.status, 400);
    // Plain-English result copy lives in the shared app code.
    const app = await (await fetch(base + "/assets/app.js")).text();
    for (const m of ["Must fix", "How to fix", "Download report", "Share report", "Save as template"])
      assert.ok(app.includes(m), "missing result marker: " + m);
  });
});
