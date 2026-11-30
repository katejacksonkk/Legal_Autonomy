import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/**
 * Stand-in for the HMRC template in unit tests: 4 blank A4 pages with a faint
 * 10pt grid and page labels. The real template is not in git yet.
 */
export async function blankTemplate(label = "TEST TEMPLATE"): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 4; i++) {
    const page = doc.addPage([595.28, 841.89]);
    for (let x = 0; x <= 595; x += 10) {
      page.drawLine({ start: { x, y: 0 }, end: { x, y: 842 }, thickness: x % 50 ? 0.1 : 0.4, color: rgb(0.8, 0.85, 0.95) });
    }
    for (let y = 0; y <= 842; y += 10) {
      page.drawLine({ start: { x: 0, y }, end: { x: 595, y }, thickness: y % 50 ? 0.1 : 0.4, color: rgb(0.8, 0.85, 0.95) });
    }
    page.drawText(`${label} page ${i}`, { x: 20, y: 820, size: 7, font, color: rgb(0.6, 0.6, 0.7) });
  }
  doc.setCreationDate(new Date(0));
  doc.setModificationDate(new Date(0));
  return doc.save();
}
