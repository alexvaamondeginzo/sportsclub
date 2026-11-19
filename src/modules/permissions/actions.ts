"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { resetRoleSchema, togglePermissionSchema } from "./schemas";

const NOT_ALLOWED = "No tienes permiso para cambiar los permisos de este club.";

export async function togglePermission(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(togglePermissionSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "members.manage" });
  if (!ctx) return fail(NOT_ALLOWED);

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_role_permission", {
    p_club: ctx.clubId,
    p_role: parsed.data.role,
    p_permission: parsed.data.permission,
    p_enabled: parsed.data.enabled,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  return ok();
}

export async function resetRolePermissions(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(resetRoleSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "members.manage" });
  if (!ctx) return fail(NOT_ALLOWED);

  const supabase = await createClient();
  const { error } = await supabase.rpc("reset_role_permissions", { p_club: ctx.clubId, p_role: parsed.data.role });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}`, "layout");
  return ok("Permisos restablecidos a los valores por defecto.");
}
