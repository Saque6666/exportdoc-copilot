import { readBody, send } from "../_lib.js";
import { handleConsistency } from "../../src/api-core.js";
export default async function handler(req, res) {
  if (req.method === "GET") return send(res, await handleConsistency(null, true));
  if (req.method === "POST") return send(res, await handleConsistency(await readBody(req), false));
  return res.status(405).json({ ok: false, error: "method not allowed" });
}
