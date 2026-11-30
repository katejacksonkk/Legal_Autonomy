import { addThreeYears, sameDate } from "./format";
import type { Authorisation, Company, Investor, Scheme } from "./types";

/** Spec §5. "error" blocks generation; "warning" is shown inline but can proceed. */
export interface Issue {
  level: "error" | "warning";
  code: string;
  message: string;
  /** Investor row index when the issue is about one row. */
  row?: number;
}

export interface BatchForValidation {
  /** Scheme detected from each uploaded document. */
  detectedSchemes: { authorisation: Scheme; complianceStatement: Scheme };
  authorisation: Authorisation;
  company: Company;
  /** Company name as it appears on the SEIS2/EIS2. */
  authorisationCompanyName: string;
  /** From the SEIS1/EIS1, for cross-checks. */
  declaredTotalRaised?: number;
  investors: Array<
    Partial<Omit<Investor, "numberOfShares" | "amountInvested">> & {
      numberOfShares: number | null;
      amountInvested: number | null;
    }
  >;
}

const normName = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b(limited|ltd)\b\.?/g, "")
    .replace(/[^a-z0-9]/g, "");

export function validateBatch(b: BatchForValidation): Issue[] {
  const issues: Issue[] = [];
  const { authorisation: a } = b;

  if (b.detectedSchemes.authorisation !== b.detectedSchemes.complianceStatement) {
    issues.push({
      level: "error",
      code: "scheme_mismatch",
      message: `The authorisation is ${b.detectedSchemes.authorisation}2 but the compliance statement is ${b.detectedSchemes.complianceStatement}1. Upload documents from the same scheme.`,
    });
  }

  if (b.investors.length !== a.certificatesAuthorised) {
    issues.push({
      level: "error",
      code: "investor_count_mismatch",
      message: `HMRC authorised ${a.certificatesAuthorised} certificate(s) but the spreadsheet has ${b.investors.length} investor(s). Each certificate must match an investor HMRC approved, so these must agree before we can generate.`,
    });
  }

  if (normName(b.company.name) !== normName(b.authorisationCompanyName)) {
    issues.push({
      level: "warning",
      code: "company_name_mismatch",
      message: `Company name differs: "${b.authorisationCompanyName}" on the authorisation vs "${b.company.name}" on the compliance statement. This can be legitimate (trading name), but check it.`,
    });
  }

  const expectedTermination = addThreeYears(a.issueDate);
  if (!sameDate(expectedTermination, a.terminationDate)) {
    const f = (d: typeof expectedTermination) => `${d.day}/${d.month}/${d.year}`;
    issues.push({
      level: "warning",
      code: "termination_date",
      message: `Termination date ${f(a.terminationDate)} is not issue date + 3 years (${f(expectedTermination)}).`,
    });
  }

  b.investors.forEach((inv, row) => {
    if (inv.amountInvested === null) {
      issues.push({ level: "error", code: "amount_unparseable", row, message: "Amount invested could not be read. Enter it manually." });
    }
    if (inv.numberOfShares === null) {
      issues.push({ level: "error", code: "shares_unparseable", row, message: "Number of shares could not be read. Enter it manually." });
    }
  });

  if (b.declaredTotalRaised !== undefined && b.investors.every((i) => i.amountInvested !== null)) {
    const sum = b.investors.reduce((s, i) => s + (i.amountInvested ?? 0), 0);
    if (Math.abs(sum - b.declaredTotalRaised) > 0.005) {
      issues.push({
        level: "warning",
        code: "total_mismatch",
        message: `Investor amounts add up to £${sum.toFixed(2)} but the compliance statement declares £${b.declaredTotalRaised.toFixed(2)}.`,
      });
    }
  }

  return issues;
}
