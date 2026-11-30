# HMRC templates

- `SEIS3_HMRC_10-18.pdf`: SEIS3 Certificate, HMRC 10/18, 4 pages
- `EIS3_HMRC_03-20.pdf`: EIS3 Certificate, HMRC 03/20, 4 pages

Blank Crown forms (no personal data). Generation refuses any file whose SHA-256
is not registered in `src/engine/templates.ts`. A new HMRC version needs
recalibration first, then `npm run template:hash -- file.pdf`.
