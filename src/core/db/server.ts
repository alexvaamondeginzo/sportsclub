import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { publicEnv } from "@/core/env";
import type { Database } from "./database.types";

/**
 * Supabase client for Server Components, Server Actions and Route
 * Handlers. Acts AS THE SIGNED-IN USER (publishable key + session
 * cookie), so every query goes through Row Level Security.
 *
 * Reads cookies(): with Cache Components, call it from code rendered
 * inside a <Suspense> boundary, never at the top level of a layout.
 *
 * Waits for a real request first (connection()): everything read through
 * this client is per-user, and Supabase Auth checks token expiry with the
 * clock, which Next.js does not allow while prerendering.
 */
export async function createClient() {
  await connection();
  const env = publicEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The proxy refreshes the session on every request, so this is safe.
        }
      },
    },
  });
}
