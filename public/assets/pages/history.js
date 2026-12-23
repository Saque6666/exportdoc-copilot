import { $, esc, hist, setHist, statsHtml, histRows, bindHistRows, download, confirmDialog, toast, initShell } from "../app.js";
initShell();
let query = "", filter = "all";
function render() {
  const all = hist().map((x, i) => ({ ...x, _i: i }));
  const q = query.toLowerCase();
  const list = all.filter((x) => (filter === "all" || (filter === "pass" ? x.ok : !x.ok)) &&
    (!q || (x.invoiceNumber + " " + x.consignee).toLowerCase().includes(q)));
  $("#stats").innerHTML = statsHtml();
  $("#histList").innerHTML = all.length
    ? (list.length ? histRows(list) : `<div class="empty"><span class="empty-ico">🔍</span><b>No checks match that search.</b><br>Try a different invoice number or buyer name.</div>`)
    : histRows([]);
  $("#exportHist").disabled = !all.length;
  $("#clearHist").disabled = !all.length;
  bindHistRows(render);
}
$("#histSearch").oninput = (e) => { query = e.target.value; render(); };
$("#histFilter").onchange = (e) => { filter = e.target.value; render(); };
$("#clearHist").onclick = async () => { if (await confirmDialog({ title: "Delete all saved checks?", body: "Every check in History on this device will be deleted. This cannot be undone — export first if you need them.", confirmLabel: "Delete all checks", danger: true })) { localStorage.removeItem("exportdoc.history"); toast("✓ History cleared."); render(); } };
$("#exportHist").onclick = () => download("exportdoc-history.json", JSON.stringify(hist(), null, 2), "application/json");
render();
