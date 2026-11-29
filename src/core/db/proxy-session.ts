import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasPublicEnv, publicEnv } from "@/core/env";
import type { Database } from "./database.types";

/** Areas that need a session. Only a convenience redirect: every page and action re-checks on the server. */
const PROTECTED_PREFIXES = ["/clubs", "/platform", "/account", "/reset-password", "/institucion", "/centro"];
/** The members' area and «Gestión» inside each club's website; the public pages stay open. */
const CLUB_PRIVATE = /^\/club\/[a-z0-9-]+\/(mi-zona|entrenamientos|avisos|reservas|torneos|pagos|gestion|proteccion|competicion|fantasy|escolares|documentos|mi-semana|carnet|seguimiento)(\/|$)/;

function isProtected(pathname: string): boolean {
  return CLUB_PRIVATE.test(pathname) || PROTECTED_PREFIXES.some((p) => pathname === p.replace(/\/$/, "") || pathname.startsWith(p));
}

/**
 * Refreshes the Supabase session cookie on every request, before any
 * page renders, and sends signed-out visitors of private areas to the
 * login page. Authorization (which club, which permission) is decided
 * close to the data, in the club layout and in every Server Action.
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
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;
  if (!signedIn && isProtected(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(url);
    // Keep any cookie the refresh just set (e.g. clearing an expired session).
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  return response;
}
