import { z } from "zod";

const age = z.coerce.number({ error: "Escribe un número." }).int({ error: "Sin decimales." }).min(0).max(120);

export const categorySchema = z
  .object({
    slug: z.string(),
    id: z.uuid().optional(),
    name: z.string({ error: "Escribe el nombre." }).min(1, { error: "Escribe el nombre." }).max(60, { error: "Máximo 60 caracteres." }),
    minAge: age.optional(),
    maxAge: age.optional(),
  })
  .refine((v) => v.minAge === undefined || v.maxAge === undefined || v.maxAge >= v.minAge, {
    error: "La edad máxima no puede ser menor que la mínima.",
    path: ["maxAge"],
  });

export const levelSchema = z.object({
  slug: z.string(),
  id: z.uuid().optional(),
  name: z.string({ error: "Escribe el nombre." }).min(1, { error: "Escribe el nombre." }).max(60, { error: "Máximo 60 caracteres." }),
});

export const catalogRefSchema = z.object({
  slug: z.string(),
  id: z.uuid(),
  kind: z.enum(["category", "level"]),
  active: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export const venueSchema = z.object({
  slug: z.string(),
  id: z.uuid().optional(),
  name: z.string({ error: "Escribe el nombre." }).min(1, { error: "Escribe el nombre." }).max(120, { error: "Máximo 120 caracteres." }),
  address: z.string().max(300, { error: "Máximo 300 caracteres." }).optional(),
});

export const courtSchema = z.object({
  slug: z.string(),
  venueId: z.uuid({ error: "Elige la sede." }),
  name: z.string({ error: "Escribe el nombre." }).min(1, { error: "Escribe el nombre." }).max(60, { error: "Máximo 60 caracteres." }),
});

export const placeRefSchema = z.object({
  slug: z.string(),
  id: z.uuid(),
  kind: z.enum(["venue", "court"]),
  active: z.enum(["true", "false"]).transform((v) => v === "true"),
});
