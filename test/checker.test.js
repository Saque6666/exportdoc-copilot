import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { checkDocuments, normalizeText, normalizeHsCode, isValidHsCode } from "../src/checker.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const load = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const invoice = () => load("samples/invoice.json");
const packing = () => load("samples/packing-list.json");
const bl = () => load("samples/bill-of-lading.json");
const fields = (r, sev) => r.issues.filter((i) => !sev || i.severity === sev).map((i) => i.field);

test("matching synthetic Ambur leather set passes with score 100", () => {
  const r = checkDocuments(invoice(), packing(), bl());
  assert.equal(r.ok, true, JSON.stringify(r.issues, null, 2));
  assert.equal(r.summary.errors, 0);
  assert.equal(r.score, 100);
});

test("normalization: punctuation / legal suffixes / HS dots are not mismatches", () => {
  assert.equal(normalizeText("Ambur Leather Exports Pvt. Ltd."), normalizeText("AMBUR leather exports private limited"));
  assert.equal(normalizeText("Rotterdam Footwear B.V."), normalizeText("Rotterdam Footwear BV"));
  assert.equal(normalizeHsCode("6403.99"), "640399");
  assert.equal(isValidHsCode("6403.99"), true);
  assert.equal(isValidHsCode("640"), false);
});

test("consignee mismatch across invoice vs BL is an error", () => {
  const b = bl(); b.consignee.name = "Amsterdam Footwear BV (SYNTHETIC)";
  const r = checkDocuments(invoice(), packing(), b);
  assert.equal(r.ok, false);
  assert.ok(fields(r, "error").includes("consignee.name"));
});

test("HS code: different heading is an error, digit-length only is a warning", () => {
  const b = bl(); b.hsCode = "4202.21";
  assert.ok(fields(checkDocuments(invoice(), packing(), b), "error").includes("hsCode"));

  const p = packing(); p.hsCode = "6403"; // prefix of 640399
  const r = checkDocuments(invoice(), p, bl());
  assert.equal(r.ok, true);
  assert.ok(fields(r, "warning").includes("hsCode"));
});

test("quantity / carton mismatch is an error", () => {
  const p = packing(); p.totalCartons = 98; p.totalQuantity = 1176;
  const r = checkDocuments(invoice(), p, bl());
  assert.ok(fields(r, "error").includes("totalCartons"));
  assert.ok(fields(r, "error").includes("totalQuantity"));
});

test("value: line-item arithmetic and cross-document declared value", () => {
  const inv = invoice(); inv.totalValue = 23000; // lines sum to 22200
  assert.ok(fields(checkDocuments(inv, packing(), bl()), "error").includes("totalValue"));

  const inv2 = invoice(); inv2.items[0].totalPrice = 13000;
  assert.ok(fields(checkDocuments(inv2, packing(), bl()), "error").includes("items.totalPrice"));

  const b = bl(); b.totalValue = 23500; b.currency = "USD";
  assert.ok(fields(checkDocuments(invoice(), packing(), b), "error").includes("totalValue"));

  const b2 = bl(); b2.totalValue = 22200; b2.currency = "EUR";
  assert.ok(fields(checkDocuments(invoice(), packing(), b2), "error").includes("currency"));
});

test("weights: tolerance passes, real spread and gross<net fail", () => {
  const b = bl(); b.grossWeightKg = 1084; // within max(0.5kg, 1% of 1084)
  assert.equal(checkDocuments(invoice(), packing(), b).ok, true);

  const b2 = bl(); b2.grossWeightKg = 1120;
  assert.ok(fields(checkDocuments(invoice(), packing(), b2), "error").includes("grossWeightKg"));

  const p = packing(); p.grossWeightKg = 900; p.netWeightKg = 960;
  assert.ok(fields(checkDocuments(invoice(), p, bl()), "error").includes("grossWeightKg"));
});

test("packing list line items must sum to its stated totals", () => {
  const p = packing(); p.totalCartons = 99; // lines sum to 100
  const r = checkDocuments(invoice(), p, bl());
  assert.ok(fields(r, "error").includes("packingList.totalCartons"));
});

test("missing fields are errors, not crashes", () => {
  const r = checkDocuments({}, {}, {});
  assert.equal(r.ok, false);
  assert.ok(r.summary.errors >= 5);
  assert.ok(fields(r, "error").includes("consignee.name"));
  assert.ok(fields(r, "error").includes("hsCode"));
  assert.ok(fields(r, "error").includes("totalValue"));
});

test("deliberately mismatched sample set fails with the expected fields", () => {
  const r = checkDocuments(invoice(), load("samples/packing-list.mismatch.json"), load("samples/bill-of-lading.mismatch.json"));
  assert.equal(r.ok, false);
  for (const f of ["consignee.name", "hsCode", "totalCartons", "totalQuantity", "grossWeightKg", "totalValue"]) {
    assert.ok(fields(r, "error").includes(f), `expected error on ${f}, got ${fields(r, "error")}`);
  }
  assert.ok(r.score < 100);
});

test("CLI: exit 0 on matching samples, exit 1 + JSON on mismatched samples", () => {
  const okOut = execFileSync("node", ["cli.js", "samples/invoice.json", "samples/packing-list.json", "samples/bill-of-lading.json"],
    { cwd: root, encoding: "utf8" });
  assert.match(okOut, /PASS/);

  let err;
  try {
    execFileSync("node", ["cli.js", "samples/invoice.json", "samples/packing-list.mismatch.json",
      "samples/bill-of-lading.mismatch.json", "--json"], { cwd: root, encoding: "utf8" });
  } catch (e) { err = e; }
  assert.ok(err, "CLI should exit non-zero on mismatches");
  assert.equal(err.status, 1);
  const parsed = JSON.parse(err.stdout);
  assert.equal(parsed.ok, false);
  assert.ok(parsed.summary.errors > 0);
});
