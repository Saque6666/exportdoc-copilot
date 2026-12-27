import { readBody, send } from "./_lib.js";
import { handleExtract } from "../src/api-core.js";
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "method not allowed" });
  return send(res, await handleExtract(await readBody(req)));
}
