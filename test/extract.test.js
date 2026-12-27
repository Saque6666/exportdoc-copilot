import test from "node:test"; import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { extractPdfText, extractDocument, parseFields } from "../src/extract.js";

// Build a minimal but REAL PDF: catalog/pages/page + one FlateDecode
// content stream with literal-string Tj operators (+ optional ToUnicode
// CMap stream). No xref table — the extractor scans streams, like a reader
// that tolerates a damaged xref.
function makePdf(contentStream, { cmap = null, hexStrings = false } = {}) {
  const content = deflateSync(Buffer.from(contentStream, "latin1"));
  const parts = [
    "%PDF-1.4\n",
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
  ];
  let nextObj = 4;
  const contentObj = nextObj++;
  parts.push(`${contentObj} 0 obj << /Length ${content.length} /Filter /FlateDecode >> stream\n`);
  const head = Buffer.from(parts.join(""), "latin1");
  const tail = Buffer.from("\nendstream endobj\n", "latin1");
  const fontObj = nextObj++;
  let extra = Buffer.from(`${fontObj} 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding${cmap ? " /ToUnicode 6 0 R" : ""} >> endobj\n`, "latin1");
  if (cmap) {
    const cmapBuf = deflateSync(Buffer.from(cmap, "latin1"));
    extra = Buffer.concat([extra, Buffer.from(`6 0 obj << /Length ${cmapBuf.length} /Filter /FlateDecode >> stream\n`, "latin1"), cmapBuf, Buffer.from("\nendstream endobj\n", "latin1")]);
  }
  return Buffer.concat([head, content, tail, extra]);
}
const INVOICE_TEXT = [
  "BT /F1 12 Tf 72 720 Td (Commercial Invoice) Tj ET",
  "BT /F1 11 Tf 72 700 Td (Invoice number: INV-2026-001) Tj ET",
  "BT /F1 11 Tf 72 680 Td (Invoice date: 2026-12-20) Tj ET",
  "BT /F1 11 Tf 72 660 Td (Exporter: Northgate Trading Ltd.) Tj ET",
  "BT /F1 11 Tf 72 640 Td (Consignee: Rotterdam Footwear BV) Tj ET",
  "BT /F1 11 Tf 72 620 Td (Description of goods: Men's leather shoes with rubber soles) Tj ET",
  "BT /F1 11 Tf 72 600 Td (HS code: 6403.99) Tj ET",
  "BT /F1 11 Tf 72 580 Td (Total quantity: 1200 pairs) Tj ET",
  "BT /F1 11 Tf 72 560 Td (Total cartons: 100) Tj ET",
  "BT /F1 11 Tf 72 540 Td (Net weight: 960 kg) Tj ET",
  "BT /F1 11 Tf 72 520 Td (Gross weight: 1080 kg) Tj ET",
  "BT /F1 11 Tf 72 500 Td (Grand total: USD 22200) Tj ET",
  "BT /F1 11 Tf 72 480 Td (Port of loading: Singapore) Tj ET",
  "BT /F1 11 Tf 72 460 Td (Port of discharge: Rotterdam) Tj ET",
  "BT /F1 11 Tf 72 440 Td (FOB Singapore) Tj ET",
].join("\n");

test("PDF extraction: real FlateDecode text layer reads end to end", () => {
  const pdf = makePdf(INVOICE_TEXT);
  const r = extractPdfText(pdf);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.pages, 1);
  assert.match(r.text, /Invoice number: INV-2026-001/);
  assert.match(r.text, /Rotterdam Footwear BV/);
  assert.match(r.text, /6403\.99/);
  const doc = extractDocument(pdf, "invoice.pdf", "application/pdf", "invoice");
  assert.equal(doc.ok, true); assert.equal(doc.readable, true); assert.equal(doc.kind, "pdf");
  assert.match(doc.text, /Grand total: USD 22200/);
});

test("PDF extraction: hex + UTF-16BE strings and ToUnicode CMaps", () => {
  const hex = "BT /F1 12 Tf 72 720 Td <0049004E0056002D003900390039> Tj ET"; // "INV-999" UTF-16BE
  const r = extractPdfText(makePdf(hex));
  assert.equal(r.ok, true); assert.match(r.text, /INV-999/);
  const cmap = "/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n3 beginbfchar\n<0001> <0049>\n<0002> <004E>\n<0003> <0056>\nendbfchar\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend";
  const custom = "BT /F1 12 Tf 72 720 Td (\\001\\002\\003) Tj ET";
  const r2 = extractPdfText(makePdf(custom, { cmap }));
  assert.equal(r2.ok, true); assert.match(r2.text, /INV/);
});

