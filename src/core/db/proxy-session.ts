import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasPublicEnv, publicEnv } from "@/core/env";
import type { Database } from "./database.types";

/**
 * Refreshes the Supabase session cookie on every request, before any
 * page renders. Route protection (which pages need a session, which club
 * a user belongs to) is NOT decided here: that happens in the club
 * layout and in every Server Action, close to the data (phase 4).
 */
export async function refreshSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Lets the app run (e.g. the status page) before Supabase is configured.
  if (!hasPublicEnv()) return response;

  const env = publicEnv();
  const supabase = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // Do not run code between creating the client and this call: it is
  // what validates and, if needed, refreshes the session.
  await supabase.auth.getClaims();

  return response;
}
