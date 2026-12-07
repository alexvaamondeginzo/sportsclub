"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNext } from "@/core/auth/redirect";
import { createClient } from "@/core/db/server";
import { fail, type ActionResult } from "@/core/errors/result";
import { noteSignIn } from "@/core/security/devices";
import { parseForm } from "@/lib/forms";

const codeSchema = z
  .string({ error: "Escribe el código de 6 cifras." })
  .transform((v) => v.replace(/\s+/g, ""))
  .refine((v) => /^\d{6}$/.test(v), { error: "El código tiene 6 cifras." });

const loginCodeSchema = z.object({ code: codeSchema, next: z.string().optional() });

const WRONG_CODE = "El código no es correcto o ha caducado. Mira la app y escribe el que aparece ahora.";
const SIGNED_OUT = "Tu sesión ha terminado. Vuelve a entrar.";

/**
 * The 6-digit code from the authenticator app. The app no longer asks for it
 * (product decision, 7 December 2026); this stays only for a database that
 * does not have migration 20261212000100 yet, so the console keeps opening.
 */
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
