import { z } from "zod";

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Elige una fecha." });

export const albumSchema = z.object({
  slug: z.string(),
  albumId: z.uuid().optional(),
  // "club" = an album for the whole club.
  groupId: z.union([z.uuid(), z.literal("club")], { error: "Elige el equipo." }).optional(),
  title: z.string({ error: "Pon un título." }).trim().min(1, { error: "Pon un título." }).max(100, { error: "Máximo 100 caracteres." }),
  takenOn: isoDay,
  description: z.string().trim().max(500, { error: "Máximo 500 caracteres." }).optional(),
});

/** A video link: https only, the address of the page the club shares (YouTube, Drive…). */
export function normalizeVideoUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || !u.hostname.includes(".") || u.username || u.password) return null;
  const s = u.toString();
  return s.length <= 500 ? s : null;
}

export const videoSchema = z.object({
  slug: z.string(),
  albumId: z.uuid(),
  url: z.string({ error: "Pega el enlace del vídeo." }).transform((v, ctx) => {
    const url = normalizeVideoUrl(v);
    if (!url) {
      ctx.addIssue({ code: "custom", message: "Pega un enlace que empiece por https://, por ejemplo de YouTube o Google Drive." });
      return z.NEVER;
    }
    return url;
  }),
  caption: z.string().trim().max(200, { error: "Máximo 200 caracteres." }).optional(),
});

export const itemRefSchema = z.object({ slug: z.string(), albumId: z.uuid(), itemId: z.uuid() });
export const albumRefSchema = z.object({ slug: z.string(), albumId: z.uuid() });

export const removalSchema = itemRefSchema.extend({
  playerId: z.uuid({ error: "Elige a tu hijo o hija." }),
  reason: z.string().trim().max(300, { error: "Máximo 300 caracteres." }).optional(),
});

/** Largest sizes the browser sends (under the 1 MB limit of a server action). */
export const PHOTO_MAX_BYTES = 850 * 1024;
export const THUMB_MAX_BYTES = 150 * 1024;
