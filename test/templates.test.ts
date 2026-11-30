import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateEis3, generateSeis3, identifyTemplate, UnknownTemplateError } from "../src/engine";
import { blankTemplate } from "./helpers/blank-template";
import { eisInput, seisInput } from "./fixtures";

const seis = readFileSync("templates/SEIS3_HMRC_10-18.pdf");
const eis = readFileSync("templates/EIS3_HMRC_03-20.pdf");

describe("official HMRC templates", () => {
  it("recognises the bundled SEIS3 10/18 and EIS3 03/20 templates", async () => {
    expect((await identifyTemplate("SEIS", seis)).id).toBe("SEIS3_10_18");
    expect((await identifyTemplate("EIS", eis)).id).toBe("EIS3_03_20");
  });
  it("refuses unknown or cross-scheme templates", async () => {
    await expect(identifyTemplate("SEIS", eis)).rejects.toBeInstanceOf(UnknownTemplateError);
    await expect(identifyTemplate("EIS", await blankTemplate())).rejects.toBeInstanceOf(UnknownTemplateError);
  });
  it("fills both real templates without error", async () => {
    expect((await generateSeis3(seis, seisInput)).pdf.length).toBeGreaterThan(seis.length);
    expect((await generateEis3(eis, eisInput)).pdf.length).toBeGreaterThan(eis.length);
  });
});
