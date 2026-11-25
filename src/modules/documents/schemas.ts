import { z } from "zod";
import { DOCUMENT_KINDS, DOCUMENT_OWNERS, PATH_RE } from "./catalog";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Usa el formato AAAA-MM-DD." });

export const documentSchema = z
  .object({
    slug: z.string(),
    owner: z.enum(DOCUMENT_OWNERS),
    playerId: z.uuid().optional(),
    memberId: z.uuid().optional(),
    kind: z.enum(DOCUMENT_KINDS, { error: "Elige el tipo de documento." }),
    title: z.string({ error: "Ponle un nombre." }).trim().min(1, { error: "Ponle un nombre." }).max(120, { error: "Máximo 120 caracteres." }),
    path: z.string().regex(PATH_RE, { error: "Sube el archivo antes de guardar." }),
    issuedOn: isoDate.optional(),
    expiresOn: isoDate.optional(),
  })
  .refine((d) => !d.issuedOn || !d.expiresOn || d.expiresOn >= d.issuedOn, {
    path: ["expiresOn"],
    error: "La caducidad no puede ser anterior a la fecha del documento.",
  });

export const documentRefSchema = z.object({ slug: z.string(), documentId: z.uuid() });
