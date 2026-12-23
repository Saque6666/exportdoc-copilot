/* ExportDoc Copilot — shared app code for every page (multi-page app, v0.4.0).
   Wizard state lives in sessionStorage (survives page-to-page navigation in the
   same tab); history, templates, settings and profile live in localStorage.
   Shadow prototype: checks only, files nothing, not a customs authority. */
export const VERSION = "0.4.0";
export const $ = (s) => document.querySelector(s);
export const $$ = (s) => [...document.querySelectorAll(s)];
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const ROUTES = {
  home: "/", dashboard: "/dashboard", check: "/check", invoice: "/check/invoice",
  packingList: "/check/packing-list", billOfLading: "/check/bill-of-lading",
  result: "/check/result", history: "/history", templates: "/templates",
  guide: "/guide", settings: "/settings", help: "/help", offline: "/offline",
};
export const DOCS = {
  invoice: { title: "Commercial invoice", short: "Invoice", route: ROUTES.invoice, step: 2, blurb: "What you sold, to whom, and for how much." },
  packingList: { title: "Packing list", short: "Packing list", route: ROUTES.packingList, step: 3, blurb: "What is physically in the cartons, and what it weighs." },
  billOfLading: { title: "Bill of lading (BL)", short: "Bill of lading", route: ROUTES.billOfLading, step: 4, blurb: "What the carrier says it received and will ship. (Air waybill details fit here too.)" },
};
/* [key, label, type, help, required, placeholder, datalist] */
export const F = {
  invoice: [["invoiceNumber", "Invoice number", "text", "Must be cited the same way on all 3 documents.", 1, "e.g. INV-2026-001"], ["invoiceDate", "Invoice date", "date", "", 0, ""],
    ["exporterName", "Exporter / seller name", "text", "Exactly as registered — spelling matters.", 1, "e.g. Northgate Trading Ltd."], ["exporterAddress", "Exporter address", "text", "", 0, "Street, city, postcode, country"],
    ["consigneeName", "Buyer / consignee name", "text", "The overseas buyer receiving the goods.", 1, "e.g. Rotterdam Footwear BV"], ["consigneeAddress", "Buyer address", "text", "", 0, ""], ["consigneeCountry", "Buyer country", "text", "Any country in the world.", 1, "e.g. Netherlands"],
    ["notifyPartyName", "Notify party (if different)", "text", "Who the carrier informs on arrival.", 0, ""],
    ["description", "Goods description", "text", "Use the same wording on every document.", 1, "e.g. Men's leather shoes with rubber soles"], ["hsCode", "HS code", "text", "6+ digits is best, e.g. 6403.99", 1, "e.g. 6403.99"],
    ["totalQuantity", "Total quantity", "number", "", 1, "e.g. 1200"], ["quantityUnit", "Quantity unit", "text", "", 0, "pairs / pcs / kg", "units"], ["totalCartons", "Total cartons / packages", "number", "", 1, "e.g. 100"],
    ["netWeightKg", "Net weight (kg)", "number", "Goods only, without packaging.", 0, "e.g. 960"], ["grossWeightKg", "Gross weight (kg)", "number", "Goods + packaging. Must be ≥ net.", 0, "e.g. 1080"],
    ["currency", "Currency", "text", "Any currency — pick or type.", 1, "USD / EUR / GBP", "currencies"], ["totalValue", "Total invoice value", "number", "In the currency above.", 1, "e.g. 22200"],
    ["countryOfOrigin", "Country of origin", "text", "Where the goods were made.", 0, "e.g. Vietnam"], ["portOfLoading", "Port / place of loading", "text", "", 0, "e.g. Singapore"], ["portOfDischarge", "Port / place of discharge", "text", "", 0, "e.g. Rotterdam, Netherlands"],
    ["incoterm", "Incoterm", "text", "Trade term + place, e.g. FOB Singapore.", 0, "e.g. FOB Singapore", "incoterms"]],
  packingList: [["invoiceNumber", "Invoice number it refers to", "text", "Copy it exactly from the invoice.", 1, ""], ["exporterName", "Exporter name", "text", "", 1, ""],
    ["consigneeName", "Buyer / consignee name", "text", "", 1, ""], ["consigneeCountry", "Buyer country", "text", "", 0, ""],
    ["description", "Goods description", "text", "Same wording as the invoice.", 1, ""], ["hsCode", "HS code", "text", "", 1, "e.g. 640399"],
    ["totalQuantity", "Total quantity", "number", "", 1, ""], ["quantityUnit", "Quantity unit", "text", "", 0, "pairs / pcs / kg", "units"], ["totalCartons", "Total cartons", "number", "", 1, ""],
    ["netWeightKg", "Net weight (kg)", "number", "", 1, ""], ["grossWeightKg", "Gross weight (kg)", "number", "", 1, ""],
    ["marksAndNumbers", "Marks & numbers", "text", "Printed on the cartons, e.g. NGT/001-100", 0, ""], ["countryOfOrigin", "Country of origin", "text", "", 0, ""]],
  billOfLading: [["blNumber", "BL / AWB number", "text", "", 0, ""], ["blDate", "BL date", "date", "Usually on/after the invoice date.", 0, ""], ["invoiceNumber", "Invoice number it refers to", "text", "", 1, ""],
    ["shipperName", "Shipper name", "text", "Should match the exporter on the invoice.", 1, ""], ["consigneeName", "Consignee name", "text", "", 1, ""], ["consigneeAddress", "Consignee address", "text", "", 0, ""], ["consigneeCountry", "Consignee country", "text", "", 1, ""],
    ["notifyPartyName", "Notify party", "text", "", 0, ""], ["description", "Goods description", "text", "Same wording as the invoice.", 1, ""], ["hsCode", "HS code", "text", "", 1, ""],
    ["totalCartons", "Total cartons / packages", "number", "", 1, ""], ["grossWeightKg", "Gross weight (kg)", "number", "As weighed by the carrier.", 1, ""],
    ["marksAndNumbers", "Marks & numbers", "text", "", 0, ""], ["portOfLoading", "Port / place of loading", "text", "", 0, ""], ["portOfDischarge", "Port / place of discharge", "text", "", 0, ""], ["incoterm", "Incoterm", "text", "", 0, "", "incoterms"],
    ["totalValue", "Declared value (if shown on BL)", "number", "Leave blank if the BL shows no value.", 0, ""], ["currency", "Declared-value currency", "text", "", 0, "USD", "currencies"]],
};
export const ITEMF = {
  invoice: [["description", "Item description"], ["quantity", "Qty"], ["unitPrice", "Unit price"], ["totalPrice", "Line total"]],
  packingList: [["description", "Item"], ["cartons", "Cartons"], ["quantity", "Qty"], ["netWeightKg", "Net kg"], ["grossWeightKg", "Gross kg"]],
};
export const FIELD_LABEL = { "consignee.name": "Buyer name", "consignee.address": "Buyer address", "consignee.country": "Buyer country", "exporter.name": "Exporter / shipper name", "notifyParty.name": "Notify party", invoiceNumber: "Invoice number", marksAndNumbers: "Marks & numbers", hsCode: "HS code", description: "Goods description", totalCartons: "Total cartons", totalQuantity: "Total quantity", quantityUnit: "Quantity unit", grossWeightKg: "Gross weight", netWeightKg: "Net weight", currency: "Currency", totalValue: "Total value", "items.totalPrice": "Invoice line total", countryOfOrigin: "Country of origin", portOfLoading: "Port of loading", portOfDischarge: "Port of discharge", incoterm: "Incoterm", invoiceDate: "Invoice date", blDate: "BL date", "packingList.totalCartons": "Packing-list cartons total", "packingList.totalQuantity": "Packing-list quantity total", "packingList.grossWeightKg": "Packing-list gross-weight total", "packingList.netWeightKg": "Packing-list net-weight total" };
export const docName = (d) => ({ invoice: "Invoice", packingList: "Packing list", billOfLading: "Bill of lading" }[d] || d);
export const plainMsg = (m) => String(m).replace(/packingList/g, "packing list").replace(/billOfLading/g, "bill of lading").replace(/invoiceNumber/g, "invoice number").replace(/totalCartons/g, "total cartons").replace(/totalQuantity/g, "total quantity").replace(/grossWeightKg/g, "gross weight (kg)").replace(/netWeightKg/g, "net weight (kg)").replace(/totalValue/g, "total value").replace(/hsCode/g, "HS code").replace(/consignee\.name/g, "buyer name").replace(/consignee\.country/g, "buyer country").replace(/exporter\.name/g, "exporter name");

