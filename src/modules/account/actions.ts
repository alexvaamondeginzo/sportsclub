"use server";

import { after } from "next/server";
import { notePasswordChange } from "@/core/security/devices";

import { TOO_MANY, allowAction } from "@/core/security/rate-limit";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { friendlyAuthError, friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { parseForm } from "@/lib/forms";
import { createAdminClient } from "@/core/db/admin";
import { changePasswordSchema, deleteAccountSchema, leaveClubSchema, profileSchema } from "./schemas";

const SIGNED_OUT = "Tu sesión ha caducado. Vuelve a entrar.";

export async function updateProfile(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(profileSchema, formData);
  if (parsed.error) return parsed.error;
  const user = await getSessionUser();
  if (!user) return fail(SIGNED_OUT);

  const supabase = await createClient();
  // The profile row is what other members see; the auth metadata is what the session reads.
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data.fullName }).eq("id", user.id);
  if (error) return fail(friendlyDbError(error));
  const { error: authError } = await supabase.auth.updateUser({ data: { full_name: parsed.data.fullName } });
  if (authError) return fail(friendlyAuthError(authError));

  revalidatePath("/", "layout");
  return ok("Nombre guardado.");
}

/**
 * Checks the current password first (a stolen open session is not
 * enough to change it), then sets the new one. Signing in again also
 * satisfies Supabase's "recent login" rule for password changes.
 */
export async function changePassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(changePasswordSchema, formData);
  if (parsed.error) return parsed.error;
  const user = await getSessionUser();
  if (!user) return fail(SIGNED_OUT);

  if (!(await allowAction("passwordCheck"))) return fail(TOO_MANY);
  const supabase = await createClient();
  const { error: checkError } = await supabase.auth.signInWithPassword({ email: user.email, password: parsed.data.current });
  if (checkError) return fail("La contraseña actual no es correcta.", { current: ["La contraseña actual no es correcta."] });

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(friendlyAuthError(error));
  after(() => notePasswordChange(user.email));
  return ok("Contraseña cambiada. Te enviaremos un aviso por correo.");
}

export async function leaveClub(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(leaveClubSchema, formData);
  if (parsed.error) return fail("No se ha podido identificar el club.");
  const user = await getSessionUser();
  if (!user) return fail(SIGNED_OUT);

  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_club", { p_club: parsed.data.clubId });
  if (error) {
    return fail(
      /at least one active admin/i.test(error.message)
        ? "Eres el único administrador. Antes de salir, da el rol de administrador a otra persona."
        : friendlyDbError(error),
    );
  }
  revalidatePath("/", "layout");
  redirect("/account?left=1");
}

/**
 * GDPR art. 17. Checks the password (an open session alone is not
 * enough), refuses while the person is the only admin of a club or of the
 * platform, clears what is only theirs, and removes the login, which
 * removes the profile, memberships and family links. The club keeps its
 * own records (players, payments, attendance), no longer linked to them.
 */
export async function deleteAccount(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(deleteAccountSchema, formData);
  if (parsed.error) return parsed.error;
  const user = await getSessionUser();
  if (!user) return fail(SIGNED_OUT);
  if (!(await allowAction("deleteAccount"))) return fail(TOO_MANY);

  const supabase = await createClient();
  const { error: checkError } = await supabase.auth.signInWithPassword({ email: user.email, password: parsed.data.password });
  if (checkError) return fail("La contraseña no es correcta.", { password: ["La contraseña no es correcta."] });

  const { data: blockers } = await supabase.rpc("account_deletion_blockers");
  if ((blockers ?? []).length > 0) {
    const clubs = (blockers ?? []).filter((b) => b.kind === "sole_admin").map((b) => b.club_name);
    return fail(
      clubs.length > 0
        ? `Eres la única persona que administra ${clubs.join(", ")}. Nombra antes a otra persona administradora.`
        : "Eres la única persona que administra la plataforma.",
    );
  }
  const { error: prepError } = await supabase.rpc("prepare_account_deletion");
  if (prepError) return fail(friendlyDbError(prepError));

  const { error: deleteError } = await createAdminClient().auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error("[account/delete]", deleteError.status);
    return fail("No hemos podido borrar la cuenta. Vuelve a intentarlo o escríbenos.");
  }
  await supabase.auth.signOut();
  redirect("/login?cuenta=borrada");
}
