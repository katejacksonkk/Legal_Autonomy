/**
 * Investor spreadsheet → rows. Deterministic (no AI): the sheet is structured
 * data, so parsing it directly is cheaper and exact. Handles .xlsx and .csv.
 */
import { strFromU8, unzipSync } from "fflate";
import {
  isTotalRow,
  parseAmount,
  parseInvestorName,
  parseShareCount,
  splitAddress,
  type ParsedName,
} from "../engine/parse";

export type Cell = string | number | null;

export interface InvestorRow {
  /** 1-based row number in the sheet, for pointing users at the source. */
  sourceRow: number;
  rawName: string;
  name: ParsedName;
  addressLines: string[];
  postcode: string;
  numberOfShares: number | null;
  amountInvested: number | null;
  /** Raw values kept so the review screen can show what we could not parse. */
  raw: { shares: Cell; amount: Cell };
}

export class SpreadsheetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SpreadsheetError";
  }
}

// --- xlsx ------------------------------------------------------------------

const decodeXml = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");

/** Concatenate every <t> run inside a fragment (handles rich-text strings). */
const textRuns = (xml: string) => [...xml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeXml(m[1])).join("");

const colIndex = (ref: string) => {
  const letters = ref.replace(/\d+/g, "");
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

function firstSheetPath(files: Record<string, Uint8Array>): string {
  const wb = files["xl/workbook.xml"] && strFromU8(files["xl/workbook.xml"]);
  const rels = files["xl/_rels/workbook.xml.rels"] && strFromU8(files["xl/_rels/workbook.xml.rels"]);
  const rid = wb?.match(/<sheet\b[^>]*\br:id="([^"]+)"/)?.[1];
  if (rid && rels) {
    const rel = [...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((r) => r.includes(`Id="${rid}"`));
    const target = rel?.match(/Target="([^"]+)"/)?.[1];
    if (target) return target.startsWith("/") ? target.slice(1) : `xl/${target}`;
  }
  return "xl/worksheets/sheet1.xml";
}

export function readXlsx(bytes: Uint8Array): Cell[][] {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new SpreadsheetError("This file is not a readable .xlsx spreadsheet.");
  }
  const shared = files["xl/sharedStrings.xml"]
    ? [...strFromU8(files["xl/sharedStrings.xml"]).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textRuns(m[1]))
    : [];
  const sheetXml = files[firstSheetPath(files)];
  if (!sheetXml) throw new SpreadsheetError("The spreadsheet has no worksheet.");
  const xml = strFromU8(sheetXml);

  const rows: Cell[][] = [];
  for (const rowMatch of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const r = Number(rowMatch[1].match(/\br="(\d+)"/)?.[1] ?? rows.length + 1) - 1;
    const row: Cell[] = [];
    for (const c of rowMatch[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1];
      const inner = c[2] ?? "";
      const ref = attrs.match(/\br="([A-Z]+\d+)"/)?.[1];
      const type = attrs.match(/\bt="([^"]+)"/)?.[1];
      const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      const f = inner.match(/<f[^>]*>([\s\S]*?)<\/f>/)?.[1];
      let value: Cell = null;
      if (type === "s" && v !== undefined) value = shared[Number(v)] ?? null;
      else if (type === "inlineStr") value = textRuns(inner);
      else if (type === "str" || type === "e") value = v !== undefined ? decodeXml(v) : null;
      else if (type === "b") value = v === "1" ? "TRUE" : "FALSE";
      else if (v !== undefined) value = Number(v);
      // Formula with no cached value (e.g. "=SUM(E2:E9)" never calculated)
      if (value === null && f !== undefined) value = `=${decodeXml(f)}`;
      const idx = ref ? colIndex(ref) : row.length;
      row[idx] = value;
    }
    rows[r] = Array.from(row, (x) => x ?? null);
  }
  return Array.from(rows, (x) => x ?? []);
}

// --- csv -------------------------------------------------------------------

export function readCsv(text: string): Cell[][] {
  const rows: Cell[][] = [];
  let row: Cell[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') (field += '"'), i++;
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") row.push(field), (field = "");
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field), rows.push(row), (row = []), (field = "");
    } else field += ch;
  }
  if (field || row.length) row.push(field), rows.push(row);
  return rows.map((r) => r.map((c) => (c === null || String(c).trim() === "" ? null : c)));
}

// --- rows → investors -------------------------------------------------------

type Column = "name" | "postcode" | "address" | "shares" | "amount";

const HEADER_PATTERNS: Record<Column, RegExp> = {
  name: /\bname\b/i,
  postcode: /post\s*code|zip/i,
  address: /address/i,
  shares: /shares/i,
  amount: /amount|invest|subscri|paid/i,
};

function mapHeader(header: Cell[]): Record<Column, number> | null {
  const found: Partial<Record<Column, number>> = {};
  header.forEach((cell, i) => {
    const h = String(cell ?? "");
    for (const col of Object.keys(HEADER_PATTERNS) as Column[]) {
      if (found[col] === undefined && HEADER_PATTERNS[col].test(h)) {
        // "Number of shares issued" must not also satisfy "amount"
        if (col === "amount" && /shares/i.test(h)) continue;
        found[col] = i;
        break;
      }
    }
  });
  const all = Object.keys(HEADER_PATTERNS) as Column[];
  return all.every((c) => found[c] !== undefined) ? (found as Record<Column, number>) : null;
}

const str = (c: Cell) => (c === null || c === undefined ? "" : String(c).trim());

export function rowsToInvestors(rows: Cell[][]): InvestorRow[] {
  const headerAt = rows.findIndex((r) => r && mapHeader(r));
  if (headerAt === -1) {
    throw new SpreadsheetError(
      "Couldn't find the header row. HMRC's template uses: Name, Postcode, Address, Number of shares issued, Amount invested.",
    );
  }
  const cols = mapHeader(rows[headerAt])!;
  const out: InvestorRow[] = [];
  rows.slice(headerAt + 1).forEach((r, i) => {
    const rawName = str(r?.[cols.name]);
    if (!rawName || isTotalRow(rawName)) return;
    const shares = r[cols.shares] ?? null;
    const amount = r[cols.amount] ?? null;
    out.push({
      sourceRow: headerAt + i + 2,
      rawName,
      name: parseInvestorName(rawName),
      addressLines: splitAddress(str(r[cols.address])),
      postcode: str(r[cols.postcode]).toUpperCase(),
      numberOfShares: shares === null ? null : parseShareCount(shares),
      amountInvested: amount === null ? null : parseAmount(amount),
      raw: { shares, amount },
    });
  });
  return out;
}

export function parseInvestorSheet(bytes: Uint8Array, filename: string): InvestorRow[] {
  const isCsv = /\.csv$/i.test(filename) || !(bytes[0] === 0x50 && bytes[1] === 0x4b);
  const rows = isCsv ? readCsv(new TextDecoder().decode(bytes)) : readXlsx(bytes);
  return rowsToInvestors(rows);
}