/* ---------- storage ---------- */
const ls = (k, fb) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v ?? fb; } catch { return fb; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const hist = () => ls("exportdoc.history", []);
export const setHist = (h) => lsSet("exportdoc.history", h);
export const templates = () => ls("exportdoc.templates", []);
export const setTemplates = (t) => lsSet("exportdoc.templates", t);
export const profile = () => ls("exportdoc.profile", null);
export const DEFAULT_SETTINGS = { currency: "USD", incoterm: "FOB", quantityUnit: "pcs", weightToleranceKg: 0.5, weightTolerancePct: 1 };
export const settings = () => ({ ...DEFAULT_SETTINGS, ...ls("exportdoc.settings", {}) });
export const setSettings = (s) => lsSet("exportdoc.settings", s);

export const blank = () => ({ invoice: {}, packingList: {}, billOfLading: {}, items: { invoice: [], packingList: [] } });
export function blankWithDefaults() {
  const d = blank(), s = settings();
  for (const doc of Object.keys(DOCS)) for (const k of ["currency", "incoterm", "quantityUnit"])
    if (F[doc].some((f) => f[0] === k) && s[k]) d[doc][k] = s[k];
  return d;
}
const WIZ_KEY = "exportdoc.wizard.v2";
export function loadState() {
  try {
    const s = JSON.parse(sessionStorage.getItem(WIZ_KEY) || "null");
    if (s && s.data && s.data.invoice) return { data: { ...blank(), ...s.data, items: { ...blank().items, ...(s.data.items || {}) } }, result: s.result || null, source: s.source || "" };
  } catch { /* fall through */ }
  const old = ls("exportdoc.draft", null); // migrate pre-multi-page draft once
  if (old && old.invoice) return { data: { ...blank(), ...old, items: { ...blank().items, ...(old.items || {}) } }, result: null, source: "draft" };
  return { data: blank(), result: null, source: "" };
}
export function saveState(state) {
  try { sessionStorage.setItem(WIZ_KEY, JSON.stringify(state)); } catch { /* storage full/blocked */ }
  lsSet("exportdoc.draft", state.data); // keep a durable draft so closing the tab loses nothing
}
export const hasDraft = (data) => Object.values(data.invoice).some((v) => v !== "" && v !== undefined);

/* ---------- document <-> form conversion ---------- */
export function fromDoc(doc, o) {
  o = o || {}; const f = {};
  const map = { invoiceNumber: o.invoiceNumber, invoiceDate: o.invoiceDate, blNumber: o.blNumber, blDate: o.blDate || o.issueDate,
    exporterName: o.exporter?.name, exporterAddress: o.exporter?.address, shipperName: o.shipper?.name,
    consigneeName: o.consignee?.name, consigneeAddress: o.consignee?.address, consigneeCountry: o.consignee?.country,
    notifyPartyName: o.notifyParty?.name, description: o.description, hsCode: o.hsCode, totalQuantity: o.totalQuantity,
    quantityUnit: o.quantityUnit, totalCartons: o.totalCartons ?? o.packages, netWeightKg: o.netWeightKg, grossWeightKg: o.grossWeightKg,
    currency: o.currency, totalValue: o.totalValue, countryOfOrigin: o.countryOfOrigin, portOfLoading: o.portOfLoading,
    portOfDischarge: o.portOfDischarge, incoterm: o.incoterm, marksAndNumbers: o.marksAndNumbers };
  for (const [k] of F[doc]) if (map[k] !== undefined && map[k] !== null) f[k] = map[k];
  return f;
}
export function toDoc(data, doc) {
  const f = data[doc], n = (v) => v === "" || v === undefined ? undefined : (isNaN(Number(v)) ? v : Number(v)), s = (v) => v === "" ? undefined : v;
  const o = { invoiceNumber: s(f.invoiceNumber), description: s(f.description), hsCode: s(f.hsCode),
    consignee: { name: s(f.consigneeName), address: s(f.consigneeAddress), country: s(f.consigneeCountry) },
    notifyParty: f.notifyPartyName ? { name: f.notifyPartyName } : undefined,
    totalCartons: n(f.totalCartons), totalQuantity: n(f.totalQuantity), quantityUnit: s(f.quantityUnit),
    netWeightKg: n(f.netWeightKg), grossWeightKg: n(f.grossWeightKg), currency: s(f.currency), totalValue: n(f.totalValue),
    countryOfOrigin: s(f.countryOfOrigin), portOfLoading: s(f.portOfLoading), portOfDischarge: s(f.portOfDischarge),
    incoterm: s(f.incoterm), marksAndNumbers: s(f.marksAndNumbers) };
  if (doc === "invoice") Object.assign(o, { invoiceDate: s(f.invoiceDate), exporter: { name: s(f.exporterName), address: s(f.exporterAddress) } });
  if (doc === "packingList") o.exporter = { name: s(f.exporterName) };
  if (doc === "billOfLading") Object.assign(o, { blNumber: s(f.blNumber), blDate: s(f.blDate), shipper: { name: s(f.shipperName) } });
  if (data.items[doc]?.length) o.items = data.items[doc].filter((r) => Object.values(r).some((v) => v !== "" && v !== undefined))
    .map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k === "description" ? v : n(v)])));
  return o;
}
export const payload = (data) => ({ invoice: toDoc(data, "invoice"), packingList: toDoc(data, "packingList"), billOfLading: toDoc(data, "billOfLading") });
export function loadSet(state, set, source) {
  for (const d of Object.keys(DOCS)) { state.data[d] = fromDoc(d, set[d]); state.data.items[d] = (set[d]?.items || []).map((r) => ({ ...r })); }
  state.result = null; state.source = source || ""; saveState(state);
}
export async function loadSample(kind, nextUrl) {
  alertBox("Loading sample…");
  try {
    const r = await fetch("/api/samples"); if (!r.ok) throw new Error("server returned " + r.status);
    const state = loadState(); loadSet(state, (await r.json())[kind], kind === "mismatch" ? "Sample with mistakes" : "Clean sample");
    location.href = nextUrl || ROUTES.invoice;
  } catch (e) {
    alertBox(`<b>Could not load the sample.</b> ${esc(e.message)}. If you are offline and have opened the app before, the sample is cached — reconnect once and try again, or <a href="${ROUTES.check}">start blank</a> and type the details.`, "err");
  }
}

