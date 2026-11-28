/**
 * Environment variables, validated once.
 *
 * Public values (NEXT_PUBLIC_*) are inlined into the browser bundle by
 * Next.js. They must be referenced literally (process.env.NEXT_PUBLIC_X)
 * for that to work, which is why they are listed one by one below.
 *
 * Secrets live in `serverEnv()` (src/core/env.server.ts), which can only
 * be imported from server code.
 *
 * This file reaches the browser (upload helpers, the Supabase browser
 * client), so it checks by hand instead of pulling a validation library
 * into every page that uploads a picture.
 */

export type PublicEnv = {
  NEXT_PUBLIC_SUPABASE_URL: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: string;
  NEXT_PUBLIC_SITE_URL: string;
  /** "on" once Google is set up in Supabase (Authentication → Providers): shows «Continuar con Google». */
  NEXT_PUBLIC_GOOGLE_SIGNIN: boolean;
  /** Web Push public key (VAPID). Null: phones cannot turn on notifications yet. */
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: string | null;
};

function isHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function parsePublicEnv(raw: Record<string, string | undefined>): PublicEnv {
  const site = raw.NEXT_PUBLIC_SITE_URL || undefined;
  const bad: string[] = [];
  if (!isHttpUrl(raw.NEXT_PUBLIC_SUPABASE_URL)) bad.push("NEXT_PUBLIC_SUPABASE_URL");
  if ((raw.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "").length < 20) bad.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (site !== undefined && !isHttpUrl(site)) bad.push("NEXT_PUBLIC_SITE_URL");
  if (bad.length > 0) {
    throw new Error(`Missing or invalid environment variables: ${bad.join(", ")}. See .env.example.`);
  }
  return {
    NEXT_PUBLIC_SUPABASE_URL: raw.NEXT_PUBLIC_SUPABASE_URL as string,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: raw.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY as string,
    NEXT_PUBLIC_SITE_URL: site ?? "http://localhost:3000",
    NEXT_PUBLIC_GOOGLE_SIGNIN: raw.NEXT_PUBLIC_GOOGLE_SIGNIN === "on",
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: /^[A-Za-z0-9_-]{80,100}$/.test(raw.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "") ? (raw.NEXT_PUBLIC_VAPID_PUBLIC_KEY as string) : null,
  };
}

let cached: PublicEnv | undefined;

export function publicEnv(): PublicEnv {
  cached ??= parsePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_GOOGLE_SIGNIN: process.env.NEXT_PUBLIC_GOOGLE_SIGNIN,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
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
