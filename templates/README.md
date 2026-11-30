# HMRC templates

Put the blank official templates here (HMRC attaches them to each SEIS2/EIS2 letter):

- `SEIS3_HMRC_10-18.pdf` — SEIS3 Certificate, HMRC 10/18, 4 pages
- `EIS3_HMRC_03-20.pdf` — EIS3 Certificate, HMRC 03/20, 4 pages

Then run `npm run template:hash -- templates/*.pdf` and add the hashes to
`src/engine/templates.ts`. Any other version is refused until recalibrated.
These are blank Crown forms with no personal data, so they are safe to commit.
