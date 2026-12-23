/* Shared behaviour for the three document pages (/check/invoice,
   /check/packing-list, /check/bill-of-lading). Each page has its own thin
   module in assets/pages/ that calls initDocPage with its document key. */
import { $, $$, esc, DOCS, F, ITEMF, ROUTES, loadState, saveState, parsePaste, readFile, alertBox, progressHtml, initShell } from "./app.js";

export function initDocPage(doc) {
  initShell();
  const state = loadState();
  const d = DOCS[doc];
  const order = Object.keys(DOCS);
  const idx = order.indexOf(doc);
  const prevUrl = idx === 0 ? ROUTES.check : DOCS[order[idx - 1]].route;
  const nextUrl = idx === order.length - 1 ? ROUTES.result + "?run=1" : DOCS[order[idx + 1]].route;
  const nextLabel = idx === order.length - 1 ? "Review & run the check ✓" : `Continue to ${DOCS[order[idx + 1]].short.toLowerCase()} →`;

  $("#progress").innerHTML = progressHtml(d.step);
  if (state.source) $("#sourceNote").innerHTML = `<p class="mut">Loaded from: <b>${esc(state.source)}</b> — edit anything, then continue. Your entries auto-save on this device as you type.</p>`;

  const collect = () => {
    $$("[data-doc]").forEach((el) => { state.data[el.dataset.doc][el.dataset.key] = el.value.trim(); });
    $$("[data-item]").forEach((el) => { const r = state.data.items[el.dataset.item][+el.dataset.row]; if (r) r[el.dataset.key] = el.value.trim(); });
    state.result = null; saveState(state);
  };

  function renderForm() {
    $("#fields").innerHTML = F[doc].map(([k, label, type, help, req, ph, list]) => `<div class="field">
      <label for="f-${doc}-${k}">${label}${req ? ' <span aria-hidden="true">*</span>' : ""}</label>
      <input id="f-${doc}-${k}" data-doc="${doc}" data-key="${k}" type="${type}" ${type === "number" ? 'inputmode="decimal" step="any"' : ""} ${list ? `list="${list}"` : ""} value="${esc(state.data[doc][k] ?? "")}" placeholder="${esc(ph || "")}" ${req ? 'aria-required="true"' : ""}>
      ${help ? `<div class="help">${help}</div>` : ""}</div>`).join("");
    if (ITEMF[doc]) {
      $("#itemsWrap").hidden = false;
      $("#items").innerHTML = state.data.items[doc].length ? state.data.items[doc].map((r, i) =>
        `<div class="grid" style="margin-bottom:8px">${ITEMF[doc].map(([k, label]) => `<div class="field"><label for="it-${doc}-${i}-${k}">${label} ${i + 1}</label>
          <input id="it-${doc}-${i}-${k}" data-item="${doc}" data-row="${i}" data-key="${k}" ${k !== "description" ? 'type="number" inputmode="decimal" step="any"' : ""} value="${esc(r[k] ?? "")}"></div>`).join("")}
          <div class="field"><label>&nbsp;</label><button class="ghost small" data-rmitem="${i}" type="button">Remove line ${i + 1}</button></div></div>`).join("")
        : `<p class="mut">No line items added yet.</p>`;
      $$("[data-rmitem]").forEach((b) => b.onclick = () => { collect(); state.data.items[doc].splice(+b.dataset.rmitem, 1); saveState(state); renderForm(); });
    }
    $$("[data-doc],[data-item]").forEach((el) => el.addEventListener("input", collect));
  }
  renderForm();

  const add = $("#addItem");
  if (add) add.onclick = () => { collect(); state.data.items[doc].push({}); saveState(state); renderForm(); };

  $("#pasteBtn").onclick = () => {
    try { collect(); const msg = parsePaste(state, doc, $("#pasteBox").value); renderForm(); alertBox(`✓ ${esc(msg)} — please eyeball the form before continuing.`, "ok"); }
    catch (e) { alertBox(esc(e.message), "err"); }
  };
  $("#fileInput").onchange = async (e) => {
    try { $("#pasteBox").value = await readFile(e.target.files[0]); $("#pasteBtn").click(); }
    catch (err) { alertBox(esc(err.message), "err"); }
  };
  $("#clearDoc").onclick = () => { state.data[doc] = {}; state.data.items[doc] = []; state.result = null; saveState(state); renderForm(); alertBox("This document was cleared. The other two documents were not touched."); };
  const cp = $("#copyPrev");
  if (cp) cp.onclick = () => {
    collect(); const prev = order[idx - 1]; let n = 0;
    for (const [k] of F[doc]) {
      const src = k === "shipperName" ? "exporterName" : k;
      if (!state.data[doc][k] && state.data[prev][src]) { state.data[doc][k] = state.data[prev][src]; n++; }
    }
    saveState(state); renderForm();
    alertBox(n ? `✓ Copied ${n} shared detail(s) from the ${DOCS[prev].short.toLowerCase()}. Now change anything that is genuinely different on this document — those differences are what we check.`
      : "Nothing to copy yet — fill the previous document first, or this one is already filled.", n ? "ok" : undefined);
  };

  $("#backBtn").href = prevUrl;
  const next = $("#nextBtn"); next.href = nextUrl; next.textContent = nextLabel;
  next.addEventListener("click", () => {
    collect();
    const missing = F[doc].filter((f) => f[4] && !state.data[doc][f[0]]);
    if (missing.length) sessionStorage.setItem("exportdoc.flash",
      `Heads up: <b>${esc(missing.map((f) => f[1]).join(", "))}</b> ${missing.length === 1 ? "is" : "are"} still blank on the ${d.short.toLowerCase()}. You can continue — the result will flag ${missing.length === 1 ? "it" : "them"} as “must fix”.`);
  });
  $$(".steps a").forEach((a) => a.addEventListener("click", collect));
  const flash = sessionStorage.getItem("exportdoc.flash");
  if (flash) { sessionStorage.removeItem("exportdoc.flash"); alertBox(flash); }
}