/* ---------- paste / upload parsing (no JSON required) ---------- */
const SYN = { "invoice number": "invoiceNumber", "invoice no": "invoiceNumber", "buyer name": "consigneeName", "consignee name": "consigneeName", consignee: "consigneeName", buyer: "consigneeName", "buyer country": "consigneeCountry", "consignee country": "consigneeCountry", "buyer address": "consigneeAddress", "consignee address": "consigneeAddress", "exporter name": "exporterName", exporter: "exporterName", seller: "exporterName", "shipper name": "shipperName", shipper: "shipperName", "notify party": "notifyPartyName", "goods description": "description", description: "description", "hs code": "hsCode", hscode: "hsCode", "total quantity": "totalQuantity", quantity: "totalQuantity", "quantity unit": "quantityUnit", unit: "quantityUnit", "total cartons": "totalCartons", cartons: "totalCartons", packages: "totalCartons", "net weight": "netWeightKg", "net weight kg": "netWeightKg", "gross weight": "grossWeightKg", "gross weight kg": "grossWeightKg", currency: "currency", "total value": "totalValue", value: "totalValue", "country of origin": "countryOfOrigin", origin: "countryOfOrigin", "port of loading": "portOfLoading", "port of discharge": "portOfDischarge", incoterm: "incoterm", "marks and numbers": "marksAndNumbers", "marks & numbers": "marksAndNumbers", "invoice date": "invoiceDate", "bl number": "blNumber", "bl date": "blDate" };
export function parsePaste(state, doc, text) {
  text = text.trim(); if (!text) throw new Error("Nothing pasted yet — paste the document text first.");
  if (text.startsWith("{")) {
    let o; try { o = JSON.parse(text); } catch (e) { throw new Error("That looks like JSON but it does not parse (" + e.message + "). Fix it, or paste plain “Label: value” lines instead."); }
    const inner = o[doc] || o; state.data[doc] = fromDoc(doc, inner); state.data.items[doc] = (inner.items || []).map((r) => ({ ...r }));
    saveState(state); return "form filled from JSON";
  }
  let hit = 0;
  for (const line of text.split(/\n/)) {
    const m = line.match(/^\s*([^:=\t]{2,40})\s*[:=\t]\s*(.+)$/); if (!m) continue;
    const key = SYN[m[1].trim().toLowerCase()];
    if (key && F[doc].some((f) => f[0] === key)) { state.data[doc][key] = m[2].trim().replace(/,/g, ""); hit++; }
  }
  if (!hit) throw new Error("We could not recognise any labelled lines. Use lines like “Invoice number: INV-1”, one per line — or just type into the form.");
  saveState(state); return hit + " field(s) filled from your paste";
}
export async function readFile(file) {
  if (!file) return "";
  if (file.size > 1e6) throw new Error("That file is over 1 MB. Upload the JSON/text version of the document (PDF/photo reading is not supported yet).");
  return await file.text();
}
export function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: type || "text/plain" })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
export function alertBox(msg, kind) {
  const el = $("#alert"); if (!el) return;
  el.innerHTML = msg ? `<div class="${kind === "err" ? "errbox" : kind === "ok" ? "okbox" : "warn"}" role="alert">${msg}</div>` : "";
  if (msg) el.scrollIntoView({ block: "nearest" });
}

