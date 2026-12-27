// ExportDoc Copilot — API core: framework-free handlers shared by the local
// dev server (src/server.js) and the Vercel serverless functions (api/*).
// Every handler returns { status, json, setCookie? }. Nothing here touches
// HTTP directly, so the test suite can call handlers with a memory store.

import { checkDocuments } from "./checker.js";
import { extractDocument, parseFields } from "./extract.js";
import { StorageNotConfiguredError } from "./blob-store.js";
import {
  AuthError, createUser, authenticate, createSession, validateSession,
  destroySession, deleteAccount, sessionCookie, clearSessionCookie,
  tokenFromCookie, publicUser,
} from "./auth.js";
import { consistencySignal, consistencyFromDocuments, LRLINK_CONTRACT } from "./lrlink.js";

export const VERSION = "1.2.0";
export const ROUTES_LIST = ["/", "/dashboard", "/check", "/check/invoice", "/check/packing-list",
  "/check/bill-of-lading", "/check/result", "/history", "/templates", "/guide", "/help",
  "/about", "/contact", "/profile", "/notifications", "/settings", "/privacy", "/terms", "/offline"];

function fail(status, error, extra = {}) {
  return { status, json: { ok: false, error, ...extra } };
}
function okJson(body, status = 200, extra = {}) {
  return { status, json: { ok: true, ...body }, ...extra };
}
function storageError(e) {
  if (e instanceof StorageNotConfiguredError) {
    return fail(503, e.message, { code: "storage-not-configured" });
  }
  if (e instanceof AuthError) return fail(401, e.message, { code: e.code });
  return fail(500, e.message || "Server error");
}

export async function handleHealth(store, routes) {
  return okJson({
    service: "exportdoc-copilot", name: "ExportDoc Copilot", version: VERSION,
    mode: "live", pwa: true, multipage: true,
    storage: store.configured ? "blob" : "not-configured",
    storageDetail: store.configured
      ? "Vercel Blob private store (exportdoc-copilot-data): accounts, sessions and synced history persist server-side."
      : "Persistent storage is not configured: no Blob store connected, so accounts and history sync are unavailable; checks and on-device history still work.",
    auth: "real",
    features: ["pdf-text-extraction", "photo-ocr-in-browser", "accounts", "history-sync", "lrlink-consistency"],
    routes,
  });
}

export async function handleCheck(body) {
  const result = checkDocuments(body?.invoice, body?.packingList, body?.billOfLading, body?.options || {});
  return { status: 200, json: result };
}

export async function handleExtract(body) {
  const { fileName, mimeType, dataBase64, doc } = body || {};
  if (!dataBase64 || typeof dataBase64 !== "string") return fail(400, "No file data received (expected base64).");
  if (!["invoice", "packingList", "billOfLading"].includes(doc)) return fail(400, "Unknown document type.");
  if (dataBase64.length > 6_000_000) return fail(413, "That file is over 4 MB. Split the document or paste its text instead.");
  let buf;
  try { buf = Buffer.from(dataBase64, "base64"); } catch { return fail(400, "File data is not valid base64."); }
  if (!buf.length) return fail(400, "Empty file.");
  const res = extractDocument(buf, fileName || "document", mimeType || "", doc);
  if (!res.ok) return { status: 200, json: { ...res, fields: {}, found: [] } };
  const parsed = parseFields(res.text, doc);
  return { status: 200, json: { ...res, fields: parsed.fields, found: parsed.found } };
}

export async function handleConsistency(body, isGet) {
  if (isGet) return { status: 200, json: { ok: true, contract: LRLINK_CONTRACT } };
  if (body?.checkResult) {
    return { status: 200, json: consistencySignal(body.checkResult, body.invoiceNumber || "") };
  }
  if (body?.documents) {
    return { status: 200, json: consistencyFromDocuments(body.documents, body.invoiceNumber || "", body.options || {}) };
  }
  return fail(400, "Send { checkResult } (a result from POST /api/check) or { documents: { invoice, packingList, billOfLading } }.");
}

// --- auth ---------------------------------------------------------------
async function requireUser(store, req) {
  const user = await validateSession(store, tokenFromCookie(req));
  if (!user) throw new AuthError("Sign in to do that — your session is missing or expired.", "not-signed-in");
  return user;
}

