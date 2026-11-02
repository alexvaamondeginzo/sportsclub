"use client";

import { createBrowserClient } from "@supabase/ssr";
import { publicEnv } from "@/core/env";
import type { Database } from "./database.types";

/**
 * Supabase client for Client Components. Uses only the publishable key;
 * Row Level Security decides what the signed-in user can do.
 * Prefer Server Components and Server Actions for data access.
 */
export function createClient() {
  const env = publicEnv();
  return createBrowserClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}
