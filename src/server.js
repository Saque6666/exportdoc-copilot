import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { checkDocuments } from "./checker.js";

export const VERSION = "0.3.0";
const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, "..", "public");

// Static PWA assets served by this server (also present in public/ for Vercel).
const STATIC = {
  "/": ["index.html", "text/html; charset=utf-8", "no-cache"],
  "/index.html": ["index.html", "text/html; charset=utf-8", "no-cache"],
  "/offline.html": ["offline.html", "text/html; charset=utf-8", "no-cache"],
  "/manifest.webmanifest": ["manifest.webmanifest", "application/manifest+json; charset=utf-8", "no-cache"],
  "/sw.js": ["sw.js", "text/javascript; charset=utf-8", "no-cache"],
  "/icons/icon-192.png": ["icons/icon-192.png", "image/png", "public, max-age=604800"],
  "/icons/icon-512.png": ["icons/icon-512.png", "image/png", "public, max-age=604800"],
  "/icons/icon-maskable-512.png": ["icons/icon-maskable-512.png", "image/png", "public, max-age=604800"],
  "/icons/apple-touch-icon.png": ["icons/apple-touch-icon.png", "image/png", "public, max-age=604800"],
  "/icons/favicon-32.png": ["icons/favicon-32.png", "image/png", "public, max-age=604800"],
};

const json = (res, c, b) => {
  res.writeHead(c, { "content-type": "application/json; charset=utf-8", "x-content-type-options": "nosniff" });
  res.end(JSON.stringify(b));
};
const body = (req) => new Promise((resolve, reject) => {
  let s = "";
  req.on("data", (d) => { s += d; if (s.length > 1e6) reject(new Error("body too large")); });
  req.on("end", () => { try { resolve(s ? JSON.parse(s) : {}); } catch { reject(new Error("invalid JSON")); } });
});

export function createApp() {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost"), p = url.pathname;
      if ((req.method === "GET" || req.method === "HEAD") && STATIC[p]) {
        const [file, type, cache] = STATIC[p];
        const data = readFileSync(join(pub, file));
        res.writeHead(200, {
          "content-type": type, "cache-control": cache,
          "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
          ...(p === "/sw.js" ? { "service-worker-allowed": "/" } : {}),
        });
        return res.end(req.method === "HEAD" ? undefined : data);
      }
      // Same pure checker the server uses, served so the installed PWA can
      // run checks on-device when offline. No filing logic exists anywhere.
      if (p === "/checker.js" && (req.method === "GET" || req.method === "HEAD")) {
        res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache", "x-content-type-options": "nosniff" });
        return res.end(req.method === "HEAD" ? undefined : readFileSync(join(here, "checker.js")));
      }
      if (p === "/api/health") return json(res, 200, { ok: true, service: "exportdoc-copilot", version: VERSION, mode: "shadow-only", pwa: true });
      if (p === "/api/auth/me") return json(res, 200, { authenticated: false, mode: "stub", message: "Accounts coming soon. Checks work without sign-in; history is local to your browser." });
      if (p === "/api/check" && req.method === "POST") {
        const b = await body(req);
        return json(res, 200, checkDocuments(b.invoice, b.packingList, b.billOfLading, b.options || {}));
      }
      if (p === "/api/samples" && req.method === "GET") {
        const load = (n) => JSON.parse(readFileSync(join(here, "..", "samples", n), "utf8"));
        return json(res, 200, {
          matching: { invoice: load("invoice.json"), packingList: load("packing-list.json"), billOfLading: load("bill-of-lading.json") },
          mismatch: { invoice: load("invoice.json"), packingList: load("packing-list.mismatch.json"), billOfLading: load("bill-of-lading.mismatch.json") },
        });
      }
      return json(res, 404, { error: "not found" });
    } catch (e) { return json(res, 400, { error: e.message }); }
  });
}
const server = createApp();
export default server;
if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 8788);
  server.listen(port, process.env.HOST || "127.0.0.1", () => console.log(`ExportDoc Copilot (shadow) -> http://127.0.0.1:${port}`));
}
