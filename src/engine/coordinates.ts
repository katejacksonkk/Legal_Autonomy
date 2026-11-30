/**
 * Calibrated coordinate maps, ported VERBATIM from the seis3-certificate-generator
 * and eis3-certificate-generator skills (QA-verified against real output, Nov 2026).
 *
 * Units: PDF points, origin bottom-left, A4 page. Page indexes are 0-based here
 * (page 1 of the form = index 0).
 *
 * Do not edit a number without re-running the regression set. Any change to the
 * HMRC template version needs a fresh calibration, not a tweak.
 */

export type Point = readonly [x: number, y: number];

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Text drawn at x + DIGIT_OFFSET inside each square of a digit grid. */
export const DIGIT_OFFSET = 5;

export const FONT_SIZE = 9;

// ---------------------------------------------------------------------------
// SEIS3 — HMRC 10/18
// ---------------------------------------------------------------------------

/** Date square x-origins for DDMMYYYY (same grid on pages 1 and 3, right column). */
const SEIS3_DATE_SQUARES = [313, 329, 352, 367, 390, 406, 421, 437] as const;

export const SEIS3_10_18 = {
  page1: {
    fullName: [90, 581] as Point,
    address: [
      [90, 564],
      [50, 547],
      [50, 530],
    ] as Point[],
    postcode: [95, 513] as Point,
    shareDescription: [50, 438] as Point,
    nominalValue: [50, 395] as Point,
    numberOfShares: [50, 352] as Point,
    amountSubscribed: [50, 309] as Point,
    issueDate: { xs: SEIS3_DATE_SQUARES, y: 438 },
    terminationDate: { xs: SEIS3_DATE_SQUARES, y: 395 },
    valueReceived: [318, 339] as Point,
    uir: [318, 296] as Point,
    representativeName: [50, 202] as Point,
    capacity: [50, 152] as Point,
    companyName: [318, 212] as Point,
    registeredOffice: [
      [352, 168],
      [318, 151],
      [318, 134],
    ] as Point[],
    companyPostcode: [362, 118] as Point,
    dateSigned: { xs: SEIS3_DATE_SQUARES, y: 75 },
    signature: { x: 50, y: 89, width: 108, height: 29 } as Box,
  },
  page3: {
    numberOfShares: [318, 712] as Point,
    typeOfShares: [318, 662] as Point,
    /** Whole pounds, one digit per box. */
    // The skill lists a 9th origin at x=186, but the template has only 8 digit
    // boxes after the £ box (measured 30 Nov 2026), so it is dropped.
    subscriptionBoxes: { xs: [62, 77, 93, 108, 124, 140, 155, 171] as const, y: 612 },
    dateIssued: { xs: SEIS3_DATE_SQUARES, y: 612 },
    companyName: [50, 562] as Point,
    uir: [318, 562] as Point,
  },
  page4: {
    fullName: [50, 658] as Point,
    address: [
      [88, 608],
      [50, 591],
      [50, 574],
    ] as Point[],
    postcode: [95, 557] as Point,
  },
} as const;

// ---------------------------------------------------------------------------
// EIS3 — HMRC 03/20
// ---------------------------------------------------------------------------

/**
 * RECALIBRATED 30 Nov 2026 (deviation from the skill, see README):
 * the skill wrote EIS3 dates as "DD", "MM", "YYYY" strings at single points,
 * which on the real 03/20 template straddle the square borders, and wrote the
 * page 3 subscription as "£10000.00" across the digit boxes. Spec §6 requires
 * one digit per square, so those fields now use digit grids measured from the
 * template's own box geometry. The baselines (y) are the skill's, unchanged.
 * All other EIS3 coordinates are the skill's, verbatim.
 */
const EIS3_DATE_SQUARES = [313, 329, 352, 367, 390, 406, 421, 437] as const; // same grid as SEIS3
const EIS3_P1_ISSUE_SQUARES = [46, 62, 84, 100, 123, 138, 154, 169] as const;

export const EIS3_03_20 = {
  page1: {
    firstName: [78, 569] as Point,
    surname: [78, 529] as Point,
    address: [
      [353, 569],
      [353, 549],
      [353, 532],
    ] as Point[],
    postcode: [458, 519] as Point,
    shareDescription: [78, 442] as Point,
    nominalValue: [78, 400] as Point,
    numberOfShares: [78, 359] as Point,
    amountSubscribed: [78, 320] as Point,
    issueDate: { xs: EIS3_P1_ISSUE_SQUARES, y: 279 },
    terminationDate: { xs: EIS3_DATE_SQUARES, y: 442 },
    valueReceived: [325, 389] as Point,
    uir: [325, 348] as Point,
    /**
     * Knowledge Intensive. "No" (391, 295) is the skill's. The skill gave no
     * coordinate for "Yes"; it is measured from the template: Yes box x=334.6,
     * No box x=385.3 (same y), so Yes = 334.6 + (391 - 385.3) ≈ 340.
     */
    knowledgeIntensiveNo: [391, 295] as Point,
    knowledgeIntensiveYes: [340, 295] as Point,
    representativeName: [78, 185] as Point,
    capacity: [78, 136] as Point,
    companyName: [353, 194] as Point,
    companyAddress: [
      [353, 155],
      [353, 138],
      [353, 118],
    ] as Point[],
    companyPostcode: [458, 102] as Point,
    dateSigned: { xs: EIS3_DATE_SQUARES, y: 63 },
    signature: { x: 72, y: 76, width: 108, height: 29 } as Box,
  },
  page3: {
    /** Whole pounds, one digit per box (8 boxes after the printed £ box). */
    subscriptionBoxes: { xs: [62, 77, 93, 109, 124, 140, 155, 171] as const, y: 616 },
    companyName: [78, 572] as Point,
    numberOfShares: [325, 710] as Point,
    shareType: [325, 664] as Point,
    issueDate: { xs: EIS3_DATE_SQUARES, y: 616 },
    uir: [325, 573] as Point,
  },
  page4: {
    fullName: [78, 656] as Point,
    address: [
      [78, 606],
      [78, 589],
      [78, 572],
    ] as Point[],
    postcode: [192, 556] as Point,
  },
} as const;
