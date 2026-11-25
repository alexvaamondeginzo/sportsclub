import { z } from "zod";
import { parseEuros } from "./money";

export const EXPENSE_CATEGORIES = ["facilities", "equipment", "referees", "licenses", "travel", "staff", "insurance", "training", "admin", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  facilities: "Instalaciones",
  equipment: "Material y equipaciones",
  referees: "Arbitrajes",
  licenses: "Licencias y mutualidad",
  travel: "Desplazamientos",
  staff: "Entrenadores y personal",
  insurance: "Seguros",
  training: "Formación",
  admin: "Gestión y administración",
  other: "Otros",
};

export const EXPENSE_METHODS = ["bank_transfer", "cash", "card", "direct_debit", "other"] as const;
export type ExpenseMethod = (typeof EXPENSE_METHODS)[number];
export const EXPENSE_METHOD_LABELS: Record<ExpenseMethod, string> = {
  bank_transfer: "Transferencia",
  cash: "Efectivo",
  card: "Tarjeta",
  direct_debit: "Domiciliación",
  other: "Otro",
};

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Usa el formato AAAA-MM-DD." });
const PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f-]{36}\.(pdf|png|jpg|webp)$/;

export const expenseSchema = z.object({
  slug: z.string(),
  expenseId: z.uuid().optional(),
  spentOn: isoDate,
  category: z.enum(EXPENSE_CATEGORIES, { error: "Elige una categoría." }),
  concept: z.string({ error: "Escribe el concepto." }).trim().min(1, { error: "Escribe el concepto." }).max(200, { error: "Máximo 200 caracteres." }),
  supplier: z.string().trim().max(120, { error: "Máximo 120 caracteres." }).optional(),
  amount: z
    .string({ error: "Escribe el importe." })
    .transform((v, c) => {
      const cents = parseEuros(v);
      if (cents === null || cents <= 0 || cents > 100_000_000) {
        c.addIssue({ code: "custom", message: "Escribe un importe válido, por ejemplo 120,50." });
        return z.NEVER;
      }
      return cents;
    }),
  method: z.enum(EXPENSE_METHODS).default("bank_transfer"),
  subsidyLine: z.string().trim().max(120, { error: "Máximo 120 caracteres." }).optional(),
  invoicePath: z.string().regex(PATH).optional(),
});

export const expenseRefSchema = z.object({ slug: z.string(), expenseId: z.uuid() });
