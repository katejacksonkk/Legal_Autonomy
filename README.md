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
| `templates/` | Blank official HMRC templates (SEIS3 10/18, EIS3 03/20), hash-checked at generation |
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

## Deviations from the source skills (30 Nov 2026)

Checked against the real blank templates, not just the coordinate list:

- **EIS3 dates and page 3 amount recalibrated.** The skill wrote EIS3 dates as `DD` / `MM` / `YYYY` strings, which straddle the square borders on the real 03/20 form, and wrote the page 3 subscription as `£10000.00` across the digit boxes. Spec §6 requires one digit per square, so these now use digit grids measured from the template's own box geometry (baselines unchanged). Expect the EIS regression comparison to differ on exactly these fields.
- **EIS3 Knowledge Intensive = Yes** box measured from the template at (340, 295); the skill only gave "No".
- **SEIS3 page 3 amount boxes:** the template has 8 digit boxes after £, so the skill's 9th origin (x=186) is dropped. Digits fill from the left.
- **Nominal value always printed with a £** ("0.0001" → "£0.0001"), per Kate. The old outputs had no £.
- **SEIS3 template file** supplied as `SEIS3_Certificate_v1.0.pdf`; its footer reads HMRC 10/18, matching the calibration.

## Regression status

| Case | Scheme | Result |
|---|---|---|
| LOTD | SEIS3 | Identical to the known-good, except the nominal value now has a £ (pixel-identical before that change) |
| SilkFred | EIS3 | Identical except the deliberate changes: digit-per-square dates, page 3 amount, £ on nominal value |

Case data lives outside git (project folder); see `test/regression/regression.test.ts`.

## Deploy (later)

Account setup (Cloudflare, Anthropic API key, email provider) is a guided step
once the flow is built. Outline: `wrangler login` → `wrangler r2 bucket create legal-autonomy-files`
+ 30-day lifecycle rule → `wrangler d1 create legal-autonomy` (paste id into `wrangler.toml`)
→ `npm run db:migrate:remote` → `wrangler secret put ANTHROPIC_API_KEY` → `npm run deploy`.
