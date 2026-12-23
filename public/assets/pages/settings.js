import { $, esc, ROUTES, settings, setSettings, DEFAULT_SETTINGS, profile, hist, templates, download, alertBox, installCard, bindInstall, initShell } from "../app.js";
initShell();
const s = settings(), p = profile() || {};
$("#setCurrency").value = s.currency; $("#setIncoterm").value = s.incoterm; $("#setUnit").value = s.quantityUnit;
$("#setTolKg").value = s.weightToleranceKg; $("#setTolPct").value = s.weightTolerancePct;
$("#profName").value = p.name || ""; $("#profEmail").value = p.email || "";
$("#installSlot").innerHTML = installCard(); bindInstall();
function counts() {
  $("#dataCounts").textContent = `${hist().length} saved check(s) · ${templates().length} template(s) — all stored only in this browser/device.`;
}
counts();
$("#saveSettings").onclick = () => {
  setSettings({
    currency: $("#setCurrency").value.trim().toUpperCase() || DEFAULT_SETTINGS.currency,
    incoterm: $("#setIncoterm").value.trim().toUpperCase() || DEFAULT_SETTINGS.incoterm,
    quantityUnit: $("#setUnit").value.trim() || DEFAULT_SETTINGS.quantityUnit,
    weightToleranceKg: Math.max(0, Number($("#setTolKg").value) || DEFAULT_SETTINGS.weightToleranceKg),
    weightTolerancePct: Math.max(0, Number($("#setTolPct").value) || DEFAULT_SETTINGS.weightTolerancePct),
  });
  alertBox("✓ Settings saved on this device. New checks will start with these defaults.", "ok");
};
$("#resetSettings").onclick = () => { setSettings({ ...DEFAULT_SETTINGS }); location.reload(); };
$("#saveProfile").onclick = () => {
  localStorage.setItem("exportdoc.profile", JSON.stringify({ name: $("#profName").value.trim(), email: $("#profEmail").value.trim(), stub: true }));
  alertBox("✓ Local profile saved. Real accounts come later — no password was asked for or stored, and nothing was sent anywhere.", "ok");
  const btn = $("#authBtn"); if (btn) btn.textContent = $("#profName").value.trim() ? "👤 " + $("#profName").value.trim() : "Sign in";
};
$("#exportAll").onclick = () => download("exportdoc-my-data.json", JSON.stringify({
  exportedAt: new Date().toISOString(), settings: settings(), profile: profile(), history: hist(), templates: templates(),
}, null, 2), "application/json");
$("#clearDraft").onclick = () => {
  if (!confirm("Clear the current draft check on this device? History and templates are kept.")) return;
  sessionStorage.removeItem("exportdoc.wizard.v2"); localStorage.removeItem("exportdoc.draft");
  alertBox("✓ Draft cleared.", "ok");
};
$("#clearAll").onclick = () => {
  if (!confirm("Delete ALL ExportDoc data on this device (history, templates, draft, settings, profile)? This cannot be undone.")) return;
  for (const k of ["exportdoc.history", "exportdoc.templates", "exportdoc.draft", "exportdoc.settings", "exportdoc.profile"]) localStorage.removeItem(k);
  sessionStorage.removeItem("exportdoc.wizard.v2");
  alertBox(`✓ All local data deleted. <a href="${ROUTES.check}">Start a fresh check</a> whenever you are ready.`, "ok");
  counts();
};
