import type { LegalOwner } from "@/modules/legal/owner";

/** Visible warning while the owner's details are not configured. */
export function OwnerMissing({ owner }: { owner: LegalOwner }) {
  if (owner.complete) return null;
  return (
    <p role="note" className="rounded-xl p-4 ring-1 ring-destructive">
      Faltan los datos del titular. Configura LEGAL_NAME, LEGAL_TAX_ID, LEGAL_ADDRESS y LEGAL_EMAIL antes de abrir el servicio al público.
    </p>
  );
}
