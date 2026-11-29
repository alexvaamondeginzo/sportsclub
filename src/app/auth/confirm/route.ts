import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/core/auth/redirect";
import { createClient } from "@/core/db/server";
import { noteSignIn } from "@/core/security/devices";

const OTP_TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Landing point of the links Supabase emails (confirm account, reset
 * password). Supports both link styles:
 *   ?code=…                  default templates (PKCE, same browser)
 *   ?token_hash=…&type=…     custom templates (works on any device)
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let ok = false;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    ok = !error;
  }

  if (!ok) {
    return NextResponse.redirect(new URL("/login?error=link", origin));
  }
  // Google or an e-mailed link: a second step, if set up, comes first.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
    return NextResponse.redirect(new URL(`/login/codigo?next=${encodeURIComponent(next)}`, origin));
  }
  if (code) {
    const { data: u } = await supabase.auth.getUser();
    await noteSignIn(u.user?.email);
  }
  return NextResponse.redirect(new URL(next, origin));
}
