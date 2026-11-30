/**
 * POST /api/jobs — upload the three documents, run extraction, return the
 * review-screen draft. Files go to R2 under jobs/<id>/ (30-day lifecycle);
 * D1 gets the order record and funnel events, never investor details.
 */
import Anthropic from "@anthropic-ai/sdk";
import { assembleDraft } from "../extract/assemble";
import { ExtractionError, extractDocuments, type UploadedDoc } from "../extract/documents";
import { parseInvestorSheet, SpreadsheetError } from "../extract/spreadsheet";
import { readFlags } from "../config/flags";
import type { Env } from "../worker";
import { logEvent } from "./events";

const MAX_BYTES = 15 * 1024 * 1024;
const DOC_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif"];

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8" } });

const fail = (status: number, code: string, message: string) => json({ error: { code, message } }, status);

async function readFile(form: FormData, field: string): Promise<File | null> {
  const v = form.get(field);
  return v && typeof v !== "string" ? (v as File) : null;
}

export async function createJob(request: Request, env: Env): Promise<Response> {
  if (!env.ANTHROPIC_API_KEY) return fail(503, "not_configured", "Extraction is not configured yet.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "bad_upload", "Upload the three documents as a form.");
  }
  const email = String(form.get("email") ?? "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(400, "bad_email", "Enter a valid email address.");

  const files = {
    authorisation: await readFile(form, "authorisation"),
    statement: await readFile(form, "statement"),
    investors: await readFile(form, "investors"),
  };
  for (const [k, f] of Object.entries(files)) {
    if (!f) return fail(400, `missing_${k}`, `Please upload the ${k === "investors" ? "investor spreadsheet" : k}.`);
    if (f.size > MAX_BYTES) return fail(413, "too_large", `${f.name} is larger than 15 MB.`);
  }
  for (const k of ["authorisation", "statement"] as const) {
    if (!DOC_TYPES.includes(files[k]!.type)) {
      return fail(415, `bad_type_${k}`, `${files[k]!.name}: upload a PDF or an image (PNG, JPG).`);
    }
  }

  const id = crypto.randomUUID();
  const prefix = `jobs/${id}/`;
  await env.DB.prepare("INSERT INTO orders (id, created_at, email, status, r2_prefix) VALUES (?, ?, ?, 'uploaded', ?)")
    .bind(id, new Date().toISOString(), email, prefix)
    .run();
  await logEvent(env.DB, id, "upload_started");

  const bytes = {
    authorisation: new Uint8Array(await files.authorisation!.arrayBuffer()),
    statement: new Uint8Array(await files.statement!.arrayBuffer()),
    investors: new Uint8Array(await files.investors!.arrayBuffer()),
  };
  await Promise.all(
    (Object.keys(bytes) as (keyof typeof bytes)[]).map((k) =>
      env.FILES.put(`${prefix}upload/${k}`, bytes[k], {
        httpMetadata: { contentType: files[k]!.type || "application/octet-stream" },
        customMetadata: { filename: files[k]!.name },
      }),
    ),
  );

  try {
    const rows = parseInvestorSheet(bytes.investors, files.investors!.name);
    const toDoc = (b: Uint8Array, f: File): UploadedDoc => ({ bytes: b, mediaType: f.type });
    const { fields, usage } = await extractDocuments(
      new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }),
      toDoc(bytes.authorisation, files.authorisation!),
      toDoc(bytes.statement, files.statement!),
    );
    const draft = assembleDraft(fields, rows);
    const flags = readFlags(env);
    if (draft.scheme && !flags.schemes[draft.scheme]) {
      return fail(400, "scheme_disabled", `${draft.scheme} certificates are not available yet.`);
    }
    await env.FILES.put(`${prefix}extraction.json`, JSON.stringify({ fields, draft }));
    await env.DB.prepare("UPDATE orders SET status = 'extracted', scheme = ?, certificate_count = ? WHERE id = ?")
      .bind(draft.scheme, draft.investors.length, id)
      .run();
    await logEvent(env.DB, id, "extraction_ok", { investors: draft.investors.length, scheme: draft.scheme }, usage.costUsd);
    return json({ id, draft });
  } catch (e) {
    const code = e instanceof ExtractionError ? e.code : e instanceof SpreadsheetError ? "spreadsheet" : "error";
    await env.DB.prepare("UPDATE orders SET status = 'failed' WHERE id = ?").bind(id).run();
    await logEvent(env.DB, id, "extraction_failed", { code });
    if (e instanceof SpreadsheetError) return fail(422, "spreadsheet", e.message);
    if (e instanceof ExtractionError) {
      return fail(422, `extraction_${e.code}`, "We couldn't read those documents automatically. Check they are the SEIS2/EIS2 and SEIS1/EIS1, or try a clearer copy.");
    }
    if (e instanceof Anthropic.RateLimitError || (e instanceof Anthropic.APIError && (e.status ?? 0) >= 500)) {
      return fail(503, "busy", "The reading service is busy. Please try again in a minute.");
    }
    throw e;
  }
}
