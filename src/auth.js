// ExportDoc Copilot — real accounts: email + password auth with server-side
// sessions, stored in the Blob-backed store (see blob-store.js).
//
// Security, plainly: passwords are never stored — only a scrypt hash with a
// per-user random salt (Node's built-in crypto, no dependencies). Sessions
// are 256-bit random tokens; only the SHA-256 of a token is stored, so a
// leaked store dump cannot be replayed as a session. The session token
// travels in an HttpOnly, Secure, SameSite=Lax cookie; the browser never
// sees the password hash. Sessions expire after 30 days and can be revoked
// (sign out / delete account).
//
// Data layout in the store:
//   users/by-email/<sha256(lowercase email)>.json  -> { userId }
//   users/<userId>.json                            -> { id, email, name, createdAt, passwordHash }
//   sessions/<sha256(token)>.json                  -> { userId, createdAt, expiresAt }
//   users/<userId>/history.json                    -> { entries: [check entries] }

import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";

export class AuthError extends Error {
  constructor(message, code = "auth-failed") {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}

const SESSION_DAYS = 30;
const sha256 = (s) => createHash("sha256").update(s).digest("hex");
export const sessionCookieName = "exportdoc_session";

export function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}
export function verifyPassword(password, stored) {
  try {
    const [, salt, hash] = String(stored).split(":");
    const mine = scryptSync(password, salt, 64);
    const theirs = Buffer.from(hash, "hex");
    return mine.length === theirs.length && timingSafeEqual(mine, theirs);
  } catch { return false; }
}

export function validEmail(email) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email || "").trim());
}
export function validPassword(password) {
  return typeof password === "string" && password.length >= 8;
}

export async function createUser(store, { email, name, password }) {
  email = String(email || "").trim().toLowerCase();
  name = String(name || "").trim();
  if (!validEmail(email)) throw new AuthError("That email address does not look complete.", "bad-email");
  if (!validPassword(password)) throw new AuthError("Password must be at least 8 characters.", "bad-password");
  if (!name) throw new AuthError("Please enter your name.", "bad-name");
  const emailKey = `users/by-email/${sha256(email)}.json`;
  if (await store.getJson(emailKey)) throw new AuthError("An account with that email already exists. Sign in instead.", "email-taken");
  const id = randomBytes(16).toString("hex");
  const user = { id, email, name, createdAt: Date.now(), passwordHash: hashPassword(password) };
  await store.putJson(`users/${id}.json`, user);
  await store.putJson(emailKey, { userId: id });
  return { id, email, name, createdAt: user.createdAt };
}

export async function authenticate(store, email, password) {
  email = String(email || "").trim().toLowerCase();
  const idx = await store.getJson(`users/by-email/${sha256(email)}.json`);
  if (!idx) throw new AuthError("No account with that email. Check the spelling, or create an account.", "no-account");
  const user = await store.getJson(`users/${idx.userId}.json`);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new AuthError("Wrong password for that email.", "wrong-password");
  }
  return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt };
}

export async function createSession(store, userId) {
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  await store.putJson(`sessions/${sha256(token)}.json`, {
    userId, createdAt: now, expiresAt: now + SESSION_DAYS * 864e5,
  });
  return token;
}

export async function validateSession(store, token) {
  if (!token || typeof token !== "string") return null;
  const rec = await store.getJson(`sessions/${sha256(token)}.json`);
  if (!rec) return null;
  if (rec.expiresAt < Date.now()) { await store.deleteJson(`sessions/${sha256(token)}.json`).catch(() => {}); return null; }
  const user = await store.getJson(`users/${rec.userId}.json`);
  if (!user) return null;
  return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt };
}

export async function destroySession(store, token) {
  if (!token) return;
  await store.deleteJson(`sessions/${sha256(token)}.json`).catch(() => {});
}

export async function deleteAccount(store, userId) {
  const user = await store.getJson(`users/${userId}.json`);
  if (!user) return;
  await store.deleteJson(`users/by-email/${sha256(user.email)}.json`).catch(() => {});
  await store.deleteJson(`users/${userId}/history.json`).catch(() => {});
  await store.deleteJson(`users/${userId}.json`).catch(() => {});
  // Sessions for this user are left to expire (30 days max); their token
  // hash alone cannot reveal the user, and validateSession finds no user.
}

export function sessionCookie(token) {
  const attrs = [
    `${sessionCookieName}=${token}`,
    "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${SESSION_DAYS * 86400}`,
  ];
  if (process.env.NODE_ENV === "production" || process.env.VERCEL) attrs.push("Secure");
  return attrs.join("; ");
}
export function clearSessionCookie() {
  return `${sessionCookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
export function tokenFromCookie(req) {
  const raw = req.headers?.cookie || "";
  const m = raw.match(new RegExp(`(?:^|;\\s*)${sessionCookieName}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}
export function publicUser(user) {
  return user ? { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt } : null;
}
