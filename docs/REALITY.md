# ExportDoc Copilot — what is REAL in v1.2.0 (and what is not)

Live: https://exportdoc-copilot.vercel.app · v1.2.0 · Tests: 45/45 (`npm test`)

This file is the honest ledger. Anything not listed as real here is not real.

## REAL now

| Area | What is real | How it works |
|---|---|---|
| PDF reading | Real text extraction from real PDFs | `src/extract.js` — pure-Node parser (zlib FlateDecode, literal + hex strings, UTF-16BE/LE, ToUnicode CMaps, WinAnsi). `POST /api/extract` (server) or pdf.js in the browser when offline. If a PDF is encrypted, has no text layer (scan), or cannot be decoded, the app says so and names the reason — it never invents text. |
| Photo reading | Real OCR in the browser | Tesseract.js (CDN, English) on PNG/JPG/WebP, with progress. Photos are never uploaded. If OCR finds no text, or the reader cannot load offline, the app says so. |
| Field filling | Real parsing from extracted text | `src/field-parse.js` (same code server-side and in the browser, byte-identical, test-enforced): invoice number, dates, parties, HS code, quantities, weights, value/currency, ports, Incoterm, marks. Fields the text does not state are listed as still missing — never guessed. |
| Accounts | Real email + password accounts | `POST /api/auth/signup|login|logout`, `GET /api/auth/me`, `DELETE /api/auth/account`. Passwords stored only as scrypt hashes (per-user salt, Node `crypto`). Sessions are 256-bit random tokens; only the SHA-256 of a token is stored. HttpOnly, Secure, SameSite=Lax cookie, 30-day expiry. |
| Persistent storage | Real server-side storage | Vercel Blob **private** store `exportdoc-copilot-data` (`store_kqWCEievn6b7eFfj`, region `iad1`), connected to the Vercel project; the server authenticates with the auto-created `BLOB_READ_WRITE_TOKEN` env var. Users, sessions and synced history are JSON documents in that store. No npm SDK — raw Blob REST API (`src/blob-store.js`). |
| History sync | Real cross-device sync | When signed in, checks are POSTed to `/api/history` (deduped server-side, cap 50) and the History page pulls the server copy as the source of truth, keeping the local copy as the offline mirror. Deleting one entry or clearing history deletes it server-side too. |
| LRLink feed | Real consistency endpoint | `POST /api/lrlink/consistency` — send a check result or the three documents; returns `documentConsistencyScore` (0–100), `receivableRisk` (low/medium/high), `recommendedAction` (`score-at-full-weight` / `hold-until-fixed` / `do-not-advance`). Full contract: `docs/LRLINK-CONSISTENCY-API.md`. The result page also shows the signal when online. |
| Checks | Real, unchanged | Same pure checker (`src/checker.js`): field-level mismatches, plain-English must-fix + how-to-fix, 0–100 score. Runs server-side when online, fully on-device when offline. |
| Wizard | Real, unchanged | Same 5-step wizard, same plain-English copy. Offline on-device checks remain the fallback. |

## Still NOT real / still ephemeral

| Area | Status | Why / next step |
|---|---|---|
| Templates | On-device only (localStorage). Not synced. | Sync templates to the account the same way history syncs (small follow-up). |
| Notifications | On-device only, generated from your own activity. No server push. | Push needs a push service + subscription store; not built. |
| Drafts | On-device only (sessionStorage + localStorage draft). | A draft is per-device by design; syncing drafts is a possible follow-up. |
| Uploaded files | Never stored. | PDFs are sent only to extract text; photos never leave the browser. Deliberate — not a gap. |
| Customs/carrier/bank filing | Not connected, never will be from this app alone. | ExportDoc is a pre-checker. A broker/human must review before any real submission. |
| OCR languages | English only (`eng` trained data). | Add languages if pilots need them. |
| LRLink endpoint auth | v1.0.0 has no shared-secret auth. | Internal same-empire endpoint for now. Before any third party calls it, set `LRLINK_SHARED_SECRET` on both apps (documented in the contract). |
| Password reset | Not built. | If you forget your password there is currently no reset flow — delete the account and create a new one, or ask for a reset flow to be built. |
| Email verification | Not built. | Any email address can currently create an account; no verification email is sent. |
| Local dev storage | Not configured by default. | Without `BLOB_READ_WRITE_TOKEN` (from `vercel env pull`), signup/login/history answer **503 storage-not-configured** — honestly, never a fake success. |

## What persists vs what is ephemeral (one line each)

- **Persists (server, private Blob store):** account (email, name, scrypt password hash), sessions (token hash + expiry), synced check history (up to 50 entries per account).
- **Persists (this device only):** drafts, templates, settings, notifications, local profile, offline history mirror.
- **Ephemeral:** uploaded PDFs/photos (never stored), check computations (result only, not the documents — unless saved to synced history by a signed-in user), OCR text (in-memory only).

## Verification (v1.2.0)

- `npm test` — 45 tests, all passing (was 29 in v1.1.2). New: PDF extraction (real FlateDecode PDFs incl. ToUnicode/UTF-16), field parser, scrypt auth + sessions, Blob REST client (mocked fetch), LRLink mapping, api-core handlers incl. the 503 path.
- Live curl checks after deploy: `/api/health` (mode `live`, storage `blob`), all 19 routes, `POST /api/extract` with a real PDF, `POST /api/check`, `POST /api/lrlink/consistency`, and a full signup → login → history-save → history-list → logout → delete-account round-trip with a throwaway test account (deleted afterwards).
- No live-browser visual check was possible from this agent (no browser access) — that check still needs a human/Ace pass on the live site.
