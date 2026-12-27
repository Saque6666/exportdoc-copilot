# ExportDoc Copilot — multi-page installable PWA · v1.2.0 (live)

![ExportDoc Copilot logo](public/icons/logo.svg)

**Brand:** Harbour Teal (`#075E63` → `#0A8A7A`) + Signal Coral (`#FF6B4A`) on warm
paper — distinct from LRLink (navy/amber) and RakshaVaani. Logo mark = three stacked
documents (invoice / packing list / bill of lading) with a coral “checked” badge
(`public/icons/logo.svg`, also the favicon; PNG PWA icons generated from the same
geometry). Wordmark: **ExportDoc** *Copilot* (coral). Type: system humanist stack,
tight display headings, 16px body. Design tokens + dark theme live at the top of
`public/assets/app.css`; appearance (system/light/dark) is user-selectable in Settings.

> **LIVE — READ FIRST**
> ExportDoc Copilot v1.2.0 reads real PDFs and photos, has real accounts, and
> syncs history across devices. It is still **not** a customs filing tool,
> **not** connected to any customs, carrier, bank, or freight system, and it
> **files nothing with customs**. It is **not customs, legal, or tax advice**.
> All sample documents are **synthetic** (fictitious international exporter,
> buyer, values, and references). A qualified human / licensed customs broker
> must review real documents before any real submission. Do not use this to
> file, declare, or certify anything. What is real vs what is still missing:
> `docs/REALITY.md`.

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

