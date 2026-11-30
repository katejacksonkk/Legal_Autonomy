import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

export interface TextItem {
  page: number; // 1-based
  str: string;
  x: number;
  y: number;
}

/** Every text run in a PDF with its baseline origin, in PDF points. */
export async function extractText(pdf: Uint8Array): Promise<TextItem[]> {
  const doc = await getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise;
  const items: TextItem[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    for (const it of content.items) {
      if (!("str" in it) || !it.str.trim()) continue;
      items.push({ page: p, str: it.str, x: it.transform[4], y: it.transform[5] });
    }
  }
  return items;
}

/** Items from the overlay only (drops the stand-in template's page label). */
export const overlayOnly = (items: TextItem[]) => items.filter((i) => !i.str.includes("TEMPLATE"));
