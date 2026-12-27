// ExportDoc Copilot — field parser: pull structured document fields out of
// plain text (from a PDF's text layer or from photo OCR).
//
// Pure functions, zero dependencies, no I/O. Canonical copy: the browser
// loads the byte-identical file at public/assets/field-parse.js (enforced
// by test/extract.test.js), so the server and the on-device reader parse
// exactly the same way.
//
// Honest by design: every pattern is labelled, values are cleaned but
// never invented. Fields the text does not state are simply absent from
// `fields` — the caller must show them as "still missing, type it in".

const NUM = "([\\d,]+(?:\\.\\d+)?)";

// One line's value after a label: rest of the line, or the next non-empty line.
function lineValue(lines, i, labelRe) {
  const m = lines[i].match(labelRe);
  if (!m) return null;
  const rest = (m[2] ?? m[1] ?? "").trim();
  if (rest) return clean(rest);
  for (let j = i + 1; j < Math.min(lines.length, i + 3); j++) {
    const v = lines[j].trim();
    if (v) return clean(v);
  }
  return null;
}
function clean(v) {
  // Strip trailing separators/whitespace, but keep a trailing period:
  // "Ltd." / "Inc." end in one, and the checker normalises punctuation.
  return String(v).replace(/\s+/g, " ").replace(/[;,: \t]+$/, "").trim().slice(0, 200);
}
function cleanNum(v) {
  if (v === null || v === undefined) return undefined;
  const n = Number(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : undefined;
}
function cleanDate(v) {
  if (!v) return undefined;
  const s = String(v).trim();
  const iso = s.match(/\d{4}-\d{2}-\d{2}/);
  if (iso) return iso[0];
  const dmy = s.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if (dmy) {
    const y = dmy[3].length === 2 ? "20" + dmy[3] : dmy[3];
    return `${y}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  const named = s.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{4})/i);
  if (named) {
    const months = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };
    return `${named[3]}-${months[named[2].toLowerCase().slice(0, 3)]}-${named[1].padStart(2, "0")}`;
  }
  return undefined;
}

const CURRENCIES = ["USD", "EUR", "GBP", "AED", "CNY", "JPY", "AUD", "CAD", "SGD", "CHF", "INR", "ZAR"];

/**
 * Parse one document's text into wizard form fields.
 * @param {string} text extracted text (PDF text layer or OCR)
 * @param {"invoice"|"packingList"|"billOfLading"} doc
 * @returns {{ fields: object, found: string[], text: string }}
 *   fields uses the wizard form keys (see public/assets/app.js F[doc]).
 *   found lists the keys that were actually read. Anything else is missing.
 */
export function parseFields(text, doc) {
  const raw = String(text || "");
  const lines = raw.split(/\r?\n/).map((l) => l.trim());
  const f = {};
  const set = (k, v) => { if (v !== undefined && v !== null && v !== "") f[k] = v; };

  // --- references -------------------------------------------------------
  for (let i = 0; i < lines.length; i++) {
    const v = lineValue(lines, i, /^invoice\s*(?:no\.?|number|#)\s*[:#]?\s*(.+)?$/i);
    if (v) { set("invoiceNumber", v.split(/\s{2,}|\t/)[0]); break; }
  }
  if (doc === "billOfLading") {
    for (let i = 0; i < lines.length; i++) {
      const v = lineValue(lines, i, /^(?:b\/?l\.?|bill of lading)\s*(?:no\.?|number)\s*[:#]?\s*(.+)?$/i);
      if (v) { set("blNumber", v.split(/\s{2,}|\t/)[0]); break; }
    }
  }
  for (let i = 0; i < lines.length; i++) {
    const v = lineValue(lines, i, /^invoice\s*date\s*[:#]?\s*(.+)?$/i);
    if (v) { set("invoiceDate", cleanDate(v)); break; }
  }
  for (let i = 0; i < lines.length; i++) {
    const v = lineValue(lines, i, /^(?:b\/?l\.?|bill of lading)\s*date\s*[:#]?\s*(.+)?$/i);
    if (v) { set("blDate", cleanDate(v)); break; }
  }

  // --- parties ----------------------------------------------------------
  const party = (labelRes, keys) => {
    for (let i = 0; i < lines.length; i++) {
      for (const re of labelRes) {
        const v = lineValue(lines, i, re);
        if (!v) continue;
        // A party value is usually "Name" on the label line; a following
        // "street, city, country" line is the address.
        const parts = v.split(/,\s*/);
        set(keys.name, parts[0]);
        if (keys.address && parts.length > 1) set(keys.address, parts.slice(1).join(", "));
        return true;
      }
    }
    return false;
  };
  if (doc === "invoice") {
    party([/^(?:exporter|seller)\s*(?:name)?\s*[:#]?\s*(.+)?$/i], { name: "exporterName", address: "exporterAddress" });
  }
  if (doc === "billOfLading") {
    party([/^shipper\s*(?:name)?\s*[:#]?\s*(.+)?$/i], { name: "shipperName" });
  }
  if (doc === "packingList") {
    party([/^(?:exporter|seller|shipper)\s*(?:name)?\s*[:#]?\s*(.+)?$/i], { name: "exporterName" });
  }
  party([/^(?:consignee|buyer)\s*(?:name)?\s*[:#]?\s*(.+)?$/i], { name: "consigneeName", address: "consigneeAddress" });
  for (let i = 0; i < lines.length; i++) {
    const v = lineValue(lines, i, /^notify\s*party\s*(?:name)?\s*[:#]?\s*(.+)?$/i);
    if (v) { set("notifyPartyName", v.split(/,/)[0]); break; }
  }
  for (let i = 0; i < lines.length; i++) {
    const v = lineValue(lines, i, /^(?:consignee|buyer)\s*country\s*[:#]?\s*(.+)?$/i);
    if (v) { set("consigneeCountry", v.split(/,/)[0]); break; }
  }

  // --- goods ------------------------------------------------------------
  for (let i = 0; i < lines.length; i++) {
    const v = lineValue(lines, i, /^(?:description of goods|goods description|description)\s*[:#]?\s*(.+)?$/i);
    if (v) { set("description", v); break; }
  }
  const hs = raw.match(/hs\s*code\s*[:#]?\s*([\d][\d\s.]{3,13})/i);
  if (hs) set("hsCode", hs[1].replace(/\s+/g, "").replace(/\.+$/, ""));

  // --- quantities & weights ---------------------------------------------
  const qty = raw.match(/(?:total\s*)?quantity\s*[:#]?\s*([\d,]+(?:\.\d+)?)\s*(pairs|pcs|pieces|kg|kgs|units|sets|boxes|cartons|metres|litres)?/i);
  if (qty) { set("totalQuantity", cleanNum(qty[1])); if (qty[2]) set("quantityUnit", qty[2].toLowerCase()); }
  const cartons = raw.match(/(?:total\s*)?(?:no\.?\s*of\s*)?(?:cartons|packages|pkgs)\s*[:#]?\s*([\d,]+)/i);
  if (cartons) set("totalCartons", cleanNum(cartons[1]));
  for (const [key, label] of [["netWeightKg", "net"], ["grossWeightKg", "gross"]]) {
    const m = raw.match(new RegExp(`${label}\\s*(?:weight)?\\s*(?:\\(kg\\))?\\s*[:#]?\\s*${NUM}\\s*(?:kg|kgs|kilograms)?`, "i"));
    if (m) set(key, cleanNum(m[1]));
  }

  // --- value --------------------------------------------------------------
  for (const cur of CURRENCIES) {
    if (new RegExp(`\\b${cur}\\b`).test(raw)) { set("currency", cur); break; }
  }
  const total = raw.match(/(?:grand\s*total|invoice\s*total|total\s*(?:value|amount|payable)|amount\s*(?:due|payable))\s*[:#]?\s*(?:[A-Z]{3}\s*)?([\d,]+(?:\.\d{2})?)/i);
  if (total) set("totalValue", cleanNum(total[1]));

  // --- route ---------------------------------------------------------------
  for (let i = 0; i < lines.length; i++) {
    const v = lineValue(lines, i, /^country of origin\s*[:#]?\s*(.+)?$/i);
    if (v) { set("countryOfOrigin", v.split(/,/)[0]); break; }
  }
  for (let i = 0; i < lines.length; i++) {
    const v = lineValue(lines, i, /^port of loading\s*[:#]?\s*(.+)?$/i);
    if (v) { set("portOfLoading", v.split(/,/)[0]); break; }
  }
  for (let i = 0; i < lines.length; i++) {
    const v = lineValue(lines, i, /^port of (?:discharge|destination)\s*[:#]?\s*(.+)?$/i);
    if (v) { set("portOfDischarge", v.split(/,/)[0]); break; }
  }
  const inco = raw.match(/\b(EXW|FCA|FOB|CFR|CIF|CPT|CIP|DAP|DPU|DDP)\b\s*([A-Za-z][A-Za-z ,.'-]{1,40})?/);
  if (inco) set("incoterm", inco[2] ? `${inco[1]} ${clean(inco[2])}` : inco[1]);
  for (let i = 0; i < lines.length; i++) {
    const v = lineValue(lines, i, /^marks\s*(?:&|and)\s*numbers?\s*[:#]?\s*(.+)?$/i);
    if (v) { set("marksAndNumbers", v); break; }
  }

  return { fields: f, found: Object.keys(f), text: raw };
}
