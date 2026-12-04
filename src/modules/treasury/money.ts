/**
 * Money is stored as integer cents and shown in euros, Spanish style.
 * Pure helpers (shared by server and client).
 */

const EUR = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 2550 → "25,50 €" (es-ES groups thousands from 10 000). */
export function formatEuros(cents: number | bigint | null | undefined): string {
  return EUR.format(Number(cents ?? 0) / 100);
}

/** Cents as an editable value: 2550 → "25,50", 3000 → "30". */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  const euros = Math.trunc(cents / 100);
  const rest = Math.abs(cents % 100);
  return rest === 0 ? String(euros) : `${euros},${String(rest).padStart(2, "0")}`;
}

/**
 * What people type → cents. Accepts "25", "25,5", "25.50", "1.234,56",
 * "1234.56", "25 €". Returns null when it is not an amount.
 */
export function parseEuros(input: string | null | undefined): number | null {
  if (typeof input !== "string") return null;
  let s = input.replace(/[€\s ]/g, "");
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    // The last separator is the decimal one; the other groups thousands.
    const dec = lastComma > lastDot ? "," : ".";
    const thou = dec === "," ? "." : ",";
    s = s.split(thou).join("").replace(dec, ".");
  } else if (lastComma >= 0) {
    if ((s.match(/,/g) ?? []).length > 1) return null;
    s = s.replace(",", ".");
  } else if (lastDot >= 0) {
    const parts = s.split(".");
    // "1.234" (thousands) vs "12.5" (decimals): three digits after a single dot means thousands.
    if (parts.length > 2) {
      if (!parts.slice(1).every((p) => p.length === 3)) return null;
      s = parts.join("");
    } else if (parts[1].length === 3) s = parts.join("");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

export const FEE_KINDS = ["membership_fee", "license", "competition_entry", "one_off", "other"] as const;
export type FeeKind = (typeof FEE_KINDS)[number];
export const FEE_KIND_LABELS: Record<FeeKind, string> = {
  membership_fee: "Cuota",
  license: "Licencia",
  competition_entry: "Inscripción a competición",
  one_off: "Pago único",
  other: "Otro",
};

export const PERIODICITIES = ["monthly", "quarterly", "yearly", "one_off"] as const;
export type Periodicity = (typeof PERIODICITIES)[number];
export const PERIODICITY_LABELS: Record<Periodicity, string> = {
  monthly: "Mensual",
  quarterly: "Trimestral",
  yearly: "Anual (por temporada)",
  one_off: "Una sola vez",
};
export const PER_LABELS: Record<Periodicity, string> = { monthly: "/ mes", quarterly: "/ trimestre", yearly: "/ temporada", one_off: "" };

export const PAYMENT_METHODS = ["cash", "bank_transfer", "card_external", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number] | "online" | "direct_debit";
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Efectivo",
  bank_transfer: "Transferencia",
  card_external: "Tarjeta (en el club)",
  online: "Online",
  direct_debit: "Domiciliación",
  other: "Otro",
};

export const CHARGE_STATUSES = ["pending", "partially_paid", "paid", "waived", "cancelled"] as const;
export type ChargeStatus = (typeof CHARGE_STATUSES)[number];
export const CHARGE_STATUS_LABELS: Record<ChargeStatus, string> = {
  pending: "Pendiente",
  partially_paid: "Pago parcial",
  paid: "Pagado",
  waived: "Perdonado",
  cancelled: "Anulado",
};

export const isOpen = (status: string) => status === "pending" || status === "partially_paid";

/** "ES91 2100 0418 4502 0005 1332" */
export function formatIban(iban: string | null | undefined): string {
  return (iban ?? "").replace(/\s+/g, "").toUpperCase().replace(/(.{4})/g, "$1 ").trim();
}

/** IBAN check digits (ISO 13616, mod 97), any country. */
export function isValidIban(input: string): boolean {
  const iban = input.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
  const moved = iban.slice(4) + iban.slice(0, 4);
  let rem = 0;
  for (const ch of moved) {
    const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
    for (const d of v) rem = (rem * 10 + Number(d)) % 97;
  }
  return rem === 1;
}

/** First and last day of a "YYYY-MM" month. */
export function monthRange(ym: string): { from: string; to: string } {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${ym}-01`, to: `${ym}-${String(last).padStart(2, "0")}` };
}

export function shiftMonth(ym: string, n: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
export const isMonth = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
