import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasPublicEnv, publicEnv } from "@/core/env";
import type { Database } from "./database.types";

/** Areas that need a session. Only a convenience redirect: every page and action re-checks on the server. */
const PROTECTED_PREFIXES = ["/clubs", "/platform", "/account", "/reset-password", "/institucion", "/centro"];
/** The members' area and «Gestión» inside each club's website; the public pages stay open. */
const CLUB_PRIVATE = /^\/club\/[a-z0-9-]+\/(mi-zona|entrenamientos|avisos|reservas|torneos|pagos|gestion|proteccion|competicion|fantasy|escolares|documentos|mi-semana|carnet|seguimiento|cromos|tienda|fotos)(\/|$)/;

/** Screens a half-signed-in person (password typed, code not yet) still needs. */
const MFA_EXEMPT = ["/login/codigo"];

/** How often the proxy reports activity to the database (it is a write). */
const TOUCH_EVERY_MS = 5 * 60 * 1000;
const TOUCH_COOKIE = "magma_touch";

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

  if (signedIn && data?.claims) {
    const claims = data.claims as { session_id?: unknown; aal?: unknown };
    const sessionId = typeof claims.session_id === "string" ? claims.session_id : "";

    // Inactivity: management sessions end after 12 h unused, the rest after 30 days.
    // A signed cookie says "reported less than 5 minutes ago" so most requests skip the database.
    if (sessionId && !(await recentlyTouched(request.cookies.get(TOUCH_COOKIE)?.value, sessionId))) {
      const { data: verdict } = await supabase.rpc("touch_session");
      if (verdict === "expired") {
        await supabase.auth.signOut({ scope: "local" });
        response.cookies.delete(TOUCH_COOKIE);
        if (isProtected(pathname)) return redirectKeepingCookies(request, response, "/login", `?motivo=inactividad&next=${encodeURIComponent(pathname + search)}`);
        return response;
      }
      if (verdict === "ok") {
        const value = await touchValue(sessionId);
        if (value) response.cookies.set(TOUCH_COOKIE, value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 });
      }
    }

    // Second step set up but not typed yet: only the code screen is open.
    if (claims.aal === "aal1" && isProtected(pathname) && !MFA_EXEMPT.includes(pathname)) {
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
        return redirectKeepingCookies(request, response, "/login/codigo", `?next=${encodeURIComponent(pathname + search)}`);
      }
    }
  }

  if (!signedIn && isProtected(pathname)) {
    // Keep any cookie the refresh just set (e.g. clearing an expired session).
    return redirectKeepingCookies(request, response, "/login", `?next=${encodeURIComponent(pathname + search)}`);
  }

  return response;
}

function redirectKeepingCookies(request: NextRequest, response: NextResponse, pathname: string, search: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = search;
  const redirect = NextResponse.redirect(url);
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

let touchKey: Promise<CryptoKey | null> | undefined;

/** HMAC key for the activity cookie, derived from the server secret (never sent to the browser). */
function key(): Promise<CryptoKey | null> {
  touchKey ??= (async () => {
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!secret) return null;
    return crypto.subtle.importKey("raw", new TextEncoder().encode(`magma-touch:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  })();
  return touchKey;
}

function hex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sign(sessionId: string, ts: number): Promise<string | null> {
  const k = await key();
  if (!k) return null;
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`${sessionId}.${ts}`)));
}

/** Cookie value: when activity was last reported, tied to this session and signed. */
export async function touchValue(sessionId: string, now = Date.now()): Promise<string | null> {
  const sig = await sign(sessionId, now);
  return sig ? `${now}.${sig}` : null;
}

/** True when the cookie is genuine, belongs to this session and is under 5 minutes old. */
export async function recentlyTouched(value: string | undefined, sessionId: string, now = Date.now()): Promise<boolean> {
  if (!value) return false;
  const [tsText, sig] = value.split(".");
  const ts = Number(tsText);
  if (!Number.isFinite(ts) || !sig || ts > now + 60_000 || now - ts > TOUCH_EVERY_MS) return false;
  const expected = await sign(sessionId, ts);
  if (!expected || expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
