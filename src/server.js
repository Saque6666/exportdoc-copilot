import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createBlobStore } from "./blob-store.js";
import {
  VERSION, handleHealth, handleCheck, handleExtract, handleConsistency,
  handleAuthMe, handleSignup, handleLogin, handleLogout, handleDeleteAccount,
  handleHistoryGet, handleHistoryPost, handleHistoryDelete,
} from "./api-core.js";

export { VERSION };
const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, "..", "public");

// Multi-page app: every module is its own route + its own view file in
// public/views/ (mirrored by rewrites in vercel.json for static hosting).
// Shared shell/styles/code: public/assets/app.css + app.js, per-page modules
// in public/assets/pages/. Live v1.2.0: real PDF reading, real accounts and
// synced history on a Vercel Blob private store; offline on-device checks
// remain the fallback, and the checker itself still runs fully on-device.
export const PAGES = {
  "/": "index.html",
  "/dashboard": "views/dashboard.html",
  "/check": "views/check.html",
  "/check/invoice": "views/check-invoice.html",
  "/check/packing-list": "views/check-packing-list.html",
  "/check/bill-of-lading": "views/check-bill-of-lading.html",
  "/check/result": "views/check-result.html",
  "/history": "views/history.html",
  "/templates": "views/templates.html",
  "/guide": "views/guide.html",
  "/help": "views/help.html",
  "/about": "views/about.html",
  "/contact": "views/contact.html",
  "/profile": "views/profile.html",
  "/notifications": "views/notifications.html",
  "/settings": "views/settings.html",
  "/privacy": "views/privacy.html",
  "/terms": "views/terms.html",
  "/offline": "views/offline.html",
};
const REDIRECTS = { "/index.html": "/", "/home": "/", "/new": "/check", "/new-check": "/check" };
// Static assets (also present in public/ for Vercel's static hosting).
const STATIC = {
  "/manifest.webmanifest": ["manifest.webmanifest", "application/manifest+json; charset=utf-8", "no-cache"],
  "/sw.js": ["sw.js", "text/javascript; charset=utf-8", "no-cache"],
  // Byte-identical copies of src/checker.js and src/field-parse.js
  // (test-enforced) so the installed PWA can run checks and parse
  // extracted text on-device offline; Vercel serves public/ statically.
  "/checker.js": ["checker.js", "text/javascript; charset=utf-8", "no-cache"],
  "/field-parse.js": ["assets/field-parse.js", "text/javascript; charset=utf-8", "no-cache"],
  "/assets/app.css": ["assets/app.css", "text/css; charset=utf-8", "no-cache"],
  "/assets/app.js": ["assets/app.js", "text/javascript; charset=utf-8", "no-cache"],
  "/assets/doc-page.js": ["assets/doc-page.js", "text/javascript; charset=utf-8", "no-cache"],
  "/assets/doc-reader.js": ["assets/doc-reader.js", "text/javascript; charset=utf-8", "no-cache"],
  "/assets/field-parse.js": ["assets/field-parse.js", "text/javascript; charset=utf-8", "no-cache"],
  "/icons/icon-192.png": ["icons/icon-192.png", "image/png", "public, max-age=604800"],
  "/icons/icon-512.png": ["icons/icon-512.png", "image/png", "public, max-age=604800"],
  "/icons/icon-maskable-512.png": ["icons/icon-maskable-512.png", "image/png", "public, max-age=604800"],
  "/icons/apple-touch-icon.png": ["icons/apple-touch-icon.png", "image/png", "public, max-age=604800"],
  "/icons/favicon-32.png": ["icons/favicon-32.png", "image/png", "public, max-age=604800"],
  "/icons/favicon-16.png": ["icons/favicon-16.png", "image/png", "public, max-age=604800"],
  "/icons/logo.svg": ["icons/logo.svg", "image/svg+xml; charset=utf-8", "public, max-age=604800"],
  "/screenshots/phone-home.png": ["screenshots/phone-home.png", "image/png", "public, max-age=604800"],
  "/screenshots/desktop-dashboard.png": ["screenshots/desktop-dashboard.png", "image/png", "public, max-age=604800"],
};
const PAGE_MODULE = /^\/assets\/pages\/[a-z-]+\.js$/;

