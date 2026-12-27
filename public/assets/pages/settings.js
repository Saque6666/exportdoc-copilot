import { $, $$, esc, ROUTES, settings, setSettings, DEFAULT_SETTINGS, profile, hist, templates, notifs, download, alertBox, toast, confirmDialog, applyTheme, renderAuthChip, installCard, bindInstall, initShell } from "../app.js";
initShell();
const s = settings(), p = profile() || {};
$("#setCurrency").value = s.currency; $("#setIncoterm").value = s.incoterm; $("#setUnit").value = s.quantityUnit;
$("#setTolKg").value = s.weightToleranceKg; $("#setTolPct").value = s.weightTolerancePct;
$("#profName").value = p.name || ""; $("#profEmail").value = p.email || "";
$("#setNotifyChecks").checked = s.notifyChecks !== false;
$("#setNotifyTips").checked = s.notifyTips !== false;
function paintAppearance() {
  $$("[data-appearance]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.appearance === (settings().appearance || "system"))));
}
paintAppearance();
$$("[data-appearance]").forEach((b) => b.onclick = () => {
  setSettings({ ...settings(), appearance: b.dataset.appearance }); applyTheme(); paintAppearance();
  toast("✓ Appearance saved — " + b.textContent.trim() + ".");
});
for (const [id, key] of [["#setNotifyChecks", "notifyChecks"], ["#setNotifyTips", "notifyTips"]])
  $(id).onchange = (e) => { setSettings({ ...settings(), [key]: e.target.checked }); toast("✓ Notification preference saved."); };
$("#installSlot").innerHTML = installCard(); bindInstall();
function counts() {
  $("#dataCounts").textContent = `${hist().length} saved check(s) · ${templates().length} template(s) · ${notifs().length} notification(s) — all stored only in this browser/device.`;
}
counts();
$("#saveSettings").onclick = () => {
  setSettings({ ...settings(),
    currency: $("#setCurrency").value.trim().toUpperCase() || DEFAULT_SETTINGS.currency,
    incoterm: $("#setIncoterm").value.trim().toUpperCase() || DEFAULT_SETTINGS.incoterm,
    quantityUnit: $("#setUnit").value.trim() || DEFAULT_SETTINGS.quantityUnit,
    weightToleranceKg: Math.max(0, Number($("#setTolKg").value) || DEFAULT_SETTINGS.weightToleranceKg),
    weightTolerancePct: Math.max(0, Number($("#setTolPct").value) || DEFAULT_SETTINGS.weightTolerancePct),
  });
  toast("✓ Settings saved."); alertBox("✓ Settings saved on this device. New checks will start with these defaults.", "ok");
};
$("#resetSettings").onclick = async () => {
  if (!await confirmDialog({ title: "Reset settings to defaults?", body: "Currency, Incoterm, unit, weight tolerance, appearance and notification preferences return to defaults. History and templates are kept.", confirmLabel: "Reset settings" })) return;
  setSettings({ ...DEFAULT_SETTINGS }); location.reload();
};
$("#saveProfile").onclick = () => {
  const prev = profile() || {};
  localStorage.setItem("exportdoc.profile", JSON.stringify({ ...prev, name: $("#profName").value.trim(), email: $("#profEmail").value.trim() }));
  renderAuthChip(); toast("✓ Local profile saved.");
  alertBox("✓ Local profile saved on this device. To sync history across devices, create an account from your <a href=\"/profile\">Profile page</a>.", "ok");
};
$("#exportAll").onclick = () => { download("exportdoc-my-data.json", JSON.stringify({
  exportedAt: new Date().toISOString(), settings: settings(), profile: profile(), history: hist(), templates: templates(), notifications: notifs(),
}, null, 2), "application/json"); toast("⬇ Your data file is downloading."); };
$("#clearDraft").onclick = async () => {
  if (!await confirmDialog({ title: "Clear the current draft?", body: "The in-progress check on this device will be cleared. History and templates are kept.", confirmLabel: "Clear draft", danger: true })) return;
  sessionStorage.removeItem("exportdoc.wizard.v2"); localStorage.removeItem("exportdoc.draft");
  toast("✓ Draft cleared."); alertBox("✓ Draft cleared.", "ok");
};
$("#clearAll").onclick = async () => {
  if (!await confirmDialog({ title: "Delete ALL local data?", body: "History, templates, draft, settings, profile and notifications on this device will be deleted. This cannot be undone — export first if you need them.", confirmLabel: "Delete everything", danger: true })) return;
  for (const k of ["exportdoc.history", "exportdoc.templates", "exportdoc.draft", "exportdoc.settings", "exportdoc.profile", "exportdoc.notifications", "exportdoc.onboarded", "exportdoc.welcomed"]) localStorage.removeItem(k);
  sessionStorage.removeItem("exportdoc.wizard.v2");
  applyTheme(); renderAuthChip(); counts();
  toast("✓ All local data deleted.");
  alertBox(`✓ All local data deleted. <a href="${ROUTES.check}">Start a fresh check</a> whenever you are ready.`, "ok");
};
