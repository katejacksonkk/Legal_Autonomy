import { describe, expect, it } from "vitest";
import { generateEis3 } from "../src/engine";
import { blankTemplate } from "./helpers/blank-template";
import { extractText, overlayOnly, type TextItem } from "./helpers/extract";
import { eisInput } from "./fixtures";

// Transcribed by hand from the eis3-certificate-generator skill (HMRC 03/20).
const EXPECTED: TextItem[] = [
  { page: 1, str: "Jane", x: 78, y: 569 },
  { page: 1, str: "Doe", x: 78, y: 529 },
  { page: 1, str: "12 Acacia Avenue", x: 353, y: 569 },
  { page: 1, str: "Clifton", x: 353, y: 549 },
  { page: 1, str: "Bristol", x: 353, y: 532 },
  { page: 1, str: "BS8 1AA", x: 458, y: 519 },
  { page: 1, str: "Ordinary shares", x: 78, y: 442 },
  { page: 1, str: "£0.0001", x: 78, y: 400 },
  { page: 1, str: "2500", x: 78, y: 359 },
  { page: 1, str: "£10000.00", x: 78, y: 320 },
  { page: 1, str: "03", x: 50, y: 279 },
  { page: 1, str: "09", x: 90, y: 279 },
  { page: 1, str: "2026", x: 135, y: 279 },
  { page: 1, str: "03", x: 321, y: 442 },
  { page: 1, str: "09", x: 361, y: 442 },
  { page: 1, str: "2029", x: 406, y: 442 },
  { page: 1, str: "£0.00", x: 325, y: 389 },
  { page: 1, str: "E/7654321/CD", x: 325, y: 348 },
  { page: 1, str: "X", x: 391, y: 295 },
  { page: 1, str: "Alex Founder", x: 78, y: 185 },
  { page: 1, str: "Director", x: 78, y: 136 },
  { page: 1, str: "Example Widgets Ltd", x: 353, y: 194 },
  { page: 1, str: "Unit 4", x: 353, y: 155 },
  { page: 1, str: "10 High Street", x: 353, y: 138 },
  { page: 1, str: "Bristol", x: 353, y: 118 },
  { page: 1, str: "BS1 4DJ", x: 458, y: 102 },
  { page: 1, str: "30", x: 321, y: 63 },
  { page: 1, str: "11", x: 361, y: 63 },
  { page: 1, str: "2026", x: 406, y: 63 },
  { page: 3, str: "£10000.00", x: 78, y: 618 },
  { page: 3, str: "Example Widgets Ltd", x: 78, y: 572 },
  { page: 3, str: "2500", x: 325, y: 710 },
  { page: 3, str: "Ordinary shares", x: 325, y: 664 },
  { page: 3, str: "03", x: 321, y: 616 },
  { page: 3, str: "09", x: 361, y: 616 },
  { page: 3, str: "2026", x: 406, y: 616 },
  { page: 3, str: "E/7654321/CD", x: 325, y: 573 },
  { page: 4, str: "JANE DOE", x: 78, y: 656 },
  { page: 4, str: "12 ACACIA AVENUE", x: 78, y: 606 },
  { page: 4, str: "CLIFTON", x: 78, y: 589 },
  { page: 4, str: "BRISTOL", x: 78, y: 572 },
  { page: 4, str: "BS8 1AA", x: 192, y: 556 },
];

const key = (i: TextItem) => `${i.page}|${i.str}|${i.x.toFixed(1)}|${i.y.toFixed(1)}`;

describe("EIS3 engine (HMRC 03/20)", () => {
  it("places every field exactly where the calibrated skill does", async () => {
    const out = await generateEis3(await blankTemplate(), eisInput);
    const got = overlayOnly(await extractText(out.pdf)).map(key).sort();
    expect(got).toEqual(EXPECTED.map(key).sort());
  });

  it("names the file correctly", async () => {
    const out = await generateEis3(await blankTemplate(), eisInput);
    expect(out.filename).toBe("EIS3_Example_Widgets_Ltd_Jane_Doe_03-09-2026.pdf");
  });

  it("refuses Knowledge Intensive = Yes until that box is calibrated", async () => {
    const input = { ...eisInput, authorisation: { ...eisInput.authorisation, knowledgeIntensive: true } };
    await expect(generateEis3(await blankTemplate(), input)).rejects.toThrow(/not calibrated/);
  });

  it("refuses when the Knowledge Intensive answer is missing", async () => {
    const input = { ...eisInput, authorisation: { ...eisInput.authorisation, knowledgeIntensive: undefined } };
    await expect(generateEis3(await blankTemplate(), input)).rejects.toThrow(/Knowledge Intensive/);
  });

  it("skip-signing leaves the signature block blank", async () => {
    const out = await generateEis3(await blankTemplate(), { ...eisInput, signatory: null });
    const p1 = overlayOnly(await extractText(out.pdf)).filter((i) => i.page === 1);
    expect(p1.filter((i) => i.y === 63 || i.y === 185 || i.y === 136)).toEqual([]);
  });
});