/* ---------- wizard progress ---------- */
export const STEPS = [["Start", ROUTES.check, "Pick a starting point"], ["Invoice", ROUTES.invoice, "What you sold"],
  ["Packing list", ROUTES.packingList, "What is in the cartons"], ["Bill of lading", ROUTES.billOfLading, "What the carrier shipped"],
  ["Review & result", ROUTES.result, "Check & fix"]];
export function progressHtml(current) { // current: 1..5
  return `<nav class="steps" aria-label="Check progress">${STEPS.map(([label, url, sub], i) =>
    `<a class="step ${i + 1 < current ? "done" : ""}" href="${url}" ${i + 1 === current ? 'aria-current="step"' : ""}><b>${i + 1}. ${label}</b>${sub}</a>`).join("")}</nav>`;
}

/* ---------- dashboard / history helpers ---------- */
export function statsHtml() {
  const h = hist();
  return `<div class="stats">
  <div class="stat"><b>${h.length}</b><span>checks done (this device)</span></div>
  <div class="stat"><b>${h.length ? Math.round(h.filter((x) => x.ok).length / h.length * 100) + "%" : "—"}</b><span>passed first time</span></div>
  <div class="stat"><b>${h.length ? Math.round(h.reduce((a, x) => a + x.score, 0) / h.length) : "—"}</b><span>average score / 100</span></div>
  <div class="stat"><b>${h.reduce((a, x) => a + (x.errors || 0), 0)}</b><span>“must fix” items found</span></div></div>`;
}
export function histRows(list) {
  return list.length ? list.map((x) => `<div class="hist"><div><b class="${x.ok ? "pass" : "fail"}">${x.ok ? "✓ Passed" : "✗ Must fix"}</b> · Score ${x.score}/100 · ${esc(x.invoiceNumber || "No invoice no.")}<br><span class="mut">${esc(x.consignee || "")} · ${new Date(x.at).toLocaleString()} · ${x.errors} must-fix, ${x.warnings} to check</span></div>
   <div class="row"><button class="alt small" data-restore="${x._i}" type="button">Open result</button><button class="ghost small" data-del="${x._i}" type="button">Delete</button></div></div>`).join("")
    : `<div class="empty"><b>No checks yet.</b><br>Run your first check — try a sample to see how it works in 10 seconds.<br><br><a class="btn" href="${ROUTES.check}">✓ Start a new check</a></div>`;
}
export function bindHistRows(onChange) {
  $$("[data-restore]").forEach((b) => b.onclick = () => {
    const x = hist()[+b.dataset.restore]; if (!x) return;
    saveState({ data: x.data, result: x.result, source: "History" }); location.href = ROUTES.result;
  });
  $$("[data-del]").forEach((b) => b.onclick = () => {
    const a = hist(); a.splice(+b.dataset.del, 1); setHist(a); if (onChange) onChange();
  });
}

