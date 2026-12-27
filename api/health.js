import { store, send } from "./_lib.js";
import { handleHealth, ROUTES_LIST } from "../src/api-core.js";
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ ok: false, error: "method not allowed" });
  return send(res, await handleHealth(store(), ROUTES_LIST));
}
