import { describe, expect, it } from "vitest";
import { buildPain008, isValidCreditorId, maskIban, sepaAmount, sepaText } from "@/modules/sepa/xml";

describe("SEPA", () => {
  it("checks the creditor identifier's digits", () => {
    // ES + check digits + business code + the NIF.
    expect(isValidCreditorId("ES63ZZZX5822321H")).toBe(true);
    expect(isValidCreditorId("ES97000B12345678")).toBe(true); // the business code does not count
    expect(isValidCreditorId("es63 zzz x5822321h")).toBe(true);
    expect(isValidCreditorId("ES12ZZZX5822321H")).toBe(false);
    expect(isValidCreditorId("hola")).toBe(false);
  });
  it("keeps only the characters banks accept", () => {
    expect(sepaText("Peña Atlética Ñandú & Cía. «2026»", 70)).toBe("Pena Atletica Nandu + Cia. 2026");
    expect(sepaText("x".repeat(80), 70)).toHaveLength(70);
  });
  it("writes amounts with a dot and two decimals", () => {
    expect(sepaAmount(2550)).toBe("25.50");
    expect(sepaAmount(5)).toBe("0.05");
    expect(sepaAmount(100000)).toBe("1000.00");
  });
  it("hides most of an IBAN", () => {
    expect(maskIban("ES91 2100 0418 4502 0005 1332")).toBe("ES91 •••• 1332");
  });
  it("builds a pain.008 file with one block per sequence and the right totals", () => {
    const xml = buildPain008({
      messageId: "MAGMA20261204120000ABCDEF12",
      createdAt: new Date("2026-12-04T12:00:00Z"),
      collectionDate: "2026-12-10",
      creditor: { name: "Club Tenis Norte", creditorId: "ES63ZZZX5822321H", iban: "ES7921000813610123456789", bic: null },
      debits: [
        { endToEndId: "C1", amountCents: 3000, mandateId: "MAGMA-261204-AAAA", mandateSignedOn: "2026-12-01", debtorName: "Marta Pérez", debtorIban: "ES9121000418450200051332", sequence: "FRST", remittance: "Cuota 12/2026 · Lucía" },
        { endToEndId: "C2", amountCents: 1550, mandateId: "PAPEL-0001", mandateSignedOn: "2026-09-15", debtorName: "Juan Rey", debtorIban: "ES7921000813610123456789", sequence: "RCUR", remittance: "Cuota 12/2026" },
      ],
    });
    expect(xml).toContain('xmlns="urn:iso:std:iso:20022:tech:xsd:pain.008.001.02"');
    expect(xml).toContain("<NbOfTxs>2</NbOfTxs><CtrlSum>45.50</CtrlSum>".replace("</NbOfTxs><", "</NbOfTxs>\n<"));
    expect(xml.match(/<PmtInf>/g)).toHaveLength(2);
    expect(xml).toContain("<SeqTp>FRST</SeqTp>");
    expect(xml).toContain("<SeqTp>RCUR</SeqTp>");
    expect(xml).toContain("<ReqdColltnDt>2026-12-10</ReqdColltnDt>");
    expect(xml).toContain("<Dbtr><Nm>Marta Perez</Nm></Dbtr>");
    expect(xml).toContain("<Id>NOTPROVIDED</Id>");
    expect(xml).toContain('<InstdAmt Ccy="EUR">15.50</InstdAmt>');
    expect(xml).not.toMatch(/[áéíóúñ·]/);
  });
});
