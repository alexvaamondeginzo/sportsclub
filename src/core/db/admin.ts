import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/core/env";
import { serverEnv } from "@/core/env.server";
import type { Database } from "./database.types";

/**
 * Supabase client with the SECRET key. It bypasses Row Level Security.
 *
 * Allowed only for work with no signed-in user: invitation emails,
 * webhooks and scheduled jobs. Rules (see docs/SECURITY.md):
 *   1. Never import it from a Client Component (`server-only` enforces it).
 *   2. Every call must state the club it acts on and filter by it.
 *   3. Every use must be reviewed; prefer the user client and an RPC.
 */
export function createAdminClient() {
  return createClient<Database>(publicEnv().NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