const json = (res, c, b, setCookie) => {
  const headers = { "content-type": "application/json; charset=utf-8", "x-content-type-options": "nosniff" };
  if (setCookie) headers["set-cookie"] = setCookie;
  res.writeHead(c, headers);
  res.end(JSON.stringify(b));
};
const body = (req, maxBytes = 1e6) => new Promise((resolve, reject) => {
  let s = "";
  req.on("data", (d) => { s += d; if (s.length > maxBytes) reject(new Error("body too large")); });
  req.on("end", () => { try { resolve(s ? JSON.parse(s) : {}); } catch { reject(new Error("invalid JSON")); } });
});
function serveFile(req, res, file, type, cache, status = 200) {
  const data = readFileSync(join(pub, file));
  res.writeHead(status, {
    "content-type": type, "cache-control": cache,
    "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
    ...(file === "sw.js" ? { "service-worker-allowed": "/" } : {}),
  });
  return res.end(req.method === "HEAD" ? undefined : data);
}

// One store per process (reads BLOB_READ_WRITE_TOKEN from env). Locally the
// token is usually absent -> storage-not-configured 503s, honestly.
let store = null;
export function getStore() {
  if (!store) store = createBlobStore();
  return store;
}
export function setStoreForTests(s) { store = s; }

const send = (res, r) => json(res, r.status, r.json, r.setCookie);

export function createApp() {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      let p = url.pathname;
      if (p.length > 1) p = p.replace(/\/+$/, ""); // /dashboard/ -> /dashboard
      if (req.method === "GET" || req.method === "HEAD") {
        if (REDIRECTS[p]) { res.writeHead(302, { location: REDIRECTS[p] }); return res.end(); }
        if (PAGES[p]) return serveFile(req, res, PAGES[p], "text/html; charset=utf-8", "no-cache");
        if (STATIC[p]) { const [file, type, cache] = STATIC[p]; return serveFile(req, res, file, type, cache); }
        if (PAGE_MODULE.test(p) && existsSync(join(pub, p.slice(1))))
          return serveFile(req, res, p.slice(1), "text/javascript; charset=utf-8", "no-cache");
      }
      const s = getStore();
      if (p === "/api/health") return send(res, await handleHealth(s, Object.keys(PAGES)));
      if (p === "/api/auth/me") return send(res, await handleAuthMe(s, req));
      if (p === "/api/auth/signup" && req.method === "POST") return send(res, await handleSignup(s, await body(req)));
      if (p === "/api/auth/login" && req.method === "POST") return send(res, await handleLogin(s, await body(req)));
      if (p === "/api/auth/logout" && req.method === "POST") return send(res, await handleLogout(s, req));
      if (p === "/api/auth/account" && req.method === "DELETE") return send(res, await handleDeleteAccount(s, req));
      if (p === "/api/history" && req.method === "GET") return send(res, await handleHistoryGet(s, req));
      if (p === "/api/history" && req.method === "POST") return send(res, await handleHistoryPost(s, req, await body(req)));
      if (p === "/api/history" && req.method === "DELETE") return send(res, await handleHistoryDelete(s, req, Object.fromEntries(url.searchParams)));
      if (p === "/api/check" && req.method === "POST") return send(res, await handleCheck(await body(req)));
      if (p === "/api/extract" && req.method === "POST") return send(res, await handleExtract(await body(req, 6_500_000)));
      if (p === "/api/lrlink/consistency" && req.method === "GET") return send(res, await handleConsistency(null, true));
      if (p === "/api/lrlink/consistency" && req.method === "POST") return send(res, await handleConsistency(await body(req), false));
      if (p === "/api/samples" && req.method === "GET") {
        const load = (n) => JSON.parse(readFileSync(join(here, "..", "samples", n), "utf8"));
        return json(res, 200, {
          matching: { invoice: load("invoice.json"), packingList: load("packing-list.json"), billOfLading: load("bill-of-lading.json") },
          mismatch: { invoice: load("invoice.json"), packingList: load("packing-list.mismatch.json"), billOfLading: load("bill-of-lading.mismatch.json") },
        });
      }
      if ((req.method === "GET" || req.method === "HEAD") && !p.startsWith("/api/"))
        return serveFile(req, res, "views/404.html", "text/html; charset=utf-8", "no-cache", 404);
      return json(res, 404, { error: "not found" });
    } catch (e) { return json(res, 400, { error: e.message }); }
  });
}
const server = createApp();
export default server;
if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 8788);
  server.listen(port, process.env.HOST || "127.0.0.1", () => console.log(`ExportDoc Copilot (live) -> http://127.0.0.1:${port}`));
}