export async function handleAuthMe(store, req) {
  try {
    const user = await validateSession(store, tokenFromCookie(req));
    return okJson(user ? { authenticated: true, user: publicUser(user), mode: "real" } : { authenticated: false, mode: "real", message: "Not signed in. Checks work without an account; sign in to sync history across devices." });
  } catch (e) { return storageError(e); }
}

export async function handleSignup(store, body) {
  try {
    const user = await createUser(store, body || {});
    const token = await createSession(store, user.id);
    return okJson({ user: publicUser(user), message: "Account created — signed in." }, 201, { setCookie: sessionCookie(token) });
  } catch (e) { return storageError(e); }
}

export async function handleLogin(store, body) {
  try {
    const user = await authenticate(store, body?.email, body?.password);
    const token = await createSession(store, user.id);
    return okJson({ user: publicUser(user), message: "Signed in." }, 200, { setCookie: sessionCookie(token) });
  } catch (e) { return storageError(e); }
}

export async function handleLogout(store, req) {
  try {
    await destroySession(store, tokenFromCookie(req));
    return okJson({ message: "Signed out." }, 200, { setCookie: clearSessionCookie() });
  } catch (e) { return storageError(e); }
}

export async function handleDeleteAccount(store, req) {
  try {
    const user = await requireUser(store, req);
    await deleteAccount(store, user.id);
    await destroySession(store, tokenFromCookie(req));
    return okJson({ message: "Account and synced history deleted." }, 200, { setCookie: clearSessionCookie() });
  } catch (e) { return storageError(e); }
}

// --- synced history -------------------------------------------------------
const HISTORY_PATH = (userId) => `users/${userId}/history.json`;
const MAX_HISTORY = 50;
function cleanEntry(e) {
  if (!e || typeof e !== "object") return null;
  const at = Number(e.at);
  const score = Number(e.score);
  if (!Number.isFinite(at) || !Number.isFinite(score)) return null;
  return {
    at, ok: e.ok === true, score: Math.max(0, Math.min(100, Math.round(score))),
    errors: Number(e.errors) || 0, warnings: Number(e.warnings) || 0,
    invoiceNumber: String(e.invoiceNumber || ""), consignee: String(e.consignee || ""),
    data: e.data && typeof e.data === "object" ? e.data : null,
    result: e.result && typeof e.result === "object" ? e.result : null,
  };
}

export async function handleHistoryGet(store, req) {
  try {
    const user = await requireUser(store, req);
    const doc = await store.getJson(HISTORY_PATH(user.id));
    return okJson({ entries: doc?.entries || [], synced: true });
  } catch (e) { return storageError(e); }
}

export async function handleHistoryPost(store, req, body) {
  try {
    const user = await requireUser(store, req);
    const incoming = []
      .concat(body?.entry ? [body.entry] : [])
      .concat(Array.isArray(body?.entries) ? body.entries : [])
      .map(cleanEntry).filter(Boolean);
    if (!incoming.length) return fail(400, "No valid check entries to save.");
    const doc = (await store.getJson(HISTORY_PATH(user.id))) || { entries: [] };
    const seen = new Set(doc.entries.map((e) => `${e.at}:${e.invoiceNumber}`));
    for (const e of incoming) if (!seen.has(`${e.at}:${e.invoiceNumber}`)) { doc.entries.unshift(e); seen.add(`${e.at}:${e.invoiceNumber}`); }
    doc.entries.sort((a, b) => b.at - a.at);
    doc.entries = doc.entries.slice(0, MAX_HISTORY);
    await store.putJson(HISTORY_PATH(user.id), { entries: doc.entries, updatedAt: Date.now() });
    return okJson({ saved: incoming.length, total: doc.entries.length, synced: true });
  } catch (e) { return storageError(e); }
}

export async function handleHistoryDelete(store, req, query) {
  try {
    const user = await requireUser(store, req);
    if (query?.all === "1" || query?.all === "true") {
      await store.deleteJson(HISTORY_PATH(user.id));
      return okJson({ deleted: "all" });
    }
    const at = Number(query?.at);
    if (!Number.isFinite(at)) return fail(400, "Pass ?at=<timestamp> of the entry to delete, or ?all=1 to clear synced history.");
    const doc = (await store.getJson(HISTORY_PATH(user.id))) || { entries: [] };
    const before = doc.entries.length;
    doc.entries = doc.entries.filter((e) => e.at !== at);
    await store.putJson(HISTORY_PATH(user.id), { entries: doc.entries, updatedAt: Date.now() });
    return okJson({ deleted: before - doc.entries.length });
  } catch (e) { return storageError(e); }
}
