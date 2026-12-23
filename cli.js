#!/usr/bin/env node
// ExportDoc shadow CLI: node cli.js <invoice.json> <packing-list.json> <bill-of-lading.json> [--json]
// Exit 0 = no errors, 1 = errors found, 2 = usage / unreadable input.
import { readFileSync } from "node:fs";
import { checkDocuments, formatReport } from "./src/checker.js";

const args = process.argv.slice(2);
const json = args.includes("--json");
const files = args.filter((a) => a !== "--json");

if (files.length !== 3) {
  console.error("Usage: node cli.js <invoice.json> <packing-list.json> <bill-of-lading.json> [--json]");
  process.exit(2);
}

let docs;
try {
  docs = files.map((f) => JSON.parse(readFileSync(f, "utf8")));
} catch (err) {
  console.error(`Could not read/parse input: ${err.message}`);
  process.exit(2);
}

const result = checkDocuments(docs[0], docs[1], docs[2]);
console.log(json ? JSON.stringify(result, null, 2) : formatReport(result));
process.exit(result.ok ? 0 : 1);
