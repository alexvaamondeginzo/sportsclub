"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/core/db/admin";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { fileIs } from "@/core/security/file-signature";
import { TOO_MANY, allowAction } from "@/core/security/rate-limit";
import { authorizeClubAction } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { CLUB_PHOTOS_BUCKET, thumbPath } from "./paths";
import { PHOTO_MAX_BYTES, THUMB_MAX_BYTES, albumRefSchema, albumSchema, itemRefSchema, removalSchema, videoSchema } from "./schemas";

const photos = { module: "photos" } as const;
const refresh = (slug: string) => revalidatePath(`/club/${slug}/fotos`, "layout");

async function removeFiles(paths: (string | null | undefined)[]) {
  const files = paths.filter((p): p is string => !!p).flatMap((p) => [p, thumbPath(p)]);
  if (files.length) await createAdminClient().storage.from(CLUB_PHOTOS_BUCKET).remove(files);
}

export async function saveAlbum(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(albumSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { ...photos, permission: "photos.manage" });
  if (!ctx) return fail("No puedes gestionar los álbumes de este club.");
  const supabase = await createClient();
  if (d.albumId) {
    const { error } = await supabase.rpc("update_album", { p_album: d.albumId, p_title: d.title, p_taken_on: d.takenOn, p_description: d.description });
    if (error) return fail(error.code === "42501" ? "No puedes cambiar este álbum." : friendlyDbError(error));
    refresh(ctx.slug);
    return ok("Álbum guardado.");
  }
  if (!d.groupId) return fail("Elige el equipo.", { groupId: ["Elige el equipo."] });
  const { data, error } = await supabase.rpc("create_album", {
    p_club: ctx.clubId,
    p_group: d.groupId === "club" ? undefined : d.groupId,
    p_title: d.title,
    p_taken_on: d.takenOn,
    p_description: d.description,
  });
  if (error || !data) return fail(error?.code === "42501" ? "Solo puedes crear álbumes de tus equipos." : error ? friendlyDbError(error) : "No se ha podido crear el álbum.");
  refresh(ctx.slug);
  redirect(`/club/${ctx.slug}/fotos/${data}`);
}

export async function deleteAlbum(formData: FormData): Promise<void> {
  const parsed = parseForm(albumRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { ...photos, permission: "photos.manage" });
  if (!ctx) return;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("delete_album", { p_album: parsed.data.albumId });
  if (error) return;
  await removeFiles(data ?? []);
  refresh(ctx.slug);
  redirect(`/club/${ctx.slug}/fotos`);
}

const uploadSchema = z.object({
  slug: z.string(),
  albumId: z.uuid(),
  width: z.coerce.number().int().min(1).max(4000),
  height: z.coerce.number().int().min(1).max(4000),
});

/** One photo (already resized to WebP in the browser, with its thumbnail). Stored privately. */
export async function uploadAlbumPhoto(formData: FormData): Promise<ActionResult> {
  const parsed = uploadSchema.safeParse({
    slug: formData.get("slug"),
    albumId: formData.get("albumId"),
    width: formData.get("width"),
    height: formData.get("height"),
  });
  const photo = formData.get("photo");
  const thumb = formData.get("thumb");
  if (!parsed.success || !(photo instanceof File) || !(thumb instanceof File)) return fail("No se ha podido subir la foto.");
  if (photo.size > PHOTO_MAX_BYTES || thumb.size > THUMB_MAX_BYTES) return fail("La foto pesa demasiado. Prueba con otra.");
  if (!(await fileIs(photo, "image/webp")) || !(await fileIs(thumb, "image/webp"))) return fail("Ese archivo no es una foto válida.");
  const ctx = await authorizeClubAction(parsed.data.slug, { ...photos, permission: "photos.manage" });
  if (!ctx) return fail("No puedes subir fotos a este álbum.");
  if (!(await allowAction("uploadPhoto"))) return fail(TOO_MANY);

  const supabase = await createClient();
  const { data: path, error } = await supabase.rpc("add_album_photo", { p_album: parsed.data.albumId, p_width: parsed.data.width, p_height: parsed.data.height });
  if (error || !path) {
    if (error?.message.includes("full")) return fail("El álbum ya tiene 500 fotos y vídeos. Crea otro.");
    return fail(error?.code === "42501" ? "No puedes subir fotos a este álbum." : "No se ha podido subir la foto.");
  }
  const bucket = createAdminClient().storage.from(CLUB_PHOTOS_BUCKET);
  const [a, b] = await Promise.all([
    bucket.upload(path, photo, { contentType: "image/webp", upsert: false }),
    bucket.upload(thumbPath(path), thumb, { contentType: "image/webp", upsert: false }),
  ]);
  if (a.error || b.error) {
    const id = path.split("/")[2]?.replace(/\.webp$/, "");
    if (id) await supabase.rpc("delete_album_item", { p_item: id });
    await removeFiles([path]);
    return fail("No se ha podido subir la foto. Vuelve a intentarlo.");
  }
  return ok("Foto subida.");
}

