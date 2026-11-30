/**
 * Regression against the known-good Python outputs (spec §3: SilkFred + LOTD).
 *
 * Each case lives in test/regression/cases/<name>/ (git-ignored: real investor
 * data must never be committed, especially while the repo is public):
 *
 *   template.pdf         the blank HMRC template used for that batch
 *   batch.json           CertificateInput[] (signaturePng omitted)
 *   expected/*.pdf       the known-good PDFs from the Python skill
 *   superseded.json      optional: [{ "page": 1, "y": 279, "x"?: 50 }, ...] baselines (or single positions) where
 *                        the engine deliberately differs from the old output
 *                        (EIS3 one-digit-per-square recalibration). Text on
 *                        those rows is excluded from both sides.
 *
 * For every expected PDF, the TypeScript engine's output must contain the same
 * text runs at the same positions (±0.5pt). Text-run comparison rather than a
 * byte diff, because reportlab and pdf-lib serialise PDFs differently while
 * placing identical glyphs. A pixel diff is added once the real files are in.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { generateBatch, type CertificateInput } from "../../src/engine";
import { extractText, type TextItem } from "../helpers/extract";

const CASES = join(__dirname, "cases");
const cases = existsSync(CASES)
  ? readdirSync(CASES, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  : [];

/** Overlay text only: drop anything already printed on the blank template. */
async function overlayItems(pdf: Uint8Array, templateItems: Set<string>): Promise<string[]> {
  const k = (i: TextItem) => `${i.page}|${i.str}|${Math.round(i.x * 2) / 2}|${Math.round(i.y * 2) / 2}`;
  return (await extractText(pdf)).map(k).filter((s) => !templateItems.has(s)).sort();
}

describe.skipIf(cases.length === 0)("regression vs known-good Python output", () => {
  for (const name of cases) {
    it(name, async () => {
      const dir = join(CASES, name);
      const template = readFileSync(join(dir, "template.pdf"));
      const batch: CertificateInput[] = JSON.parse(readFileSync(join(dir, "batch.json"), "utf8"));
      const k = (i: TextItem) => `${i.page}|${i.str}|${Math.round(i.x * 2) / 2}|${Math.round(i.y * 2) / 2}`;
      const templateItems = new Set((await extractText(template)).map(k));
      const supersededPath = join(dir, "superseded.json");
      const superseded: { page: number; y: number; x?: number }[] = existsSync(supersededPath)
        ? JSON.parse(readFileSync(supersededPath, "utf8"))
        : [];
      const keep = (key: string) => {
        const [page, , x, y] = key.split("|");
        return !superseded.some(
          (r) => r.page === Number(page) && r.y === Number(y) && (r.x === undefined || r.x === Number(x)),
        );
      };

      const generated = await generateBatch(template, batch);
      const expectedFiles = readdirSync(join(dir, "expected")).filter((f) => f.endsWith(".pdf"));
      expect(generated.length).toBe(expectedFiles.length);

      // Pair by investor: the hand-made filenames sometimes shortened the company
      // name (e.g. "LOTD" for "LOTD Group Limited"), so match on _First_Surname_.
      for (const [i, g] of generated.entries()) {
        const inv = batch[i].investor;
        const tag = `_${inv.firstName}_${inv.surname}_`.replace(/\s+/g, "_");
        const match = expectedFiles.filter((f) => f.includes(tag));
        expect(match, `known-good file for ${tag}`).toHaveLength(1);
        const want = (await overlayItems(readFileSync(join(dir, "expected", match[0])), templateItems)).filter(keep);
        const got = (await overlayItems(g.pdf, templateItems)).filter(keep);
        expect(want.length, "known-good has overlay text").toBeGreaterThan(0);
        expect(got, g.filename).toEqual(want);
      }
    });
  }
});
