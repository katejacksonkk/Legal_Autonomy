/**
 * Run real extraction on a local document set (needs ANTHROPIC_API_KEY).
 *   npm run try:extract -- <authorisation.pdf|png> <statement.pdf> <investors.xlsx>
 * Prints the review-screen draft and its issues. Costs a few pence per run.
 */
import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
import { assembleDraft } from "../src/extract/assemble";
import { extractDocuments } from "../src/extract/documents";
import { parseInvestorSheet } from "../src/extract/spreadsheet";

const [auth, statement, sheet] = process.argv.slice(2);
if (!sheet) throw new Error("usage: try:extract <authorisation> <statement> <investors>");
const mediaType = (f: string) =>
  f.endsWith(".pdf") ? "application/pdf" : f.endsWith(".png") ? "image/png" : /\.jpe?g$/.test(f) ? "image/jpeg" : "image/webp";

const rows = parseInvestorSheet(readFileSync(sheet), sheet);
const { fields, usage } = await extractDocuments(
  new Anthropic(),
  { bytes: readFileSync(auth), mediaType: mediaType(auth) },
  { bytes: readFileSync(statement), mediaType: mediaType(statement) },
);
console.log(JSON.stringify(assembleDraft(fields, rows), null, 2));
console.log(`cost ≈ $${usage.costUsd.toFixed(4)} (${usage.inputTokens} in / ${usage.outputTokens} out)`);
