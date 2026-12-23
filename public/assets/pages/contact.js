import { $, esc, profile, toast, initShell } from "../app.js";
initShell();
const p = profile(); if (p?.name) $("#ctName").value = p.name;
$("#ctCopy").onclick = async () => {
  const msg = $("#ctMsg").value.trim();
  if (!msg) { $("#ctOut").innerHTML = '<div class="errbox"><b>Write a message first</b> — a sentence or two about what happened is enough.</div>'; $("#ctMsg").focus(); return; }
  const text = `ExportDoc Copilot — ${$("#ctTopic").value}\nFrom: ${$("#ctName").value.trim() || "(no name)"}\n\n${msg}`;
  try {
    await navigator.clipboard.writeText(text);
    $("#ctOut").innerHTML = '<div class="okbox">✓ Message copied. Paste it into a <a href="https://github.com/Saque6666/exportdoc-copilot/issues" target="_blank" rel="noopener">GitHub issue</a> or any email/chat to send it. Nothing was sent from this page.</div>';
    toast("✓ Message copied.");
  } catch {
    $("#ctOut").innerHTML = `<div class="warn"><b>Copy was blocked by the browser.</b> Select and copy this text manually:<pre style="white-space:pre-wrap">${esc(text)}</pre></div>`;
  }
};
