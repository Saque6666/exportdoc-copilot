import { $, VERSION, initShell } from "../app.js";
initShell();
const v = $("#aboutVer"); if (v) v.textContent = "v" + VERSION;