/* ---------- templates ---------- */
export const STARTERS = [
  { id: "general", name: "🌍 General goods (any country)", desc: "Neutral starter: USD, FOB, pcs. Fill in your parties, goods and route.", patch: { currency: "USD", incoterm: "FOB", quantityUnit: "pcs" } },
  { id: "footwear", name: "👟 Footwear & leather goods", desc: "Pairs, HS 6403 example wording. Change the HS code to your exact product.", patch: { currency: "USD", incoterm: "FOB", quantityUnit: "pairs", description: "Leather shoes with rubber soles", hsCode: "6403.99" } },
  { id: "textiles", name: "🧵 Textiles & garments", desc: "Pieces, CIF wording. Add your fabric composition to the description.", patch: { currency: "USD", incoterm: "CIF", quantityUnit: "pcs", description: "Cotton garments" } },
  { id: "electronics", name: "🔌 Electronics", desc: "Units, FCA (air-freight friendly). Model numbers belong in line items.", patch: { currency: "USD", incoterm: "FCA", quantityUnit: "units", description: "Electronic goods" } },
  { id: "agri", name: "🌾 Food & agriculture", desc: "Kilograms, FOB. Watch net vs gross weight closely for bulk goods.", patch: { currency: "USD", incoterm: "FOB", quantityUnit: "kg", description: "Agricultural produce" } }];
