"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/core/db/server";
import { publicEnv } from "@/core/env";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { getTenantContext } from "@/core/tenant/context";

const slugSchema = z.object({ slug: z.string().regex(/^[a-z0-9-]{2,60}$/) });

/** A new private calendar link; the previous one stops working. The link is shown only now. */
export async function rotateCalendarFeed(_prev: ActionResult<{ url: string }> | null, formData: FormData): Promise<ActionResult<{ url: string }>> {
  const parsed = slugSchema.safeParse({ slug: formData.get("slug") });
  if (!parsed.success) return fail("Vuelve a abrir la página.");
  const ctx = await getTenantContext(parsed.data.slug);
  if (!ctx) return fail("No tienes acceso a este club.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rotate_calendar_feed", { p_club: ctx.clubId });
  if (error || typeof data !== "string") return fail("No se ha podido crear el enlace.");
  revalidatePath(`/club/${ctx.slug}/mi-semana`);
  return ok("Enlace creado. Cópialo en tu calendario.", { url: new URL(`/api/calendario/${data}.ics`, publicEnv().NEXT_PUBLIC_SITE_URL).toString() });
}

export async function removeCalendarFeed(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = slugSchema.safeParse({ slug: formData.get("slug") });
  if (!parsed.success) return fail("Vuelve a abrir la página.");
  const ctx = await getTenantContext(parsed.data.slug);
  if (!ctx) return fail("No tienes acceso a este club.");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.from("calendar_feeds").delete().eq("club_id", ctx.clubId).eq("user_id", user?.id ?? "");
  revalidatePath(`/club/${ctx.slug}/mi-semana`);
  return ok("Enlace anulado. Tu calendario dejará de actualizarse.");
}

const cardSchema = z.object({ slug: z.string().regex(/^[a-z0-9-]{2,60}$/), playerId: z.uuid() });

/** Issues the card or renews it (old QR codes stop working). */
export async function renewCard(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = cardSchema.safeParse({ slug: formData.get("slug"), playerId: formData.get("playerId") });
  if (!parsed.success) return fail("Vuelve a abrir la página.");
  const ctx = await getTenantContext(parsed.data.slug);
  if (!ctx) return fail("No tienes acceso a este club.");
  const supabase = await createClient();
  const { data: player } = await supabase.from("players").select("club_id").eq("id", parsed.data.playerId).maybeSingle();
  if (!player || player.club_id !== ctx.clubId) return fail("No encontramos a ese jugador.");
  const { error } = await supabase.rpc("renew_player_card", { p_player: parsed.data.playerId });
  if (error) return fail(error.code === "42501" ? "Solo la familia que lo gestiona o el propio jugador pueden renovar el carnet." : "No se ha podido renovar.");
  revalidatePath(`/club/${ctx.slug}/carnet`);
  return ok("Carnet listo. Los códigos anteriores ya no sirven.");
}
