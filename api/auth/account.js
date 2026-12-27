import { store, send } from "../_lib.js";
import { handleDeleteAccount } from "../../src/api-core.js";
export default async function handler(req, res) {
  if (req.method !== "DELETE") return res.status(405).json({ ok: false, error: "method not allowed" });
  return send(res, await handleDeleteAccount(store(), req));
}
