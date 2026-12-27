// ExportDoc Copilot -> LRLink consistency feed (contract v1.0.0).
//
// LRLink scores whether a receivable is safe to advance on. A receivable is
// only as good as its paperwork: if the invoice, packing list and bill of
// lading disagree, the buyer/bank can refuse payment even when the goods
// shipped. ExportDoc therefore feeds LRLink one number per document set —
// the document-consistency score — plus a plain risk label.
//
// Contract (see docs/LRLINK-CONSISTENCY-API.md):
//   POST /api/lrlink/consistency
//   Body: { invoiceNumber?, checkResult }  OR  { invoiceNumber?, documents: { invoice, packingList, billOfLading }, options? }
//   Response: { contractVersion, invoiceNumber, documentConsistencyScore, receivableRisk,
//               errors, warnings, ok, signal, recommendedAction, issues, checkedAt }
//
// Mapping (deliberately simple and auditable):
//   score >= 90, 0 errors and 0 warnings -> low risk    (paperwork agrees; LRLink may score at full weight)
//   score >= 70                          -> medium risk (warnings only, or few errors; hold until fixed)
//   anything else                        -> high risk   (do not advance on this receivable yet)
//
// This is a consistency signal about the documents, not a credit score and
// not a guarantee of payment. LRLink must combine it with its own
// receivable data; ExportDoc never sees money, buyers' payment history, or
// bank data.

import { checkDocuments } from "./checker.js";

export const LRLINK_CONTRACT_VERSION = "1.0.0";

export function consistencySignal(result, invoiceNumber = "") {
  const score = typeof result?.score === "number" ? result.score : 0;
  const errors = result?.summary?.errors ?? 0;
  const warnings = result?.summary?.warnings ?? 0;
  const ok = result?.ok === true;
  const risk = ok && errors === 0 && warnings === 0 && score >= 90 ? "low" : score >= 70 ? "medium" : "high";
  const signal = risk === "low"
    ? "Documents agree — receivable paperwork is consistent."
    : risk === "medium"
      ? "Documents mostly agree — resolve the flagged items before advancing."
      : "Documents disagree — do not advance on this receivable until the must-fix items are resolved.";
  const recommendedAction = risk === "low"
    ? "score-at-full-weight"
    : risk === "medium" ? "hold-until-fixed" : "do-not-advance";
  return {
    contractVersion: LRLINK_CONTRACT_VERSION,
    invoiceNumber: invoiceNumber || "",
    documentConsistencyScore: score,
    receivableRisk: risk,
    errors, warnings, ok,
    signal,
    recommendedAction,
    issues: (result?.issues || []).map((i) => ({ severity: i.severity, field: i.field, message: i.message })),
    checkedAt: new Date().toISOString(),
  };
}

export function consistencyFromDocuments(documents, invoiceNumber = "", options = {}) {
  const result = checkDocuments(documents?.invoice, documents?.packingList, documents?.billOfLading, options);
  return consistencySignal(result, invoiceNumber || documents?.invoice?.invoiceNumber || "");
}

export const LRLINK_CONTRACT = {
  contractVersion: LRLINK_CONTRACT_VERSION,
  endpoint: "/api/lrlink/consistency",
  method: "POST",
  description: "Document-consistency signal for LRLink receivable scoring. ExportDoc checks the invoice, packing list and bill of lading and returns one score + risk label per document set.",
  request: {
    oneOf: [
      { invoiceNumber: "string (optional)", checkResult: "{ ok, score, summary: { errors, warnings }, issues: [...] } — a result from POST /api/check" },
      { invoiceNumber: "string (optional)", documents: "{ invoice, packingList, billOfLading } — ExportDoc runs the check itself", options: "{ weightToleranceKg, weightTolerancePct } (optional)" },
    ],
  },
  response: {
    contractVersion: "string", invoiceNumber: "string",
    documentConsistencyScore: "number 0-100 (same scale as the ExportDoc check score)",
    receivableRisk: "'low' | 'medium' | 'high'",
    errors: "number (must-fix items)", warnings: "number (please-check items)", ok: "boolean (no must-fix items)",
    signal: "string (plain-English summary)", recommendedAction: "'score-at-full-weight' | 'hold-until-fixed' | 'do-not-advance'",
    issues: "[{ severity, field, message }]", checkedAt: "ISO timestamp",
  },
  riskMapping: {
    low: "score >= 90, 0 errors, 0 warnings — paperwork agrees",
    medium: "score >= 70 — warnings or few errors; hold until fixed",
    high: "score < 70 — do not advance on this receivable yet",
  },
  notes: [
    "This is a document-consistency signal only — not a credit score and not a guarantee of payment.",
    "LRLink must combine it with its own receivable data. ExportDoc never sees money or payment history.",
    "v1.0.0 has no shared-secret auth; it is an internal same-empire endpoint. A shared secret (LRLINK_SHARED_SECRET) is the documented next step before any third party calls it.",
  ],
};
