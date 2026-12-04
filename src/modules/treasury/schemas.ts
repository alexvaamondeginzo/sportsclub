import { z } from "zod";
import { isValidCreditorId } from "@/modules/sepa/xml";
import { FEE_KINDS, PAYMENT_METHODS, PERIODICITIES, isValidIban, parseEuros } from "./money";

const isoDay = z.string({ error: "Elige una fecha." }).regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Elige una fecha." });

/** A required amount in euros, as typed → cents (> 0). */
const amount = z
  .string({ error: "Escribe el importe." })
  .transform((v, ctx) => {
    const c = parseEuros(v);
    if (c === null || c <= 0 || c > 10_000_000) {
      ctx.addIssue({ code: "custom", message: "Escribe un importe válido, por ejemplo 25 o 25,50." });
      return z.NEVER;
    }
    return c;
  });

/** Optional amount (custom fee per player). Empty = the plan's amount; 0 allowed (free). */
const optionalAmount = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (v === undefined) return null;
    const c = parseEuros(v);
    if (c === null || c > 10_000_000) {
      ctx.addIssue({ code: "custom", message: "Escribe un importe válido o déjalo vacío." });
      return z.NEVER;
    }
    return c;
  });

const slug = z.string();

/** Number of monthly instalments (1 = all at once). */
const installments = z.coerce.number({ error: "Elige en cuántos plazos." }).int().min(1).max(12);

export const feePlanSchema = z.object({
  slug,
  feePlanId: z.uuid().optional(),
  name: z.string({ error: "Escribe un nombre." }).min(1, { error: "Escribe un nombre." }).max(80, { error: "Máximo 80 caracteres." }),
  kind: z.enum(FEE_KINDS, { error: "Elige el tipo." }),
  periodicity: z.enum(PERIODICITIES, { error: "Elige cada cuánto se cobra." }),
  amount,
  discountsApply: z.enum(["on"]).optional().transform((v) => v === "on"),
  installments: installments.optional().default(1),
});

/** A whole percentage 0–100; empty means 0 (no discount). */
const percent = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const t = (v ?? "").replace("%", "").trim();
    if (t === "") return 0;
    const n = Number(t.replace(",", "."));
    if (!Number.isInteger(n) || n < 0 || n > 100) {
      ctx.addIssue({ code: "custom", message: "Escribe un porcentaje entero entre 0 y 100." });
      return z.NEVER;
    }
    return n;
  });

export const discountRulesSchema = z.object({
  slug,
  siblingSecondPct: percent,
  siblingThirdPct: percent,
  largeFamilyPct: percent,
});

export const largeFamilySchema = z.object({
  slug,
  playerId: z.uuid(),
  largeFamily: z.enum(["on"]).optional().transform((v) => v === "on"),
  until: isoDay.optional(),
});

export const feePlanActiveSchema = z.object({ slug, feePlanId: z.uuid(), active: z.enum(["true", "false"]).transform((v) => v === "true") });

export const assignFeeSchema = z.object({
  slug,
  playerId: z.uuid(),
  feePlanId: z.uuid({ error: "Elige el tipo de cuota." }),
  customAmount: optionalAmount,
  startsOn: isoDay,
  /** Empty = the plan's own instalments. */
  installments: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 12), { error: "Elige en cuántos plazos." }),
});

export const endAssignmentSchema = z.object({ slug, playerId: z.uuid(), assignmentId: z.uuid(), endsOn: isoDay });
export const assignmentRefSchema = z.object({ slug, playerId: z.uuid(), assignmentId: z.uuid() });

export const paymentSchema = z.object({
  slug,
  playerId: z.uuid(),
  chargeId: z.uuid(),
  amount,
  paidOn: isoDay,
  method: z.enum(PAYMENT_METHODS, { error: "Elige cómo se pagó." }),
  reference: z.string().max(120, { error: "Máximo 120 caracteres." }).optional(),
});

export const paymentRefSchema = z.object({ slug, playerId: z.uuid(), paymentId: z.uuid() });

export const voidChargeSchema = z.object({
  slug,
  playerId: z.uuid(),
  chargeId: z.uuid(),
  status: z.enum(["waived", "cancelled"]),
  reason: z.string().max(160, { error: "Máximo 160 caracteres." }).optional(),
});

export const chargeRefSchema = z.object({ slug, playerId: z.uuid(), chargeId: z.uuid() });

export const bulkChargeSchema = z.object({
  slug,
  description: z.string({ error: "Escribe el concepto." }).min(1, { error: "Escribe el concepto." }).max(160, { error: "Máximo 160 caracteres." }),
  kind: z.enum(FEE_KINDS),
  amount,
  dueOn: isoDay,
  notes: z.string().max(280).optional(),
  playerIds: z.array(z.uuid()).min(1, { error: "Elige al menos un jugador." }).max(1000),
});

export const generateSchema = z.object({ slug, day: isoDay.optional() });

export const settingsSchema = z.object({
  slug,
  autoCharges: z.enum(["on"]).optional().transform((v) => v === "on"),
  paymentReminders: z.enum(["on"]).optional().transform((v) => v === "on"),
  dueDay: z.coerce.number({ error: "Elige un día." }).int().min(1).max(28),
  seasonStartMonth: z.coerce.number().int().min(1).max(12),
  legalName: z.string().max(160, { error: "Máximo 160 caracteres." }).optional(),
  taxId: z.string().max(20, { error: "Máximo 20 caracteres." }).optional(),
  iban: z
    .string()
    .optional()
    .transform((v) => (v ? v.replace(/\s+/g, "").toUpperCase() : undefined))
    .refine((v) => v === undefined || isValidIban(v), { error: "Ese IBAN no es válido. Revísalo." }),
  paymentInstructions: z.string().max(400, { error: "Máximo 400 caracteres." }).optional(),
  sepaCreditorId: z
    .string()
    .optional()
    .transform((v) => (v ? v.replace(/\s+/g, "").toUpperCase() : undefined))
    .refine((v) => v === undefined || isValidCreditorId(v), { error: "Ese identificador de acreedor no es válido. Cópialo tal cual te lo dio el banco." }),
  sepaBic: z
    .string()
    .optional()
    .transform((v) => (v ? v.replace(/\s+/g, "").toUpperCase() : undefined))
    .refine((v) => v === undefined || /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v), { error: "El BIC tiene 8 u 11 letras y números." }),
});
