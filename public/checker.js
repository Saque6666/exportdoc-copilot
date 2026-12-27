// ExportDoc Copilot — customs document mismatch checker.
// Zero dependencies. Pure functions: no I/O, no network, no filing.
//
// Compares a commercial invoice, packing list, and bill of lading (BL)
// as plain JSON objects and reports field-level mismatches that a human
// reviewer should resolve BEFORE any real customs / carrier submission.

export const SEVERITY = { ERROR: "error", WARNING: "warning", INFO: "info" };

const DEFAULTS = {
  weightToleranceKg: 0.5, // packing vs BL gross/net weight slack
  weightTolerancePct: 0.01, // ...or 1%, whichever is larger
  valueTolerance: 0.01, // currency units, for arithmetic checks
  descriptionSimilarityWarn: 0.35, // token overlap below this -> warning
};

/** Lowercase, strip punctuation, collapse whitespace. For name/address compare. */
export function normalizeText(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .toLowerCase()
    .replace(/[.,'’"()\-_/\\]/g, " ")
    .replace(/\b(pvt|private|ltd|limited|llp|inc|gmbh|bv|b v|s a|sa|co|company)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** HS codes compare digit-only, so "6403.99" === "640399". */
export function normalizeHsCode(value) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\D/g, "");
}

export function isValidHsCode(value) {
  const digits = normalizeHsCode(value);
  return [4, 6, 8, 10].includes(digits.length);
}

function num(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(String(value).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function tokenSimilarity(a, b) {
  const ta = new Set(normalizeText(a).split(" ").filter(Boolean));
  const tb = new Set(normalizeText(b).split(" ").filter(Boolean));
  if (!ta.size || !tb.size) return 0;
  let hit = 0;
  for (const t of ta) if (tb.has(t)) hit += 1;
  return hit / Math.max(ta.size, tb.size);
}

function issue(list, severity, field, message, values, suggestion) {
  list.push({ severity, field, message, values, suggestion });
}

/** Compare the same logical field across documents (text, normalized). */
function compareText(issues, field, entries, { severity = SEVERITY.ERROR, required = true } = {}) {
  // entries: [{ doc: "invoice", value }, ...]
  const present = entries.filter((e) => normalizeText(e.value) !== "");
  if (required) {
    for (const e of entries) {
      if (normalizeText(e.value) === "") {
        issue(issues, SEVERITY.ERROR, field, `${field} is missing on ${e.doc}.`,
          Object.fromEntries(entries.map((x) => [x.doc, x.value ?? null])),
          `Add ${field} to the ${e.doc} exactly as on the other documents.`);
      }
    }
  }
  const distinct = new Map();
  for (const e of present) {
    const key = normalizeText(e.value);
    if (!distinct.has(key)) distinct.set(key, []);
    distinct.get(key).push(e.doc);
  }
  if (distinct.size > 1) {
    issue(issues, severity, field,
      `${field} does not match across documents: ` +
        present.map((e) => `${e.doc}="${e.value}"`).join(", ") + ".",
      Object.fromEntries(entries.map((x) => [x.doc, x.value ?? null])),
      `Make ${field} identical (spelling included) on every document; banks/carriers reject near-matches.`);
  }
}

/** Compare a numeric field across documents with a tolerance. */
function compareNumber(issues, field, entries, tolerance, unit = "") {
  const present = entries.map((e) => ({ doc: e.doc, value: num(e.value) })).filter((e) => e.value !== null);
  for (const e of entries) {
    if (num(e.value) === null) {
      issue(issues, SEVERITY.ERROR, field, `${field} is missing or not a number on ${e.doc}.`,
        Object.fromEntries(entries.map((x) => [x.doc, x.value ?? null])),
        `State ${field} numerically on the ${e.doc}.`);
    }
  }
  if (present.length < 2) return;
  const values = present.map((e) => e.value);
  const spread = Math.max(...values) - Math.min(...values);
  const allowed = typeof tolerance === "function" ? tolerance(Math.max(...values)) : tolerance;
  if (spread > allowed) {
    issue(issues, SEVERITY.ERROR, field,
      `${field} mismatch: ` + present.map((e) => `${e.doc}=${e.value}${unit}`).join(", ") +
        ` (spread ${round(spread)}${unit}, tolerance ${round(allowed)}${unit}).`,
      Object.fromEntries(entries.map((x) => [x.doc, x.value ?? null])),
      `Recount/reweigh and correct the document that is wrong; do not average the figures.`);
  }
}

function round(n) { return Math.round(n * 1000) / 1000; }

function sumLineItems(doc, key) {
  if (!Array.isArray(doc?.items) || !doc.items.length) return null;
  let total = 0;
  for (const item of doc.items) {
    const v = num(item?.[key]);
    if (v === null) return null;
    total += v;
  }
  return total;
}

/**
 * Main entry point.
 * @param {object} invoice
 * @param {object} packingList
 * @param {object} billOfLading
 * @param {object} [options] tolerances, see DEFAULTS
 * @returns {{ok:boolean, score:number, summary:object, issues:Array}}
 *   ok = no errors. score = 100 minus weighted deductions (floor 0).
 */
export function checkDocuments(invoice, packingList, billOfLading, options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const issues = [];
  const inv = invoice ?? {}, pl = packingList ?? {}, bl = billOfLading ?? {};

  // --- Parties -----------------------------------------------------------
  compareText(issues, "consignee.name", [
    { doc: "invoice", value: inv.consignee?.name },
    { doc: "packingList", value: pl.consignee?.name },
    { doc: "billOfLading", value: bl.consignee?.name },
  ]);
  compareText(issues, "consignee.address", [
    { doc: "invoice", value: inv.consignee?.address },
    { doc: "billOfLading", value: bl.consignee?.address },
  ], { severity: SEVERITY.WARNING, required: false });
  compareText(issues, "consignee.country", [
    { doc: "invoice", value: inv.consignee?.country },
    { doc: "billOfLading", value: bl.consignee?.country },
  ]);
  compareText(issues, "exporter.name", [
    { doc: "invoice", value: inv.exporter?.name },
    { doc: "packingList", value: pl.exporter?.name },
    { doc: "billOfLading", value: bl.shipper?.name },
  ]);
  compareText(issues, "notifyParty.name", [
    { doc: "invoice", value: inv.notifyParty?.name },
    { doc: "billOfLading", value: bl.notifyParty?.name },
  ], { severity: SEVERITY.WARNING, required: false });

  // --- References --------------------------------------------------------
  compareText(issues, "invoiceNumber", [
    { doc: "invoice", value: inv.invoiceNumber },
    { doc: "packingList", value: pl.invoiceNumber },
    { doc: "billOfLading", value: bl.invoiceNumber },
  ], { required: false });
  if (!inv.invoiceNumber) {
    issue(issues, SEVERITY.ERROR, "invoiceNumber", "Invoice has no invoiceNumber.",
      { invoice: null }, "Number the invoice; every other document should cite it.");
  }
  compareText(issues, "marksAndNumbers", [
    { doc: "packingList", value: pl.marksAndNumbers },
    { doc: "billOfLading", value: bl.marksAndNumbers },
  ], { severity: SEVERITY.WARNING, required: false });

  // --- Goods: HS code + description --------------------------------------
  const hsEntries = [
    { doc: "invoice", value: inv.hsCode ?? inv.items?.[0]?.hsCode },
    { doc: "packingList", value: pl.hsCode ?? pl.items?.[0]?.hsCode },
    { doc: "billOfLading", value: bl.hsCode ?? bl.items?.[0]?.hsCode },
  ];
  for (const e of hsEntries) {
    if (!normalizeHsCode(e.value)) {
      issue(issues, SEVERITY.ERROR, "hsCode", `HS code is missing on ${e.doc}.`,
        Object.fromEntries(hsEntries.map((x) => [x.doc, x.value ?? null])),
        "Classify the goods and state the HS code on every document.");
    } else if (!isValidHsCode(e.value)) {
      issue(issues, SEVERITY.WARNING, "hsCode",
        `HS code "${e.value}" on ${e.doc} is not 4/6/8/10 digits.`,
        { [e.doc]: e.value }, "Use a full HS heading/subheading (6+ digits for most filings).");
    }
  }
  const hsDistinct = new Set(hsEntries.map((e) => normalizeHsCode(e.value)).filter(Boolean));
  if (hsDistinct.size > 1) {
    // A 6-digit code vs its own 8-digit extension is a warning, not an error.
    const codes = [...hsDistinct].sort((a, b) => a.length - b.length);
    const prefixOnly = codes.every((c) => c.startsWith(codes[0]));
    issue(issues, prefixOnly ? SEVERITY.WARNING : SEVERITY.ERROR, "hsCode",
      `HS code mismatch: ` + hsEntries.map((e) => `${e.doc}=${e.value ?? "—"}`).join(", ") + ".",
      Object.fromEntries(hsEntries.map((x) => [x.doc, x.value ?? null])),
      prefixOnly
        ? "Same heading, different digit length — align to one full code everywhere."
        : "Different HS headings: re-classify once, then correct every document. Duty depends on this.");
  }

  const descEntries = [
    { doc: "invoice", value: inv.description ?? inv.items?.[0]?.description },
    { doc: "packingList", value: pl.description ?? pl.items?.[0]?.description },
    { doc: "billOfLading", value: bl.description ?? bl.items?.[0]?.description },
  ];
  for (let i = 0; i < descEntries.length; i++) {
    for (let j = i + 1; j < descEntries.length; j++) {
      const a = descEntries[i], b = descEntries[j];
      if (!a.value || !b.value) continue;
      const sim = tokenSimilarity(a.value, b.value);
      if (sim < opts.descriptionSimilarityWarn) {
        issue(issues, SEVERITY.WARNING, "description",
          `Goods description differs a lot between ${a.doc} ("${a.value}") and ${b.doc} ("${b.value}") — token overlap ${Math.round(sim * 100)}%.`,
          { [a.doc]: a.value, [b.doc]: b.value },
          "Use one consistent goods description; vague BL wording vs a detailed invoice invites customs queries.");
      }
    }
  }

  // --- Quantities & weights ----------------------------------------------
  compareNumber(issues, "totalCartons", [
    { doc: "invoice", value: inv.totalCartons },
    { doc: "packingList", value: pl.totalCartons },
    { doc: "billOfLading", value: bl.totalCartons ?? bl.packages },
  ], 0, " cartons");
  compareNumber(issues, "totalQuantity", [
    { doc: "invoice", value: inv.totalQuantity },
    { doc: "packingList", value: pl.totalQuantity },
  ], 0);
  compareText(issues, "quantityUnit", [
    { doc: "invoice", value: inv.quantityUnit },
    { doc: "packingList", value: pl.quantityUnit },
  ], { required: false });

  const weightTol = (max) => Math.max(opts.weightToleranceKg, max * opts.weightTolerancePct);
  compareNumber(issues, "grossWeightKg", [
    { doc: "packingList", value: pl.grossWeightKg },
    { doc: "billOfLading", value: bl.grossWeightKg },
    ...(inv.grossWeightKg !== undefined ? [{ doc: "invoice", value: inv.grossWeightKg }] : []),
  ], weightTol, " kg");
  compareNumber(issues, "netWeightKg", [
    { doc: "packingList", value: pl.netWeightKg },
    ...(inv.netWeightKg !== undefined ? [{ doc: "invoice", value: inv.netWeightKg }] : []),
  ], weightTol, " kg");
  for (const [doc, d] of [["packingList", pl], ["invoice", inv]]) {
    const net = num(d.netWeightKg), gross = num(d.grossWeightKg);
    if (net !== null && gross !== null && gross < net) {
      issue(issues, SEVERITY.ERROR, "grossWeightKg",
        `Gross weight (${gross} kg) is less than net weight (${net} kg) on ${doc}.`,
        { [doc]: { netWeightKg: net, grossWeightKg: gross } },
        "Gross must be net + packaging. Reweigh.");
    }
  }

  // Packing-list line items must add up to its own totals.
  for (const [key, totalKey, label] of [
    ["cartons", "totalCartons", "cartons"],
    ["quantity", "totalQuantity", "quantity"],
    ["grossWeightKg", "grossWeightKg", "gross weight"],
    ["netWeightKg", "netWeightKg", "net weight"],
  ]) {
    const summed = sumLineItems(pl, key);
    const stated = num(pl[totalKey]);
    if (summed !== null && stated !== null) {
      const tol = key.includes("Weight") ? weightTol(Math.max(summed, stated)) : 0;
      if (Math.abs(summed - stated) > tol) {
        issue(issues, SEVERITY.ERROR, `packingList.${totalKey}`,
          `Packing list line items sum to ${round(summed)} ${label}, but stated total is ${stated}.`,
          { packingList: { lineItemSum: round(summed), statedTotal: stated } },
          "Fix the line items or the total so the packing list adds up internally.");
      }
    }
  }

  // --- Value --------------------------------------------------------------
  compareText(issues, "currency", [
    { doc: "invoice", value: inv.currency },
  ], { required: true });
  const invTotal = num(inv.totalValue);
  if (invTotal === null || invTotal <= 0) {
    issue(issues, SEVERITY.ERROR, "totalValue",
      `Invoice totalValue is missing or not positive (${inv.totalValue ?? "—"}).`,
      { invoice: inv.totalValue ?? null }, "State a positive total value and currency on the invoice.");
  }
  // Line-item arithmetic: quantity x unit price, summed, vs stated total.
  if (Array.isArray(inv.items) && inv.items.length && invTotal !== null) {
    let computed = 0, computable = true;
    for (const item of inv.items) {
      const q = num(item?.quantity), p = num(item?.unitPrice);
      if (q === null || p === null) { computable = false; break; }
      computed += q * p;
      const lineTotal = num(item?.totalPrice);
      if (lineTotal !== null && Math.abs(lineTotal - q * p) > opts.valueTolerance) {
        issue(issues, SEVERITY.ERROR, "items.totalPrice",
          `Invoice line "${item.description ?? item.sku ?? "?"}" : ${q} x ${p} = ${round(q * p)}, but line total says ${lineTotal}.`,
          { invoice: { quantity: q, unitPrice: p, totalPrice: lineTotal } },
          "Correct the line total or the unit price.");
      }
    }
    if (computable && Math.abs(computed - invTotal) > opts.valueTolerance) {
      issue(issues, SEVERITY.ERROR, "totalValue",
        `Invoice line items sum to ${round(computed)} ${inv.currency ?? ""}, but stated totalValue is ${invTotal}.`,
        { invoice: { lineItemSum: round(computed), statedTotal: invTotal, currency: inv.currency ?? null } },
        "Reconcile: freight/insurance lines must be explicit if they explain the gap (CIF vs FOB).");
    }
  }
  // If BL / packing list declare a value, it must agree with the invoice.
  for (const [doc, d] of [["packingList", pl], ["billOfLading", bl]]) {
    const v = num(d.totalValue);
    if (v !== null && invTotal !== null && Math.abs(v - invTotal) > opts.valueTolerance) {
      issue(issues, SEVERITY.ERROR, "totalValue",
        `Declared value mismatch: invoice=${invTotal} ${inv.currency ?? ""}, ${doc}=${v} ${d.currency ?? inv.currency ?? ""}.`,
        { invoice: invTotal, [doc]: v },
        "Declared values must agree across documents, or customs may assess on the higher figure.");
    }
    if (d.currency && inv.currency && normalizeText(d.currency) !== normalizeText(inv.currency)) {
      issue(issues, SEVERITY.ERROR, "currency",
        `Currency mismatch: invoice=${inv.currency}, ${doc}=${d.currency}.`,
        { invoice: inv.currency, [doc]: d.currency }, "Use one currency across the document set.");
    }
  }

  // --- Route / origin -----------------------------------------------------
  compareText(issues, "countryOfOrigin", [
    { doc: "invoice", value: inv.countryOfOrigin },
    { doc: "packingList", value: pl.countryOfOrigin },
  ], { severity: SEVERITY.WARNING, required: false });
  compareText(issues, "portOfLoading", [
    { doc: "invoice", value: inv.portOfLoading },
    { doc: "billOfLading", value: bl.portOfLoading },
  ], { severity: SEVERITY.WARNING, required: false });
  compareText(issues, "portOfDischarge", [
    { doc: "invoice", value: inv.portOfDischarge },
    { doc: "billOfLading", value: bl.portOfDischarge },
  ], { severity: SEVERITY.WARNING, required: false });
  compareText(issues, "incoterm", [
    { doc: "invoice", value: inv.incoterm },
    { doc: "billOfLading", value: bl.incoterm },
  ], { severity: SEVERITY.WARNING, required: false });

  // --- Dates ---------------------------------------------------------------
  const invDate = Date.parse(inv.invoiceDate ?? "");
  const blDate = Date.parse(bl.blDate ?? bl.issueDate ?? "");
  if (inv.invoiceDate && Number.isNaN(invDate)) {
    issue(issues, SEVERITY.WARNING, "invoiceDate", `Invoice date "${inv.invoiceDate}" is not a parseable date.`,
      { invoice: inv.invoiceDate }, "Use ISO dates (YYYY-MM-DD).");
  }
  if (Number.isFinite(invDate) && Number.isFinite(blDate) && blDate < invDate) {
    issue(issues, SEVERITY.WARNING, "blDate",
      `Bill of lading date (${bl.blDate ?? bl.issueDate}) is before invoice date (${inv.invoiceDate}).`,
      { invoice: inv.invoiceDate, billOfLading: bl.blDate ?? bl.issueDate },
      "Usually the invoice predates shipment; check for a typo in either date.");
  }

  const errors = issues.filter((i) => i.severity === SEVERITY.ERROR).length;
  const warnings = issues.filter((i) => i.severity === SEVERITY.WARNING).length;
  const score = Math.max(0, 100 - errors * 15 - warnings * 5);
  return {
    ok: errors === 0,
    score,
    summary: { errors, warnings, total: issues.length },
    issues,
  };
}

/** Human-readable report for the CLI. */
export function formatReport(result, title = "ExportDoc mismatch check (not a filing)") {
  const lines = [
    title,
    "=".repeat(title.length),
    `Result: ${result.ok ? "PASS — no errors" : "FAIL — errors found"}  |  Score: ${result.score}/100  |  Errors: ${result.summary.errors}  Warnings: ${result.summary.warnings}`,
    "",
  ];
  if (!result.issues.length) {
    lines.push("No mismatches found. A human must still review before any real submission.");
  }
  for (const i of result.issues) {
    lines.push(`[${i.severity.toUpperCase()}] ${i.field}: ${i.message}`);
    lines.push(`        Fix: ${i.suggestion}`);
  }
  lines.push("", "Pre-checker only — not customs, legal, or tax advice. A human must review before any real submission.");
  return lines.join("\n");
}