export function applyStarter(patch) {
  const data = blank();
  for (const d of Object.keys(DOCS)) for (const [k, v] of Object.entries(patch)) if (F[d].some((f) => f[0] === k)) data[d][k] = v;
  saveState({ data, result: null, source: "Starter" }); location.href = ROUTES.invoice;
}
export function saveAsTemplate(state) {
  const name = prompt("Name this template (e.g. “Weekly Rotterdam buyer”):", state.data.invoice.consigneeName || "My template");
  if (!name) return false;
  const t = templates(); t.unshift({ name, at: Date.now(), data: JSON.parse(JSON.stringify(state.data)) });
  if (setTemplates(t.slice(0, 20))) { alertBox(`✓ Template “${esc(name)}” saved on this device. Find it on the <a href="${ROUTES.templates}">Templates page</a>.`, "ok"); return true; }
  alertBox("Could not save the template — device storage may be full.", "err"); return false;
}

/* ---------- result rendering / report ---------- */
export function resultHtml(r) {
  const head = r.ok
    ? `<div class="row"><div class="score pass">${r.score}/100</div><div><b class="pass" style="font-size:20px">✓ Ready for human review</b><br><span class="mut">No must-fix mismatches found${r.summary.warnings ? `, but ${r.summary.warnings} item(s) below are worth a look` : ""}. This is not a filing — a broker/human must still review before any real submission.</span></div></div>`
    : `<div class="row"><div class="score fail">${r.score}/100</div><div><b class="fail" style="font-size:20px">✗ Fix ${r.summary.errors} item${r.summary.errors === 1 ? "" : "s"} before submitting</b><br><span class="mut">${r.summary.warnings} further item(s) to double-check. Each item below says what differs and exactly how to fix it.</span></div></div>`;
  const issues = r.issues.length ? r.issues.map((i) => `<article class="issue ${esc(i.severity)}">
    <span class="tag">${i.severity === "error" ? "🔴 Must fix" : i.severity === "warning" ? "🟠 Please check" : "ℹ️ Note"}</span>
    <b> ${esc(FIELD_LABEL[i.field] || i.field)}</b><p style="margin:6px 0">${esc(plainMsg(i.message))}</p>
    ${i.values && Object.keys(i.values).length ? `<table>${Object.entries(i.values).map(([k, v]) => `<tr><td style="width:180px"><b>${esc(docName(k))}</b></td><td>${esc(typeof v === "object" && v !== null ? Object.entries(v).map(([a, b]) => `${FIELD_LABEL[a] || a}: ${b}`).join(", ") : (v ?? "— missing —"))}</td></tr>`).join("")}</table>` : ""}
    <div class="fix"><b>How to fix:</b> ${esc(plainMsg(i.suggestion || ""))}</div></article>`).join("")
    : `<div class="empty"><b>🎉 Everything agrees.</b><br>Buyer, HS code, cartons, weights and value all match across the three documents.</div>`;
  return `${head}${issues}
  <p class="row"><button class="alt small" id="dlReport" type="button">⬇ Download report (.txt)</button>
  <button class="alt small" id="dlJson" type="button">⬇ Download data (.json)</button>
  <button class="alt small" id="copyReport" type="button">Copy report</button>
  <button class="alt small" id="shareReport" type="button">Share report</button>
  <button class="ghost small" id="printReport" type="button">Print / save PDF</button>
  <button class="ghost small" id="saveTemplate" type="button">Save as template</button>
  <a class="btn ghost small" href="${ROUTES.check}">Start a new check</a></p>
  <p class="mut">Saved automatically to <a href="${ROUTES.history}">History</a> on this device. Shadow-only checker — not a customs authority, files nothing.</p>`;
}
export function reportText(state, r) {
  return `ExportDoc Copilot — document mismatch report (shadow prototype, not a filing, not a customs authority)\nInvoice: ${state.data.invoice.invoiceNumber || "-"}  Buyer: ${state.data.invoice.consigneeName || "-"}\nResult: ${r.ok ? "PASS — no must-fix items" : "FAIL — must-fix items found"}  Score: ${r.score}/100  Must fix: ${r.summary.errors}  Please check: ${r.summary.warnings}\n\n` +
    (r.issues.length ? r.issues.map((i) => `[${i.severity === "error" ? "MUST FIX" : "PLEASE CHECK"}] ${FIELD_LABEL[i.field] || i.field}: ${plainMsg(i.message)}\n  How to fix: ${plainMsg(i.suggestion || "")}`).join("\n\n") : "No mismatches found.") +
    `\n\nShadow prototype only — not customs/legal/tax advice. Human review required before any real submission.`;
}
export function bindResultActions(state) {
  const r = state.result; if (!r) return;
  const inv = state.data.invoice.invoiceNumber || "check";
  $("#dlReport").onclick = () => download("exportdoc-report-" + inv + ".txt", reportText(state, r));
  $("#dlJson").onclick = () => download("exportdoc-check-" + inv + ".json", JSON.stringify({ documents: payload(state.data), result: r }, null, 2), "application/json");
  $("#copyReport").onclick = async () => { try { await navigator.clipboard.writeText(reportText(state, r)); alertBox("✓ Report copied — paste it into a message or email for your broker.", "ok"); } catch { alertBox("Copy was blocked by the browser — use Download instead.", "err"); } };
  $("#shareReport").onclick = async () => {
    const t = reportText(state, r);
    if (navigator.share) { try { await navigator.share({ title: "ExportDoc Copilot report", text: t }); } catch { /* user cancelled */ } }
    else { try { await navigator.clipboard.writeText(t); alertBox("✓ Sharing is not available here, so the report was copied instead.", "ok"); } catch { alertBox("Use Download instead — sharing/copy was blocked.", "err"); } }
  };
  $("#printReport").onclick = () => window.print();
  $("#saveTemplate").onclick = () => saveAsTemplate(state);
}
export async function runCheck(state) {
  const s = settings();
  const options = { weightToleranceKg: Number(s.weightToleranceKg) || 0.5, weightTolerancePct: (Number(s.weightTolerancePct) || 1) / 100 };
  const p = payload(state.data); let usedOffline = false;
  try {
    if (!navigator.onLine) throw new Error("offline");
    const r = await fetch("/api/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...p, options }) });
    const body = await r.json().catch(() => ({})); if (!r.ok) throw new Error(body.error || ("server returned " + r.status));
    state.result = body;
  } catch (e) {
    try { const m = await import("/checker.js"); state.result = m.checkDocuments(p.invoice, p.packingList, p.billOfLading, options); usedOffline = true; }
    catch { state.result = null; saveState(state); throw e; }
  }
  saveState(state);
  const h = hist();
  h.unshift({ at: Date.now(), ok: state.result.ok, score: state.result.score, errors: state.result.summary.errors, warnings: state.result.summary.warnings,
    invoiceNumber: state.data.invoice.invoiceNumber || "", consignee: state.data.invoice.consigneeName || "",
    data: JSON.parse(JSON.stringify(state.data)), result: state.result });
  setHist(h.slice(0, 50));
  return usedOffline;
}

/* ---------- install (PWA) ---------- */
let deferredPrompt = null;
export const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
export function installInstructions() {
  return isIOS()
    ? `<p><b>On iPhone / iPad (Safari):</b></p><ol><li>Tap the <b>Share</b> button (square with an arrow) at the bottom of Safari.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b> — ExportDoc appears like a normal app and works offline.</li></ol><p class="mut">Note: install works from Safari on iOS; other iOS browsers may not offer it.</p>`
    : `<p><b>On Android (Chrome):</b> tap <b>Install app</b> here, or Chrome menu (⋮) → <b>Install app / Add to Home screen</b>.</p>
     <p><b>On computer (Chrome/Edge):</b> click the install icon in the address bar, or menu → <b>Install ExportDoc Copilot</b>.</p>
     <p class="mut">No app store, no account, nothing to pay. The installed app opens full-screen and works offline.</p>`;
}
export function installCard() {
  return isStandalone()
    ? `<div class="card"><h3 style="margin-top:0">✓ App installed</h3><p class="mut">You are using the installed app. It works offline — drafts, history, templates and checks stay on this device. Every page (Dashboard, Check, History, Templates, Guide, Settings, Help) is available offline once visited.</p></div>`
    : `<div class="card"><h3 style="margin-top:0">📱 Install this app — free, 10 seconds</h3>
     <p class="mut">Add ExportDoc Copilot to your home screen like a real app: full-screen, works offline (even checks run on-device), and your history is one tap away. No app store, no account.</p>
     <p class="row"><button class="installBtn" type="button">⬇ Install app</button><a class="btn ghost small" href="${ROUTES.help}#install">How to install on my phone/computer</a></p></div>`;
}
export function bindInstall() {
  $$(".installBtn").forEach((b) => {
    b.hidden = isStandalone();
    b.onclick = async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt(); const c = await deferredPrompt.userChoice.catch(() => null); deferredPrompt = null;
        if (c && c.outcome === "accepted") alertBox("✓ Installing… ExportDoc Copilot will appear on your home screen / desktop.", "ok");
      } else { const d = $("#installDlg"); if (d) { $("#installBody").innerHTML = installInstructions(); d.showModal(); } }
    };
  });
}

