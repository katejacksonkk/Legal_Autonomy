/**
 * SEIS2/EIS2 + SEIS1/EIS1 → structured fields (spec §4), via the Claude API.
 * The investor spreadsheet is parsed deterministically elsewhere.
 *
 * Every field may come back null: the review screen shows gaps for the user to
 * fill rather than letting the model guess.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

export const MODEL = "claude-opus-5-5";

const isoDate = z.string().describe("YYYY-MM-DD").nullable();

export const DocumentExtraction = z.object({
  authorisation: z.object({
    detectedScheme: z.enum(["SEIS", "EIS", "unknown"]).describe("SEIS if this is a SEIS2, EIS if an EIS2"),
    companyName: z.string().nullable(),
    certificatesAuthorised: z.number().int().nullable(),
    shareIssueDate: isoDate,
    uir: z.string().nullable().describe("Unique Investment Reference exactly as printed"),
    terminationDate: isoDate.describe("YYYY-MM-DD, or null if not stated"),
    knowledgeIntensive: z
      .boolean()
      .nullable()
      .describe("EIS only: true if the company declared it is knowledge intensive; null for SEIS or if not stated"),
  }),
  complianceStatement: z.object({
    detectedScheme: z.enum(["SEIS", "EIS", "unknown"]).describe("SEIS if this is a SEIS1, EIS if an EIS1"),
    registeredCompanyName: z.string().nullable(),
    addressLines: z.array(z.string()).describe("Registered/business address lines, excluding the postcode"),
    postcode: z.string().nullable(),
    shareDescription: z.string().nullable().describe('e.g. "A Ordinary"'),
    nominalValuePerShare: z.string().nullable().describe('Amount only, as printed, e.g. "0.0001"'),
    shareIssueDate: isoDate,
    valueReceivedByInvestors: z.boolean().nullable().describe("The 'value received by investors' answer; normally false"),
    declaredInvestorCount: z.number().int().nullable(),
    declaredTotalRaised: z.number().nullable().describe("Total amount paid by these investors, in pounds"),
  }),
});

export type DocumentExtraction = z.infer<typeof DocumentExtraction>;

export interface UploadedDoc {
  bytes: Uint8Array;
  mediaType: string; // application/pdf, image/png, image/jpeg, image/webp, image/gif
}

const SYSTEM = `You extract fields from UK HMRC tax-relief documents for a tool that fills SEIS3/EIS3 certificates.
Document 1 is the HMRC authorisation (SEIS2 or EIS2), often a screenshot or PDF of an HMRC email.
Document 2 is the company's compliance statement (SEIS1 or EIS1), often HMRC's "draft copy" download.
Copy values exactly as printed. Convert dates to YYYY-MM-DD (UK day/month order, so 07/01/2025 is 2025-01-07).
If a field is missing, unreadable or not applicable, return null rather than inferring it. A person will review every field.`;

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

type ContentBlock = Anthropic.Beta.Messages.BetaContentBlockParam;

function block(doc: UploadedDoc): ContentBlock {
  const data = toBase64(doc.bytes);
  if (doc.mediaType === "application/pdf") {
    return { type: "document", source: { type: "base64", media_type: "application/pdf", data } };
  }
  const media = doc.mediaType as "image/png" | "image/jpeg" | "image/webp" | "image/gif";
  return { type: "image", source: { type: "base64", media_type: media, data } };
}

export class ExtractionError extends Error {
  constructor(
    message: string,
    readonly code: "refused" | "unparseable" | "truncated",
  ) {
    super(message);
    this.name = "ExtractionError";
  }
}

export interface ExtractionResult {
  fields: DocumentExtraction;
  usage: { inputTokens: number; outputTokens: number; costUsd: number };
}

/** Opus 5.5 list price per token (USD), for the admin dashboard's cost-per-job. */
const PRICE = { input: 4 / 1e6, output: 20 / 1e6 };

export async function extractDocuments(
  client: Anthropic,
  authorisation: UploadedDoc,
  complianceStatement: UploadedDoc,
): Promise<ExtractionResult> {
  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    // Server-side fallback if a safety classifier ever declines (it shouldn't
    // for tax forms, but a refused job must not just fail silently).
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          block(authorisation),
          block(complianceStatement),
          { type: "text", text: "Extract the fields from document 1 (authorisation) and document 2 (compliance statement)." },
        ],
      },
    ],
    output_config: { format: betaZodOutputFormat(DocumentExtraction) },
  });

  if (response.stop_reason === "refusal") {
    throw new ExtractionError("The documents could not be processed automatically.", "refused");
  }
  if (response.stop_reason === "max_tokens") {
    throw new ExtractionError("Extraction was cut off.", "truncated");
  }
  if (!response.parsed_output) {
    throw new ExtractionError("Extraction returned an unexpected format.", "unparseable");
  }
  const inputTokens =
    response.usage.input_tokens +
    (response.usage.cache_creation_input_tokens ?? 0) +
    (response.usage.cache_read_input_tokens ?? 0);
  const outputTokens = response.usage.output_tokens;
  return {
    fields: response.parsed_output,
    usage: { inputTokens, outputTokens, costUsd: inputTokens * PRICE.input + outputTokens * PRICE.output },
  };
}
