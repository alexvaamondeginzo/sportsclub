/** Documents kept by the club (table club_documents, bucket «club-files»). */
export const DOCUMENTS_BUCKET = "club-files";
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_TYPES = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;

export const DOCUMENT_OWNERS = ["player", "member", "club", "expense"] as const;
export type DocumentOwner = (typeof DOCUMENT_OWNERS)[number];

export const DOCUMENT_KINDS = [
  "id_card",
  "license",
  "medical",
  "insurance",
  "background_check",
  "qualification",
  "protection_training",
  "protocol",
  "invoice",
  "other",
] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const DOCUMENT_KIND_LABELS: Record<DocumentKind, string> = {
  id_card: "DNI o NIE",
  license: "Licencia federativa",
  medical: "Reconocimiento médico",
  insurance: "Seguro deportivo",
  background_check: "Certificado negativo de delitos sexuales",
  qualification: "Titulación",
  protection_training: "Formación en protección de menores",
  protocol: "Protocolo de protección",
  invoice: "Factura",
  other: "Otro documento",
};

/** The kinds each owner may hold (the database checks the same). */
export const KINDS_BY_OWNER: Record<DocumentOwner, readonly DocumentKind[]> = {
  player: ["medical", "license", "insurance", "id_card", "other"],
  member: ["background_check", "qualification", "protection_training", "other"],
  club: ["protocol", "other"],
  expense: ["invoice"],
};

/** Kinds that usually expire, so the form asks for the date. */
export const EXPIRING_KINDS: readonly DocumentKind[] = ["medical", "license", "insurance", "id_card"];

export const SOON_DAYS = 30;

export type Expiry = "expired" | "soon" | "ok" | "none";

/** Whether a document is still valid on `today` (YYYY-MM-DD). */
export function expiryOf(expiresOn: string | null, today: string): Expiry {
  if (!expiresOn) return "none";
  if (expiresOn < today) return "expired";
  const soon = new Date(`${today}T12:00:00Z`);
  soon.setUTCDate(soon.getUTCDate() + SOON_DAYS);
  return expiresOn <= soon.toISOString().slice(0, 10) ? "soon" : "ok";
}

/** A background check counts for `months` after it was issued. */
export function certificateValidUntil(issuedOn: string, months: number): string {
  const d = new Date(`${issuedOn}T12:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}

/** The storage path a new file gets: "<club>/<uuid>.<ext>". */
export function documentPath(clubId: string, id: string, ext: string): string {
  return `${clubId}/${id}.${ext}`;
}

export const PATH_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f-]{36}\.(pdf|png|jpg|webp)$/;
