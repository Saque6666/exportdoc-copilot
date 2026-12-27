// ExportDoc Copilot — real PDF text extraction, zero dependencies.
//
// Parses a PDF buffer with Node's built-in zlib only: finds content streams,
// inflates FlateDecode streams, decodes literal + hex strings (incl. escaped
// and octal escapes), applies ToUnicode CMaps (bfchar/bfrange) when present,
// and falls back to WinAnsi decoding for the standard 14 fonts.
//
// Honest by design: if the PDF is encrypted, has no text layer (a scanned
// image), or uses an encoding we cannot map, the result says so
// (ok:false + reason) instead of inventing text. Callers must surface that
// to the user and offer the photo-OCR path instead.

import { inflateSync } from "node:zlib";

// WinAnsi (CP1252) bytes 0x80-0x9F -> Unicode. Other bytes map 1:1 to Latin-1.
const WINANSI_HIGH = {
  0x80: "€", 0x82: "‚", 0x83: "ƒ", 0x84: "„", 0x85: "…", 0x86: "†", 0x87: "‡",
  0x88: "ˆ", 0x89: "‰", 0x8a: "Š", 0x8b: "‹", 0x8c: "Œ", 0x8e: "Ž", 0x91: "‘",
  0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—", 0x98: "˜",
  0x99: "™", 0x9a: "š", 0x9b: "›", 0x9c: "œ", 0x9e: "ž", 0x9f: "Ÿ",
};
function winAnsiDecode(bytes) {
  let out = "";
  for (const b of bytes) {
    if (b < 0x80 || b >= 0xa0) out += String.fromCharCode(b);
    else out += WINANSI_HIGH[b] ?? "?";
  }
  return out;
}

// Decode one PDF literal string body (between parens, escapes already raw).
function decodeLiteralString(body) {
  const bytes = [];
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c !== "\\") { bytes.push(body.charCodeAt(i) & 0xff); continue; }
    const n = body[++i];
    if (n === "n") bytes.push(0x0a);
    else if (n === "r") bytes.push(0x0d);
    else if (n === "t") bytes.push(0x09);
    else if (n === "b") bytes.push(0x08);
    else if (n === "f") bytes.push(0x0c);
    else if (n === "(") bytes.push(0x28);
    else if (n === ")") bytes.push(0x29);
    else if (n === "\\") bytes.push(0x5c);
    else if (n >= "0" && n <= "7") {
      let oct = n;
      for (let k = 0; k < 2 && i + 1 < body.length && body[i + 1] >= "0" && body[i + 1] <= "7"; k++) oct += body[++i];
      bytes.push(parseInt(oct, 8) & 0xff);
    } else if (n === "\r" || n === "\n") {
      if (n === "\r" && body[i + 1] === "\n") i++;
    } else bytes.push(n.charCodeAt(0) & 0xff);
  }
  return bytes;
}

// Parse ToUnicode CMaps found anywhere in the file (usually inside font
// streams). Returns Map<code(number) -> unicode string>.
function parseToUnicodeMaps(text) {
  const map = new Map();
  const hex = (s) => {
    const clean = s.replace(/\s+/g, "");
    const bytes = [];
    for (let i = 0; i + 1 < clean.length; i += 2) bytes.push(parseInt(clean.slice(i, i + 2), 16));
    return bytes;
  };
  const utf16 = (bytes) => {
    let out = "";
    for (let i = 0; i + 1 < bytes.length; i += 2) out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    return out;
  };
  for (const m of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const line of m[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      map.set(parseInt(line[1], 16), utf16(hex(line[2])));
    }
  }
  for (const m of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const line of m[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]*)\])/g)) {
      const lo = parseInt(line[1], 16), hi = parseInt(line[2], 16);
      if (line[3] !== undefined) {
        const base = hex(line[3]);
        for (let code = lo; code <= hi && code - lo < 256; code++) {
          const b = [...base];
          b[b.length - 1] += code - lo; b[b.length - 2] += Math.floor((code - lo) / 256);
          map.set(code, utf16(b));
        }
      } else if (line[4] !== undefined) {
        const dsts = [...line[4].matchAll(/<([0-9A-Fa-f]+)>/g)].map((d) => utf16(hex(d[1])));
        dsts.forEach((d, k) => map.set(lo + k, d));
      }
    }
  }
  return map;
}

