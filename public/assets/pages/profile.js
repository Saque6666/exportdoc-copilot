import { $, esc, ROUTES, profile, statsHtml, initials, toast, confirmDialog, renderAuthChip, showOnboarding, initShell, authMe, signUp, signIn, signOut, deleteAccount, syncHistoryFromServer } from "../app.js";
initShell();
let me = null;
async function render() {
  me = await authMe().catch(() => ({ authenticated: false }));
  const p = profile() || {};
  const name = me?.authenticated ? me.user.name : p.name;
  const email = me?.authenticated ? me.user.email : p.email;
  $("#profAvatar").textContent = name ? initials(name) : "?";
  $("#profHeading").textContent = name || "Your profile";
  $("#profSub").textContent = me?.authenticated
    ? [email, p.company, p.country].filter(Boolean).join(" · ") || "Signed in."
    : [email, p.company, p.country].filter(Boolean).join(" · ") || "Not signed in — checks work fully without an account.";
  $("#profTags").innerHTML = me?.authenticated
    ? '<span class="tag" style="background:var(--greenbg);color:var(--green)">Signed in — history syncs</span>'
    : '<span class="tag warn-tag">Not signed in</span>';
  $("#profName").value = name || ""; $("#profEmail").value = email || "";
  $("#profCompany").value = p.company || ""; $("#profCountry").value = p.country || "";
  $("#profStats").innerHTML = statsHtml();
  $("#profSignUp").hidden = !!me?.authenticated;
  $("#profSignIn").hidden = !!me?.authenticated;
  $("#profSignOut").hidden = !me?.authenticated;
  $("#profDelete").hidden = !me?.authenticated;
  $("#profPass").closest(".field").hidden = !!me?.authenticated;
  $("#accountBlurb").textContent = me?.authenticated
    ? `Signed in as ${me.user.name} (${me.user.email}). Your check history syncs to this account and follows you across devices.`
    : "Create a free account (email + password) to sync your check history across devices. Your password is hashed on the server and never stored in plain text. Checks work fully without an account.";
  $("#profRemove").disabled = !profile();
}
function saveLocalProfile() {
  localStorage.setItem("exportdoc.profile", JSON.stringify({
    name: $("#profName").value.trim(), email: $("#profEmail").value.trim(),
    company: $("#profCompany").value.trim(), country: $("#profCountry").value.trim(),
  }));
  renderAuthChip();
}
const creds = () => ({ name: $("#profName").value.trim(), email: $("#profEmail").value.trim(), password: $("#profPass").value });
function validCreds(needName) {
  const c = creds();
  if (needName && !c.name) { toast("⚠️ Please enter your name."); $("#profName").focus(); return null; }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) { toast("⚠️ That email does not look complete."); $("#profEmail").focus(); return null; }
  if (!c.password || c.password.length < 8) { toast("⚠️ Password must be at least 8 characters."); $("#profPass").focus(); return null; }
  return c;
}
$("#profSignUp").onclick = async () => {
  const c = validCreds(true); if (!c) return;
  try {
    await signUp(c); saveLocalProfile();
    toast("✓ Account created — signed in. Your history will sync across devices.");
    render();
  } catch (e) { toast("⚠️ " + e.message); }
};
$("#profSignIn").onclick = async () => {
  const c = validCreds(false); if (!c) return;
  try {
    await signIn(c); saveLocalProfile();
    await syncHistoryFromServer().catch(() => {});
    toast("✓ Signed in — your synced history is loaded.");
    render();
  } catch (e) { toast("⚠️ " + e.message); }
};
$("#profSignOut").onclick = async () => {
  await signOut(); toast("✓ Signed out. Your checks stay on this device."); render();
};
$("#profDelete").onclick = async () => {
  if (!await confirmDialog({ title: "Delete your account?", body: "Your account and all synced history will be deleted from the server. Your on-device history, templates and settings stay until you clear them in Settings.", confirmLabel: "Delete account", danger: true })) return;
  try { await deleteAccount(); toast("✓ Account and synced history deleted."); render(); }
  catch (e) { toast("⚠️ " + e.message); }
};
$("#profRemove").onclick = async () => {
  if (!await confirmDialog({ title: "Remove local profile?", body: "Your name, email, company and country will be removed from this device. History, templates and settings are kept.", confirmLabel: "Remove profile", danger: true })) return;
  localStorage.removeItem("exportdoc.profile"); renderAuthChip(); render(); toast("✓ Local profile removed.");
};
$("#profTour").onclick = () => showOnboarding();
render();
