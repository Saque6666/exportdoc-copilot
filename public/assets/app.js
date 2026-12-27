/* ExportDoc Copilot — shared app code for every page (multi-page app, v1.2.0).
   Wizard state lives in sessionStorage (survives page-to-page navigation in the
   same tab); drafts, templates, settings and notifications live in localStorage.
   v1.2.0 is live, not shadow-only: real PDF reading, real accounts (email +
   password, server sessions) and history synced to a private Vercel Blob
   store when signed in. Offline, checks still run fully on-device and
   history stays local until you are back online.
   Pre-checker only: files nothing with customs, not a customs authority. */
export const VERSION = "1.2.0";
export const $ = (s) => document.querySelector(s);
export const $$ = (s) => [...document.querySelectorAll(s)];
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const ROUTES = {
  home: "/", dashboard: "/dashboard", check: "/check", invoice: "/check/invoice",
  packingList: "/check/packing-list", billOfLading: "/check/bill-of-lading",
  result: "/check/result", history: "/history", templates: "/templates",
  guide: "/guide", settings: "/settings", help: "/help", offline: "/offline",
  about: "/about", contact: "/contact", privacy: "/privacy", terms: "/terms",
  profile: "/profile", notifications: "/notifications",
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
export const DEFAULT_SETTINGS = { currency: "USD", incoterm: "FOB", quantityUnit: "pcs", weightToleranceKg: 0.5, weightTolerancePct: 1, appearance: "system", notifyChecks: true, notifyTips: true };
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

/* ---------- real accounts + synced history (v1.2.0) ---------- */
// Accounts are real: email + password, scrypt-hashed server-side, session in
// an HttpOnly cookie. History syncs to a private Vercel Blob store when
// signed in; localStorage stays the offline cache and the fallback when
// storage is not configured (the server then answers 503, honestly).
let meCache = null, mePromise = null;
export async function authMe(force) {
  if (!force && meCache) return meCache;
  if (!force && mePromise) return mePromise;
  mePromise = fetch("/api/auth/me").then((r) => r.json()).catch(() => ({ authenticated: false }))
    .then((j) => { meCache = j; mePromise = null; return j; });
  return mePromise;
}
export function setMeCache(j) { meCache = j; mePromise = null; }
async function authPost(path, body) {
  const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || ("server returned " + r.status));
  return j;
}
export async function signUp({ name, email, password }) {
  const j = await authPost("/api/auth/signup", { name, email, password });
  setMeCache({ authenticated: true, user: j.user, mode: "real" });
  await syncHistoryToServer().catch(() => {});
  renderAuthChip(); return j;
}
export async function signIn({ email, password }) {
  const j = await authPost("/api/auth/login", { email, password });
  setMeCache({ authenticated: true, user: j.user, mode: "real" });
  await syncHistoryFromServer().catch(() => {});
  await syncHistoryToServer().catch(() => {});
  renderAuthChip(); return j;
}
export async function signOut() {
  try { await authPost("/api/auth/logout", {}); } catch { /* already out */ }
  setMeCache({ authenticated: false, mode: "real" });
  renderAuthChip();
}
export async function deleteAccount() {
  const r = await fetch("/api/auth/account", { method: "DELETE" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || ("server returned " + r.status));
  setMeCache({ authenticated: false, mode: "real" });
  renderAuthChip(); return j;
}
/* Push local history entries to the server (deduped there by timestamp). */
export async function syncHistoryToServer() {
  const me = await authMe(); if (!me.authenticated) return { synced: false };
  const entries = hist(); if (!entries.length) return { synced: true, saved: 0 };
  const r = await fetch("/api/history", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ entries }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || ("server returned " + r.status));
  return j;
}
/* Pull the server history and keep the local copy as its offline mirror. */
export async function syncHistoryFromServer() {
  const me = await authMe(); if (!me.authenticated) return null;
  const r = await fetch("/api/history");
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || ("server returned " + r.status));
  if (Array.isArray(j.entries)) setHist(j.entries.slice(0, 50));
  return j.entries;
}
/* LRLink consistency signal for one check result (server-computed; the
   contract is documented in docs/LRLINK-CONSISTENCY-API.md). */
