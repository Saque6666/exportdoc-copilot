// Shared glue for Vercel serverless functions: one Blob store per invocation,
// JSON body parsing, and the framework-free handlers in src/api-core.js.
import { createBlobStore } from "../src/blob-store.js";

export function store() { return createBlobStore(); }
export function send(res, r) {
  if (r.setCookie) res.setHeader("Set-Cookie", r.setCookie);
  res.status(r.status).json(r.json);
}
export async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body) { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}
export function query(req) {
  try { return Object.fromEntries(new URL(req.url, "http://x").searchParams); }
  catch { return req.query || {}; }
}
