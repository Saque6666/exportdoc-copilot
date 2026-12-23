import { $, esc, hist, setHist, statsHtml, histRows, bindHistRows, download, initShell } from "../app.js";
initShell();
let query = "", filter = "all";
function render() {
  const all = hist().map((x, i) => ({ ...x, _i: i }));
  const q = query.toLowerCase();
  const list = all.filter((x) => (filter === "all" || (filter === "pass" ? x.ok : !x.ok)) &&
    (!q || (x.invoiceNumber + " " + x.consignee).toLowerCase().includes(q)));
  $("#stats").innerHTML = statsHtml();
  $("#histList").innerHTML = all.length
    ? (list.length ? histRows(list) : `<div class="empty"><b>No checks match that search.</b><br>Try a different invoice number or buyer name.</div>`)
    : histRows([]);
  $("#exportHist").disabled = !all.length;
  $("#clearHist").disabled = !all.length;
  bindHistRows(render);
}
$("#histSearch").oninput = (e) => { query = e.target.value; render(); };
$("#histFilter").onchange = (e) => { filter = e.target.value; render(); };
$("#clearHist").onclick = () => { if (confirm("Delete all saved checks on this device? This cannot be undone.")) { localStorage.removeItem("exportdoc.history"); render(); } };
$("#exportHist").onclick = () => download("exportdoc-history.json", JSON.stringify(hist(), null, 2), "application/json");
render();