export async function lrlinkSignal(state) {
  if (!state.result) return null;
  const r = await fetch("/api/lrlink/consistency", { method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ invoiceNumber: state.data.invoice.invoiceNumber || "", checkResult: state.result }) });
  if (!r.ok) return null;
  return await r.json().catch(() => null);
}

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
  alertBox('<span class="spinner" aria-hidden="true"></span> Loading sample…');
  try {
    const r = await fetch("/api/samples"); if (!r.ok) throw new Error("server returned " + r.status);
    const state = loadState(); loadSet(state, (await r.json())[kind], kind === "mismatch" ? "Sample with mistakes" : "Clean sample");
    markEngaged("sample");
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
  if (file.size > 4e6) throw new Error("That file is over 4 MB. Upload a smaller scan, or paste the document text instead.");
  if (/\.pdf$/i.test(file.name) || /^image\//i.test(file.type))
    throw new Error("PDFs and photos are read by the document reader, not as plain text — use the upload button on this page.");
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
    `<a class="step ${i + 1 < current ? "done" : ""}" href="${url}" ${i + 1 === current ? 'aria-current="step"' : ""}><b>${i + 1}. ${label}</b><span class="step-sub">${sub}</span></a>`).join("")}</nav>`;
}

/* ---------- dashboard / history helpers ---------- */
export function statsHtml() {
  const h = hist();
  return `<div class="stats">
  <div class="stat"><b>${h.length}</b><span>checks done</span></div>
  <div class="stat"><b>${h.length ? Math.round(h.filter((x) => x.ok).length / h.length * 100) + "%" : "—"}</b><span>passed first time</span></div>
  <div class="stat"><b>${h.length ? Math.round(h.reduce((a, x) => a + x.score, 0) / h.length) : "—"}</b><span>average score / 100</span></div>
  <div class="stat"><b>${h.reduce((a, x) => a + (x.errors || 0), 0)}</b><span>“must fix” items found</span></div></div>`;
}
export function histRows(list) {
  return list.length ? list.map((x) => `<div class="hist"><div><b class="${x.ok ? "pass" : "fail"}">${x.ok ? "✓ Passed" : "✗ Must fix"}</b> · Score ${x.score}/100 · ${esc(x.invoiceNumber || "No invoice no.")}<br><span class="mut">${esc(x.consignee || "")} · ${new Date(x.at).toLocaleString()} · ${x.errors} must-fix, ${x.warnings} to check</span></div>
   <div class="row"><button class="alt small" data-restore="${x._i}" type="button">Open result</button><button class="ghost small" data-del="${x._i}" type="button">Delete</button></div></div>`).join("")
    : `<div class="empty"><span class="empty-ico">🕘</span><b>No checks yet.</b><br>Run your first check — try a sample to see how it works in 10 seconds.<br><br><a class="btn" href="${ROUTES.check}">✓ Start a new check</a></div>`;
}
export function bindHistRows(onChange) {
  $$("[data-restore]").forEach((b) => b.onclick = () => {
    const x = hist()[+b.dataset.restore]; if (!x) return;
    saveState({ data: x.data, result: x.result, source: "History" }); location.href = ROUTES.result;
  });
  $$("[data-del]").forEach((b) => b.onclick = async () => {
    if (!await confirmDialog({ title: "Delete this check?", body: "This saved check will be removed — from this device, and from your account if you are signed in. This cannot be undone.", confirmLabel: "Delete check", danger: true })) return;
    const a = hist(); const removed = a[+b.dataset.del]; a.splice(+b.dataset.del, 1); setHist(a);
    if (removed) {
      const me = await authMe().catch(() => ({ authenticated: false }));
      if (me.authenticated) fetch(`/api/history?at=${removed.at}`, { method: "DELETE" }).catch(() => {});
    }
    toast("✓ Check deleted."); if (onChange) onChange();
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
export async function saveAsTemplate(state) {
  const name = await promptDialog({ title: "Save as template", label: "Template name (e.g. “Weekly Rotterdam buyer”)", value: state.data.invoice.consigneeName || "My template", confirmLabel: "Save template" });
  if (!name) return false;
  const t = templates(); t.unshift({ name, at: Date.now(), data: JSON.parse(JSON.stringify(state.data)) });
  if (setTemplates(t.slice(0, 20))) {
    notify("▦ Template saved", `“${name}” is ready on the Templates page for repeat shipments.`, ROUTES.templates);
    toast(`✓ Template “${esc(name)}” saved.`); return true;
  }
  alertBox("Could not save the template — device storage may be full.", "err"); return false;
}

/* ---------- result rendering / report ---------- */
export function resultHtml(r) {
  const ring = `<div class="score-ring" style="--pct:${r.score};--ring:${r.ok ? "var(--brand-bright)" : "var(--accent)"}" role="img" aria-label="Score ${r.score} out of 100"><div class="inner"><b class="${r.ok ? "pass" : "fail"}">${r.score}</b><span>out of 100</span></div></div>`;
  const head = r.ok
    ? `<div class="row">${ring}<div><b class="pass" style="font-size:20px">✓ Ready for human review</b><br><span class="mut">No must-fix mismatches found${r.summary.warnings ? `, but ${r.summary.warnings} item(s) below are worth a look` : ""}. This is not a filing — a broker/human must still review before any real submission.</span></div></div>`
    : `<div class="row">${ring}<div><b class="fail" style="font-size:20px">✗ Fix ${r.summary.errors} item${r.summary.errors === 1 ? "" : "s"} before submitting</b><br><span class="mut">${r.summary.warnings} further item(s) to double-check. Each item below says what differs and exactly how to fix it.</span></div></div>`;
  const issues = r.issues.length ? r.issues.map((i) => `<article class="issue ${esc(i.severity)}">
    <span class="tag">${i.severity === "error" ? "🔴 Must fix" : i.severity === "warning" ? "🟠 Please check" : "ℹ️ Note"}</span>
    <b> ${esc(FIELD_LABEL[i.field] || i.field)}</b><p style="margin:6px 0">${esc(plainMsg(i.message))}</p>
    ${i.values && Object.keys(i.values).length ? `<div class="table-wrap"><table>${Object.entries(i.values).map(([k, v]) => `<tr><td class="val-doc"><b>${esc(docName(k))}</b></td><td>${esc(typeof v === "object" && v !== null ? Object.entries(v).map(([a, b]) => `${FIELD_LABEL[a] || a}: ${b}`).join(", ") : (v ?? "— missing —"))}</td></tr>`).join("")}</table></div>` : ""}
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
  <p class="mut">Saved automatically to <a href="${ROUTES.history}">History</a> — on this device, and synced to your account when signed in. Pre-checker — not a customs authority, files nothing with customs.</p>`;
}
export function reportText(state, r) {
  return `ExportDoc Copilot — document mismatch report (pre-checker, not a filing, not a customs authority)\nInvoice: ${state.data.invoice.invoiceNumber || "-"}  Buyer: ${state.data.invoice.consigneeName || "-"}\nResult: ${r.ok ? "PASS — no must-fix items" : "FAIL — must-fix items found"}  Score: ${r.score}/100  Must fix: ${r.summary.errors}  Please check: ${r.summary.warnings}\n\n` +
    (r.issues.length ? r.issues.map((i) => `[${i.severity === "error" ? "MUST FIX" : "PLEASE CHECK"}] ${FIELD_LABEL[i.field] || i.field}: ${plainMsg(i.message)}\n  How to fix: ${plainMsg(i.suggestion || "")}`).join("\n\n") : "No mismatches found.") +
    `\n\nPre-checker only — not customs/legal/tax advice. Human review required before any real submission.`;
}
export function bindResultActions(state) {
  const r = state.result; if (!r) return;
  const inv = state.data.invoice.invoiceNumber || "check";
  $("#dlReport").onclick = () => download("exportdoc-report-" + inv + ".txt", reportText(state, r));
  $("#dlJson").onclick = () => download("exportdoc-check-" + inv + ".json", JSON.stringify({ documents: payload(state.data), result: r }, null, 2), "application/json");
  $("#copyReport").onclick = async () => { try { await navigator.clipboard.writeText(reportText(state, r)); toast("✓ Report copied — paste it into a message or email for your broker."); alertBox("✓ Report copied — paste it into a message or email for your broker.", "ok"); } catch { alertBox("Copy was blocked by the browser — use Download instead.", "err"); } };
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
  const entry = { at: Date.now(), ok: state.result.ok, score: state.result.score, errors: state.result.summary.errors, warnings: state.result.summary.warnings,
    invoiceNumber: state.data.invoice.invoiceNumber || "", consignee: state.data.invoice.consigneeName || "",
    data: JSON.parse(JSON.stringify(state.data)), result: state.result };
  h.unshift(entry);
  setHist(h.slice(0, 50));
  // Signed in? Sync this check to the server so it follows you to other
  // devices. Best-effort: the local copy is already saved above, and a
  // failed sync just means "on this device only" until you are back online.
  authMe().then((me) => { if (me.authenticated) syncHistoryToServer().catch(() => {}); });
  markEngaged("check");
  if (settings().notifyChecks) notify(
    state.result.ok ? "✓ Check passed" : "🔴 Check needs fixes",
    `${state.data.invoice.invoiceNumber || "Document set"} scored ${state.result.score}/100 — ${state.result.summary.errors} must-fix, ${state.result.summary.warnings} to check.`,
    ROUTES.result);
  return usedOffline;
}

/* ---------- install (PWA): custom popup + native prompt + iOS guide ----------
   Flow: capture beforeinstallprompt (Chromium/Android/desktop), show our own
   dismissible popup only after engagement (a check/sample) or ~30s on page,
   never when standalone/installed, with a localStorage cooldown after a
   dismissal. iOS Safari has no install prompt API, so the popup shows the
   Share -> Add to Home Screen steps instead. Manual Install buttons (header,
   home/dashboard cards, Help) always remain available. */
let deferredPrompt = null;
export const INSTALL_COOLDOWN_DAYS = 14;
export const INSTALL_DELAY_MS = 30000;
export const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
/* Pure + exported for tests: iPhone/iPad/iPod, incl. iPadOS desktop UA. */
export function isIOSDevice(ua, maxTouchPoints, platform) {
  ua = String(ua || "");
  if (/iphone|ipad|ipod/i.test(ua) && !/MSStream/i.test(ua)) return true;
  return platform === "MacIntel" && (maxTouchPoints || 0) > 1; // iPadOS Safari
}
export const isIOS = () => isIOSDevice(navigator.userAgent, navigator.maxTouchPoints, navigator.platform);
const isIOSSafari = () => isIOS() && /safari/i.test(navigator.userAgent) && !/crios|fxios|edgios/i.test(navigator.userAgent);
/* Pure + exported for tests. Returns "native" | "ios" | "none". */
export function installPopupDecision({ standalone, installed, dismissedAt, dismissCount, now, hasPrompt, ios, shownThisSession, engaged, delayElapsed }) {
  if (standalone || installed || shownThisSession) return "none";
  if (!hasPrompt && !ios) return "none"; // nothing we can offer on this browser
  if (!engaged && !delayElapsed) return "none"; // wait for engagement or the delay
  if (dismissedAt) {
    const days = (dismissCount || 0) >= 3 ? INSTALL_COOLDOWN_DAYS * 4 : INSTALL_COOLDOWN_DAYS;
    if (now - dismissedAt < days * 864e5) return "none";
  }
  return hasPrompt ? "native" : "ios";
}
const installState = () => ls("exportdoc.install", {});
const setInstallState = (patch) => lsSet("exportdoc.install", { ...installState(), ...patch });
export function markEngaged(reason) {
  try { localStorage.setItem("exportdoc.engaged", reason || "1"); } catch { /* ignore */ }
  scheduleInstallPopup(2500);
}
const hasEngaged = () => { try { return !!localStorage.getItem("exportdoc.engaged"); } catch { return false; } };

export function installInstructions() {
  return isIOS()
    ? `<p><b>On iPhone / iPad (Safari):</b></p><ol><li>Tap the <b>Share</b> button (square with an arrow) at the bottom of Safari.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b> — ExportDoc appears like a normal app and works offline.</li></ol><p class="mut">Note: install works from Safari on iOS; other iOS browsers may not offer it.</p>`
    : `<p><b>On Android (Chrome):</b> tap <b>Install app</b> here, or Chrome menu (⋮) → <b>Install app / Add to Home screen</b>.</p>
     <p><b>On computer (Chrome/Edge):</b> click the install icon in the address bar, or menu → <b>Install ExportDoc Copilot</b>.</p>
     <p class="mut">No app store, no account, nothing to pay. The installed app opens full-screen and works offline.</p>`;
}
export function installCard() {
  return isStandalone() || installState().installed
    ? `<div class="card"><h3 style="margin-top:0">✓ App installed</h3><p class="mut">You are using the installed app. It works offline — drafts, history, templates and checks stay on this device. Every page (Dashboard, Check, History, Templates, Guide, Settings, Help) is available offline once visited.</p></div>`
    : `<div class="card"><h3 style="margin-top:0">📱 Install this app — free, 10 seconds</h3>
     <p class="mut">Add ExportDoc Copilot to your home screen like a real app: full-screen, works offline (even checks run on-device), and your history is one tap away. No app store. Sign in to sync your history across devices.</p>
     <p class="row"><button class="installBtn" type="button">⬇ Install app</button><a class="btn ghost small" href="${ROUTES.help}#install">How to install on my phone/computer</a></p></div>`;
}
async function promptInstall() {
  if (!deferredPrompt) return null;
  const p = deferredPrompt; deferredPrompt = null; // a prompt event is single-use
  p.prompt();
  const choice = await p.userChoice.catch(() => null);
  if (choice?.outcome === "accepted") {
    toast("✓ Installing… ExportDoc Copilot will appear on your home screen / desktop.");
  } else {
    setInstallState({ dismissedAt: Date.now(), dismissCount: (installState().dismissCount || 0) + 1 });
  }
  bindInstall();
  return choice;
}
export function bindInstall() {
  const hide = isStandalone() || !!installState().installed;
  $$(".installBtn").forEach((b) => {
    b.hidden = hide;
    b.onclick = async () => {
      if (deferredPrompt) await promptInstall();
      else if (isIOS()) showInstallPopup(true);
      else { const d = $("#installDlg"); if (d) { $("#installBody").innerHTML = installInstructions(); d.showModal(); } }
    };
  });
}
let installTimer = null;
function scheduleInstallPopup(ms) {
  if (isStandalone() || installState().installed) return;
  clearTimeout(installTimer);
  installTimer = setTimeout(() => maybeShowInstallPopup(ms >= INSTALL_DELAY_MS), ms);
}
function maybeShowInstallPopup(delayElapsed) {
  let shown = false;
  try { shown = !!sessionStorage.getItem("exportdoc.installShown"); } catch { /* ignore */ }
  const st = installState();
  const decision = installPopupDecision({
    standalone: isStandalone(), installed: !!st.installed,
    dismissedAt: st.dismissedAt || 0, dismissCount: st.dismissCount || 0,
    now: Date.now(), hasPrompt: !!deferredPrompt, ios: isIOS(),
    shownThisSession: shown, engaged: hasEngaged(), delayElapsed: !!delayElapsed,
  });
  if (decision !== "none") showInstallPopup(false, decision);
}
export function showInstallPopup(force, decision) {
  if (isStandalone()) return;
  if (document.querySelector("dialog[open]")) return; // never stack over onboarding/dialogs
  const kind = decision || (deferredPrompt ? "native" : "ios");
  try { sessionStorage.setItem("exportdoc.installShown", "1"); } catch { /* ignore */ }
  const iosSteps = isIOSSafari() || !isIOS()
    ? `<ol><li>Tap the <b>Share</b> button <span aria-hidden="true">(square with an arrow ↑)</span> in Safari.</li>
       <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
       <li>Tap <b>Add</b> — done, ExportDoc is on your home screen.</li></ol>`
    : `<p>On iPhone/iPad, installing works from <b>Safari</b>: open this page in Safari, tap <b>Share ↑</b>, then <b>Add to Home Screen</b> → <b>Add</b>.</p>`;
  const d = dialogShell(`<button class="ghost ip-close" data-ip="later" type="button" aria-label="Close install popup">✕</button>
    <div class="ip-head"><img src="/icons/icon-192.png" alt="" width="56" height="56">
    <div><h2 id="ipTitle">Install ExportDoc Copilot</h2>
    <p class="mut" style="margin:2px 0 0">Free · no app store · no account</p></div></div>
    ${kind === "ios" ? `<p style="margin:14px 0 4px"><b>Add it to your home screen in 3 taps:</b></p>${iosSteps}`
      : `<ul><li><b>Works offline</b> — even document checks run on this device.</li>
         <li><b>One tap away</b> — full-screen, like a normal app.</li>
         <li><b>Private</b> — drafts stay on this device; sign in to sync history across devices.</li></ul>`}
    <p class="mut" style="margin:6px 0 0">Pre-checker: files nothing with customs, not a customs authority.</p>
    <div class="ip-actions">
      ${kind === "native" ? `<button class="grow" data-ip="install" type="button">⬇ Install app</button>` : ""}
      <button class="${kind === "native" ? "ghost" : "grow"}" data-ip="later" type="button">${kind === "native" ? "Not now" : "Got it"}</button>
    </div>`);
  d.classList.add("install-pop");
  d.setAttribute("aria-labelledby", "ipTitle");
  let settled = false;
  const dismiss = (cooldown) => {
    if (settled) return; settled = true;
    if (cooldown) setInstallState({ dismissedAt: Date.now(), dismissCount: (installState().dismissCount || 0) + 1 });
    d.close(); d.remove();
  };
  d.querySelectorAll("[data-ip]").forEach((b) => b.onclick = async () => {
    if (b.dataset.ip === "install") { dismiss(false); await promptInstall(); }
    else dismiss(true);
  });
  d.addEventListener("cancel", () => { // Esc
    if (!settled) { settled = true; setInstallState({ dismissedAt: Date.now(), dismissCount: (installState().dismissCount || 0) + 1 }); }
    d.remove();
  });
  d.addEventListener("click", (e) => { if (e.target === d) dismiss(true); }); // backdrop
  const first = d.querySelector("[data-ip='install']") || d.querySelector("[data-ip='later']");
  if (first) first.focus();
}
function initInstall() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); deferredPrompt = e; bindInstall();
    if (hasEngaged()) scheduleInstallPopup(1200);
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    setInstallState({ installed: true });
    document.querySelectorAll("dialog.install-pop").forEach((d) => { d.close(); d.remove(); });
    bindInstall();
    toast("✓ Installed! Open ExportDoc Copilot from your home screen — it works offline too.");
  });
  bindInstall();
  if (!isStandalone() && !installState().installed)
    scheduleInstallPopup(hasEngaged() ? 2500 : INSTALL_DELAY_MS);
}


/* ---------- appearance (light / dark / system) ---------- */
export function applyTheme() {
  const t = settings().appearance || "system";
  const dark = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  if (dark) document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
}

/* ---------- notifications (on-device only, from your own activity) ---------- */
export const notifs = () => ls("exportdoc.notifications", []);
export const setNotifs = (n) => lsSet("exportdoc.notifications", n.slice(0, 50));
export const unreadCount = () => notifs().filter((n) => !n.read).length;
export function notify(title, body, href) {
  const n = notifs();
  n.unshift({ id: Date.now() + "-" + Math.random().toString(36).slice(2, 7), title, body, href: href || ROUTES.notifications, at: Date.now(), read: false });
  setNotifs(n); renderBellBadge();
}
export function markAllRead() { setNotifs(notifs().map((n) => ({ ...n, read: true }))); renderBellBadge(); }
function renderBellBadge() {
  const c = unreadCount();
  for (const id of ["#bellBadge", "#navNotifBadge"]) {
    const el = $(id); if (!el) continue;
    el.hidden = !c; el.textContent = c > 9 ? "9+" : String(c);
  }
  const bell = $("#bellBtn");
  if (bell) bell.setAttribute("aria-label", c ? `Notifications, ${c} unread` : "Notifications");
}
export const notifItemHtml = (n) => `<a class="notif-item ${n.read ? "" : "unread"}" href="${esc(n.href || ROUTES.notifications)}" data-notif="${esc(n.id)}">
  <b>${esc(n.title)}</b>${n.read ? "" : ' <span class="tag bad">New</span>'}<p>${esc(n.body)}</p>
  <time>${new Date(n.at).toLocaleString()}</time></a>`;
export const notifEmptyHtml = `<div class="empty"><span class="empty-ico">🔔</span><b>You're all caught up.</b><br>
  When you run a check or save a template, the result will appear here.<br><br>
  <a class="btn small" href="${ROUTES.check}">✓ Run a check</a></div>`;

/* ---------- toasts + confirm/prompt dialogs (no browser popups) ---------- */
export function toast(msg) {
  let box = $("#toasts");
  if (!box) { box = document.createElement("div"); box.id = "toasts"; box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
  const t = document.createElement("div"); t.className = "toast"; t.innerHTML = msg;
  box.appendChild(t); setTimeout(() => t.remove(), 4200);
}
function dialogShell(html) {
  const d = document.createElement("dialog"); d.innerHTML = html; document.body.appendChild(d); d.showModal(); return d;
}
export function confirmDialog({ title, body, confirmLabel = "Yes, continue", danger = false }) {
  return new Promise((resolve) => {
    const d = dialogShell(`<h2 style="margin-top:0">${esc(title)}</h2><p class="mut">${esc(body)}</p>
      <p class="row" style="margin-top:18px;justify-content:flex-end">
      <button class="ghost" data-x="0" type="button">Cancel</button>
      <button class="${danger ? "danger" : ""}" data-x="1" type="button">${esc(confirmLabel)}</button></p>`);
    d.querySelectorAll("[data-x]").forEach((b) => b.onclick = () => { d.close(); d.remove(); resolve(b.dataset.x === "1"); });
    d.addEventListener("cancel", () => { d.remove(); resolve(false); });
  });
}
export function promptDialog({ title, label, value = "", confirmLabel = "Save" }) {
  return new Promise((resolve) => {
    const d = dialogShell(`<h2 style="margin-top:0">${esc(title)}</h2>
      <div class="field"><label for="promptInput">${esc(label)}</label>
      <input id="promptInput" value="${esc(value)}"></div>
      <p class="row" style="margin-top:18px;justify-content:flex-end">
      <button class="ghost" data-x="0" type="button">Cancel</button>
      <button data-x="1" type="button">${esc(confirmLabel)}</button></p>`);
    const input = d.querySelector("#promptInput"); input.focus(); input.select();
    const done = (v) => { d.close(); d.remove(); resolve(v); };
    d.querySelectorAll("[data-x]").forEach((b) => b.onclick = () => done(b.dataset.x === "1" ? input.value.trim() : null));
    input.onkeydown = (e) => { if (e.key === "Enter") done(input.value.trim()); };
    d.addEventListener("cancel", () => { d.remove(); resolve(null); });
  });
}

/* ---------- onboarding tour (first visit; dismissible, stored locally) ---------- */
export function showOnboarding() {
  const done = () => { try { localStorage.setItem("exportdoc.onboarded", "1"); } catch { /* ignore */ } };
  const d = dialogShell(`<p style="margin:0"><span class="pill light">Welcome 👋</span></p>
    <h2 style="margin:8px 0 4px">Check export documents before customs does</h2>
    <p class="mut" style="margin:0">ExportDoc Copilot compares your invoice, packing list and bill of lading, and tells you in plain English what to fix. Free, works offline, and it can read real PDFs and photos. Create an account to sync your history across devices. <b>Pre-checker:</b> it files nothing with customs and is not a customs authority.</p>
    <div class="onboard-steps">
      <div class="onboard-step"><span class="n">1</span><b>Enter 3 documents</b><p>Simple labelled forms — type, paste, or upload text. No JSON needed.</p></div>
      <div class="onboard-step"><span class="n">2</span><b>We cross-check</b><p>Names, HS code, cartons, weights, value, ports, dates — field by field.</p></div>
      <div class="onboard-step"><span class="n">3</span><b>Fix &amp; hand to a human</b><p>Score /100, must-fix list, how-to-fix for each. Share the report with your broker.</p></div>
    </div>
    <p class="row"><button id="obSample" type="button">▶ Try the sample with mistakes</button>
    <button class="alt" id="obStart" type="button">Start my own check</button>
    <button class="ghost" id="obSkip" type="button">Skip for now</button></p>
    <p class="mut" style="margin-bottom:0">Your data stays on this device. You can replay this tour any time from <a href="${ROUTES.help}">Help</a> or your <a href="${ROUTES.profile}">Profile</a>.</p>`);
  d.style.maxWidth = "640px";
  const close = () => { done(); d.close(); d.remove(); };
  d.querySelector("#obSkip").onclick = close;
  d.querySelector("#obStart").onclick = () => { close(); location.href = ROUTES.check; };
  d.querySelector("#obSample").onclick = () => { close(); loadSample("mismatch", ROUTES.invoice); };
  d.addEventListener("cancel", () => { done(); d.remove(); });
}
function maybeOnboard() {
  let seen = false; try { seen = !!localStorage.getItem("exportdoc.onboarded"); } catch { seen = true; }
  if (!seen && (location.pathname === "/" || location.pathname === "/dashboard"))
    setTimeout(showOnboarding, 450);
}

/* ---------- header menus: notifications bell + profile/avatar ---------- */
export const initials = (name) => (name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
function closeMenus() {
  for (const id of ["#bellPanel", "#profilePanel"]) { const p = $(id); if (p) p.hidden = true; }
  for (const id of ["#bellBtn", "#authBtn"]) { const b = $(id); if (b) b.setAttribute("aria-expanded", "false"); }
}
function renderBellPanel() {
  const panel = $("#bellPanel"); if (!panel) return;
  const list = notifs().slice(0, 6);
  panel.innerHTML = `<div class="row spread" style="padding:4px 6px 0"><h3 style="margin:0">🔔 Notifications</h3>
    ${list.length ? '<button class="ghost small" id="bellReadAll" type="button">Mark all read</button>' : ""}</div>
    ${list.length ? list.map(notifItemHtml).join("") : notifEmptyHtml}
    <a href="${ROUTES.notifications}" style="justify-content:center;font-weight:700">See all notifications →</a>`;
  const ra = $("#bellReadAll"); if (ra) ra.onclick = () => { markAllRead(); renderBellPanel(); toast("✓ All notifications marked read."); };
}
function renderProfilePanel() {
  const panel = $("#profilePanel"); if (!panel) return;
  const p = profile();
  const me = meCache;
  const name = me?.authenticated ? me.user.name : p?.name;
  const email = me?.authenticated ? me.user.email : p?.email;
  const tag = me?.authenticated
    ? '<span class="tag" style="background:var(--greenbg);color:var(--green)">Signed in — history syncs</span>'
    : '<span class="tag warn-tag">Not signed in</span>';
  panel.innerHTML = `<div class="menu-head"><div class="row" style="gap:12px"><span class="avatar" style="width:44px;height:44px;font-size:17px">${esc(initials(name))}</span>
    <div><b>${esc(name || "Guest")}</b><br><span class="mut">${esc(email || "No account — checks still work without one")}</span><br>
    ${tag}<br><span class="mut"><b>SAQUE</b></span></div></div></div>
    <a href="${ROUTES.profile}">👤 Your profile</a>
    <a href="${ROUTES.notifications}">🔔 Notifications${unreadCount() ? ` (${unreadCount()} unread)` : ""}</a>
    <a href="${ROUTES.history}">🕘 History</a>
    <a href="${ROUTES.settings}">⚙️ Settings</a>
    <a href="${ROUTES.help}">? Help &amp; FAQ</a>
    <button class="menu-item" id="menuAuth" type="button">${me?.authenticated ? "👤 Account &amp; sign out" : "🔐 Sign in / create account"}</button>
    ${p && !me?.authenticated ? '<button class="menu-item" id="menuAuthOut" type="button">Remove local profile</button>' : ""}`;
  const ma = $("#menuAuth"); if (ma) ma.onclick = () => { closeMenus(); const dlg = $("#authDlg"); if (dlg) { fillAuthDialog(); dlg.showModal(); } };
  const mo = $("#menuAuthOut"); if (mo) mo.onclick = async () => {
    closeMenus();
    if (await confirmDialog({ title: "Remove local profile?", body: "Your name/email will be removed from this device. History, templates and settings are kept.", confirmLabel: "Remove profile", danger: true })) {
      localStorage.removeItem("exportdoc.profile"); renderAuthChip(); toast("✓ Local profile removed.");
    }
  };
}
export function renderAuthChip() {
  const p = profile();
  const me = meCache;
  const name = $("#avatarName"), ini = $("#avatarInitials");
  const display = me?.authenticated ? me.user.name : p?.name;
  if (name) name.textContent = display || "Sign in";
  if (ini) ini.textContent = display ? initials(display) : "?";
  const out = $("#authOut"); if (out) out.hidden = !(me?.authenticated || p);
  if (me?.authenticated) { if ($("#authName")) $("#authName").value = me.user.name || ""; if ($("#authEmail")) $("#authEmail").value = me.user.email || ""; }
  else if (p && $("#authName")) { $("#authName").value = p.name || ""; $("#authEmail").value = p.email || ""; }
}
/* Fill the header auth dialog for the current state (signed in vs not). */
export function fillAuthDialog() {
  const dlg = $("#authDlg"); if (!dlg) return;
  const me = meCache;
  const title = $("#authTitle"), body = $("#authBody"), modeRow = $("#authModeRow"),
    save = $("#authSave"), out = $("#authOut"), pass = $("#authPass");
  if (me?.authenticated) {
    if (title) title.textContent = "Your account";
    if (body) body.innerHTML = `Signed in as <b>${esc(me.user.name)}</b> (${esc(me.user.email)}). Your check history syncs to your account and follows you across devices.`;
    if (modeRow) modeRow.hidden = true;
    if (pass) pass.closest(".field").hidden = true;
    if (save) save.hidden = true;
    if (out) out.hidden = false;
  } else {
    if (title) title.textContent = "Sign in / create account";
    if (body) body.innerHTML = `Accounts are real: your email + a password (hashed on the server, never stored in plain text). Signing in syncs your check history across devices. Checks still work fully without an account.`;
    if (modeRow) modeRow.hidden = false;
    if (pass) pass.closest(".field").hidden = false;
    if (save) { save.hidden = false; save.textContent = "Create account"; }
    if (out) out.hidden = !profile();
  }
}
function initMenus() {
  const bell = $("#bellBtn"), auth = $("#authBtn");
  if (bell) bell.onclick = (e) => {
    e.stopPropagation(); const panel = $("#bellPanel"); const open = panel.hidden;
    closeMenus(); if (open) { renderBellPanel(); panel.hidden = false; bell.setAttribute("aria-expanded", "true"); }
  };
  if (auth) auth.onclick = (e) => {
    e.stopPropagation(); const panel = $("#profilePanel"); const open = panel.hidden;
    closeMenus(); if (open) { renderProfilePanel(); panel.hidden = false; auth.setAttribute("aria-expanded", "true"); }
  };
  document.addEventListener("click", (e) => { if (!e.target.closest(".menu-panel")) closeMenus(); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const openBtn = $("#bellPanel") && !$("#bellPanel").hidden ? bell
      : $("#profilePanel") && !$("#profilePanel").hidden ? auth : null;
    closeMenus();
    if (openBtn && document.activeElement?.closest?.(".menu-panel")) openBtn.focus();
  });
  renderBellBadge(); renderAuthChip();
}

/* ---------- shared shell behaviour (every page) ---------- */
export function initShell() {
  // Legacy single-page hash links (#/new, #/history…) -> real routes.
  const legacy = { "#/home": "/", "#/new": ROUTES.check, "#/history": ROUTES.history, "#/templates": ROUTES.templates, "#/help": ROUTES.help };
  if (legacy[location.hash]) { location.replace(legacy[location.hash]); return; }
  const menuBtn = $("#menuBtn"), sidebar = $("#sidebar");
  if (menuBtn && sidebar) {
    let scrim = $("#scrim");
    if (!scrim) {
      scrim = document.createElement("button");
      scrim.id = "scrim"; scrim.type = "button"; scrim.hidden = true;
      scrim.setAttribute("aria-label", "Close menu");
      document.body.appendChild(scrim);
    }
    const setDrawer = (open, focusBack) => {
      sidebar.classList.toggle("open", open);
      scrim.hidden = !open;
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      if (open) sidebar.querySelector("a")?.focus();
      else if (focusBack) menuBtn.focus();
    };
    menuBtn.onclick = () => setDrawer(!sidebar.classList.contains("open"), false);
    scrim.onclick = () => setDrawer(false, true);
    sidebar.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setDrawer(false, false)));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && sidebar.classList.contains("open")) setDrawer(false, true);
    });
  }
  // Real accounts (v1.2.0): email + password, server sessions. The dialog
  // switches between sign-in and create-account; when signed in it shows
  // the account and a sign-out button instead.
  applyTheme(); initMenus(); maybeOnboard();
  authMe().then(() => { renderAuthChip(); const p = $("#profilePanel"); if (p && !p.hidden) renderProfilePanel(); }).catch(() => {});
  try {
    if (!localStorage.getItem("exportdoc.welcomed")) {
      localStorage.setItem("exportdoc.welcomed", "1");
      if (settings().notifyTips) notify("👋 Welcome to ExportDoc Copilot",
        "Try the sample with mistakes to see a result in 10 seconds — no account needed.", ROUTES.check);
    }
  } catch { /* storage blocked */ }
  if ($("#authDlg")) {
    let authMode = "signup"; // or "signin"
    const setMode = (m) => {
      authMode = m;
      const save = $("#authSave");
      if (save) save.textContent = m === "signup" ? "Create account" : "Sign in";
      const t = $("#authModeToggle");
      if (t) t.textContent = m === "signup" ? "Already have an account? Sign in" : "No account yet? Create one";
      const nameField = $("#authName")?.closest(".field");
      if (nameField) nameField.hidden = m !== "signup";
    };
    $("#authClose").onclick = () => $("#authDlg").close();
    const toggle = $("#authModeToggle");
    if (toggle) toggle.onclick = () => setMode(authMode === "signup" ? "signin" : "signup");
    $("#authSave").onclick = async () => {
      const save = $("#authSave");
      const name = $("#authName").value.trim(), email = $("#authEmail").value.trim(), password = $("#authPass").value;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast("⚠️ That email does not look complete."); $("#authEmail").focus(); return; }
      if (!password || password.length < 8) { toast("⚠️ Password must be at least 8 characters."); $("#authPass").focus(); return; }
      save.disabled = true; save.textContent = "Please wait…";
      try {
        if (authMode === "signup") {
          if (!name) { toast("⚠️ Please enter your name."); $("#authName").focus(); return; }
          await signUp({ name, email, password });
          toast("✓ Account created — signed in. Your history will sync across devices.");
        } else {
          await signIn({ email, password });
          toast("✓ Signed in — your synced history is loaded.");
        }
        $("#authDlg").close();
        alertBox(authMode === "signup"
          ? "✓ Account created and signed in. Your check history now syncs to your account across devices."
          : "✓ Signed in. Your synced history is loaded.", "ok");
      } catch (e) {
        alertBox(`<b>Could not ${authMode === "signup" ? "create the account" : "sign in"}.</b> ${esc(e.message)}`, "err");
      } finally { save.disabled = false; setMode(authMode); }
    };
    $("#authOut").onclick = async () => {
      if (meCache?.authenticated) {
        await signOut(); $("#authDlg").close(); toast("✓ Signed out. Your checks stay on this device.");
      } else {
        localStorage.removeItem("exportdoc.profile"); renderAuthChip(); $("#authDlg").close(); toast("✓ Local profile removed.");
      }
    };
    setMode("signup"); fillAuthDialog(); renderAuthChip();
  }
  const ic = $("#installClose"); if (ic) ic.onclick = () => $("#installDlg").close();
  initInstall();
  const netState = () => { const bar = $("#netbar"); if (bar) bar.classList.toggle("show", !navigator.onLine); };
  window.addEventListener("online", () => { netState(); toast("✓ Back online."); });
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
    .catch(() => { const v = $("#ver"); if (v) v.textContent = "v" + VERSION + " · live · offline mode"; });
}
