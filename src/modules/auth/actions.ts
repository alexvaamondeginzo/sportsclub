"use server";

import { redirect } from "next/navigation";
import { safeNext } from "@/core/auth/redirect";
import { createClient } from "@/core/db/server";
import { publicEnv } from "@/core/env";
import { friendlyAuthError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { parseForm } from "@/lib/forms";
import { forgotPasswordSchema, resetPasswordSchema, signInSchema, signUpSchema } from "./schemas";
import { after } from "next/server";
import { guardPublicForm, withinPublicLimit } from "@/core/security/anonymous";
import { notePasswordChange, noteSignIn } from "@/core/security/devices";

function confirmUrl(next: string): string {
  const url = new URL("/auth/confirm", publicEnv().NEXT_PUBLIC_SITE_URL);
  url.searchParams.set("next", next);
  return url.toString();
}

export async function signIn(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(signInSchema, formData);
  if (parsed.error) return parsed.error;
  const { email, password, next } = parsed.data;
  // Only wrong passwords count towards the limit (guessing), not people signing in.
  const blocked = await guardPublicForm("login", false);
  if (blocked) return fail(blocked);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    await withinPublicLimit("login");
    return fail(friendlyAuthError(error));
  }

  // With a second step set up, the code comes before anything else.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
    redirect(`/login/codigo?next=${encodeURIComponent(safeNext(next))}`);
  }
  await noteSignIn(email);
  redirect(safeNext(next));
}

/**
 * «Continuar con Google»: Supabase sends the person to Google and back to
 * /auth/confirm with a one-time code (PKCE, its verifier in a cookie set
 * here). A new person gets an account; an existing one with the same
 * confirmed e-mail is the same account.
 */
export async function signInWithGoogle(formData: FormData): Promise<void> {
  const next = safeNext(formData.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: confirmUrl(next), queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) redirect(`/login?error=google${next !== "/clubs" ? `&next=${encodeURIComponent(next)}` : ""}`);
  redirect(data.url);
}

export async function signUp(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(signUpSchema, formData);
  if (parsed.error) return parsed.error;
  const { fullName, email, password, next } = parsed.data;
  const destination = safeNext(next);
  const blocked = await guardPublicForm("signup");
  if (blocked) return fail(blocked);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName }, emailRedirectTo: confirmUrl(destination) },
  });
  if (error) return fail(friendlyAuthError(error));

  // Email confirmation disabled (not our setup): signed in already.
  if (data.session) redirect(destination);

  // Same answer whether or not the email already had an account, so the
  // form cannot be used to find out who is registered.
  return ok(
    `Te hemos enviado un correo a ${email}. Abre el enlace que contiene, desde este mismo navegador, para activar tu cuenta.`,
  );
}

export async function requestPasswordReset(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(forgotPasswordSchema, formData);
  if (parsed.error) return parsed.error;
  const blocked = await guardPublicForm("password_reset");
  if (blocked) return fail(blocked);

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: confirmUrl("/reset-password"),
  });
  if (error && /rate limit/i.test(error.message)) return fail(friendlyAuthError(error));

  return ok("Si existe una cuenta con ese correo, te llegará un enlace para elegir una contraseña nueva.");
}

export async function resetPassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(resetPasswordSchema, formData);
  if (parsed.error) return parsed.error;

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return fail("El enlace ha caducado. Pide uno nuevo desde «He olvidado mi contraseña».");

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(friendlyAuthError(error));
  const email = userData.user.email;
  after(() => notePasswordChange(email));

  redirect("/clubs");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