npm test            # node --test — 45 tests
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
└── test/                 # checker + server/route + PWA + product + install/responsive + extract/auth/blob/lrlink tests (45 total)
```

## What is real in v1.2.0 (and what is not)

- **Real PDF reading** — `POST /api/extract` extracts text from real PDFs
  (pure-Node parser: FlateDecode, ToUnicode CMaps, UTF-16, WinAnsi). In-browser
  pdf.js fallback when offline. Encrypted or image-only PDFs are refused with
  an honest reason, never fake text. See `src/extract.js`.
- **Real accounts** — email + password (scrypt-hashed), server sessions,
  `POST /api/auth/signup|login|logout`, `GET /api/auth/me`,
  `DELETE /api/auth/account`. See `docs/AUTH-STORAGE.md`.
- **Real persistent storage + history sync** — Vercel Blob private store
  `exportdoc-copilot-data`, connected to the project; signed-in history syncs
  across devices (`/api/history`). Without the store connected, auth/history
  answer 503 honestly — never a fake success.
- **Real LRLink feed** — `POST /api/lrlink/consistency` returns a
  document-consistency score + receivable risk for LRLink. Contract:
  `docs/LRLINK-CONSISTENCY-API.md`.
- Full honest ledger: `docs/REALITY.md`.

## Known limits (by design)

- No EDI, no customs/carrier/bank integration. (The web UI needs no JSON —
  labelled forms, paste and upload; JSON is the API/CLI shape.)
- Single HS code / headline description per document set (first line item as fallback).
- No duty/tax calculation, no restricted-goods or sanctions screening, no
  certificate-of-origin / LC clause checking.
- Tolerances are helper defaults, not regulatory thresholds.
- Templates and notifications are on-device only (not synced); no password
  reset or email verification yet — see `docs/REALITY.md`.

## Web app (multi-page PWA) / Vercel — v1.2.0
Live: https://exportdoc-copilot.vercel.app · `npm start` → http://127.0.0.1:8788.
Deploy: push to GitHub `master`; Vercel auto-deploys (static `public/` + `vercel.json`
rewrites mirroring `src/server.js` `PAGES`; `api/*` are Vercel serverless
functions sharing the handlers in `src/api-core.js` with the local dev server
`src/server.js`). No build command, zero npm dependencies.

A complete **multi-page product** — every module is its own route and view file, with a
shared app header (logo/wordmark, install, 🔔 notifications bell with unread badge +
panel, avatar/profile menu), grouped sidebar (Overview / Document check / Records /
Learn / App), mobile bottom nav + drawer, and a full footer on every page (Product /
Company / Legal columns, © 2026 ExportDoc Copilot · Built by SAQUE,
pre-checker disclaimer). First-time visitors get a dismissible 3-step onboarding tour
(try the sample / start a check / skip; stored locally, replayable from Help/Profile).
Toasts, confirm/prompt dialogs (no browser popups), empty/loading/error states,
score ring, badges and switches come from one design system (`public/assets/app.css`).
Wizard state travels page-to-page in `sessionStorage` (plus a durable local draft);
templates/settings/notifications persist in browser local storage; history persists
locally and syncs to your account when signed in. Notifications are generated
on-device from your own checks/templates — no server push. International only: any
country, currency, port and Incoterm; samples are synthetic (Singapore → Rotterdam).
The pre-checker disclaimer ("not a customs authority") is on every page. Accounts
are real (email + password, scrypt-hashed server-side); drafts, templates and
notifications stay on-device — see `docs/REALITY.md`.

### Route map (19 routes)

| Route | Page |
|---|---|
| `/` | Home — plain-English explainer, worked mismatch example, module directory |
| `/dashboard` | Dashboard — stats, draft in progress, recent checks, quick actions |
| `/check` | New check, step 1 — sample / blank / draft / template / paste-upload set |
| `/check/invoice` · `/check/packing-list` · `/check/bill-of-lading` | Steps 2–4 — labelled document forms (no JSON required), paste/upload, line items |
| `/check/result` | Step 5 — score ring, must-fix/how-to-fix, download/copy/share/print, save-as-template, LRLink receivable-consistency signal |
| `/history` | History — search, pass/must-fix filter, reopen/delete (confirm), export, clear; synced to your account when signed in |
| `/templates` | Templates & samples — one-click samples, product starters, your templates |
| `/guide` | Guide & glossary — how the documents work, what we check, FAQ |
| `/help` | Help — getting started, FAQ, glossary, install, troubleshooting, tour replay |
| `/about` | About — why it exists, who builds it, honest limits |
| `/contact` | Contact — GitHub issues + copy-a-message composer (no form server) |
| `/profile` | Profile — account (sign up / sign in / sign out / delete), local profile, your stats, tour |
| `/notifications` | Notifications — on-device results/reminders, mark-read/clear, empty state |
| `/settings` | Settings — defaults, weight tolerance, appearance, notification preferences, profile, data export/delete |
| `/privacy` | Privacy policy — on-device data, what leaves the device, export/delete |
| `/terms` | Terms of use — pre-checker disclaimer, PDF/photo reading, real accounts, responsible use |
| `/offline` | Offline — what works without internet |

Installable PWA (no app store, no account): `public/manifest.webmanifest`
(standalone + `display_override`, SVG + 192/512/maskable icons, narrow/wide
screenshots, `start_url` `/dashboard`, shortcuts to New check / Dashboard /
History / Notifications), `public/sw.js` service worker (versioned precache of
**every page route** + shared/per-page assets + logo, stale-while-revalidate,
network-first API GETs with only successful `/api/samples` cached —
`/api/health`/errors never cached — POST checks never intercepted, old caches
purged, `/offline` navigation fallback). **Custom install popup**: captures
`beforeinstallprompt`, appears only after engagement (a check/sample) or ~30s,
Install triggers the native prompt (`userChoice`/`appinstalled` handled),
dismissal sets a 14-day localStorage cooldown, iOS Safari gets Share → Add to
Home Screen steps, and nothing shows when already installed/standalone.
Cross-device verification (360/390/768/820/1280/1440px, headless Chromium +
interactive flows) is documented in `docs/DEVICE-VERIFICATION.md`. Offline,
checks run on-device via the same pure checker served at `/checker.js`
(byte-identical copy of `src/checker.js`, test-enforced).

API: `/api/health` (`{name:"ExportDoc Copilot", version:"1.2.0", pwa:true,
multipage:true, routes:[…19 routes], mode:"live", storage:"blob"|"not-configured",
auth:"real"}`), `/api/samples`, `POST /api/check`, `POST /api/extract`
(PDF text extraction + field parsing), `POST /api/lrlink/consistency`
(LRLink receivable signal; `GET` returns the contract), `/api/auth/me`,
`POST /api/auth/signup|login|logout`, `DELETE /api/auth/account`,
`/api/history` (GET/POST/DELETE, signed-in only), plus static
`/manifest.webmanifest`, `/sw.js`, `/checker.js`, `/field-parse.js`,
`/assets/*`, `/icons/*` (incl. `/icons/logo.svg`).

## Honest limitations / gaps

- **Pre-checker, not a customs authority**: files nothing with customs, not
  customs/legal/tax advice; human/broker review required for real shipments.
- **Templates and notifications are on-device only** (not synced); no password
  reset or email verification yet; LRLink endpoint has no shared-secret auth in
  v1.0.0 (internal same-empire use only) — see `docs/REALITY.md`.
- **No contact-form server** — contact is GitHub issues / copy-a-message.
- Single HS code/headline description per set; no duty/tax, sanctions screening,
  certificate-of-origin or LC checking; tolerances are helper defaults.
- Photo OCR is English-only; PDF extraction cannot read encrypted PDFs or
  image-only scans (the app says so and offers the photo-OCR path instead).
