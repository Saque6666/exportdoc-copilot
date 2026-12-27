import test from "node:test"; import assert from "node:assert/strict";
import { createMemoryStore, createBlobStore, StorageNotConfiguredError } from "../src/blob-store.js";
import {
  hashPassword, verifyPassword, validEmail, validPassword,
  createUser, authenticate, createSession, validateSession, destroySession, deleteAccount,
} from "../src/auth.js";

test("passwords: scrypt hash verifies, wrong password fails, format is salted", () => {
  const h1 = hashPassword("correct-horse-battery");
  const h2 = hashPassword("correct-horse-battery");
  assert.notEqual(h1, h2, "same password must hash differently (random salt)");
  assert.match(h1, /^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.equal(verifyPassword("correct-horse-battery", h1), true);
  assert.equal(verifyPassword("wrong-password", h1), false);
  assert.equal(verifyPassword("correct-horse-battery", "garbage"), false);
  assert.equal(validPassword("short"), false);
  assert.equal(validPassword("long-enough-1"), true);
  assert.equal(validEmail("a@b"), false);
  assert.equal(validEmail("ace@example.com"), true);
});

test("accounts: signup -> login -> session -> logout, duplicates rejected", async () => {
  const store = createMemoryStore();
  const user = await createUser(store, { email: "Ace@Example.com", name: "Ace", password: "s3cret-password" });
  assert.equal(user.email, "ace@example.com", "email is lowercased");
  assert.equal(user.passwordHash, undefined, "hash never leaves the store record via createUser");
  const stored = await store.getJson(`users/${user.id}.json`);
  assert.match(stored.passwordHash, /^scrypt:/);
  assert.equal(stored.passwordHash.includes("s3cret-password"), false, "plain password is not stored");

  await assert.rejects(createUser(store, { email: "ace@example.com", name: "Ace 2", password: "another-pass-1" }), /already exists/);
  await assert.rejects(createUser(store, { email: "bad", name: "X", password: "long-enough-1" }), /email/);
  await assert.rejects(createUser(store, { email: "new@example.com", name: "X", password: "short" }), /8 characters/);

  const authed = await authenticate(store, "ace@example.com", "s3cret-password");
  assert.equal(authed.id, user.id);
  await assert.rejects(authenticate(store, "ace@example.com", "wrong-pass-1"), /Wrong password/);
  await assert.rejects(authenticate(store, "nobody@example.com", "whatever-12"), /No account/);

  const token = await createSession(store, user.id);
  assert.equal(typeof token, "string"); assert.equal(token.length, 64);
  const who = await validateSession(store, token);
  assert.equal(who?.email, "ace@example.com");
  const sessions = await store.listJson("sessions/");
  assert.equal(sessions.length, 1);
  assert.ok(!sessions[0].path.includes(token), "raw token is not a stored path");
  await destroySession(store, token);
  assert.equal(await validateSession(store, token), null);
  assert.equal(await validateSession(store, "nope"), null);

  await deleteAccount(store, user.id);
  assert.equal(await store.getJson(`users/${user.id}.json`), null);
  await assert.rejects(authenticate(store, "ace@example.com", "s3cret-password"), /No account/);
});

test("blob store: memory store CRUD + list; blob client needs a token", async () => {
  const mem = createMemoryStore();
  assert.equal(mem.configured, true);
  assert.equal(await mem.getJson("a/b.json"), null);
  await mem.putJson("a/b.json", { x: 1 });
  assert.deepEqual(await mem.getJson("a/b.json"), { x: 1 });
  await mem.putJson("a/b.json", { x: 2 });
  assert.deepEqual(await mem.getJson("a/b.json"), { x: 2 }, "overwrite works");
  await mem.putJson("a/c.json", { y: 1 });
  assert.deepEqual((await mem.listJson("a/")).map((b) => b.path).sort(), ["a/b.json", "a/c.json"]);
  await mem.deleteJson("a/b.json");
  assert.equal(await mem.getJson("a/b.json"), null);

  const noToken = createBlobStore({ token: "" });
  assert.equal(noToken.configured, false);
  await assert.rejects(noToken.getJson("x.json"), StorageNotConfiguredError);
  await assert.rejects(noToken.putJson("x.json", {}), /not configured/);
});

test("blob store: REST client speaks the real Blob API (mocked fetch)", async () => {
  const calls = [];
  const storeUrl = "https://store_test.private.blob.vercel-storage.com/users/u1/history.json";
  const fetchImpl = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || "GET", headers: opts.headers || {}, body: opts.body });
    if (url.startsWith("https://blob.vercel-storage.com/?prefix=")) {
      const prefix = new URL(url).searchParams.get("prefix");
      return { ok: true, json: async () => ({ blobs: prefix === "users/u1/history.json" ? [{ pathname: "users/u1/history.json", url: storeUrl }] : [] }) };
    }
    if (url === storeUrl || url === storeUrl + "?cache=0") return { ok: true, json: async () => ({ entries: [{ at: 1 }] }) };
    if (url.startsWith("https://blob.vercel-storage.com/?pathname=")) {
      return { ok: true, json: async () => ({ url: storeUrl, pathname: "users/u1/history.json" }) };
    }
    if (url === "https://blob.vercel-storage.com/delete") return { ok: true, json: async () => ({}) };
    return { ok: false, status: 404, text: async () => "not found" };
  };
  const store = createBlobStore({ token: "vercel_blob_rw_TEST", fetchImpl });
  assert.equal(store.configured, true);
  assert.deepEqual(await store.getJson("users/u1/history.json"), { entries: [{ at: 1 }] });
  const getCall = calls.find((c) => c.url === storeUrl + "?cache=0");
  assert.ok(getCall, "private download bypasses the CDN cache (?cache=0) so overwrites are visible immediately");
  await store.putJson("users/u1/history.json", { entries: [] });
  const put = calls.find((c) => c.method === "PUT");
  assert.ok(put, "put called");
  assert.equal(put.headers.authorization, "Bearer vercel_blob_rw_TEST");
  assert.equal(put.headers["x-api-version"], "13");
  assert.equal(put.headers["x-vercel-blob-access"], "private");
  assert.equal(put.headers["x-allow-overwrite"], "1");
  assert.equal(put.headers["x-add-random-suffix"], "0");
  await store.deleteJson("users/u1/history.json");
  const del = calls.find((c) => c.url.endsWith("/delete"));
  assert.ok(del, "delete called");
  assert.deepEqual(JSON.parse(del.body).urls, [storeUrl]);
});
