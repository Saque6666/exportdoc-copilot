import { $, esc, ROUTES, loadState, hasDraft, loadSample, installCard, bindInstall, initShell } from "../app.js";
initShell();
const state = loadState();
$("#installSlot").innerHTML = installCard(); bindInstall();
const slot = $("#draftSlot");
if (hasDraft(state.data)) slot.innerHTML = `<a class="btn alt" href="${ROUTES.invoice}">↩ Continue draft (${esc(state.data.invoice.invoiceNumber || "unnamed")})</a>`;
$("#sampleBad").onclick = () => loadSample("mismatch", ROUTES.invoice);
$("#sampleOk").onclick = () => loadSample("matching", ROUTES.invoice);
