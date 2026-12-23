import { $, esc, ROUTES, loadState, saveState, blankWithDefaults, hasDraft, loadSample, loadSet, readFile, alertBox, progressHtml, initShell } from "../app.js";
initShell();
$("#progress").innerHTML = progressHtml(1);
const state = loadState();
if (hasDraft(state.data)) {
  $("#draftChoice").innerHTML = `<a class="choice" href="${ROUTES.invoice}"><b>↩ Continue my saved draft</b>
    <p>Invoice ${esc(state.data.invoice.invoiceNumber || "(no number yet)")} — auto-saved on this device as you type.</p></a>`;
}
$("#sampleOk").onclick = () => loadSample("matching", ROUTES.invoice);
$("#sampleBad").onclick = () => loadSample("mismatch", ROUTES.invoice);
$("#blankBtn").onclick = () => { saveState({ data: blankWithDefaults(), result: null, source: "" }); location.href = ROUTES.invoice; };
$("#bulkLoad").onclick = () => {
  try {
    const o = JSON.parse($("#bulkPaste").value);
    if (!o.invoice && !o.packingList && !o.billOfLading) throw new Error("expected keys invoice / packingList / billOfLading");
    loadSet(loadState(), o, "Pasted document set"); location.href = ROUTES.invoice;
  } catch (e) { alertBox(`<b>That JSON could not be loaded:</b> ${esc(e.message)}`, "err"); }
};
$("#bulkFile").onchange = async (e) => {
  try { $("#bulkPaste").value = await readFile(e.target.files[0]); $("#bulkLoad").click(); }
  catch (err) { alertBox(esc(err.message), "err"); }
};
