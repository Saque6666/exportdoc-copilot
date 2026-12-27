# LRLink ↔ ExportDoc consistency API — contract v1.0.0

**Why:** LRLink scores whether a receivable is safe to advance on. A receivable is
only as good as its paperwork: if the invoice, packing list and bill of lading
disagree, the buyer or bank can refuse payment even when the goods shipped.
ExportDoc feeds LRLink one number per document set — the document-consistency
score — plus a plain risk label.

**Base URL (live):** `https://exportdoc-copilot.vercel.app`

## Get the contract

```
GET /api/lrlink/consistency
```

Returns `{ ok: true, contract: { ... } }` — the machine-readable version of this
document (endpoint, request/response shapes, risk mapping, notes).

## Get a signal

```
POST /api/lrlink/consistency
Content-Type: application/json
```

### Request — either shape

**A. From a check result** (you already ran `POST /api/check`):

```json
{
  "invoiceNumber": "INV-2026-001",
  "checkResult": {
    "ok": true,
    "score": 100,
    "summary": { "errors": 0, "warnings": 0, "total": 0 },
    "issues": []
  }
}
```

**B. From the documents** (ExportDoc runs the check itself):

```json
{
  "invoiceNumber": "INV-2026-001",
  "documents": {
    "invoice": { "...": "commercial invoice object, same shape as POST /api/check" },
    "packingList": { "...": "..." },
    "billOfLading": { "...": "..." }
  },
  "options": { "weightToleranceKg": 0.5, "weightTolerancePct": 0.01 }
}
```

`invoiceNumber` is optional; when omitted and shape B is used, it is taken from
`documents.invoice.invoiceNumber`.

### Response

```json
{
  "contractVersion": "1.0.0",
  "invoiceNumber": "INV-2026-001",
  "documentConsistencyScore": 100,
  "receivableRisk": "low",
  "errors": 0,
  "warnings": 0,
  "ok": true,
  "signal": "Documents agree — receivable paperwork is consistent.",
  "recommendedAction": "score-at-full-weight",
  "issues": [],
  "checkedAt": "2026-12-27T07:00:00.000Z"
}
```

| Field | Meaning |
|---|---|
| `documentConsistencyScore` | 0–100, same scale as the ExportDoc check score (100 − 15 per must-fix error − 5 per warning, floor 0). |
| `receivableRisk` | `low` \| `medium` \| `high`. |
| `recommendedAction` | `score-at-full-weight` \| `hold-until-fixed` \| `do-not-advance`. |
| `ok` | True when there are no must-fix items. |
| `errors` / `warnings` | Counts of must-fix / please-check items. |
| `issues` | `[{ severity, field, message }]` — the same items the ExportDoc result page shows, with how-to-fix available from the full check result. |
| `signal` | One plain-English sentence for humans/logs. |
| `checkedAt` | ISO timestamp of this evaluation. |

### Risk mapping (deliberately simple and auditable)

| Condition | Risk | LRLink should |
|---|---|---|
| score ≥ 90, 0 errors, 0 warnings | `low` | Score at full weight. |
| score ≥ 70 | `medium` | Hold until the flagged items are fixed. |
| score < 70 | `high` | Do not advance on this receivable yet. |

### Errors

- `400` — body had neither `checkResult` nor `documents`.
- `400` (shape B) — the documents object is malformed (the checker itself never throws for missing fields; it reports them as issues).

## What this is NOT

- **Not a credit score** and **not a guarantee of payment.** It says only whether
  the three documents agree with each other. LRLink must combine it with its own
  receivable data (buyer, amounts, payment history, bank terms).
- ExportDoc never sees money, buyers' payment history, or bank data.

## Auth (v1.0.0 — read this)

This version has **no shared-secret auth**: it is an internal same-empire endpoint
(LRLink ↔ ExportDoc, both built by SAQUE). Before any third party calls it:

1. Set the same `LRLINK_SHARED_SECRET` env var on both apps.
2. LRLink sends it as `X-LRLink-Key: <secret>`; ExportDoc verifies it and
   answers `401` without it.
3. Rate-limit by caller.

That step is an Ace-only decision (it needs the secret set in Vercel on both
projects); the endpoint is built so the check can be added without changing
the request/response shapes above.

## Example (curl)

```bash
curl -s https://exportdoc-copilot.vercel.app/api/lrlink/consistency \
  -H 'content-type: application/json' \
  -d '{"invoiceNumber":"INV-2026-001","checkResult":{"ok":true,"score":100,"summary":{"errors":0,"warnings":0,"total":0},"issues":[]}}'
```

## Version history

- **1.0.0** (2026-12-27, ExportDoc v1.2.0) — first contract. Score + risk + recommended action, two request shapes, GET returns the contract.
