# ExportDoc Copilot — multi-page installable PWA (shadow prototype)

> **SHADOW ONLY — READ FIRST**
> This is a **shadow prototype** for demonstration and design validation. It is
> **not** a customs filing tool, **not** connected to any customs,
> carrier, bank, or freight system, and it **submits nothing anywhere**.
> It is **not customs, legal, or tax advice**. All sample documents are
> **synthetic** (fictitious international exporter, buyer, values, and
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
| Parties | Consignee name/address/country, exporter vs BL shipper, notify party (case/punctuation/legal-suffix tolerant: `Ltd.` = `Limited`, `B.V.` = `BV`) |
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

npm test            # node --test — 19 tests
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

See `samples/` for the full synthetic example — a fictitious international
leather-footwear exporter shipping 1,200 pairs of men's leather shoes
(HS `6403.99`, 100 cartons, USD 22,200 FOB Singapore → Rotterdam):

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
├── public/index.html     # home page; public/views/*.html = one view per module
├── public/assets/        # app.css + app.js (shared), pages/*.js (per-page)
├── vercel.json           # clean-URL rewrites mirroring src/server.js PAGES
└── test/                 # checker + server/route + PWA tests (19 total)
```

## Known limits (by design, shadow scope)

- No PDF/OCR parsing, no EDI, no customs/carrier/bank integration. (The web UI
  needs no JSON — labelled forms, paste and upload; JSON is the API/CLI shape.)
- Single HS code / headline description per document set (first line item as fallback).
- No duty/tax calculation, no restricted-goods or sanctions screening, no
  certificate-of-origin / LC clause checking.
- Tolerances are demo defaults, not regulatory thresholds.

## Web app (multi-page PWA) / Vercel — v0.4.0
Live: https://exportdoc-copilot.vercel.app · `npm start` → http://127.0.0.1:8788.

A complete **multi-page application** — every module is its own route and its own
view file, with a shared header/sidebar (module nav grouped Overview / Document
check / Records / Learn / App, like enterprise trade tools but in plain English
for small exporters), mobile bottom nav + drawer menu, shared
`public/assets/app.css` + `app.js`, and a per-page JS module in
`public/assets/pages/`. Wizard state travels page-to-page in `sessionStorage`
(plus a durable local draft); history/templates/settings/profile persist in
browser local storage. International only: any country, currency, port and
Incoterm; samples are synthetic. Shadow-only disclaimer ("not a customs
authority") is on every page.

### Route map

| Route | Page | View file |
|---|---|---|
| `/` | Home / landing — plain-English explainer with a worked mismatch example, module directory | `public/index.html` |
| `/dashboard` | Dashboard — stats, draft in progress, recent checks, quick actions | `public/views/dashboard.html` |
| `/check` | New check, step 1 — sample / blank / draft / template / paste-upload set | `public/views/check.html` |
| `/check/invoice` | Step 2 — commercial invoice form | `public/views/check-invoice.html` |
| `/check/packing-list` | Step 3 — packing list form | `public/views/check-packing-list.html` |
| `/check/bill-of-lading` | Step 4 — bill of lading / AWB form | `public/views/check-bill-of-lading.html` |
| `/check/result` | Step 5 — review & result: score, must-fix/how-to-fix, download/copy/share/print | `public/views/check-result.html` |
| `/history` | History — search, pass/must-fix filter, reopen/delete, export, clear | `public/views/history.html` |
| `/templates` | Templates & samples — one-click samples, product starters, your templates | `public/views/templates.html` |
| `/guide` | Guide & glossary — how the documents work, what we check, FAQ | `public/views/guide.html` |
| `/settings` | Settings — default currency/Incoterm/unit, weight tolerance, profile, your data | `public/views/settings.html` |
| `/help` | Help — getting started, install, troubleshooting, accessibility | `public/views/help.html` |
| `/offline` | Offline — what works without internet | `public/views/offline.html` |

Document pages: labelled forms (no JSON required), per-document paste of
`Label: value` lines or JSON, .json/.txt upload, line items, copy-shared-details,
currency/Incoterm/unit suggestions, progress bar + back/next across the step
routes. Result page: plain-English must-fix/please-check items with per-document
values and how-to-fix, score, download/copy/share/print report + JSON export,
save-as-template. Legacy `#/new`-style hash links and `/new`, `/home` redirect to
the clean routes; unknown pages get a friendly 404 page.

Installable PWA (no app store, no account): `public/manifest.webmanifest`
(standalone, 192/512/maskable icons, `start_url` `/dashboard`, shortcuts to
New check / Dashboard / History / Guide), `public/sw.js` service worker
(versioned precache of **every page route** + shared/per-page assets,
stale-while-revalidate, network-first `/api/*` GETs with cache fallback, POST
checks never cached, old caches purged, `/offline` navigation fallback),
install prompt (`beforeinstallprompt`) plus iOS Safari "Share → Add to Home
Screen" instructions, standalone detection, online/offline banner. Offline,
checks run on-device via the same pure checker served at `/checker.js`
(byte-identical copy of `src/checker.js`, test-enforced).

API: `/api/health` (`{version:"0.4.0", pwa:true, multipage:true, routes:[…],
mode:"shadow-only"}`), `/api/samples`, `POST /api/check`, `/api/auth/me`
(stub: `{authenticated:false, mode:"stub"}`; sign-in saves a local profile
only, no password), plus static `/manifest.webmanifest`, `/sw.js`,
`/checker.js`, `/assets/*`, `/icons/*`. Server clean-URL routing lives in
`src/server.js` (`PAGES` map); `vercel.json` rewrites mirror it for Vercel
static hosting (import repo, framework preset Other/Node, no build command;
`src/server.js` default-exports the server).
