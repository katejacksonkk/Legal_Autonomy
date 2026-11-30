import { PDFDocument, StandardFonts } from "pdf-lib";
import { EIS3_03_20 as C } from "./coordinates";
import { dateGroups, lines, signatureImage, text } from "./draw";
import { certificateFilename, dateGroups as groups, poundsWithPence } from "./format";
import type { CertificateInput, GeneratedCertificate } from "./types";
import { assertTemplateShape } from "./shape";

/** Fill one EIS3 (HMRC 03/20) certificate. Deterministic: same input, same output. */
export async function generateEis3(
  templateBytes: Uint8Array,
  input: CertificateInput,
): Promise<GeneratedCertificate> {
  const { authorisation: a, company: co, investor: inv, signatory: sig } = input;
  if (a.scheme !== "EIS") throw new Error("generateEis3 called with a non-EIS authorisation");
  if (a.knowledgeIntensive === undefined) {
    throw new Error("EIS3 needs the Knowledge Intensive answer from the EIS2");
  }
  if (a.knowledgeIntensive && !C.page1.knowledgeIntensiveYes) {
    throw new Error(
      "Knowledge Intensive = Yes is not calibrated on the EIS3 03/20 template yet; refusing to guess the box position",
    );
  }

  const doc = await PDFDocument.load(templateBytes);
  assertTemplateShape(doc, 4);
  doc.setCreationDate(new Date(0));
  doc.setModificationDate(new Date(0));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const [p1, , p3, p4] = doc.getPages();

  // Page 1 — certificate
  text(p1, font, C.page1.firstName, inv.firstName);
  text(p1, font, C.page1.surname, inv.surname);
  lines(p1, font, C.page1.address, inv.addressLines);
  text(p1, font, C.page1.postcode, inv.postcode);
  text(p1, font, C.page1.shareDescription, co.shareDescription);
  text(p1, font, C.page1.nominalValue, co.nominalValue);
  text(p1, font, C.page1.numberOfShares, String(inv.numberOfShares));
  text(p1, font, C.page1.amountSubscribed, poundsWithPence(inv.amountInvested));
  dateGroups(p1, font, C.page1.issueDate, groups(a.issueDate));
  dateGroups(p1, font, C.page1.terminationDate, groups(a.terminationDate));
  text(p1, font, C.page1.valueReceived, poundsWithPence(a.valueReceived));
  text(p1, font, C.page1.uir, a.uir);
  text(
    p1,
    font,
    a.knowledgeIntensive ? C.page1.knowledgeIntensiveYes! : C.page1.knowledgeIntensiveNo,
    "X",
  );
  text(p1, font, C.page1.companyName, co.name);
  lines(p1, font, C.page1.companyAddress, co.addressLines);
  text(p1, font, C.page1.companyPostcode, co.postcode);
  if (sig) {
    text(p1, font, C.page1.representativeName, sig.name);
    text(p1, font, C.page1.capacity, sig.capacity);
    dateGroups(p1, font, C.page1.dateSigned, groups(sig.dateSigned));
    await signatureImage(doc, p1, C.page1.signature, sig.signaturePng);
  }

  // Page 2 — notes: nothing to fill.

  // Page 3 — claim form (company-known facts only)
  text(p3, font, C.page3.subscription, poundsWithPence(inv.amountInvested));
  text(p3, font, C.page3.companyName, co.name);
  text(p3, font, C.page3.numberOfShares, String(inv.numberOfShares));
  text(p3, font, C.page3.shareType, co.shareDescription);
  dateGroups(p3, font, C.page3.issueDate, groups(a.issueDate));
  text(p3, font, C.page3.uir, a.uir);

  // Page 4 — declaration, ALL CAPS
  const fullName = `${inv.firstName} ${inv.surname}`.trim();
  text(p4, font, C.page4.fullName, fullName.toUpperCase());
  lines(p4, font, C.page4.address, inv.addressLines.map((l) => l.toUpperCase()));
  text(p4, font, C.page4.postcode, inv.postcode.toUpperCase());

  return {
    filename: certificateFilename("EIS", co.name, inv.firstName, inv.surname, a.issueDate),
    pdf: await doc.save({ useObjectStreams: false }),
  };
}
