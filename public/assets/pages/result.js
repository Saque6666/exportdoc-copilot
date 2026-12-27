import { $, $$, esc, DOCS, F, ROUTES, loadState, saveState, hasDraft, progressHtml, resultHtml, bindResultActions, runCheck, alertBox, initShell, lrlinkSignal } from "../app.js";
initShell();
$("#progress").innerHTML = progressHtml(5);
const state = loadState();
const flash = sessionStorage.getItem("exportdoc.flash");
if (flash) { sessionStorage.removeItem("exportdoc.flash"); alertBox(flash); }

/* LRLink receivable signal: how much this document set can be trusted for
   advancing a receivable. Server-computed; shown only when online. */
async function renderLrlink() {
  const panel = $("#lrlinkPanel"); if (!panel) return;
  panel.innerHTML = "";
  if (!state.result) return;
  try {
    const s = await lrlinkSignal(state);
    if (!s) return;
    const tone = s.receivableRisk === "low" ? "pass" : s.receivableRisk === "medium" ? "fail" : "fail";
    const icon = s.receivableRisk === "low" ? "✓" : s.receivableRisk === "medium" ? "◐" : "✗";
    panel.innerHTML = `<div class="card" style="background:var(--greenbg)"><h3 style="margin-top:0">🔗 Receivable consistency — LRLink signal</h3>
      <p style="margin:6px 0"><b class="${tone}">${icon} ${s.documentConsistencyScore}/100 · ${s.receivableRisk.toUpperCase()} risk</b> — ${esc(s.signal)}</p>
      <p class="mut" style="margin:0">What LRLink does with this: <b>${esc(s.recommendedAction.replaceAll("-", " "))}</b>. This is a document-consistency signal only — not a credit score and not a guarantee of payment. Contract: <a href="/api/lrlink/consistency">GET /api/lrlink/consistency</a>.</p></div>`;
  } catch { /* offline: no panel, the check result above is complete on its own */ }
}

function render() {
  const rows = Object.keys(DOCS).map((doc) => {
    const filled = F[doc].filter(([k]) => state.data[doc][k] !== "" && state.data[doc][k] !== undefined).length;
    const missing = F[doc].filter((f) => f[4] && !state.data[doc][f[0]]).map((f) => f[1]);
    return `<tr><td><b>${DOCS[doc].title}</b></td><td>${filled} of ${F[doc].length} fields filled</td>
      <td>${missing.length ? `<span class="fail">Missing: ${esc(missing.join(", "))}</span>` : '<span class="pass">All key fields present ✓</span>'}</td>
      <td><a class="btn alt small" href="${DOCS[doc].route}">Edit</a></td></tr>`;
  }).join("");
  $("#reviewTable").innerHTML = `<div class="table-wrap"><table><tr><th>Document</th><th>Filled in</th><th>Key fields</th><th></th></tr>${rows}</table></div>`;
  $("#runBtn").textContent = state.result ? "Check again ✓" : "Run the check ✓";
  $("#result").innerHTML = state.result ? resultHtml(state.result)
    : hasDraft(state.data)
      ? `<div class="empty"><span class="empty-ico">🏁</span><b>Not checked yet.</b><br>Press <b>Run the check</b> above. Your result will appear here in plain English: what matches, what must be fixed, and how to fix each item.</div>`
      : `<div class="empty"><span class="empty-ico">🧾</span><b>Nothing to check yet.</b><br>Enter your three documents first — or load a sample to see a result in 10 seconds.<br><br>
         <a class="btn" href="${ROUTES.check}">Start a check</a> <a class="btn alt" href="${ROUTES.templates}">Try a sample</a></div>`;
  if (state.result) bindResultActions(state);
  renderLrlink();
}
async function doRun() {
  const btn = $("#runBtn"); btn.disabled = true;
  btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> Checking…'; alertBox("Checking all three documents against each other…"); $("#result").innerHTML = '<div class="skeleton" aria-label="Checking your documents"></div>';
  try {
    const offline = await runCheck(state);
    alertBox(offline ? "✓ Checked on this device (offline mode) — same rules as the server." : "", offline ? "ok" : undefined);
  } catch (e) {
    alertBox(`<b>The check could not run.</b> ${esc(e.message)}. Your entries are saved as a draft on this device — press “Run the check” again when you are back online.`, "err");
  }
  btn.disabled = false; render();
}
$("#runBtn").onclick = doRun;
render();
if (new URLSearchParams(location.search).get("run") === "1" && hasDraft(state.data) && !state.result) doRun();
