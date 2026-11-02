import { z } from "zod";

/**
 * Environment variables, validated once.
 *
 * Public values (NEXT_PUBLIC_*) are inlined into the browser bundle by
 * Next.js. They must be referenced literally (process.env.NEXT_PUBLIC_X)
 * for that to work, which is why they are listed one by one below.
 *
 * Secrets live in `serverEnv()` (src/core/env.server.ts), which can only
 * be imported from server code.
 */

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  NEXT_PUBLIC_SITE_URL: z.url({ protocol: /^https?$/ }).default("http://localhost:3000"),
});

export type PublicEnv = z.infer<typeof publicSchema>;

export function parsePublicEnv(raw: Record<string, string | undefined>): PublicEnv {
  const result = publicSchema.safeParse(raw);
  if (!result.success) {
    const fields = result.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Missing or invalid environment variables: ${fields}. See .env.example.`);
  }
  return result.data;
}

let cached: PublicEnv | undefined;

export function publicEnv(): PublicEnv {
  cached ??= parsePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  });
  return cached;
}

/** True when the public Supabase settings are present (used by health checks). */
export function hasPublicEnv(): boolean {
  try {
    publicEnv();
    return true;
  } catch {
    return false;
  }
}
