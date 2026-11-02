import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { publicEnv } from "@/core/env";
import type { Database } from "./database.types";

/**
 * Supabase client for Server Components, Server Actions and Route
 * Handlers. Acts AS THE SIGNED-IN USER (publishable key + session
 * cookie), so every query goes through Row Level Security.
 *
 * Reads cookies(): with Cache Components, call it from code rendered
 * inside a <Suspense> boundary, never at the top level of a layout.
 */
export async function createClient() {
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
