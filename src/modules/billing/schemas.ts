import { z } from "zod";
import { SPORTS } from "@/core/sports";
import { slugSchema } from "@/modules/platform/schemas";

export const SIGNUP_TIMEZONES = [
  { value: "Atlantic/Canary", label: "Canarias" },
  { value: "Europe/Madrid", label: "Península y Baleares" },
] as const;

export const signupSchema = z.object({
  name: z.string({ error: "Escribe el nombre del club." }).trim().min(2, { error: "Mínimo 2 caracteres." }).max(120, { error: "Máximo 120 caracteres." }),
  slug: slugSchema,
  sport: z.enum(SPORTS, { error: "Elige el deporte del club." }),
  timezone: z.enum(["Atlantic/Canary", "Europe/Madrid"], { error: "Elige dónde está el club." }),
  terms: z.literal("on", { error: "Tienes que aceptar las condiciones." }),
});

export const pricingSchema = z.object({
  price: z
    .string({ error: "Escribe el precio." })
    .transform((v, ctx) => {
      const n = Number(v.replace(/\s|€/g, "").replace(",", "."));
      if (!Number.isFinite(n) || n < 1 || n > 1000) {
        ctx.addIssue({ code: "custom", message: "Entre 1 y 1.000 €." });
        return z.NEVER;
      }
      return Math.round(n * 100);
    }),
  trialDays: z.coerce.number({ error: "Días de prueba." }).int().min(1, { error: "Entre 1 y 90." }).max(90, { error: "Entre 1 y 90." }),
  signupOpen: z.enum(["on"]).optional().transform((v) => v === "on"),
});

export const billingModeSchema = z.object({
  clubId: z.uuid(),
  mode: z.enum(["self", "institution", "invoice"]),
  trialEndsOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const BILLING_MODE_LABELS: Record<"self" | "institution" | "invoice", string> = {
  self: "Paga el club con tarjeta",
  institution: "Lo paga una institución",
  invoice: "Por factura (a medida)",
};
