"use server";

import { fileIs } from "@/core/security/file-signature";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isPlatformAdmin } from "@/core/auth/session";
import { createAdminClient } from "@/core/db/admin";
import { createClient } from "@/core/db/server";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { formToObject } from "@/lib/forms";
import { PLAYER_PHOTOS_BUCKET, playerPhotoPath } from "./catalog";

const ref = z.object({ slug: z.string(), playerId: z.uuid() });

/** Open this week's pack (the database decides which one, and only once). */
export async function openPack(formData: FormData): Promise<void> {
  const parsed = ref.safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "stickers" });
  if (!ctx || !(await isPlatformAdmin())) return;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sticker_open_pack", { p_player: parsed.data.playerId });
  const base = `/club/${ctx.slug}/cromos?jugador=${parsed.data.playerId}`;
  revalidatePath(`/club/${ctx.slug}/cromos`);
  if (error || !data) redirect(`${base}&sinsobre=1`);
  redirect(`${base}&sobre=${data}`);
}

const MAX_BYTES = 2 * 1024 * 1024;

/** Staff upload a player's photo (already resized to WebP in the browser). Stored privately. */
export async function setPlayerPhoto(formData: FormData): Promise<ActionResult> {
  const parsed = ref.safeParse({ slug: formData.get("slug"), playerId: formData.get("playerId") });
  const file = formData.get("photo");
  if (!parsed.success || !(file instanceof File)) return fail("No se ha podido guardar la foto.");
  if (file.type !== "image/webp" || file.size > MAX_BYTES) return fail("La foto pesa demasiado. Prueba con otra.");
  if (!(await fileIs(file, "image/webp"))) return fail("Ese archivo no es una foto válida. Prueba con otra.");
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "players.write" });
  if (!ctx) return fail("No tienes permiso para cambiar la ficha de este jugador.");
  if (!(await isPlatformAdmin())) return fail("Los cromos estarán disponibles próximamente.");
  const supabase = await createClient();
  const { data: player } = await supabase.from("players").select("id").eq("id", parsed.data.playerId).eq("club_id", ctx.clubId).maybeSingle();
  if (!player) return fail("No se ha encontrado al jugador.");

  const admin = createAdminClient();
  const path = playerPhotoPath(ctx.clubId, player.id);
  const { error } = await admin.storage.from(PLAYER_PHOTOS_BUCKET).upload(path, file, { contentType: "image/webp", upsert: true });
  if (error) return fail("No se ha podido subir la foto. Vuelve a intentarlo.");
  const { error: e } = await admin.from("players").update({ photo_path: path }).eq("id", player.id).eq("club_id", ctx.clubId);
  if (e) return fail("No se ha podido guardar la foto.");
  revalidatePath(`/club/${ctx.slug}`, "layout");
  return ok("Foto guardada.");
}

export async function removePlayerPhoto(formData: FormData): Promise<void> {
  const parsed = ref.safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { permission: "players.write" });
  if (!ctx) return;
  const admin = createAdminClient();
  const { data: player } = await admin.from("players").select("id, photo_path").eq("id", parsed.data.playerId).eq("club_id", ctx.clubId).maybeSingle();
  if (!player?.photo_path) return;
  await admin.from("players").update({ photo_path: null }).eq("id", player.id);
  await admin.storage.from(PLAYER_PHOTOS_BUCKET).remove([player.photo_path]);
  revalidatePath(`/club/${ctx.slug}`, "layout");
}
