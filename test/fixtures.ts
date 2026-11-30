import type { CertificateInput } from "../src/engine";

/** Fictional data. Never put real investor details in test fixtures. */
export const seisInput: CertificateInput = {
  authorisation: {
    scheme: "SEIS",
    uir: "S/1234567/AB",
    certificatesAuthorised: 1,
    issueDate: { day: 3, month: 9, year: 2026 },
    terminationDate: { day: 3, month: 9, year: 2029 },
    valueReceived: 0,
  },
  company: {
    name: "Example Widgets Ltd",
    addressLines: ["Unit 4", "10 High Street", "Bristol"],
    postcode: "BS1 4DJ",
    shareDescription: "Ordinary shares",
    nominalValue: "£0.0001",
  },
  investor: {
    firstName: "Jane",
    surname: "Doe",
    addressLines: ["12 Acacia Avenue", "Clifton", "Bristol"],
    postcode: "BS8 1AA",
    numberOfShares: 2500,
    amountInvested: 10000,
  },
  signatory: {
    name: "Alex Founder",
    capacity: "Director",
    dateSigned: { day: 30, month: 11, year: 2026 },
  },
};

export const eisInput: CertificateInput = {
  ...seisInput,
  authorisation: {
    ...seisInput.authorisation,
    scheme: "EIS",
    uir: "E/7654321/CD",
    knowledgeIntensive: false,
  },
};
