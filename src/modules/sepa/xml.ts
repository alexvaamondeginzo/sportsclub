/**
 * SEPA direct debit (CORE) file, ISO 20022 pain.008.001.02: what the club
 * uploads to its bank. Pure functions, no I/O.
 */

/** Characters the SEPA "Latin" set allows; anything else is transliterated or dropped. */
export function sepaText(value: string, max: number): string {
  const plain = value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[ºª]/g, "")
    .replace(/[&]/g, "+")
    .replace(/[^A-Za-z0-9/\-?:().,'+ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.slice(0, max).trim();
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** 2550 → "25.50". */
export const sepaAmount = (cents: number) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;

/** Letters as numbers for the mod-97 checks (A = 10 … Z = 35). */
function mod97(input: string): number {
  let rest = 0;
  for (const ch of input) {
    const code = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of code) rest = (rest * 10 + Number(d)) % 97;
  }
  return rest;
}

/**
 * Creditor identifier (AT-02), e.g. ES12ZZZB12345678: country, two check
 * digits, a free three-character business code and the national id. The
 * check digits cover the country and the national id, not the business code.
 */
export function isValidCreditorId(raw: string): boolean {
  const id = raw.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{3}[A-Z0-9]{1,28}$/.test(id)) return false;
  const national = id.slice(7);
  const check = 98 - mod97(`${national}${id.slice(0, 2)}00`);
  return String(check).padStart(2, "0") === id.slice(2, 4);
}

export type SepaCreditor = { name: string; creditorId: string; iban: string; bic: string | null };
export type SepaDebit = {
  endToEndId: string;
  amountCents: number;
  mandateId: string;
  mandateSignedOn: string; // YYYY-MM-DD
  debtorName: string;
  debtorIban: string;
  sequence: "FRST" | "RCUR";
  remittance: string;
};

export function buildPain008(input: {
  messageId: string;
  createdAt: Date;
  collectionDate: string; // YYYY-MM-DD
  creditor: SepaCreditor;
  debits: SepaDebit[];
}): string {
  const { creditor } = input;
  const total = input.debits.reduce((n, d) => n + d.amountCents, 0);
  const groups = (["FRST", "RCUR"] as const).map((seq) => ({ seq, items: input.debits.filter((d) => d.sequence === seq) })).filter((g) => g.items.length > 0);
  const agent = (bic: string | null) =>
    bic ? `<FinInstnId><BIC>${escape(bic)}</BIC></FinInstnId>` : "<FinInstnId><Othr><Id>NOTPROVIDED</Id></Othr></FinInstnId>";
  const creditorName = escape(sepaText(creditor.name, 70));
  const creditorId = escape(creditor.creditorId);

  const tx = (d: SepaDebit) =>
    [
      "<DrctDbtTxInf>",
      `<PmtId><EndToEndId>${escape(sepaText(d.endToEndId, 35))}</EndToEndId></PmtId>`,
      `<InstdAmt Ccy="EUR">${sepaAmount(d.amountCents)}</InstdAmt>`,
      `<DrctDbtTx><MndtRltdInf><MndtId>${escape(sepaText(d.mandateId, 35))}</MndtId><DtOfSgntr>${d.mandateSignedOn}</DtOfSgntr></MndtRltdInf></DrctDbtTx>`,
      `<DbtrAgt>${agent(null)}</DbtrAgt>`,
      `<Dbtr><Nm>${escape(sepaText(d.debtorName, 70))}</Nm></Dbtr>`,
      `<DbtrAcct><Id><IBAN>${escape(d.debtorIban)}</IBAN></Id></DbtrAcct>`,
      `<RmtInf><Ustrd>${escape(sepaText(d.remittance, 140))}</Ustrd></RmtInf>`,
      "</DrctDbtTxInf>",
    ].join("");

  const pmtInf = (g: (typeof groups)[number], i: number) =>
    [
      "<PmtInf>",
      `<PmtInfId>${escape(`${input.messageId}-${i + 1}`.slice(0, 35))}</PmtInfId>`,
      "<PmtMtd>DD</PmtMtd>",
      "<BtchBookg>true</BtchBookg>",
      `<NbOfTxs>${g.items.length}</NbOfTxs>`,
      `<CtrlSum>${sepaAmount(g.items.reduce((n, d) => n + d.amountCents, 0))}</CtrlSum>`,
      `<PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl><LclInstrm><Cd>CORE</Cd></LclInstrm><SeqTp>${g.seq}</SeqTp></PmtTpInf>`,
      `<ReqdColltnDt>${input.collectionDate}</ReqdColltnDt>`,
      `<Cdtr><Nm>${creditorName}</Nm></Cdtr>`,
      `<CdtrAcct><Id><IBAN>${escape(creditor.iban)}</IBAN></Id></CdtrAcct>`,
      `<CdtrAgt>${agent(creditor.bic)}</CdtrAgt>`,
      "<ChrgBr>SLEV</ChrgBr>",
      `<CdtrSchmeId><Id><PrvtId><Othr><Id>${creditorId}</Id><SchmeNm><Prtry>SEPA</Prtry></SchmeNm></Othr></PrvtId></Id></CdtrSchmeId>`,
      ...g.items.map(tx),
      "</PmtInf>",
    ].join("");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.008.001.02" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
    "<CstmrDrctDbtInitn>",
    "<GrpHdr>",
    `<MsgId>${escape(input.messageId.slice(0, 35))}</MsgId>`,
    `<CreDtTm>${input.createdAt.toISOString().slice(0, 19)}</CreDtTm>`,
    `<NbOfTxs>${input.debits.length}</NbOfTxs>`,
    `<CtrlSum>${sepaAmount(total)}</CtrlSum>`,
    `<InitgPty><Nm>${creditorName}</Nm><Id><OrgId><Othr><Id>${creditorId}</Id></Othr></OrgId></Id></InitgPty>`,
    "</GrpHdr>",
    ...groups.map(pmtInf),
    "</CstmrDrctDbtInitn>",
    "</Document>",
    "",
  ].join("\n");
}

/** «ES91 •••• •••• •••• •••• 1332»: enough to recognise an account, no more. */
export function maskIban(iban: string): string {
  const s = iban.replace(/\s+/g, "");
  return `${s.slice(0, 4)} •••• ${s.slice(-4)}`;
}
