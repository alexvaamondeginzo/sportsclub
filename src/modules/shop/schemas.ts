import { z } from "zod";
import { parseEuros } from "@/modules/treasury/money";

export const ORDER_STATUSES = ["ordered", "with_supplier", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  ordered: "Pedido",
  with_supplier: "Encargado al proveedor",
  delivered: "Entregado",
  cancelled: "Cancelado",
};

/** «8, 10, 12, S, M» → ["8", "10", "12", "S", "M"] (each once, as typed). */
export function parseSizes(raw: string | undefined): string[] {
  const out: string[] = [];
  for (const part of (raw ?? "").split(/[,;\n]/)) {
    const s = part.trim().toUpperCase();
    if (s && !out.includes(s)) out.push(s);
  }
  return out;
}

export const productSchema = z.object({
  slug: z.string(),
  productId: z.uuid().optional(),
  name: z.string({ error: "Escribe el nombre." }).trim().min(1, { error: "Escribe el nombre." }).max(80, { error: "Máximo 80 caracteres." }),
  description: z.string().trim().max(400, { error: "Máximo 400 caracteres." }).optional(),
  price: z.string({ error: "Escribe el precio." }).transform((v, ctx) => {
    const c = parseEuros(v);
    if (c === null || c <= 0 || c > 100_000) {
      ctx.addIssue({ code: "custom", message: "Escribe un precio válido, por ejemplo 25 o 24,90." });
      return z.NEVER;
    }
    return c;
  }),
  sizes: z
    .string()
    .optional()
    .transform((v, ctx) => {
      const sizes = parseSizes(v);
      if (sizes.length > 30 || sizes.some((s) => s.length > 12)) {
        ctx.addIssue({ code: "custom", message: "Hasta 30 tallas, de 12 caracteres como mucho." });
        return z.NEVER;
      }
      return sizes;
    }),
  personalization: z.enum(["on"]).optional().transform((v) => v === "on"),
});

export const productActiveSchema = z.object({ slug: z.string(), productId: z.uuid(), active: z.enum(["true", "false"]).transform((v) => v === "true") });

export const orderSchema = z.object({
  slug: z.string(),
  playerId: z.uuid({ error: "Elige para quién es." }),
  productId: z.uuid(),
  size: z.string().trim().max(12).optional(),
  quantity: z.coerce.number({ error: "Elige cuántas." }).int().min(1, { error: "Entre 1 y 10." }).max(10, { error: "Entre 1 y 10." }),
  personalization: z.string().trim().max(40, { error: "Máximo 40 caracteres." }).optional(),
});

export const orderStatusSchema = z.object({ slug: z.string(), orderId: z.uuid(), status: z.enum(ORDER_STATUSES) });