test("PDF extraction: honest failures — not a PDF, encrypted, scanned image", () => {
  assert.equal(extractPdfText(Buffer.from("hello world")).ok, false);
  assert.equal(extractPdfText(Buffer.from("hello world")).reason, "not-a-pdf");
  const enc = makePdf(INVOICE_TEXT);
  const encText = Buffer.from(enc.toString("latin1").replace("%PDF-1.4", "%PDF-1.4\n/Encrypt 9 0 R"), "latin1");
  const rEnc = extractPdfText(encText);
  assert.equal(rEnc.ok, false); assert.equal(rEnc.reason, "encrypted");
  // A PDF with a stream but no text operators at all (image-only scan).
  const imgOnly = makePdf("BT /F1 12 Tf 72 720 Td ET");
  const rImg = extractPdfText(imgOnly);
  assert.equal(rImg.ok, false); assert.equal(rImg.reason, "no-text-layer");
  const imgDoc = extractDocument(imgOnly, "scan.pdf", "application/pdf", "invoice");
  assert.equal(imgDoc.ok, false); assert.equal(imgDoc.reason, "no-text-layer");
  assert.match(imgDoc.message, /scanned image/i);
  const photo = extractDocument(Buffer.from("x"), "photo.png", "image/png", "invoice");
  assert.equal(photo.ok, false); assert.equal(photo.reason, "image-needs-browser-ocr");
});

test("field parser: invoice text -> wizard fields, missing stays missing", () => {
  const { fields, found } = parseFields(
    "Commercial Invoice\nInvoice number: INV-2026-001\nInvoice date: 2026-12-20\nExporter: Northgate Trading Ltd.\nConsignee: Rotterdam Footwear BV\nDescription of goods: Men's leather shoes with rubber soles\nHS code: 6403.99\nTotal quantity: 1200 pairs\nTotal cartons: 100\nNet weight: 960 kg\nGross weight: 1080 kg\nGrand total: USD 22200\nPort of loading: Singapore\nPort of discharge: Rotterdam\nFOB Singapore",
    "invoice");
  assert.equal(fields.invoiceNumber, "INV-2026-001");
  assert.equal(fields.invoiceDate, "2026-12-20");
  assert.equal(fields.exporterName, "Northgate Trading Ltd.");
  assert.equal(fields.consigneeName, "Rotterdam Footwear BV");
  assert.equal(fields.hsCode, "6403.99");
  assert.equal(fields.totalQuantity, 1200);
  assert.equal(fields.quantityUnit, "pairs");
  assert.equal(fields.totalCartons, 100);
  assert.equal(fields.netWeightKg, 960);
  assert.equal(fields.grossWeightKg, 1080);
  assert.equal(fields.currency, "USD");
  assert.equal(fields.totalValue, 22200);
  assert.equal(fields.portOfLoading, "Singapore");
  assert.equal(fields.portOfDischarge, "Rotterdam");
  assert.equal(fields.incoterm, "FOB Singapore");
  assert.ok(found.includes("invoiceNumber") && found.includes("totalValue"));
  // Nothing is invented: a field the text never states is absent.
  const sparse = parseFields("Invoice number: INV-9\n", "invoice");
  assert.equal(sparse.fields.invoiceNumber, "INV-9");
  assert.equal(sparse.fields.hsCode, undefined);
  assert.equal(sparse.fields.totalValue, undefined);
  assert.deepEqual(sparse.found, ["invoiceNumber"]);
});

test("field parser: BL + packing-list labels, dates, marks", () => {
  const bl = parseFields("Bill of Lading\nBL number: HLCU123456789\nBL date: 22/12/2026\nShipper: Northgate Trading Ltd.\nConsignee: Rotterdam Footwear BV\nMarks & numbers: NGT/001-100\nGross weight: 1080 kg\nTotal cartons: 100", "billOfLading");
  assert.equal(bl.fields.blNumber, "HLCU123456789");
  assert.equal(bl.fields.blDate, "2026-12-22");
  assert.equal(bl.fields.shipperName, "Northgate Trading Ltd.");
  assert.equal(bl.fields.marksAndNumbers, "NGT/001-100");
  const pl = parseFields("Packing List\nInvoice number: INV-2026-001\nTotal cartons: 100\nNet weight: 960 kg", "packingList");
  assert.equal(pl.fields.invoiceNumber, "INV-2026-001");
  assert.equal(pl.fields.totalCartons, 100);
});

test("field-parse copy: server and browser parse identically", () => {
  const server = readFileSync(new URL("../src/field-parse.js", import.meta.url), "utf8");
  const browser = readFileSync(new URL("../public/assets/field-parse.js", import.meta.url), "utf8");
  assert.equal(browser, server, "public/assets/field-parse.js must be byte-identical to src/field-parse.js");
  const app = readFileSync(new URL("../public/assets/doc-reader.js", import.meta.url), "utf8");
  for (const m of ["readDocumentFile", "/api/extract", "Tesseract", "pdf.js", "Could not read this PDF", "OCR"])
    assert.ok(app.includes(m), "doc-reader.js missing: " + m);
  assert.match(app, /MAX_BYTES|4 \* 1024 \* 1024/);
});
