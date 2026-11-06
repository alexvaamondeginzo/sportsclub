/**
 * Who runs SportsClub, for the legal pages (LSSI art. 10, GDPR art. 13).
 * Set in Vercel: LEGAL_NAME, LEGAL_TAX_ID, LEGAL_ADDRESS, LEGAL_EMAIL.
 * Missing values show as a bracketed placeholder so a gap is obvious.
 */
export type LegalOwner = { name: string; taxId: string; address: string; email: string; complete: boolean };

export function legalOwner(env: Record<string, string | undefined> = process.env): LegalOwner {
  const name = env.LEGAL_NAME?.trim();
  const taxId = env.LEGAL_TAX_ID?.trim();
  const address = env.LEGAL_ADDRESS?.trim();
  const email = env.LEGAL_EMAIL?.trim();
  return {
    name: name || "[nombre o razón social del titular]",
    taxId: taxId || "[NIF]",
    address: address || "[domicilio]",
    email: email || "[correo de contacto]",
    complete: !!(name && taxId && address && email),
  };
}

/** Last substantive change of the texts; shown on each page. */
export const LEGAL_UPDATED = "6 de noviembre de 2026";
