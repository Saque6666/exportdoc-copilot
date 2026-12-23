# ExportDoc — shadow prototype

> **SHADOW ONLY — READ FIRST**
> This is a **shadow prototype** for demonstration and design validation. It is
> **not** a customs filing tool, **not** connected to ICEGATE / any customs,
> carrier, bank, or freight system, and it **submits nothing anywhere**.
> It is **not customs, legal, or tax advice**. All sample documents are
> **synthetic** (fictitious Ambur leather exporter, buyer, values, and
> references). A qualified human / licensed customs broker must review real
> documents before any real submission. Do not use this to file, declare, or
> certify anything.

Zero-dependency Node (≥18) checker that compares the three documents that
most often disagree in an export set — **commercial invoice, packing list,
and bill of lading (BL)** — and reports field-level mismatches with a fix
suggestion for each.

## What it checks

| Area | Checks |
|---|---|
| Parties | Consignee name/address/country, exporter vs BL shipper, notify party (case/punctuation/legal-suffix tolerant: `Pvt. Ltd.` = `Private Limited`, `B.V.` = `BV`) |
| References | Invoice number cited consistently, marks & numbers |
| Goods | HS code across all three docs (`6403.99` = `640399`; different heading = error, digit-length-only = warning), description similarity |
| Quantity | Total cartons (invoice/packing/BL), total quantity + unit, packing-list line items sum to its totals |
| Weight | Gross/net kg with tolerance (max of 0.5 kg, 1%), gross ≥ net |
| Value | Currency consistency, invoice line arithmetic (`qty × unit price`, lines sum to total), declared value on BL/packing vs invoice |
| Route/dates | Country of origin, ports of loading/discharge, incoterm, BL date not before invoice date |

Output: `ok` (no errors), a 0–100 score (−15/error, −5/warning), and an
`issues[]` list of `{severity, field, message, values, suggestion}`.

## Run it

```bash
cd ~/workspace/empire/logistics/exportdoc

npm test            # node --test — 13 tests
npm run demo        # matching synthetic set  -> PASS, exit 0
npm run demo:mismatch   # deliberately broken set -> FAIL, exit 1

# Direct CLI (add --json for machine-readable output):
node cli.js samples/invoice.json samples/packing-list.json samples/bill-of-lading.json
node cli.js <invoice.json> <packing-list.json> <bill-of-lading.json> --json
# Exit codes: 0 = no errors, 1 = errors found, 2 = usage/unreadable input
```

## Use as a library

```js
import { checkDocuments, formatReport } from "./src/checker.js";

const result = checkDocuments(invoice, packingList, billOfLading, {
  weightToleranceKg: 0.5,   // optional overrides
  weightTolerancePct: 0.01,
  valueTolerance: 0.01,
});
console.log(result.ok, result.score, result.issues);
console.log(formatReport(result));
```

## Input shape (JSON)

See `samples/` for the full synthetic example — a fictitious Ambur, Tamil Nadu
leather-footwear exporter shipping 1,200 pairs of men's leather shoes
(HS `6403.99`, 100 cartons, USD 22,200 FOB Chennai → Rotterdam):

- `samples/invoice.json` — exporter, consignee, HS code, quantity, cartons,
  weights, currency, `totalValue`, `items[]` with `quantity`/`unitPrice`/`totalPrice`
- `samples/packing-list.json` — same parties/HS, cartons/quantity/weights,
  `items[]` with `cartons`/`quantity`/`netWeightKg`/`grossWeightKg`
- `samples/bill-of-lading.json` — `shipper`, consignee, HS code, cartons,
  gross weight, ports, marks & numbers
- `samples/*.mismatch.json` — deliberately broken variants for the demo/tests

Missing fields are reported as errors, not crashes, so partially-filled
documents still produce a useful report.

## Files

```
exportdoc/
├── package.json          # zero dependencies, node --test
├── cli.js                # CLI wrapper (exit 0/1/2)
├── src/checker.js        # pure checker: checkDocuments, formatReport, normalizers
├── samples/              # synthetic matching + mismatched document sets
└── test/checker.test.js  # 11 tests (node:test + assert)
```

## Known limits (by design, shadow scope)

- JSON in only — no PDF/OCR parsing, no EDI, no ICEGATE/carrier/bank integration.
- Single HS code / headline description per document set (first line item as fallback).
- No duty/tax calculation, no restricted-goods or sanctions screening, no
  certificate-of-origin / LC clause checking.
- Tolerances are demo defaults, not regulatory thresholds.

## Web UI / Vercel
`npm start` → http://127.0.0.1:8788. Guided 5-step wizard (Start → Invoice → Packing list → Bill of lading → Review & result): labelled forms (no JSON required), clean/mistake samples, per-document paste (JSON or `Label: value` lines) and .json/.txt upload, line-item rows, plain-English must-fix/please-check results with per-document values and fixes, downloadable/copyable/printable report, local dashboard + history + auto-saved draft (browser localStorage only), mobile layout, empty/error states, and an auth-ready stub (`GET /api/auth/me` → `{authenticated:false, mode:"stub"}`; sign-in dialog saves a local profile only, no password). API: `/api/health`, `/api/samples`, `POST /api/check`, `/api/auth/me`. Vercel: import this repo, framework preset Other/Node, no build command; `src/server.js` default-exports the server and `vercel.json` is `{}` (same pattern as RakshaVaani). Shadow-only disclaimer stays in UI.
