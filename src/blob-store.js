// ExportDoc Copilot — persistent storage adapter on Vercel Blob (private store).
//
// The store is provisioned in Vercel (store "exportdoc-copilot-data", private,
// connected to this project) and the server functions authenticate with the
// BLOB_READ_WRITE_TOKEN env var Vercel adds automatically. No npm SDK: the
// raw Blob REST API (https://blob.vercel-storage.com, x-api-version: 13).
//
// Interface (JSON documents, keyed by path):
//   getJson(path) -> parsed JSON | null
//   putJson(path, value) -> void (overwrite)
//   deleteJson(path) -> void
//   listJson(prefix) -> [{ path, url }]  (paths starting with prefix)
//   configured -> boolean
//
// Wire format (verified against @vercel/blob 3.0.1 source): the upload
// access level travels as the `x-vercel-blob-access` header (NOT `access` —
// sending `access` is silently ignored and the store defaults to public,
// which a private store rejects with 400). API version 13.
//
// When the token is absent (local dev without `vercel env pull`, or a
// deployment where the store was never connected) every operation throws
// StorageNotConfiguredError — callers must answer 503 with a plain message,
// never pretend the data was saved. createMemoryStore() is the same
// interface backed by a Map, used by the test suite.

const API = "https://blob.vercel-storage.com";

export class StorageNotConfiguredError extends Error {
  constructor() {
    super("Persistent storage is not configured: no BLOB_READ_WRITE_TOKEN. Sign in and history sync are unavailable until the Vercel Blob store is connected to this project.");
    this.name = "StorageNotConfiguredError";
    this.code = "storage-not-configured";
  }
}

export function createBlobStore({ token, fetchImpl = globalThis.fetch } = {}) {
  const t = token ?? process.env.BLOB_READ_WRITE_TOKEN ?? "";
  const headers = () => {
    if (!t) throw new StorageNotConfiguredError();
    return { authorization: `Bearer ${t}`, "x-api-version": "13" };
  };
  const check = async (res, what) => {
    if (res.ok) return res;
    const body = await res.text().catch(() => "");
    throw new Error(`Blob store ${what} failed (${res.status}): ${body.slice(0, 200)}`);
  };

  async function listBlobs(prefix) {
    const url = `${API}/?prefix=${encodeURIComponent(prefix)}&limit=1000`;
    const res = await check(await fetchImpl(url, { headers: headers() }), "list");
    const data = await res.json();
    return (data.blobs || []).map((b) => ({ path: b.pathname, url: b.url }));
  }

  async function getJson(path) {
    const found = await listBlobs(path);
    const exact = found.find((b) => b.path === path);
    if (!exact) return null;
    // Private-blob downloads pass through Vercel's CDN, which caches by URL
    // (uploads default to a 1-month cache). `?cache=0` is the SDK's own
    // bypass for private reads (see @vercel/blob get({ useCache: false }));
    // without it, a re-read after an overwrite can return the stale copy.
    const sep = exact.url.includes("?") ? "&" : "?";
    const res = await check(await fetchImpl(`${exact.url}${sep}cache=0`, { headers: headers() }), "download");
    return await res.json();
  }

  async function putJson(path, value) {
    const url = `${API}/?pathname=${encodeURIComponent(path)}`;
    const res = await fetchImpl(url, {
      method: "PUT",
      headers: {
        ...headers(),
        "x-content-type": "application/json",
        "x-add-random-suffix": "0",
        "x-allow-overwrite": "1",
        "x-cache-control-max-age": "60",
        "x-vercel-blob-access": "private",
      },
      body: JSON.stringify(value),
    });
    await check(res, "upload");
  }

  async function deleteJson(path) {
    const found = await listBlobs(path);
    const exact = found.find((b) => b.path === path);
    if (!exact) return;
    const res = await fetchImpl(`${API}/delete`, {
      method: "POST",
      headers: { ...headers(), "content-type": "application/json" },
      body: JSON.stringify({ urls: [exact.url] }),
    });
    await check(res, "delete");
  }

  return {
    configured: Boolean(t),
    getJson, putJson, deleteJson,
    listJson: (prefix) => listBlobs(prefix),
  };
}

export function createMemoryStore() {
  const map = new Map();
  return {
    configured: true,
    async getJson(path) {
      const v = map.get(path);
      return v === undefined ? null : JSON.parse(JSON.stringify(v));
    },
    async putJson(path, value) { map.set(path, JSON.parse(JSON.stringify(value))); },
    async deleteJson(path) { map.delete(path); },
    async listJson(prefix) {
      return [...map.keys()].filter((k) => k.startsWith(prefix)).map((path) => ({ path, url: "memory://" + path }));
    },
    _dump: () => map,
  };
}
