import { $, esc, ROUTES, profile, statsHtml, initials, toast, confirmDialog, renderAuthChip, showOnboarding, initShell } from "../app.js";
initShell();
function render() {
  const p = profile() || {};
  $("#profAvatar").textContent = p.name ? initials(p.name) : "?";
  $("#profHeading").textContent = p.name || "Your profile";
  $("#profSub").textContent = [p.email, p.company, p.country].filter(Boolean).join(" · ")
    || "A local profile on this device — no account, no password.";
  $("#profName").value = p.name || ""; $("#profEmail").value = p.email || "";
  $("#profCompany").value = p.company || ""; $("#profCountry").value = p.country || "";
  $("#profStats").innerHTML = statsHtml();
  $("#profRemove").disabled = !profile();
}
render();
$("#profSave").onclick = () => {
  const name = $("#profName").value.trim(), email = $("#profEmail").value.trim();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast("⚠️ That email does not look complete."); $("#profEmail").focus(); return; }
  localStorage.setItem("exportdoc.profile", JSON.stringify({ name, email,
    company: $("#profCompany").value.trim(), country: $("#profCountry").value.trim(), stub: true }));
  renderAuthChip(); render(); toast("✓ Profile saved on this device.");
};
$("#profRemove").onclick = async () => {
  if (!await confirmDialog({ title: "Remove local profile?", body: "Your name, email, company and country will be removed from this device. History, templates and settings are kept.", confirmLabel: "Remove profile", danger: true })) return;
  localStorage.removeItem("exportdoc.profile"); renderAuthChip(); render(); toast("✓ Local profile removed.");
};
$("#profTour").onclick = () => showOnboarding();
