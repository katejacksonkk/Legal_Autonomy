import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { assembleDraft } from "../src/extract/assemble";
import type { DocumentExtraction } from "../src/extract/documents";
import { parseInvestorSheet, readCsv } from "../src/extract/spreadsheet";

/** Minimal valid .xlsx with shared strings, a number cell and an uncalculated formula. */
function xlsx(): Uint8Array {
  const shared = ["Name", "Postcode", "Address", "Number of shares issued", "Amount invested", "Doe, Jane", "BS8 1AA", "12 Acacia Avenue, Clifton, Bristol, Avon", "Smith John", "£7,000.00", "Total"];
  const s = (i: number) => `<c t="s"><v>${i}</v></c>`;
  const cell = (ref: string, inner: string) => inner.replace("<c ", `<c r="${ref}" `);
  const sheet = `<worksheet><sheetData>
    <row r="1">${["A","B","C","D","E"].map((c, i) => cell(`${c}1`, s(i))).join("")}</row>
    <row r="2">${cell("A2", s(5))}${cell("B2", s(6))}${cell("C2", s(7))}<c r="D2"><v>2500</v></c><c r="E2"><v>10000</v></c></row>
    <row r="3">${cell("A3", s(8))}<c r="D3"><v>1750</v></c>${cell("E3", s(9))}</row>
    <row r="4">${cell("A4", s(10))}<c r="D4"><f>SUM(D2:D3)</f></c></row>
  </sheetData></worksheet>`;
  const sst = `<sst>${shared.map((t) => `<si><t>${t.replace(/&/g, "&amp;")}</t></si>`).join("")}</sst>`;
  return zipSync({
    "xl/worksheets/sheet1.xml": strToU8(sheet),
    "xl/sharedStrings.xml": strToU8(sst),
  });
}

describe("investor spreadsheet", () => {
  it("reads xlsx: skips total rows, parses £ amounts, flags ambiguous names", () => {
    const rows = parseInvestorSheet(xlsx(), "investors.xlsx");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      sourceRow: 2,
      name: { ambiguous: false, readings: [{ firstName: "Jane", surname: "Doe" }] },
      addressLines: ["12 Acacia Avenue", "Clifton", "Bristol, Avon"],
      postcode: "BS8 1AA",
      numberOfShares: 2500,
      amountInvested: 10000,
    });
    expect(rows[1].name.ambiguous).toBe(true);
    expect(rows[1].amountInvested).toBe(7000);
    expect(rows[1].postcode).toBe("");
  });

  it("reads csv with quoted commas", () => {
    expect(readCsv('Name,Address\r\n"Doe, Jane","1 A St, Town"\r\n')).toEqual([
      ["Name", "Address"],
      ["Doe, Jane", "1 A St, Town"],
    ]);
  });

  it("explains a missing header row", () => {
    expect(() => parseInvestorSheet(strToU8("foo,bar\n1,2\n"), "x.csv")).toThrow(/header row/);
  });
});

const extraction: DocumentExtraction = {
  authorisation: {
    detectedScheme: "SEIS",
    companyName: "Example Widgets Ltd",
    certificatesAuthorised: 2,
    shareIssueDate: "2026-09-03",
    uir: "S/1234567/AB",
    terminationDate: null,
    knowledgeIntensive: null,
  },
  complianceStatement: {
    detectedScheme: "SEIS",
    registeredCompanyName: "EXAMPLE WIDGETS LIMITED",
    addressLines: ["10 High Street", "Bristol"],
    postcode: "bs1 4dj",
    shareDescription: "Ordinary",
    nominalValuePerShare: "0.0001",
    shareIssueDate: "2026-09-03",
    valueReceivedByInvestors: false,
    declaredInvestorCount: 2,
    declaredTotalRaised: 17000,
  },
};

describe("draft assembly", () => {
  const rows = parseInvestorSheet(xlsx(), "investors.xlsx");
  const codes = (x: DocumentExtraction) => assembleDraft(x, rows).issues.map((i) => `${i.level}:${i.code}`);

  it("defaults termination to issue + 3 years and value received to £0", () => {
    const d = assembleDraft(extraction, rows);
    expect(d.authorisation.terminationDate).toEqual({ day: 3, month: 9, year: 2029 });
    expect(d.authorisation.terminationDateDefaulted).toBe(true);
    expect(d.company.valueReceived).toBe(0);
    expect(d.company.name).toBe("Example Widgets Ltd");
    expect(d.company.postcode).toBe("BS1 4DJ");
  });

  it("only warns about the ambiguous name and missing postcode on a clean pair", () => {
    expect(codes(extraction).sort()).toEqual(["warning:missing_postcode", "warning:name_order"]);
  });

  it("hard-stops when the two documents are for different share issues (the SilkFred trap)", () => {
    expect(codes({ ...extraction, complianceStatement: { ...extraction.complianceStatement, shareIssueDate: "2026-09-13" } })).toContain(
      "error:issue_date_mismatch",
    );
  });

  it("hard-stops on SEIS2 + EIS1", () => {
    expect(codes({ ...extraction, complianceStatement: { ...extraction.complianceStatement, detectedScheme: "EIS" } })).toContain(
      "error:scheme_mismatch",
    );
  });

  it("flags missing fields instead of guessing", () => {
    const c = codes({ ...extraction, authorisation: { ...extraction.authorisation, uir: null } });
    expect(c).toContain("error:missing_uir");
  });

  it("warns when the registered name really differs", () => {
    const c = codes({ ...extraction, complianceStatement: { ...extraction.complianceStatement, registeredCompanyName: "Widgets Trading Co" } });
    expect(c).toContain("warning:company_name_mismatch");
  });
});
