import { initShell } from "../app.js";
initShell();
import { $ } from "../app.js";
const el = $("#netStatus");
const show = () => { if (el) el.innerHTML = navigator.onLine
  ? "✅ You are back online — every page below will load normally."
  : "📴 You are offline right now. Pages you have visited before, your draft, history and templates still work, and checks run on this device."; };
window.addEventListener("online", show); window.addEventListener("offline", show); show();