/* ---------- shared shell behaviour (every page) ---------- */
export function initShell() {
  // Legacy single-page hash links (#/new, #/history…) -> real routes.
  const legacy = { "#/home": "/", "#/new": ROUTES.check, "#/history": ROUTES.history, "#/templates": ROUTES.templates, "#/help": ROUTES.help };
  if (legacy[location.hash]) { location.replace(legacy[location.hash]); return; }
  const menuBtn = $("#menuBtn"), sidebar = $("#sidebar");
  if (menuBtn && sidebar) menuBtn.onclick = () => { sidebar.classList.toggle("open"); menuBtn.setAttribute("aria-expanded", sidebar.classList.contains("open")); };
  // Auth stub: local profile only, no password, nothing sent anywhere.
  const renderAuth = () => {
    const p = profile(), btn = $("#authBtn"); if (!btn) return;
    btn.textContent = p?.name ? ("👤 " + p.name) : "Sign in";
    const out = $("#authOut"); if (out) out.hidden = !p;
    if (p) { $("#authName").value = p.name || ""; $("#authEmail").value = p.email || ""; }
  };
  if ($("#authBtn")) {
    $("#authBtn").onclick = () => { renderAuth(); $("#authDlg").showModal(); };
    $("#authClose").onclick = () => $("#authDlg").close();
    $("#authSave").onclick = () => {
      lsSet("exportdoc.profile", { name: $("#authName").value.trim(), email: $("#authEmail").value.trim(), stub: true });
      renderAuth(); $("#authDlg").close();
      alertBox("✓ Local profile saved on this device. Real accounts (with secure sign-in) come later — no password was asked for or stored. Manage it any time on the <a href=\"/settings\">Settings page</a>.", "ok");
    };
    $("#authOut").onclick = () => { localStorage.removeItem("exportdoc.profile"); renderAuth(); $("#authDlg").close(); };
    renderAuth();
  }
  const ic = $("#installClose"); if (ic) ic.onclick = () => $("#installDlg").close();
  bindInstall();
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; bindInstall(); });
  window.addEventListener("appinstalled", () => { deferredPrompt = null; alertBox("✓ Installed! Open ExportDoc Copilot from your home screen — it works offline too.", "ok"); });
  const netState = () => { const bar = $("#netbar"); if (bar) bar.classList.toggle("show", !navigator.onLine); };
  window.addEventListener("online", () => { netState(); alertBox("✓ Back online.", "ok"); });
  window.addEventListener("offline", netState); netState();
  if ("serviceWorker" in navigator) window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").then((reg) => {
      reg.addEventListener("updatefound", () => {
        const w = reg.installing; if (!w) return;
        w.addEventListener("statechange", () => {
          if (w.state === "installed" && navigator.serviceWorker.controller)
            alertBox("✓ A newer version of ExportDoc Copilot is ready — close and reopen the app to use it.", "ok");
        });
      });
    }).catch(() => {});
  });
  fetch("/api/health").then((r) => r.json()).then((h) => { const v = $("#ver"); if (v) v.textContent = "v" + h.version + " · " + h.mode + (h.pwa ? " · installable PWA" : ""); })
    .catch(() => { const v = $("#ver"); if (v) v.textContent = "v" + VERSION + " · shadow-only · offline mode"; });
}
