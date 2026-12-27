import { store, send } from "../_lib.js";
import { handleAuthMe } from "../../src/api-core.js";
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ ok: false, error: "method not allowed" });
  return send(res, await handleAuthMe(store(), req));
}
