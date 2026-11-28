import "server-only";
import { z } from "zod";

/**
 * Server-only secrets. Importing this file from a Client Component is a
 * build error (`server-only`), so these values can never reach the browser.
 */
const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(20),
  RESEND_API_KEY: z.string().min(10).optional(),
  // "MAGMA <avisos@tu-dominio.es>": a sender on a domain verified in
  // Resend. Checked where it is used, so a typo only turns e-mail off.
  EMAIL_FROM: z.string().optional(),
  CRON_SECRET: z.string().min(32).optional(),
  // Where requests from «MAGMA for VIP Clubs» arrive (the MAGMA team's inbox).
  LEADS_EMAIL: z.email().default("avlab.main@gmail.com"),
  // Web Push (fase 3): the private half of the VAPID pair. Without it, no notifications are sent.
  VAPID_PRIVATE_KEY: z.string().regex(/^[A-Za-z0-9_-]{40,50}$/).optional(),
  // Contact sent to the push services with each notification ("mailto:avisos@tu-dominio.es"). Defaults to LEADS_EMAIL.
  VAPID_SUBJECT: z.string().regex(/^(mailto:[^\s@]+@[^\s@]+|https:\/\/\S+)$/).optional(),
});

export type ServerEnv = z.infer<typeof serverSchema>;

export function parseServerEnv(raw: Record<string, string | undefined>): ServerEnv {
  const result = serverSchema.safeParse(raw);
  if (!result.success) {
    const fields = result.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Missing or invalid server environment variables: ${fields}. See .env.example.`);
  }
  return result.data;
}

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv({
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
    EMAIL_FROM: process.env.EMAIL_FROM || undefined,
    CRON_SECRET: process.env.CRON_SECRET || undefined,
    LEADS_EMAIL: process.env.LEADS_EMAIL || undefined,
    VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY || undefined,
    VAPID_SUBJECT: process.env.VAPID_SUBJECT || undefined,
  });
  return cached;
}

export function hasServerEnv(): boolean {
  try {
    serverEnv();
    return true;
  } catch {
    return false;
  }
}
