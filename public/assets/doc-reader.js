/* ExportDoc Copilot — real document reading (v1.2.0).
   PDFs: server-side text extraction (POST /api/extract, real parser in
   src/extract.js). If the server cannot be reached (offline), pdf.js from a
   CDN reads the text layer in this browser instead.
   Photos/scans (PNG/JPG/WebP): Tesseract.js OCR in this browser (CDN,
   English). No fake results: if a file cannot be read, the result says so
   and names the reason; the form is left for typing.
   .txt/.json keep the old paste path. Max file size 4 MB for server reads. */
import { parseFields } from "./field-parse.js";

const MAX_BYTES = 4 * 1024 * 1024;
const PDFJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
const TESSERACT_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";

function loadScript(src, globalName, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    if (globalName && window[globalName]) return resolve(window[globalName]);
    const s = document.createElement("script");
    s.src = src; s.async = true;
    const to = setTimeout(() => { s.remove(); reject(new Error("timed out")); }, timeoutMs);
    s.onload = () => { clearTimeout(to); resolve(window[globalName]); };
    s.onerror = () => { clearTimeout(to); s.remove(); reject(new Error("failed to load")); };
    document.head.appendChild(s);
  });
}

const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(",")[1] || "");
  r.onerror = () => reject(new Error("Could not read that file in this browser."));
  r.readAsDataURL(file);
});

async function extractPdfOnServer(file, doc) {
  const dataBase64 = await fileToBase64(file);
  const r = await fetch("/api/extract", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ fileName: file.name, mimeType: file.type, dataBase64, doc }),
  });
  if (!r.ok) throw new Error("server returned " + r.status);
  return await r.json();
}

async function extractPdfInBrowser(file, doc) {
  const pdfjsLib = await loadScript(PDFJS_URL, "pdfjsLib");
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  let text = "";
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    text += content.items.map((it) => it.str).join(" ") + "\n";
  }
  text = text.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  if (!text) {
    return { ok: false, readable: false, kind: "pdf", reason: "no-text-layer",
      message: "This PDF has no readable text layer — it looks like a scanned image saved as a PDF. Upload the scan as a photo (PNG/JPG) instead and the app will read it with OCR." };
  }
  const parsed = parseFields(text, doc);
  return { ok: true, readable: true, kind: "pdf", pages: pdf.numPages, text, fields: parsed.fields, found: parsed.found, source: "browser-pdfjs" };
}

async function ocrImage(file, doc, onProgress) {
  const tess = await loadScript(TESSERACT_URL, "Tesseract");
  const { data } = await tess.recognize(file, "eng", {
    logger: (m) => { if (m.status === "recognizing text" && onProgress) onProgress(Math.round(m.progress * 100)); },
  });
  const text = String(data.text || "").trim();
  if (!text.replace(/\s/g, "")) {
    return { ok: false, readable: false, kind: "image", reason: "ocr-empty",
      message: "OCR ran but found no readable text in this photo. Try a sharper, straighter photo with good light, or type the details in." };
  }
  const parsed = parseFields(text, doc);
  return { ok: true, readable: true, kind: "image", text, fields: parsed.fields, found: parsed.found, source: "browser-ocr", confidence: Math.round(data.confidence || 0) };
}

/**
 * Read one uploaded document file into wizard form fields.
 * @returns {{ ok, readable, kind, text?, fields, found, message?, reason?, source? }}
 * Never throws for an unreadable file — it returns ok:false with a message.
 * Throws only for size/validation problems the caller turns into an alert.
 */
export async function readDocumentFile(file, doc, onProgress) {
  if (!file) throw new Error("No file chosen.");
  if (file.size > MAX_BYTES) throw new Error("That file is over 4 MB. Upload a smaller scan, or paste the document text instead.");
  const isPdf = /pdf/i.test(file.type) || /\.pdf$/i.test(file.name);
  const isImage = /^image\//i.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
  const isText = /\.(txt|json)$/i.test(file.name) || /^(text\/|application\/json)/i.test(file.type);
  if (isText) return { ok: true, readable: true, kind: "text", text: await file.text(), fields: {}, found: [], source: "text" };
  if (isPdf) {
    try {
      const server = await extractPdfOnServer(file, doc);
      if (server.ok) return { ...server, source: "server" };
      // Server read it and says why it cannot be read (encrypted, scanned
      // image...). That verdict stands — do not retry in the browser.
      if (server.reason === "encrypted" || server.reason === "unsupported-type") return server;
      if (server.reason === "no-text-layer") return server; // photo path instead
      return server;
    } catch (e) {
      // Server unreachable (offline) or errored: fall back to in-browser pdf.js.
      try { return await extractPdfInBrowser(file, doc); }
      catch {
        return { ok: false, readable: false, kind: "pdf", reason: "reader-unavailable",
          message: "Could not read this PDF right now: the server could not be reached and the in-browser reader could not load (it needs an internet connection the first time). Reconnect and try again, or paste the document text." };
      }
    }
  }
  if (isImage) {
    try {
      return await ocrImage(file, doc, onProgress);
    } catch {
      return { ok: false, readable: false, kind: "image", reason: "ocr-unavailable",
        message: "Photo reading needs an internet connection the first time (to load the OCR reader). Reconnect and try again, or type the details in." };
    }
  }
  throw new Error("Only PDF, photo (PNG/JPG/WebP), .txt or .json files can be read. Paste the text for anything else.");
}

export function isReadableFile(file) {
  return !!file && (/pdf/i.test(file.type) || /^image\//i.test(file.type)
    || /\.(pdf|png|jpe?g|webp|txt|json)$/i.test(file.name));
}
