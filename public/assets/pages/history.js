import { $, esc, hist, setHist, statsHtml, histRows, bindHistRows, download, confirmDialog, toast, initShell, authMe, syncHistoryFromServer, syncHistoryToServer } from "../app.js";
initShell();
let query = "", filter = "all", syncState = "";
function render() {
  const all = hist().map((x, i) => ({ ...x, _i: i }));
  const q = query.toLowerCase();
  const list = all.filter((x) => (filter === "all" || (filter === "pass" ? x.ok : !x.ok)) &&
    (!q || (x.invoiceNumber + " " + x.consignee).toLowerCase().includes(q)));
  $("#stats").innerHTML = statsHtml() + (syncState ? `<p class="mut" style="margin-top:8px">${esc(syncState)}</p>` : "");
  $("#histList").innerHTML = all.length
    ? (list.length ? histRows(list) : `<div class="empty"><span class="empty-ico">🔍</span><b>No checks match that search.</b><br>Try a different invoice number or buyer name.</div>`)
    : histRows([]);
  $("#exportHist").disabled = !all.length;
  $("#clearHist").disabled = !all.length;
  bindHistRows(render);
}
$("#histSearch").oninput = (e) => { query = e.target.value; render(); };
$("#histFilter").onchange = (e) => { filter = e.target.value; render(); };
$("#clearHist").onclick = async () => {
  if (!await confirmDialog({ title: "Delete all saved checks?", body: "Every check in History will be deleted — on this device, and from your account if you are signed in. This cannot be undone — export first if you need them.", confirmLabel: "Delete all checks", danger: true })) return;
  localStorage.removeItem("exportdoc.history");
  const me = await authMe().catch(() => ({ authenticated: false }));
  if (me.authenticated) {
    try { await fetch("/api/history?all=1", { method: "DELETE" }); } catch { /* local copy already gone */ }
  }
  toast("✓ History cleared."); render();
};
$("#exportHist").onclick = () => download("exportdoc-history.json", JSON.stringify(hist(), null, 2), "application/json");
// Signed in? The server copy is the source of truth — pull it, then push
// anything this device has that the server does not (deduped server-side).
authMe().then(async (me) => {
  if (!me.authenticated) { syncState = "Not signed in — history is on this device only. Sign in to sync it across devices."; render(); return; }
  syncState = "Syncing history with your account…"; render();
  try {
    await syncHistoryFromServer();
    await syncHistoryToServer();
    syncState = "✓ History synced with your account.";
  } catch (e) {
    syncState = "Could not reach the server — showing the on-device copy. It will sync when you are back online.";
  }
  render();
}).catch(() => render());
render();
