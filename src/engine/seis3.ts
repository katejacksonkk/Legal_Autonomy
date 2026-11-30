import { PDFDocument, StandardFonts } from "pdf-lib";
import { SEIS3_10_18 as C } from "./coordinates";
import { digitSquares, lines, signatureImage, text } from "./draw";
import {
  certificateFilename,
  nominalWithPound,
  dateDigits,
  poundsWithPence,
  wholePoundsDigits,
} from "./format";
import type { CertificateInput, GeneratedCertificate } from "./types";
import { assertTemplateShape } from "./shape";

/** Fill one SEIS3 (HMRC 10/18) certificate. Deterministic: same input, same output. */
export async function generateSeis3(
  templateBytes: Uint8Array,
  input: CertificateInput,
): Promise<GeneratedCertificate> {
  const { authorisation: a, company: co, investor: inv, signatory: sig } = input;
  if (a.scheme !== "SEIS") throw new Error("generateSeis3 called with a non-SEIS authorisation");

  const doc = await PDFDocument.load(templateBytes);
  assertTemplateShape(doc, 4);
  // Pin metadata dates so output bytes are reproducible.
  doc.setCreationDate(new Date(0));
  doc.setModificationDate(new Date(0));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const [p1, , p3, p4] = doc.getPages();

  const fullName = `${inv.firstName} ${inv.surname}`.trim();

  // Page 1 — certificate
  text(p1, font, C.page1.fullName, fullName);
  lines(p1, font, C.page1.address, inv.addressLines);
  text(p1, font, C.page1.postcode, inv.postcode);
  text(p1, font, C.page1.shareDescription, co.shareDescription);
  text(p1, font, C.page1.nominalValue, nominalWithPound(co.nominalValue));
  text(p1, font, C.page1.numberOfShares, String(inv.numberOfShares));
  text(p1, font, C.page1.amountSubscribed, poundsWithPence(inv.amountInvested));
  digitSquares(p1, font, C.page1.issueDate, dateDigits(a.issueDate));
  digitSquares(p1, font, C.page1.terminationDate, dateDigits(a.terminationDate));
  text(p1, font, C.page1.valueReceived, poundsWithPence(a.valueReceived));
  text(p1, font, C.page1.uir, a.uir);
  text(p1, font, C.page1.companyName, co.name);
  lines(p1, font, C.page1.registeredOffice, co.addressLines);
  text(p1, font, C.page1.companyPostcode, co.postcode);
  if (sig) {
    text(p1, font, C.page1.representativeName, sig.name);
    text(p1, font, C.page1.capacity, sig.capacity);
    digitSquares(p1, font, C.page1.dateSigned, dateDigits(sig.dateSigned));
    await signatureImage(doc, p1, C.page1.signature, sig.signaturePng);
  }

  // Page 2 — notes: nothing to fill.

  // Page 3 — claim form: company-known facts only. Investor tax ref, NI number
  // and both claim sections are always left blank for the investor.
  text(p3, font, C.page3.numberOfShares, String(inv.numberOfShares));
  text(p3, font, C.page3.typeOfShares, co.shareDescription);
  digitSquares(p3, font, C.page3.subscriptionBoxes, wholePoundsDigits(inv.amountInvested));
  digitSquares(p3, font, C.page3.dateIssued, dateDigits(a.issueDate));
  text(p3, font, C.page3.companyName, co.name);
  text(p3, font, C.page3.uir, a.uir);

  // Page 4 — declaration, ALL CAPS. Signature and date left blank for the investor.
  text(p4, font, C.page4.fullName, fullName.toUpperCase());
  lines(p4, font, C.page4.address, inv.addressLines.map((l) => l.toUpperCase()));
  text(p4, font, C.page4.postcode, inv.postcode.toUpperCase());

  return {
    filename: certificateFilename("SEIS", co.name, inv.firstName, inv.surname, a.issueDate),
    pdf: await doc.save({ useObjectStreams: false }),
  };
}