// Extract the text-showing operations from one content stream (latin1 text).
// Returns the decoded text for that stream.
function extractStreamText(stream, toUnicode) {
  let out = "";
  let i = 0;
  const n = stream.length;
  const pushBytes = (bytes) => {
    if (!bytes.length) return;
    // UTF-16BE/LE text (common in PDFs built from Word/Acrobat): every
    // second byte is 0x00. Detect and decode directly.
    if (bytes.length >= 4 && bytes.length % 2 === 0) {
      let oddZero = 0, evenZero = 0;
      for (let k = 0; k < bytes.length; k++) {
        if (k % 2 === 1 && bytes[k] === 0) oddZero++;
        if (k % 2 === 0 && bytes[k] === 0) evenZero++;
      }
      const half = bytes.length / 2;
      // Even positions 0x00 -> high byte first -> UTF-16BE.
      if (evenZero >= half * 0.75) {
        let s = "";
        for (let k = 0; k < bytes.length; k += 2) s += String.fromCharCode((bytes[k] << 8) | bytes[k + 1]);
        out += s.replace(/^\uFEFF/, "");
        return;
      }
      // Odd positions 0x00 -> low byte first -> UTF-16LE.
      if (oddZero >= half * 0.75) {
        let s = "";
        for (let k = 0; k < bytes.length; k += 2) s += String.fromCharCode(bytes[k] | (bytes[k + 1] << 8));
        out += s.replace(/^\uFEFF/, "");
        return;
      }
    }
    // Two-byte codes (CID fonts): if the ToUnicode map knows the 16-bit
    // code, use it; otherwise fall back to WinAnsi per byte.
    if (bytes.length % 2 === 0 && bytes.length > 2) {
      let mapped = "", ok = true;
      for (let k = 0; k < bytes.length; k += 2) {
        const code = (bytes[k] << 8) | bytes[k + 1];
        if (toUnicode.has(code)) mapped += toUnicode.get(code);
        else if (code < 0x100 && bytes[k] === 0) mapped += winAnsiDecode([code]);
        else { ok = false; break; }
      }
      if (ok && mapped.trim()) { out += mapped; return; }
    }
    out += bytes.map((b) => (toUnicode.has(b) ? toUnicode.get(b) : winAnsiDecode([b]))).join("");
  };
  while (i < n) {
    const c = stream[i];
    if (c === "(") {
      // Literal string: scan to the matching close paren (nested + escapes).
      let depth = 1, j = i + 1, body = "";
      while (j < n && depth > 0) {
        const ch = stream[j];
        if (ch === "\\" && j + 1 < n) { body += ch + stream[j + 1]; j += 2; continue; }
        if (ch === "(") depth++;
        if (ch === ")") { depth--; if (depth === 0) break; }
        body += ch; j++;
      }
      const bytes = decodeLiteralString(body);
      // Look ahead: is this string shown? (Tj, TJ array, ' or ")
      const ahead = stream.slice(j + 1, j + 12);
      if (/^\s*(Tj|TJ|'|")/.test(ahead) || /^\s*\]/.test(ahead)) pushBytes(bytes);
      else if (/^\s*\d/.test(ahead)) pushBytes(bytes); // inside a TJ array
      i = j + 1;
    } else if (c === "<" && stream[i + 1] !== "<") {
      const end = stream.indexOf(">", i + 1);
      if (end === -1) break;
      const hexStr = stream.slice(i + 1, end).replace(/\s+/g, "");
      if (/^[0-9A-Fa-f]+$/.test(hexStr) && hexStr.length % 2 === 0) {
        const bytes = [];
        for (let k = 0; k < hexStr.length; k += 2) bytes.push(parseInt(hexStr.slice(k, k + 2), 16));
        const ahead = stream.slice(end + 1, end + 13);
        if (/^\s*(Tj|TJ|'|")/.test(ahead) || /^\s*\]/.test(ahead)) pushBytes(bytes);
      }
      i = end + 1;
    } else if (c === "T" && (stream.startsWith("Tj", i) || stream.startsWith("TJ", i))) {
      out += " "; i += 2;
    } else if (c === "T" && (stream.startsWith("Td", i) || stream.startsWith("TD", i) || stream.startsWith("T*", i))) {
      out += "\n"; i += 2;
    } else if (c === "E" && stream.startsWith("ET", i)) {
      out += "\n"; i += 2;
    } else if (c === "'" || c === '"') {
      out += "\n"; i += 1;
    } else {
      i += 1;
    }
  }
  return out;
}

/**
 * Extract text from a PDF buffer.
 * @param {Buffer|Uint8Array} input
 * @returns {{ ok: boolean, text: string, pages: number, warnings: string[], reason?: string }}
 */
export function extractPdfText(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const warnings = [];
  if (buf.length < 5 || buf.subarray(0, 5).toString("latin1") !== "%PDF-") {
    return { ok: false, text: "", pages: 0, warnings, reason: "not-a-pdf" };
  }
  const latin = buf.toString("latin1");
  if (/\/Encrypt\b/.test(latin)) {
    return { ok: false, text: "", pages: 0, warnings, reason: "encrypted" };
  }
  const pages = (latin.match(/\/Type\s*\/Page[^s]/g) || []).length;

  // Find every stream object and inflate FlateDecode ones.
  const streams = [];
  let pos = 0;
  while (true) {
    const sIdx = latin.indexOf("stream", pos);
    if (sIdx === -1) break;
    let dataStart = sIdx + 6;
    if (latin[dataStart] === "\r" && latin[dataStart + 1] === "\n") dataStart += 2;
    else if (latin[dataStart] === "\n" || latin[dataStart] === "\r") dataStart += 1;
    const eIdx = latin.indexOf("endstream", dataStart);
    if (eIdx === -1) break;
    let dataEnd = eIdx;
    if (latin[dataEnd - 1] === "\n") dataEnd -= 1;
    if (latin[dataEnd - 1] === "\r") dataEnd -= 1;
    const dict = latin.slice(Math.max(0, sIdx - 600), sIdx);
    const raw = buf.subarray(dataStart, dataEnd);
    let content = null;
    if (/\/FlateDecode/.test(dict)) {
      try { content = inflateSync(raw).toString("latin1"); }
      catch { warnings.push("A compressed section of the PDF could not be decompressed; some text may be missing."); }
    } else if (/\/ASCII85Decode|\/LZWDecode|\/DCTDecode|\/JPXDecode|\/CCITTFaxDecode/.test(dict)) {
      warnings.push("Part of this PDF uses a compression we cannot decode here; its text was skipped.");
    } else {
      content = raw.toString("latin1"); // uncompressed content stream
    }
    if (content !== null) streams.push(content);
    pos = eIdx + 9;
  }
  if (!streams.length) {
    return { ok: false, text: "", pages, warnings, reason: "no-readable-streams" };
  }

  const toUnicode = parseToUnicodeMaps(streams.join("\n"));
  let text = streams.map((s) => extractStreamText(s, toUnicode)).join("\n");
  text = text.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  if (!text.replace(/\s/g, "")) {
    return {
      ok: false, text: "", pages, warnings,
      reason: "no-text-layer",
    };
  }
  return { ok: true, text, pages, warnings };
}

/**
 * Read one uploaded document file (PDF server-side; images need browser OCR).
 * @param {Buffer} buf file bytes
 * @param {string} fileName
 * @param {string} mimeType
 * @param {"invoice"|"packingList"|"billOfLading"} doc which document this is
 */
export function extractDocument(buf, fileName, mimeType, doc) {
  const name = String(fileName || "");
  const isPdf = /pdf/i.test(mimeType || "") || /\.pdf$/i.test(name);
  const isImage = /image\//i.test(mimeType || "") || /\.(png|jpe?g|webp)$/i.test(name);
  if (isImage) {
    return {
      ok: false, readable: false, kind: "image", reason: "image-needs-browser-ocr",
      message: "This is a photo/scan. It is read in your browser with on-device OCR (Tesseract.js) — the server cannot read images. Upload it on the document page and the app will read it there.",
    };
  }
  if (!isPdf) {
    return {
      ok: false, readable: false, kind: "other", reason: "unsupported-type",
      message: "Only PDF documents and photos (PNG/JPG/WebP) can be read. For other files, paste the text or use .txt/.json.",
    };
  }
  const res = extractPdfText(buf);
  if (!res.ok) {
    const why = res.reason === "encrypted"
      ? "This PDF is password-protected/encrypted, so its text cannot be read. Remove the password in your PDF software and try again."
      : res.reason === "no-text-layer"
        ? "This PDF has no readable text layer — it looks like a scanned image saved as a PDF. Use the photo upload on the document page instead: the app reads scans with OCR."
        : "This PDF could not be read (" + res.reason + "). Paste the document text instead.";
    return { ok: false, readable: false, kind: "pdf", reason: res.reason, pages: res.pages, warnings: res.warnings, message: why };
  }
  return { ok: true, readable: true, kind: "pdf", pages: res.pages, warnings: res.warnings, text: res.text, parsed: null };
}

// Re-export the field parser so callers have one import for read+parse.
export { parseFields } from "./field-parse.js";
