import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { consistencySignal, consistencyFromDocuments, LRLINK_CONTRACT, LRLINK_CONTRACT_VERSION } from "../src/lrlink.js";
import {
  handleHealth, handleCheck, handleExtract, handleConsistency,
  handleAuthMe, handleSignup, handleLogin, handleLogout, handleDeleteAccount,
  handleHistoryGet, handleHistoryPost, handleHistoryDelete, ROUTES_LIST,
} from "../src/api-core.js";
import { createMemoryStore, createBlobStore } from "../src/blob-store.js";

const load = (n) => JSON.parse(readFileSync(new URL("../samples/" + n, import.meta.url), "utf8"));
const goodResult = { ok: true, score: 100, summary: { errors: 0, warnings: 0, total: 0 }, issues: [] };
const badResult = { ok: false, score: 55, summary: { errors: 3, warnings: 0, total: 3 }, issues: [{ severity: "error", field: "hsCode", message: "HS code mismatch" }] };
const warnResult = { ok: true, score: 90, summary: { errors: 0, warnings: 2, total: 2 }, issues: [{ severity: "warning", field: "description", message: "differs a lot" }] };

test("LRLink consistency: score mapping low/medium/high + contract shape", () => {
  const low = consistencySignal(goodResult, "INV-1");
  assert.equal(low.contractVersion, LRLINK_CONTRACT_VERSION);
  assert.equal(low.documentConsistencyScore, 100);
  assert.equal(low.receivableRisk, "low");
  assert.equal(low.recommendedAction, "score-at-full-weight");
  assert.equal(low.invoiceNumber, "INV-1");
  assert.equal(low.ok, true);
  const med = consistencySignal(warnResult, "INV-2");
  assert.equal(med.receivableRisk, "medium");
  assert.equal(med.recommendedAction, "hold-until-fixed");
  const high = consistencySignal(badResult, "INV-3");
  assert.equal(high.receivableRisk, "high");
  assert.equal(high.recommendedAction, "do-not-advance");
  assert.equal(high.errors, 3);
  assert.match(high.signal, /do not advance/i);
  // From documents directly (ExportDoc runs the check itself).
  const fromDocs = consistencyFromDocuments({ invoice: load("invoice.json"), packingList: load("packing-list.json"), billOfLading: load("bill-of-lading.json") });
  assert.equal(fromDocs.documentConsistencyScore, 100);
  assert.equal(fromDocs.receivableRisk, "low");
  const fromBad = consistencyFromDocuments({ invoice: load("invoice.json"), packingList: load("packing-list.mismatch.json"), billOfLading: load("bill-of-lading.mismatch.json") });
  assert.equal(fromBad.receivableRisk, "high");
  assert.equal(fromBad.ok, false);
  // The published contract documents the endpoint honestly.
  assert.equal(LRLINK_CONTRACT.endpoint, "/api/lrlink/consistency");
  assert.match(JSON.stringify(LRLINK_CONTRACT.notes), /not a credit score/);
  assert.match(JSON.stringify(LRLINK_CONTRACT.notes), /shared secret/);
});

test("api-core: health reports live mode, real auth, storage state", async () => {
  const mem = createMemoryStore();
  const h = await handleHealth(mem, ROUTES_LIST);
  assert.equal(h.status, 200);
  assert.equal(h.json.mode, "live");
  assert.equal(h.json.auth, "real");
  assert.equal(h.json.storage, "blob");
  assert.ok(h.json.features.includes("pdf-text-extraction"));
  assert.ok(h.json.features.includes("accounts"));
  const unconfigured = createBlobStore({ token: "" });
  const h2 = await handleHealth(unconfigured, ROUTES_LIST);
  assert.equal(h2.json.storage, "not-configured");
  assert.match(h2.json.storageDetail, /not configured/i);
});

