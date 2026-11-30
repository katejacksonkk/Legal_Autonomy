import { generateEis3 } from "./eis3";
import { generateSeis3 } from "./seis3";
import type { CertificateInput, GeneratedCertificate } from "./types";

export * from "./types";
export * from "./format";
export * from "./parse";
export * from "./validate";
export { identifyTemplate, TEMPLATES, UnknownTemplateError } from "./templates";
export { generateSeis3, generateEis3 };

/** Generate every certificate in a batch, one per investor. */
export async function generateBatch(
  templateBytes: Uint8Array,
  inputs: CertificateInput[],
): Promise<GeneratedCertificate[]> {
  const out: GeneratedCertificate[] = [];
  for (const input of inputs) {
    out.push(
      input.authorisation.scheme === "SEIS"
        ? await generateSeis3(templateBytes, input)
        : await generateEis3(templateBytes, input),
    );
  }
  return out;
}
