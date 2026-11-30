# Legal Autonomy — SEIS3/EIS3 certificate generator

Web tool that turns an HMRC SEIS2/EIS2 authorisation, the SEIS1/EIS1 compliance
statement and the investor spreadsheet into signed, ready-to-send SEIS3/EIS3
certificates. Spec: Product 1 v1.1 (30 Nov 2026).

## Stack

One Cloudflare Worker serving the static app (`public/`) and the API (`src/worker.ts`),
with R2 for files (30-day auto-delete) and D1 for order records and the funnel
event log. Claude API for extraction; `pdf-lib` for deterministic PDF generation.

## Layout

| Path | What |
|---|---|
| `src/engine/` | PDF engine. `coordinates.ts` is the calibrated map ported verbatim from the skills; `seis3.ts` / `eis3.ts` fill the templates; `parse.ts` + `validate.ts` implement spec §4–§5 rules |
| `src/config/flags.ts` | Feature flags (`payments` off, `signature` on, per-scheme), set in `wrangler.toml` `[vars]` |
| `migrations/` | D1 schema (orders + events; no investor PII) |
| `templates/` | Blank HMRC templates (to be added) |
| `test/` | Engine placement tests + regression harness for the known-good Python outputs |

## Commands

```bash
npm install
npm test               # unit + engine tests (regression cases run when present)
npm run typecheck
npm run sample         # writes sample certificates to samples/ (stand-in template)
npm run sample -- --seis templates/SEIS3_HMRC_10-18.pdf --eis templates/EIS3_HMRC_03-20.pdf
npm run dev            # local Worker at http://localhost:8787
```

## Known gaps in the engine (from the source skills)

- **EIS3 Knowledge Intensive = Yes**: the skill gives only the "No" box (391, 295). The engine refuses KI = Yes until the Yes box is calibrated on a real template.
- **SEIS3 page 3 boxed subscription**: digits fill the boxes left to right from the first box. Confirm against the regression set.
- **Template hashes**: `src/engine/templates.ts` refuses unknown templates; hashes are added when the blank PDFs are committed.

## Deploy (later)

Account setup (Cloudflare, Anthropic API key, email provider) is a guided step
once the flow is built. Outline: `wrangler login` → `wrangler r2 bucket create legal-autonomy-files`
+ 30-day lifecycle rule → `wrangler d1 create legal-autonomy` (paste id into `wrangler.toml`)
→ `npm run db:migrate:remote` → `wrangler secret put ANTHROPIC_API_KEY` → `npm run deploy`.