/** After a batch of uploads, so the album shows them all at once. */
export async function refreshAlbum(slug: string): Promise<void> {
  if (await authorizeClubAction(slug, photos)) refresh(slug);
}

export async function addVideo(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(videoSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { ...photos, permission: "photos.manage" });
  if (!ctx) return fail("No puedes añadir vídeos a este álbum.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_album_video", { p_album: d.albumId, p_url: d.url, p_caption: d.caption });
  if (error) {
    if (error.message.includes("full")) return fail("El álbum ya tiene 500 fotos y vídeos. Crea otro.");
    return fail(error.code === "42501" ? "No puedes añadir vídeos a este álbum." : friendlyDbError(error));
  }
  refresh(ctx.slug);
  return ok("Vídeo añadido.");
}

export async function deleteItem(formData: FormData): Promise<void> {
  const parsed = parseForm(itemRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { ...photos, permission: "photos.manage" });
  if (!ctx) return;
  const supabase = await createClient();
  const { data: path, error } = await supabase.rpc("delete_album_item", { p_item: parsed.data.itemId });
  if (error) return;
  await removeFiles([path]);
  refresh(ctx.slug);
  redirect(`/club/${ctx.slug}/fotos/${parsed.data.albumId}`);
}

export async function restoreItem(formData: FormData): Promise<void> {
  const parsed = parseForm(itemRefSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { ...photos, permission: "photos.manage" });
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.rpc("restore_album_item", { p_item: parsed.data.itemId });
  refresh(ctx.slug);
}

export async function saveTags(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(itemRefSchema, formData);
  if (parsed.error) return fail("No se han podido guardar las etiquetas.");
  const players = formData.getAll("players").filter((v): v is string => typeof v === "string" && z.uuid().safeParse(v).success);
  const ctx = await authorizeClubAction(parsed.data.slug, { ...photos, permission: "photos.manage" });
  if (!ctx) return fail("No puedes etiquetar en este álbum.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_photo_tags", { p_item: parsed.data.itemId, p_players: [...new Set(players)] });
  if (error) {
    if (error.code === "23514") return fail("Solo se puede etiquetar a jugadores con el consentimiento de imagen.");
    if (error.code === "22023") return fail("Solo se puede etiquetar a jugadores de este equipo.");
    return fail(friendlyDbError(error));
  }
  refresh(ctx.slug);
  return ok(players.length === 0 ? "Etiquetas quitadas." : "Etiquetas guardadas.");
}

export async function requestRemoval(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(removalSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, photos);
  if (!ctx) return fail("No puedes pedir que se retire esta foto.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_photo_removal", { p_item: d.itemId, p_player: d.playerId, p_reason: d.reason });
  if (error) return fail(error.code === "42501" ? "No puedes pedir que se retire esta foto." : friendlyDbError(error));
  refresh(ctx.slug);
  // The photo is hidden at once: back to the album, which tells the family it was done.
  redirect(`/club/${ctx.slug}/fotos/${d.albumId}?retirada=1`);
}
