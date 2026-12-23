import { $, esc, ROUTES, DOCS, F, loadState, hasDraft, hist, statsHtml, histRows, bindHistRows, installCard, bindInstall, initShell } from "../app.js";
initShell();
function render() {
  const state = loadState();
  $("#stats").innerHTML = statsHtml();
  $("#recent").innerHTML = histRows(hist().map((x, i) => ({ ...x, _i: i })).slice(0, 5));
  bindHistRows(render);
  const filled = Object.keys(DOCS).map((doc) => {
    const done = F[doc].filter(([k]) => state.data[doc][k] !== "" && state.data[doc][k] !== undefined).length;
    return `<tr><td><a href="${DOCS[doc].route}">${DOCS[doc].title}</a></td><td>${done} of ${F[doc].length} fields filled</td></tr>`;
  }).join("");
  $("#draftCard").innerHTML = hasDraft(state.data)
    ? `<h3 style="margin-top:0">📝 Draft in progress${state.source ? ` <span class="mut">(${esc(state.source)})</span>` : ""}</h3>
       <p class="mut">Invoice <b>${esc(state.data.invoice.invoiceNumber || "(no number yet)")}</b> · Buyer <b>${esc(state.data.invoice.consigneeName || "—")}</b></p>
       <div class="table-wrap"><table>${filled}</table></div>
       <p class="row" style="margin-top:12px"><a class="btn" href="${ROUTES.invoice}">Continue the check →</a>
       <a class="btn alt" href="${ROUTES.result}">Go to review &amp; result</a></p>`
    : `<h3 style="margin-top:0">📝 No draft in progress</h3>
       <p class="mut">Start a new check, or load a sample to see how a result looks.</p>
       <p class="row"><a class="btn" href="${ROUTES.check}">✓ Start a new check</a>
       <a class="btn alt" href="${ROUTES.templates}">Browse samples &amp; templates</a></p>`;
  $("#installSlot").innerHTML = installCard(); bindInstall();
}
render();
