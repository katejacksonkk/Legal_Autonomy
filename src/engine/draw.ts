import { PDFDocument, PDFFont, PDFPage, rgb } from "pdf-lib";
import { DIGIT_OFFSET, FONT_SIZE, type Box, type DateGroupsPos, type Point } from "./coordinates";

const BLACK = rgb(0, 0, 0);

/** Equivalent of reportlab `canvas.drawString(x, y, text)` at Helvetica 9pt. */
export function text(page: PDFPage, font: PDFFont, at: Point, value: string | undefined): void {
  if (!value) return;
  page.drawText(value, { x: at[0], y: at[1], size: FONT_SIZE, font, color: BLACK });
}

/** Address/office lines: one value per position, extras ignored (already capped at 3). */
export function lines(page: PDFPage, font: PDFFont, at: readonly Point[], values: string[]): void {
  at.forEach((p, i) => text(page, font, p, values[i]));
}

/** One character per square, drawn at square origin + DIGIT_OFFSET. */
export function digitSquares(
  page: PDFPage,
  font: PDFFont,
  grid: { xs: readonly number[]; y: number },
  digits: string,
): void {
  if (digits.length > grid.xs.length) {
    throw new Error(`"${digits}" has ${digits.length} digits but only ${grid.xs.length} squares`);
  }
  [...digits].forEach((d, i) => text(page, font, [grid.xs[i] + DIGIT_OFFSET, grid.y], d));
}

export function dateGroups(
  page: PDFPage,
  font: PDFFont,
  pos: DateGroupsPos,
  [dd, mm, yyyy]: [string, string, string],
): void {
  text(page, font, pos.dd, dd);
  text(page, font, pos.mm, mm);
  text(page, font, pos.yyyy, yyyy);
}

/**
 * Equivalent of reportlab `drawImage(..., preserveAspectRatio=True, mask='auto')`
 * with the default centre anchor: scale to fit the box, centre it.
 */
export async function signatureImage(
  doc: PDFDocument,
  page: PDFPage,
  box: Box,
  png: Uint8Array | undefined,
): Promise<void> {
  if (!png) return;
  const img = await doc.embedPng(png);
  const scale = Math.min(box.width / img.width, box.height / img.height);
  const width = img.width * scale;
  const height = img.height * scale;
  page.drawImage(img, {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  });
}
