/**
 * Data model for one certificate batch. Everything here has already passed the
 * review screen: the engine never guesses, it only places confirmed values.
 */

export type Scheme = "SEIS" | "EIS";

/** A calendar date with no time zone. Avoids JS Date off-by-one surprises. */
export interface CalendarDate {
  day: number; // 1-31
  month: number; // 1-12
  year: number; // four digits
}

export interface Investor {
  firstName: string;
  surname: string;
  /** Address excluding postcode, already split into at most 3 lines. */
  addressLines: string[];
  postcode: string;
  numberOfShares: number;
  /** Amount subscribed in pounds (e.g. 7000 or 7000.5). */
  amountInvested: number;
}

export interface Company {
  name: string;
  /** Registered office excluding postcode, at most 3 lines. */
  addressLines: string[];
  postcode: string;
  shareDescription: string;
  /** e.g. "0.0001" or "£0.0001"; always printed with a £. */
  nominalValue: string;
}

export interface Authorisation {
  scheme: Scheme;
  uir: string;
  certificatesAuthorised: number;
  issueDate: CalendarDate;
  terminationDate: CalendarDate;
  /** Value received by investors, in pounds. Normally 0. */
  valueReceived: number;
  /** EIS only. */
  knowledgeIntensive?: boolean;
}

/**
 * Sign step output. `null` means the user chose "skip": name, capacity,
 * signature and date are all left blank for wet signing.
 */
export interface Signatory {
  name: string;
  capacity: string;
  /** Transparent PNG bytes (drawn or uploaded), or undefined for no image. */
  signaturePng?: Uint8Array;
  dateSigned: CalendarDate;
}

export interface CertificateInput {
  authorisation: Authorisation;
  company: Company;
  investor: Investor;
  signatory: Signatory | null;
}

export interface GeneratedCertificate {
  filename: string;
  pdf: Uint8Array;
}
