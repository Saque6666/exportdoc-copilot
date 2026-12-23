import { initShell } from "../app.js";
initShell();
import { $, installInstructions } from "../app.js";
const el = $("#installInstructions"); if (el) el.innerHTML = installInstructions();
