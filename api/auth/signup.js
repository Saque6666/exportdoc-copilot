import { store, send, readBody } from "../_lib.js";
import { handleSignup } from "../../src/api-core.js";
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "method not allowed" });
  return send(res, await handleSignup(store(), await readBody(req)));
}
