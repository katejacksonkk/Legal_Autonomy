import type { PDFDocument } from "pdf-lib";

const A4 = { width: 595.28, height: 841.89 };

/** Cheap structural guard on top of the hash check: 4 pages, A4. */
export function assertTemplateShape(doc: PDFDocument, pages: number): void {
  if (doc.getPageCount() !== pages) {
    throw new Error(`Template has ${doc.getPageCount()} pages; expected ${pages}`);
  }
  for (const p of doc.getPages()) {
    const { width, height } = p.getSize();
    if (Math.abs(width - A4.width) > 2 || Math.abs(height - A4.height) > 2) {
      throw new Error(`Template page is ${width}x${height}pt; expected A4`);
    }
  }
}
