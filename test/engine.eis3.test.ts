import { describe, expect, it } from "vitest";
import { generateEis3 } from "../src/engine";
import { blankTemplate } from "./helpers/blank-template";
import { extractText, overlayOnly, type TextItem } from "./helpers/extract";
import { eisInput } from "./fixtures";

// Transcribed by hand from the eis3-certificate-generator skill (HMRC 03/20),
// except dates and the page 3 amount, which use the digit grids measured from
// the template (see coordinates.ts).
const DATE = [313, 329, 352, 367, 390, 406, 421, 437].map((x) => x + 5);
const P1_ISSUE = [46, 62, 84, 100, 123, 138, 154, 169].map((x) => x + 5);
const P3_AMOUNT = [62, 77, 93, 109, 124, 140, 155, 171].map((x) => x + 5);
const digits = (page: number, s: string, y: number, xs: number[]) =>
  [...s].map((str, i) => ({ page, str, x: xs[i], y }));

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
  ...digits(1, "03092026", 279, P1_ISSUE),
  ...digits(1, "03092029", 442, DATE),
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
  ...digits(1, "30112026", 63, DATE),
  ...digits(3, "10000", 616, P3_AMOUNT),
  { page: 3, str: "Example Widgets Ltd", x: 78, y: 572 },
  { page: 3, str: "2500", x: 325, y: 710 },
  { page: 3, str: "Ordinary shares", x: 325, y: 664 },
  ...digits(3, "03092026", 616, DATE),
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

  it("marks Knowledge Intensive = Yes in the Yes box", async () => {
    const input = { ...eisInput, authorisation: { ...eisInput.authorisation, knowledgeIntensive: true } };
    const out = await generateEis3(await blankTemplate(), input);
    const xs = overlayOnly(await extractText(out.pdf)).filter((i) => i.str === "X");
    expect(xs).toEqual([{ page: 1, str: "X", x: 340, y: 295 }]);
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