test("api-core: full account + synced history flow on a memory store", async () => {
  const store = createMemoryStore();
  const req = (cookie) => ({ headers: { cookie: cookie || "" } });
  // Not signed in: me says so, history is 401.
  assert.equal((await handleAuthMe(store, req())).json.authenticated, false);
  assert.equal((await handleHistoryGet(store, req())).status, 401);
  // Signup -> cookie -> me -> history save/list/delete.
  const su = await handleSignup(store, { email: "ace@example.com", name: "Ace", password: "s3cret-password" });
  assert.equal(su.status, 201);
  assert.ok(su.setCookie.includes("exportdoc_session="));
  assert.ok(su.setCookie.includes("HttpOnly"));
  const cookie = su.setCookie.split(";")[0];
  const me = await handleAuthMe(store, req(cookie));
  assert.equal(me.json.authenticated, true);
  assert.equal(me.json.user.email, "ace@example.com");
  const entry = { at: 1700000000000, ok: true, score: 100, errors: 0, warnings: 0, invoiceNumber: "INV-1", consignee: "Rotterdam Footwear BV", data: { invoice: {} }, result: goodResult };
  const saved = await handleHistoryPost(store, req(cookie), { entry });
  assert.equal(saved.status, 200); assert.equal(saved.json.saved, 1);
  const again = await handleHistoryPost(store, req(cookie), { entry });
  assert.equal(again.json.total, 1, "same entry is deduped, not duplicated");
  const listed = await handleHistoryGet(store, req(cookie));
  assert.equal(listed.json.entries.length, 1);
  assert.equal(listed.json.entries[0].invoiceNumber, "INV-1");
  const bad = await handleHistoryPost(store, req(cookie), { entry: { at: "nope" } });
  assert.equal(bad.status, 400);
  const del = await handleHistoryDelete(store, req(cookie), { at: "1700000000000" });
  assert.equal(del.json.deleted, 1);
  assert.equal((await handleHistoryGet(store, req(cookie))).json.entries.length, 0);
  // Logout kills the session; delete account removes everything.
  const out = await handleLogout(store, req(cookie));
  assert.equal(out.status, 200);
  assert.equal((await handleAuthMe(store, req(cookie))).json.authenticated, false);
  const li = await handleLogin(store, { email: "ace@example.com", password: "s3cret-password" });
  assert.equal(li.status, 200);
  const cookie2 = li.setCookie.split(";")[0];
  assert.equal((await handleLogin(store, { email: "ace@example.com", password: "wrong-pass-1" })).status, 401);
  const delAcc = await handleDeleteAccount(store, req(cookie2));
  assert.equal(delAcc.status, 200);
  assert.equal((await handleAuthMe(store, req(cookie2))).json.authenticated, false);
});

test("api-core: storage not configured -> honest 503, never a fake success", async () => {
  const store = createBlobStore({ token: "" });
  const req = { headers: { cookie: "" } };
  assert.equal((await handleSignup(store, { email: "a@b.com", name: "A", password: "long-enough" })).status, 503);
  assert.equal((await handleLogin(store, { email: "a@b.com", password: "long-enough" })).status, 503);
  // No session at all -> 401 (auth is checked before storage, honestly).
  assert.equal((await handleHistoryGet(store, req)).status, 401);
  assert.match((await handleSignup(store, { email: "a@b.com", name: "A", password: "long-enough" })).json.error, /not configured/i);
});

test("api-core: extract + consistency handlers", async () => {
  const { deflateSync } = await import("node:zlib");
  const stream = deflateSync(Buffer.from("BT /F1 12 Tf 72 720 Td (Invoice number: INV-2026-001) Tj ET\nBT /F1 11 Tf 72 700 Td (HS code: 6403.99) Tj ET\nBT /F1 11 Tf 72 680 Td (Grand total: USD 22200) Tj ET", "latin1"));
  const pdf = Buffer.concat([
    Buffer.from(`%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj\n4 0 obj << /Length ${stream.length} /Filter /FlateDecode >> stream\n`, "latin1"),
    stream, Buffer.from("\nendstream endobj\n", "latin1"),
  ]);
  const ex = await handleExtract({ fileName: "invoice.pdf", mimeType: "application/pdf", dataBase64: pdf.toString("base64"), doc: "invoice" });
  assert.equal(ex.status, 200);
  assert.equal(ex.json.ok, true);
  assert.equal(ex.json.fields.invoiceNumber, "INV-2026-001");
  assert.equal(ex.json.fields.hsCode, "6403.99");
  assert.equal(ex.json.fields.totalValue, 22200);
  const img = await handleExtract({ fileName: "scan.png", mimeType: "image/png", dataBase64: Buffer.from("x").toString("base64"), doc: "invoice" });
  assert.equal(img.json.ok, false);
  assert.equal(img.json.reason, "image-needs-browser-ocr");
  assert.equal((await handleExtract({ fileName: "x.pdf", mimeType: "application/pdf", dataBase64: "", doc: "invoice" })).status, 400);
  assert.equal((await handleExtract({ fileName: "x.pdf", mimeType: "application/pdf", dataBase64: Buffer.from("x").toString("base64"), doc: "nope" })).status, 400);

  const get = await handleConsistency(null, true);
  assert.equal(get.json.contract.endpoint, "/api/lrlink/consistency");
  const post = await handleConsistency({ checkResult: badResult, invoiceNumber: "INV-9" }, false);
  assert.equal(post.json.receivableRisk, "high");
  assert.equal(post.json.invoiceNumber, "INV-9");
  const fromDocs = await handleConsistency({ documents: { invoice: load("invoice.json"), packingList: load("packing-list.json"), billOfLading: load("bill-of-lading.json") } }, false);
  assert.equal(fromDocs.json.documentConsistencyScore, 100);
  assert.equal((await handleConsistency({}, false)).status, 400);

  const check = await handleCheck({ invoice: load("invoice.json"), packingList: load("packing-list.json"), billOfLading: load("bill-of-lading.json") });
  assert.equal(check.json.ok, true);
});
