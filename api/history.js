import { store, send, readBody, query } from "./_lib.js";
import { handleHistoryGet, handleHistoryPost, handleHistoryDelete } from "../src/api-core.js";
export default async function handler(req, res) {
  const s = store();
  if (req.method === "GET") return send(res, await handleHistoryGet(s, req));
  if (req.method === "POST") return send(res, await handleHistoryPost(s, req, await readBody(req)));
  if (req.method === "DELETE") return send(res, await handleHistoryDelete(s, req, query(req)));
  return res.status(405).json({ ok: false, error: "method not allowed" });
}
