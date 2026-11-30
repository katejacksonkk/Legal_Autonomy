/**
 * Extraction output → the editable draft shown on the review screen (spec §2.4),
 * with §5 validation issues attached. Nothing here is final: the user confirms
 * or corrects every field before generation.
 */
import { addThreeYears, sameDate } from "../engine/format";
import type { NameReading } from "../engine/parse";
import type { CalendarDate, Scheme } from "../engine/types";
import { validateBatch, type Issue } from "../engine/validate";
import type { DocumentExtraction } from "./documents";
import type { InvestorRow } from "./spreadsheet";

export interface DraftInvestor {
  sourceRow: number;
  rawName: string;
  firstName: string;
  surname: string;
  /** Present when the name order is ambiguous: the user picks one. */
  nameOptions?: NameReading[];
  addressLines: string[];
  postcode: string;
  numberOfShares: number | null;
  amountInvested: number | null;
}

export interface Draft {
  scheme: Scheme | null;
  authorisation: {
    companyName: string;
    uir: string;
    certificatesAuthorised: number | null;
    issueDate: CalendarDate | null;
    terminationDate: CalendarDate | null;
    terminationDateDefaulted: boolean;
    knowledgeIntensive: boolean | null;
  };
  company: {
    /** Name as it will be printed. Defaults to the authorisation's wording. */
    name: string;
    registeredName: string;
    addressLines: string[];
    postcode: string;
    shareDescription: string;
    nominalValue: string;
    /** In pounds; null means "value was received", which needs a manual amount. */
    valueReceived: number | null;
  };
  declared: { investorCount: number | null; totalRaised: number | null };
  investors: DraftInvestor[];
  issues: Issue[];
}

export function parseIsoDate(s: string | null): CalendarDate | null {
  const m = s?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { day, month, year };
}

const fmt = (d: CalendarDate) => `${String(d.day).padStart(2, "0")}/${String(d.month).padStart(2, "0")}/${d.year}`;

export function assembleDraft(x: DocumentExtraction, rows: InvestorRow[]): Draft {
  const a = x.authorisation;
  const s = x.complianceStatement;
  const issueDate = parseIsoDate(a.shareIssueDate) ?? parseIsoDate(s.shareIssueDate);
  const statedTermination = parseIsoDate(a.terminationDate);
  const terminationDate = statedTermination ?? (issueDate ? addThreeYears(issueDate) : null);

  const scheme =
    a.detectedScheme !== "unknown" ? a.detectedScheme : s.detectedScheme !== "unknown" ? s.detectedScheme : null;

  const draft: Draft = {
    scheme,
    authorisation: {
      companyName: a.companyName ?? "",
      uir: a.uir ?? "",
      certificatesAuthorised: a.certificatesAuthorised,
      issueDate,
      terminationDate,
      terminationDateDefaulted: !statedTermination && terminationDate !== null,
      knowledgeIntensive: scheme === "EIS" ? (a.knowledgeIntensive ?? null) : null,
    },
    company: {
      name: a.companyName ?? s.registeredCompanyName ?? "",
      registeredName: s.registeredCompanyName ?? "",
      addressLines: s.addressLines.slice(0, 3),
      postcode: (s.postcode ?? "").toUpperCase(),
      shareDescription: s.shareDescription ?? "",
      nominalValue: s.nominalValuePerShare ?? "",
      valueReceived: s.valueReceivedByInvestors === false ? 0 : null,
    },
    declared: { investorCount: s.declaredInvestorCount, totalRaised: s.declaredTotalRaised },
    investors: rows.map((r) => ({
      sourceRow: r.sourceRow,
      rawName: r.rawName,
      firstName: r.name.readings[0].firstName,
      surname: r.name.readings[0].surname,
      ...(r.name.ambiguous ? { nameOptions: r.name.readings } : {}),
      addressLines: r.addressLines,
      postcode: r.postcode,
      numberOfShares: r.numberOfShares,
      amountInvested: r.amountInvested,
    })),
    issues: [],
  };
  draft.issues = reviewIssues(draft, x);
  return draft;
}

/** §5 rules plus the extraction-specific checks. Re-run after every edit. */
export function reviewIssues(d: Draft, x?: DocumentExtraction): Issue[] {
  const issues: Issue[] = [];
  const missing = (field: string, label: string) =>
    issues.push({ level: "error", code: `missing_${field}`, message: `${label} is missing. Please enter it.` });

  if (!d.scheme) missing("scheme", "Scheme (SEIS or EIS)");
  if (!d.authorisation.uir) missing("uir", "The UIR");
  if (d.authorisation.certificatesAuthorised === null) missing("certificates", "Number of certificates authorised");
  if (!d.authorisation.issueDate) missing("issue_date", "Share issue date");
  if (!d.company.name) missing("company_name", "Company name");
  if (!d.company.shareDescription) missing("share_description", "Description of shares");
  if (!d.company.nominalValue) missing("nominal_value", "Nominal value per share");
  if (d.company.valueReceived === null) missing("value_received", "Value received by investors");
  if (d.scheme === "EIS" && d.authorisation.knowledgeIntensive === null)
    missing("knowledge_intensive", "Knowledge Intensive (yes/no)");

  d.investors.forEach((inv, row) => {
    if (inv.nameOptions) {
      issues.push({
        level: "warning",
        code: "name_order",
        row,
        message: `"${inv.rawName}": check which part is the first name and which is the surname.`,
      });
    }
    if (!inv.postcode) issues.push({ level: "warning", code: "missing_postcode", row, message: "No postcode." });
  });

  if (x) {
    const a = parseIsoDate(x.authorisation.shareIssueDate);
    const s = parseIsoDate(x.complianceStatement.shareIssueDate);
    if (a && s && !sameDate(a, s)) {
      issues.push({
        level: "error",
        code: "issue_date_mismatch",
        message: `The authorisation is for shares issued ${fmt(a)} but the compliance statement says ${fmt(s)}. These look like different share issues: upload the matching pair.`,
      });
    }
  }

  if (d.scheme && d.authorisation.issueDate && d.authorisation.terminationDate && d.authorisation.certificatesAuthorised !== null) {
    issues.push(
      ...validateBatch({
        detectedSchemes: {
          authorisation: (x?.authorisation.detectedScheme === "unknown" ? d.scheme : x?.authorisation.detectedScheme) ?? d.scheme,
          complianceStatement:
            (x?.complianceStatement.detectedScheme === "unknown" ? d.scheme : x?.complianceStatement.detectedScheme) ?? d.scheme,
        },
        authorisation: {
          scheme: d.scheme,
          uir: d.authorisation.uir,
          certificatesAuthorised: d.authorisation.certificatesAuthorised,
          issueDate: d.authorisation.issueDate,
          terminationDate: d.authorisation.terminationDate,
          valueReceived: d.company.valueReceived ?? 0,
        },
        // Compare the statement's registered name with the authorisation's.
        company: { ...d.company, name: d.company.registeredName || d.company.name },
        authorisationCompanyName: d.authorisation.companyName || d.company.name,
        declaredTotalRaised: d.declared.totalRaised ?? undefined,
        investors: d.investors,
      }),
    );
  }
  return issues;
}
