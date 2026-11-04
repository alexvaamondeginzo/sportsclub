import { z } from "zod";
import { parseEuros } from "@/modules/treasury/money";
import { FORMATS } from "./catalog";

const optInt = (min: number, max: number) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (v === undefined || v === "") return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message: `Entre ${min} y ${max}.` });
        return z.NEVER;
      }
      return n;
    });
const optDay = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), { error: "Elige una fecha." });

export const tournamentSchema = z
  .object({
    slug: z.string(),
    tournamentId: z.uuid().optional(),
    name: z.string({ error: "Escribe un nombre." }).trim().min(2, { error: "Escribe un nombre." }).max(120),
    description: z.string().trim().max(2000).optional(),
    format: z.enum(FORMATS),
    play: z.enum(["singles", "doubles"]),
    categoryId: z.uuid().optional().or(z.literal("").transform(() => undefined)),
    startsOn: optDay,
    endsOn: optDay,
    closesOn: optDay,
    maxEntries: optInt(2, 128),
    fee: z
      .string()
      .optional()
      .transform((v, ctx) => {
        if (!v) return 0;
        const c = parseEuros(v);
        if (c === null) {
          ctx.addIssue({ code: "custom", message: "Escribe un importe válido, por ejemplo 10 o 12,50." });
          return z.NEVER;
        }
        return c;
      }),
    familiesCanEnter: z.enum(["on"]).optional().transform((v) => v === "on"),
    groupsCount: optInt(1, 16),
    qualifiers: optInt(1, 8),
    pointsWin: z.coerce.number().int().min(0).max(10).default(3),
    pointsLoss: z.coerce.number().int().min(0).max(10).default(0),
  })
  .refine((d) => d.format !== "americano" || d.play === "singles", { path: ["play"], error: "El americano se juega con jugadores sueltos." })
  .refine((d) => d.format !== "groups_knockout" || (d.groupsCount ?? 0) >= 1, { path: ["groupsCount"], error: "Indica cuántos grupos." })
  .refine((d) => !d.startsOn || !d.endsOn || d.endsOn >= d.startsOn, { path: ["endsOn"], error: "Termina antes de empezar." });

export const entrySchema = z.object({
  slug: z.string(),
  tournamentId: z.uuid(),
  playerId: z.uuid({ error: "Elige un jugador." }),
  partnerId: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  seed: optInt(1, 64),
  note: z.string().trim().max(200).optional(),
});

export const resultSchema = z.object({
  slug: z.string(),
  tournamentId: z.uuid(),
  matchId: z.uuid(),
  score: z.string().trim().max(40).optional(),
  walkover: z.enum(["a", "b"]).optional().or(z.literal("").transform(() => undefined)),
});
