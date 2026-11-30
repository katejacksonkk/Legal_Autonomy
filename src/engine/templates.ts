import type { Scheme } from "./types";

/**
 * Registry of official HMRC templates the engine is calibrated for.
 * Generation refuses any template whose SHA-256 is not listed here
 * ("unknown versions refuse rather than guess", spec §3).
 *
 * The blank PDFs live in templates/. To add a new version: recalibrate, then
 * `npm run template:hash -- file.pdf` and add the hash below.
 */
export interface TemplateDef {
  id: string;
  scheme: Scheme;
  hmrcVersion: string;
  file: string;
  pageCount: number;
  sha256: string[];
}

export const TEMPLATES: TemplateDef[] = [
  {
    id: "SEIS3_10_18",
    scheme: "SEIS",
    hmrcVersion: "HMRC 10/18",
    file: "templates/SEIS3_HMRC_10-18.pdf",
    pageCount: 4,
    // Uploaded by Kate 30 Nov 2026 (file named "SEIS3_Certificate_v1.0.pdf"; footer reads HMRC 10/18)
    sha256: ["f76095e628cb97d61b27dd23967eff4fb4d522aa855252374d939b6296e34d28"],
  },
  {
    id: "EIS3_03_20",
    scheme: "EIS",
    hmrcVersion: "HMRC 03/20",
    file: "templates/EIS3_HMRC_03-20.pdf",
    pageCount: 4,
    // Uploaded by Kate 30 Nov 2026; footer reads HMRC 03/20
    sha256: ["a0f08a3364ed562a53c4263feb4b1de95579a9dd67b1dde14c0d21af8703c203"],
  },
];

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export class UnknownTemplateError extends Error {
  constructor(scheme: Scheme, hash: string) {
    super(
      `${scheme}3 template not recognised (sha256 ${hash.slice(0, 12)}…). ` +
        `Only calibrated HMRC versions can be filled; recalibrate before adding a new version.`,
    );
    this.name = "UnknownTemplateError";
  }
}

/** Returns the registered template definition for these bytes, or throws. */
export async function identifyTemplate(scheme: Scheme, bytes: Uint8Array): Promise<TemplateDef> {
  const hash = await sha256Hex(bytes);
  const def = TEMPLATES.find((t) => t.scheme === scheme && t.sha256.includes(hash));
  if (!def) throw new UnknownTemplateError(scheme, hash);
  return def;
}
