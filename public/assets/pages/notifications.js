import { $, notifs, setNotifs, markAllRead, notifItemHtml, notifEmptyHtml, confirmDialog, toast, initShell } from "../app.js";
initShell();
function render() {
  const list = notifs();
  $("#notifList").innerHTML = list.length ? list.map(notifItemHtml).join("") : notifEmptyHtml;
  $("#notifReadAll").disabled = !list.some((n) => !n.read);
  $("#notifClear").disabled = !list.length;
  // Opening this page counts as seeing them; keep "New" tags for this view, clear badge after.
  if (list.some((n) => !n.read)) setTimeout(() => { markAllRead(); $("#notifReadAll").disabled = true; }, 600);
}
render();
$("#notifReadAll").onclick = () => { markAllRead(); render(); toast("✓ All notifications marked read."); };
$("#notifClear").onclick = async () => {
  if (!await confirmDialog({ title: "Clear all notifications?", body: "Notifications on this device will be deleted. Your checks and templates are kept.", confirmLabel: "Clear notifications", danger: true })) return;
  setNotifs([]); render(); toast("✓ Notifications cleared.");
};
