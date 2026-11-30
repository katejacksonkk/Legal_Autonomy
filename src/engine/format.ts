import type { CalendarDate, Scheme } from "./types";

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "DDMMYYYY" — the digit string for one-digit-per-square date grids. */
export function dateDigits(d: CalendarDate): string {
  return `${pad2(d.day)}${pad2(d.month)}${String(d.year).padStart(4, "0")}`;
}

/** "DD-MM-YYYY" for filenames. */
export function dateForFilename(d: CalendarDate): string {
  return `${pad2(d.day)}-${pad2(d.month)}-${d.year}`;
}

/** "£7000.00" — matches the Python `f"£{amount:.2f}"` (no thousands separator). */
export function poundsWithPence(amount: number): string {
  return `£${amount.toFixed(2)}`;
}

/** Nominal value always printed with a £ (Kate, 30 Nov 2026): "0.0001" → "£0.0001". */
export function nominalWithPound(raw: string): string {
  const v = raw.trim().replace(/^£\s*/, "");
  return v ? `£${v}` : "";
}

/** Whole pounds as a digit string, for the boxed SEIS3 claim-form amount. */
export function wholePoundsDigits(amount: number): string {
  return String(Math.floor(amount));
}

/** Termination date default: issue date + 3 years (29 Feb rolls to 28 Feb). */
export function addThreeYears(d: CalendarDate): CalendarDate {
  const year = d.year + 3;
  const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const day = d.month === 2 && d.day === 29 && !isLeap(year) ? 28 : d.day;
  return { day, month: d.month, year };
}

export function sameDate(a: CalendarDate, b: CalendarDate): boolean {
  return a.day === b.day && a.month === b.month && a.year === b.year;
}

/** `{SCHEME}3_{Company}_{FirstName}_{Surname}_{DD-MM-YYYY}.pdf`, spaces as underscores. */
export function certificateFilename(
  scheme: Scheme,
  company: string,
  firstName: string,
  surname: string,
  issueDate: CalendarDate,
): string {
  const clean = (s: string) =>
    s
      .trim()
      .replace(/&/g, " and ")
      .replace(/[^\p{L}\p{N}\s'-]/gu, "")
      .replace(/\s+/g, "_");
  return `${scheme}3_${clean(company)}_${clean(firstName)}_${clean(surname)}_${dateForFilename(issueDate)}.pdf`;
}
