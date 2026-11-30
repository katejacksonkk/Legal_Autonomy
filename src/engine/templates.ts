import type { Scheme } from "./types";

/**
 * Registry of official HMRC templates the engine is calibrated for.
 * Generation refuses any template whose SHA-256 is not listed here
 * ("unknown versions refuse rather than guess", spec §3).
 *
 * The PDFs themselves are not in git yet: HMRC attaches them to each SEIS2/EIS2,
 * so they come from a real authorisation pack. When they are added under
 * templates/, run `npm run template:hash` and paste the hashes below.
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
    sha256: [], // TODO: add once the blank template is supplied
  },
  {
    id: "EIS3_03_20",
    scheme: "EIS",
    hmrcVersion: "HMRC 03/20",
    file: "templates/EIS3_HMRC_03-20.pdf",
    pageCount: 4,
    sha256: [], // TODO: add once the blank template is supplied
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
