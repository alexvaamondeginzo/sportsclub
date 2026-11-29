"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNext } from "@/core/auth/redirect";
import { platformStatus } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { noteSecurityChange, noteSignIn } from "@/core/security/devices";
import { parseForm } from "@/lib/forms";

const codeSchema = z
  .string({ error: "Escribe el código de 6 cifras." })
  .transform((v) => v.replace(/\s+/g, ""))
  .refine((v) => /^\d{6}$/.test(v), { error: "El código tiene 6 cifras." });

const loginCodeSchema = z.object({ code: codeSchema, next: z.string().optional() });
const confirmSchema = z.object({ factorId: z.uuid({ error: "Vuelve a empezar la activación." }), code: codeSchema, next: z.string().optional() });
const removeSchema = z.object({ factorId: z.uuid({ error: "No encontramos ese método." }) });

const WRONG_CODE = "El código no es correcto o ha caducado. Mira la app y escribe el que aparece ahora.";
const SIGNED_OUT = "Tu sesión ha terminado. Vuelve a entrar.";

export type Enrollment = { factorId: string; qrCode: string; secret: string };

/** Second step of the sign-in: the 6-digit code from the authenticator app. */
export async function verifyLoginCode(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(loginCodeSchema, formData);
  if (parsed.error) return parsed.error;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return fail(SIGNED_OUT);

  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp.find((f) => f.status === "verified");
  if (!factor) redirect(safeNext(parsed.data.next));

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: parsed.data.code });
  if (error) return fail(WRONG_CODE);

  await noteSignIn(typeof claims.claims.email === "string" ? claims.claims.email : null);
  redirect(safeNext(parsed.data.next));
}

/** Starts adding an authenticator app: returns the QR code and the key to type by hand. */
export async function startEnrollment(): Promise<ActionResult<Enrollment>> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return fail(SIGNED_OUT);

  // A previous attempt left half done would block a new one with the same name.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  if (factors?.totp.some((f) => f.status === "verified")) return fail("Ya tienes la verificación en dos pasos activada.");

  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `App ${new Date().toISOString().slice(0, 10)}` });
  if (error || !data) return fail("No hemos podido empezar la activación. Vuelve a intentarlo en un momento.");
  return ok(undefined, { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret });
}

/** Finishes adding the app with its first code; the session moves to the second level at once. */
export async function confirmEnrollment(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(confirmSchema, formData);
  if (parsed.error) return parsed.error;
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: parsed.data.factorId, code: parsed.data.code });
  if (error) return fail(WRONG_CODE);
  if (parsed.data.next) redirect(safeNext(parsed.data.next));
  // The page itself now shows it as active (since today).
  revalidatePath("/account/seguridad");
  return ok("Verificación en dos pasos activada. A partir de ahora te pediremos el código al entrar.");
}

/**
 * Removes the authenticator app. Not allowed for the platform team (it is
 * mandatory there). Supabase itself requires a second-level session to
 * remove a verified method, so a stolen password alone cannot do this.
 */
export async function removeFactor(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(removeSchema, formData);
  if (parsed.error) return parsed.error;
  if ((await platformStatus()) !== "none") return fail("En la consola de la plataforma la verificación en dos pasos es obligatoria.");

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return fail(SIGNED_OUT);
  const { error } = await supabase.auth.mfa.unenroll({ factorId: parsed.data.factorId });
  if (error) return fail("No hemos podido quitarla. Sal y vuelve a entrar con el código, y prueba de nuevo.");

  const email = typeof claims.claims.email === "string" ? claims.claims.email : null;
  after(() => noteSecurityChange(email, "mfa_disabled"));
  // The page changes to «activate» at once, so the confirmation travels in the address.
  redirect("/account/seguridad?quitada=1");
}
