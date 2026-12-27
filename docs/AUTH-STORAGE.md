# ExportDoc Copilot — accounts & storage (v1.2.0)

## The short version

- **Storage:** Vercel Blob **private** store `exportdoc-copilot-data`
  (`store_kqWCEievn6b7eFfj`, region `iad1`), created 2026-12-27 and connected
  to the Vercel project `exportdoc-copilot`. The server authenticates with the
  `BLOB_READ_WRITE_TOKEN` env var Vercel created automatically for the
  project (production + preview + development). No Postgres/KV was needed:
  the connector only offers Blob store creation, and a private Blob store
  holding small JSON documents is the right fit for accounts + history.
- **Auth:** email + password. Passwords are stored only as scrypt hashes
  (per-user random salt). Sessions are 256-bit random tokens in an HttpOnly,
  Secure, SameSite=Lax cookie; only the SHA-256 of a token is stored.
- **Code:** `src/blob-store.js` (raw Blob REST API, no SDK), `src/auth.js`,
  `src/api-core.js` (framework-free handlers), `api/*` (Vercel functions),
  `src/server.js` (same handlers for local dev).

## Data model (all JSON, all in the private store)

| Path | Contents |
|---|---|
| `users/by-email/<sha256(lowercase email)>.json` | `{ userId }` — email lookup index |
| `users/<userId>.json` | `{ id, email, name, createdAt, passwordHash }` |
| `sessions/<sha256(token)>.json` | `{ userId, createdAt, expiresAt }` (30 days) |
| `users/<userId>/history.json` | `{ entries: [ ...up to 50, newest first ], updatedAt }` |

History entries: `{ at, ok, score, errors, warnings, invoiceNumber, consignee, data, result }`.

## Blob REST API (what the code actually calls)

Base `https://blob.vercel-storage.com`, every request:
`Authorization: Bearer <BLOB_READ_WRITE_TOKEN>` + `x-api-version: 13` (current SDK version; the upload access level travels as the `x-vercel-blob-access` header, not `access`).

| Op | Request |
|---|---|
| List | `GET /?prefix=<path>&limit=1000` → `{ blobs: [{ pathname, url }] }` |
| Upload (overwrite) | `PUT /?pathname=<path>` with headers `access: private`, `x-content-type: application/json`, `x-add-random-suffix: 0`, `x-allow-overwrite: 1`, body = JSON |
| Download | `GET <url from list>` with the same Authorization header (private store URLs are `https://<store>.private.blob.vercel-storage.com/<path>`) |
| Delete | `POST /delete` with `{ urls: [<url>] }` |

`getJson` resolves the download URL via list-then-exact-match, so no store
hostname is ever hard-coded in the app.

## If storage is not configured

When `BLOB_READ_WRITE_TOKEN` is absent (local dev without `vercel env pull`,
or a deployment where the store was never connected), every storage operation
throws `StorageNotConfiguredError` and the API answers **503
`storage-not-configured`** with a plain message. Signup, login and history
sync are unavailable in that state; checks, PDF reading, OCR and on-device
history keep working. The app never pretends a save succeeded.

Local dev with storage: run `vercel env pull` in a linked checkout (writes
`.env.local`; never commit it), then `npm start`.

## Rotating / revoking

- **Token:** rotate `BLOB_READ_WRITE_TOKEN` in the Vercel dashboard
  (Storage → store → settings) or via the Vercel API; the project env var
  updates with it. Old sessions keep working (they are store records, not
  tokens); to force everyone out, delete the `sessions/` objects.
- **One user:** `DELETE /api/auth/account` (signed in) deletes the account,
  its history and its email index; sessions expire within 30 days at most.
- **Whole store:** deleting the Blob store in the Vercel dashboard deletes
  all accounts and synced history. There is no backup — export history from
  the History page first.

## What is NOT stored, by design

- Uploaded PDFs/photos are never stored (PDF text is extracted and discarded;
  photos never leave the browser).
- Check computations are not stored unless a signed-in user saves them to
  synced history.
- No analytics, no advertising trackers, no third-party cookies.
