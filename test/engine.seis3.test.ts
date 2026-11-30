import { describe, expect, it } from "vitest";
import { generateSeis3 } from "../src/engine";
import { blankTemplate } from "./helpers/blank-template";
import { extractText, overlayOnly, type TextItem } from "./helpers/extract";
import { seisInput } from "./fixtures";

// Expected placements transcribed by hand from the seis3-certificate-generator
// skill (HMRC 10/18), independently of src/engine/coordinates.ts, so an
// accidental edit to the coordinate map fails here.
const D = [313, 329, 352, 367, 390, 406, 421, 437].map((x) => x + 5);
const digits = (page: number, s: string, y: number, xs = D) =>
  [...s].map((str, i) => ({ page, str, x: xs[i], y }));

const EXPECTED: Omit<TextItem, never>[] = [
  { page: 1, str: "Jane Doe", x: 90, y: 581 },
  { page: 1, str: "12 Acacia Avenue", x: 90, y: 564 },
  { page: 1, str: "Clifton", x: 50, y: 547 },
  { page: 1, str: "Bristol", x: 50, y: 530 },
  { page: 1, str: "BS8 1AA", x: 95, y: 513 },
  { page: 1, str: "Ordinary shares", x: 50, y: 438 },
  { page: 1, str: "£0.0001", x: 50, y: 395 },
  { page: 1, str: "2500", x: 50, y: 352 },
  { page: 1, str: "£10000.00", x: 50, y: 309 },
  ...digits(1, "03092026", 438),
  ...digits(1, "03092029", 395),
  { page: 1, str: "£0.00", x: 318, y: 339 },
  { page: 1, str: "S/1234567/AB", x: 318, y: 296 },
  { page: 1, str: "Alex Founder", x: 50, y: 202 },
  { page: 1, str: "Director", x: 50, y: 152 },
  { page: 1, str: "Example Widgets Ltd", x: 318, y: 212 },
  { page: 1, str: "Unit 4", x: 352, y: 168 },
  { page: 1, str: "10 High Street", x: 318, y: 151 },
  { page: 1, str: "Bristol", x: 318, y: 134 },
  { page: 1, str: "BS1 4DJ", x: 362, y: 118 },
  ...digits(1, "30112026", 75),
  { page: 3, str: "2500", x: 318, y: 712 },
  { page: 3, str: "Ordinary shares", x: 318, y: 662 },
  ...digits(3, "10000", 612, [62, 77, 93, 108, 124, 140, 155, 171, 186].map((x) => x + 5)),
  ...digits(3, "03092026", 612),
  { page: 3, str: "Example Widgets Ltd", x: 50, y: 562 },
  { page: 3, str: "S/1234567/AB", x: 318, y: 562 },
  { page: 4, str: "JANE DOE", x: 50, y: 658 },
  { page: 4, str: "12 ACACIA AVENUE", x: 88, y: 608 },
  { page: 4, str: "CLIFTON", x: 50, y: 591 },
  { page: 4, str: "BRISTOL", x: 50, y: 574 },
  { page: 4, str: "BS8 1AA", x: 95, y: 557 },
];

const key = (i: TextItem) => `${i.page}|${i.str}|${i.x.toFixed(1)}|${i.y.toFixed(1)}`;

describe("SEIS3 engine (HMRC 10/18)", () => {
  it("places every field exactly where the calibrated skill does", async () => {
    const out = await generateSeis3(await blankTemplate(), seisInput);
    const got = overlayOnly(await extractText(out.pdf)).map(key).sort();
    expect(got).toEqual(EXPECTED.map(key).sort());
  });

  it("leaves page 2 empty", async () => {
    const out = await generateSeis3(await blankTemplate(), seisInput);
    expect(overlayOnly(await extractText(out.pdf)).filter((i) => i.page === 2)).toEqual([]);
  });

  it("names the file {SCHEME}3_{Company}_{First}_{Surname}_{DD-MM-YYYY}.pdf", async () => {
    const out = await generateSeis3(await blankTemplate(), seisInput);
    expect(out.filename).toBe("SEIS3_Example_Widgets_Ltd_Jane_Doe_03-09-2026.pdf");
  });

  it("skip-signing leaves name, capacity and date-signed blank", async () => {
    const out = await generateSeis3(await blankTemplate(), { ...seisInput, signatory: null });
    const strs = overlayOnly(await extractText(out.pdf)).filter((i) => i.page === 1);
    expect(strs.find((i) => i.str === "Alex Founder")).toBeUndefined();
    expect(strs.find((i) => i.str === "Director")).toBeUndefined();
    expect(strs.filter((i) => i.y === 75)).toEqual([]);
  });

  it("is deterministic", async () => {
    const t = await blankTemplate();
    const a = await generateSeis3(t, seisInput);
    const b = await generateSeis3(t, seisInput);
    expect(Buffer.from(a.pdf).equals(Buffer.from(b.pdf))).toBe(true);
  });

  it("refuses a template that is not 4 pages", async () => {
    const { PDFDocument } = await import("pdf-lib");
    const d = await PDFDocument.create();
    d.addPage([595.28, 841.89]);
    await expect(generateSeis3(await d.save(), seisInput)).rejects.toThrow(/4/);
  });
});
