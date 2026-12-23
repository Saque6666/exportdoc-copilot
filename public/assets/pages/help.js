import { $, installInstructions, showOnboarding, initShell } from "../app.js";
initShell();
const el = $("#installInstructions"); if (el) el.innerHTML = installInstructions();
const t = $("#helpTour"); if (t) t.onclick = () => showOnboarding();
