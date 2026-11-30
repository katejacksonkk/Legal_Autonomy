/**
 * Spreadsheet-cell parsing rules from the skills (§4/§5 of the spec).
 * These feed the review screen; ambiguity is surfaced, never silently resolved.
 */

/** Strip "£" and thousands commas. Returns null if unparseable (field flagged red). */
export function parseAmount(raw: string | number): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const cleaned = raw.replace(/[£,\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
}

export function parseShareCount(raw: string | number): number | null {
  const n = parseAmount(raw);
  return n !== null && Number.isInteger(n) ? n : null;
}

/** Rows whose Name contains "total" are skipped. */
export function isTotalRow(name: string): boolean {
  return /total/i.test(name);
}

/** Split a comma-separated address into at most 3 lines (overflow joins the last line). */
export function splitAddress(raw: string, maxLines = 3): string[] {
  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= maxLines) return parts;
  return [...parts.slice(0, maxLines - 1), parts.slice(maxLines - 1).join(", ")];
}

export interface NameReading {
  firstName: string;
  surname: string;
}

export interface ParsedName {
  /** Most likely reading first. */
  readings: NameReading[];
  /** True when the review screen must show both readings for the user to pick. */
  ambiguous: boolean;
}

/**
 * Handles "Surname, First" (unambiguous), and "Surname First" vs "First Surname"
 * (ambiguous for two-word names without a comma).
 */
export function parseInvestorName(raw: string): ParsedName {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.includes(",")) {
    const [surname, ...rest] = name.split(",");
    return {
      readings: [{ firstName: rest.join(",").trim(), surname: surname.trim() }],
      ambiguous: false,
    };
  }
  const words = name.split(" ");
  if (words.length === 1) {
    return { readings: [{ firstName: "", surname: words[0] }], ambiguous: true };
  }
  const firstSurname: NameReading = {
    firstName: words.slice(0, -1).join(" "),
    surname: words[words.length - 1],
  };
  const surnameFirst: NameReading = {
    firstName: words.slice(1).join(" "),
    surname: words[0],
  };
  return { readings: [firstSurname, surnameFirst], ambiguous: true };
}
