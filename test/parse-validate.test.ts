import { describe, expect, it } from "vitest";
import {
  addThreeYears,
  isTotalRow,
  parseAmount,
  parseInvestorName,
  splitAddress,
  validateBatch,
  type BatchForValidation,
} from "../src/engine";
import { seisInput } from "./fixtures";

describe("parsing", () => {
  it("strips £ and thousands commas", () => {
    expect(parseAmount("£7,000.00")).toBe(7000);
    expect(parseAmount("12,500")).toBe(12500);
    expect(parseAmount("=SUM(E2:E9)")).toBeNull();
  });
  it("skips total rows", () => {
    expect(isTotalRow("TOTAL")).toBe(true);
    expect(isTotalRow("Grand total")).toBe(true);
    expect(isTotalRow("Jane Doe")).toBe(false);
  });
  it("splits addresses into at most 3 lines", () => {
    expect(splitAddress("1 A St, B Town, C City, D County")).toEqual(["1 A St", "B Town", "C City, D County"]);
  });
  it("reads 'Surname, First' unambiguously", () => {
    expect(parseInvestorName("Norrie, Peter")).toEqual({
      readings: [{ firstName: "Peter", surname: "Norrie" }],
      ambiguous: false,
    });
  });
  it("offers both readings for 'Norrie Peter'", () => {
    const r = parseInvestorName("Norrie Peter");
    expect(r.ambiguous).toBe(true);
    expect(r.readings).toContainEqual({ firstName: "Peter", surname: "Norrie" });
    expect(r.readings).toContainEqual({ firstName: "Norrie", surname: "Peter" });
  });
  it("termination = issue + 3 years, leap day safe", () => {
    expect(addThreeYears({ day: 29, month: 2, year: 2028 })).toEqual({ day: 28, month: 2, year: 2031 });
  });
});

describe("validation (spec §5)", () => {
  const base: BatchForValidation = {
    detectedSchemes: { authorisation: "SEIS", complianceStatement: "SEIS" },
    authorisation: seisInput.authorisation,
    company: seisInput.company,
    authorisationCompanyName: "EXAMPLE WIDGETS LIMITED",
    declaredTotalRaised: 10000,
    investors: [seisInput.investor],
  };
  const codes = (b: BatchForValidation) => validateBatch(b).map((i) => `${i.level}:${i.code}`);

  it("passes a clean batch (Ltd vs LIMITED is not a mismatch)", () => {
    expect(codes(base)).toEqual([]);
  });
  it("hard-stops on investor count mismatch", () => {
    expect(codes({ ...base, investors: [] })).toContain("error:investor_count_mismatch");
  });
  it("hard-stops on scheme mismatch", () => {
    expect(codes({ ...base, detectedSchemes: { authorisation: "SEIS", complianceStatement: "EIS" } })).toContain(
      "error:scheme_mismatch",
    );
  });
  it("warns on total, company name and termination date mismatches", () => {
    const c = codes({
      ...base,
      declaredTotalRaised: 9000,
      authorisationCompanyName: "Widgets Trading Co",
      authorisation: { ...base.authorisation, terminationDate: { day: 1, month: 1, year: 2030 } },
    });
    expect(c).toEqual(
      expect.arrayContaining(["warning:total_mismatch", "warning:company_name_mismatch", "warning:termination_date"]),
    );
  });
  it("flags unparseable amounts as errors", () => {
    expect(codes({ ...base, investors: [{ ...seisInput.investor, amountInvested: null }] })).toContain(
      "error:amount_unparseable",
    );
  });
});

describe("nominal value", () => {
  it("always prints with a £", async () => {
    const { nominalWithPound } = await import("../src/engine");
    expect(nominalWithPound("0.0001")).toBe("£0.0001");
    expect(nominalWithPound("£0.0001")).toBe("£0.0001");
    expect(nominalWithPound(" £ 0.01 ")).toBe("£0.01");
  });
});

describe("filenames", () => {
  it("keeps filenames safe: & becomes 'and', other punctuation dropped", async () => {
    const { certificateFilename } = await import("../src/engine");
    expect(certificateFilename("SEIS", "Harbour & Loom Ltd.", "Grace", "O'Kafor", { day: 14, month: 10, year: 2026 })).toBe(
      "SEIS3_Harbour_and_Loom_Ltd_Grace_O'Kafor_14-10-2026.pdf",
    );
  });
});
