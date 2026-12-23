import { $, $$, esc, ROUTES, loadState, saveState, loadSample, STARTERS, applyStarter, templates, setTemplates, saveAsTemplate, confirmDialog, toast, initShell } from "../app.js";
initShell();
$("#tplSampleOk").onclick = () => loadSample("matching", ROUTES.invoice);
$("#tplSampleBad").onclick = () => loadSample("mismatch", ROUTES.invoice);
$("#starters").innerHTML = STARTERS.map((s) =>
  `<button class="choice" data-starter="${s.id}" type="button"><b>${s.name}</b><p>${s.desc}</p></button>`).join("");
$$("[data-starter]").forEach((b) => b.onclick = () => applyStarter(STARTERS.find((s) => s.id === b.dataset.starter).patch));
function renderMine() {
  const t = templates();
  $("#mine").innerHTML = t.length ? t.map((x, i) => `<div class="hist"><div><b>${esc(x.name)}</b><br>
    <span class="mut">Saved ${new Date(x.at).toLocaleString()} · Invoice ${esc(x.data?.invoice?.invoiceNumber || "—")} · ${esc(x.data?.invoice?.consigneeName || "")}</span></div>
    <div class="row"><button class="alt small" data-tpluse="${i}" type="button">Use template</button>
    <button class="ghost small" data-tpldel="${i}" type="button">Delete</button></div></div>`).join("")
    : `<div class="empty"><span class="empty-ico">▦</span><b>No templates yet.</b><br>Fill in a check once, then “Save as template” on the result page — perfect for repeat buyers and weekly shipments.</div>`;
  $$("[data-tpluse]").forEach((b) => b.onclick = () => {
    const x = templates()[+b.dataset.tpluse]; if (!x) return;
    saveState({ data: JSON.parse(JSON.stringify(x.data)), result: null, source: "Template: " + x.name });
    sessionStorage.setItem("exportdoc.flash", `✓ Template “${esc(x.name)}” loaded — update the invoice number, dates and numbers for this shipment.`);
    location.href = ROUTES.invoice;
  });
  $$("[data-tpldel]").forEach((b) => b.onclick = async () => { if (!await confirmDialog({ title: "Delete this template?", body: "It will be removed from this device. Saved checks are kept.", confirmLabel: "Delete template", danger: true })) return; const t2 = templates(); t2.splice(+b.dataset.tpldel, 1); setTemplates(t2); toast("✓ Template deleted."); renderMine(); });
}
$("#tplSaveCurrent").onclick = async () => { if (await saveAsTemplate(loadState())) renderMine(); };
renderMine();
