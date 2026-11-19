"use server";

import { revalidatePath, updateTag } from "next/cache";
import { clubTag } from "@/modules/site/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction, can } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { coachChangeSchema, groupActiveSchema, groupSchema, readRosterAdd, rosterChangeSchema } from "./schemas";

const NOT_ALLOWED = "No tienes permiso para gestionar este grupo.";
const manager = { permission: "groups.manage", module: "players" } as const;
const path = (slug: string, groupId?: string) => `/club/${slug}/gestion/grupos${groupId ? `/${groupId}` : ""}`;

export async function saveGroup(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(groupSchema, formData);
  if (parsed.error) return parsed.error;
  const ctx = await authorizeClubAction(parsed.data.slug, manager);
  if (!ctx) return fail(NOT_ALLOWED);
  const row = { name: parsed.data.name, category_id: parsed.data.categoryId ?? null };
  const supabase = await createClient();
  if (parsed.data.groupId) {
    const { error } = await supabase.from("groups").update(row).eq("id", parsed.data.groupId).eq("club_id", ctx.clubId);
    if (error) return fail(friendlyDbError(error));
    revalidatePath(path(ctx.slug), "layout");
    updateTag(clubTag(ctx.clubId));
    return ok("Grupo guardado.");
  }
  const { data, error } = await supabase.from("groups").insert({ club_id: ctx.clubId, ...row }).select("id").single();
  if (error || !data) return fail(friendlyDbError(error));
  revalidatePath(path(ctx.slug), "layout");
  updateTag(clubTag(ctx.clubId));
  redirect(path(ctx.slug, data.id));
}

export async function setGroupActive(formData: FormData): Promise<void> {
  const parsed = parseForm(groupActiveSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, manager);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("groups").update({ active: parsed.data.active }).eq("id", parsed.data.groupId).eq("club_id", ctx.clubId);
  revalidatePath(path(ctx.slug), "layout");
  updateTag(clubTag(ctx.clubId));
}

/** Roster changes: group managers, or the group's own coaches with groups.roster.assigned (RLS decides). */
export async function addToRoster(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = readRosterAdd(formData);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Revisa la selección.");
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "players" });
  if (!ctx || !(can(ctx, "groups.manage") || can(ctx, "groups.roster.assigned"))) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase
    .from("group_players")
    .upsert(
      parsed.data.playerIds.map((player_id) => ({ club_id: ctx.clubId, group_id: parsed.data.groupId, player_id })),
      { onConflict: "group_id,player_id", ignoreDuplicates: true },
    );
  if (error) return fail(error.code === "42501" ? NOT_ALLOWED : friendlyDbError(error));
  revalidatePath(path(ctx.slug), "layout");
  updateTag(clubTag(ctx.clubId));
  const n = parsed.data.playerIds.length;
  return ok(n === 1 ? "Jugador añadido al grupo." : `${n} jugadores añadidos al grupo.`);
}

export async function removeFromRoster(formData: FormData): Promise<void> {
  const parsed = parseForm(rosterChangeSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "players" });
  if (!ctx) return;
  const supabase = await createClient();
  await supabase
    .from("group_players")
    .delete()
    .eq("club_id", ctx.clubId)
    .eq("group_id", parsed.data.groupId)
    .eq("player_id", parsed.data.playerId);
  revalidatePath(path(ctx.slug), "layout");
  updateTag(clubTag(ctx.clubId));
}

export async function addCoach(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(coachChangeSchema, formData);
  if (parsed.error) return fail("Elige a una persona del equipo técnico.");
  const ctx = await authorizeClubAction(parsed.data.slug, manager);
  if (!ctx) return fail(NOT_ALLOWED);
  const supabase = await createClient();
  const { error } = await supabase
    .from("group_coaches")
    .upsert(
      { club_id: ctx.clubId, group_id: parsed.data.groupId, member_id: parsed.data.memberId, is_lead: parsed.data.lead },
      { onConflict: "group_id,member_id" },
    );
  if (error) return fail(friendlyDbError(error));
  revalidatePath(path(ctx.slug), "layout");
  updateTag(clubTag(ctx.clubId));
  return ok("Equipo técnico del grupo actualizado.");
}

export async function removeCoach(formData: FormData): Promise<void> {
  const parsed = parseForm(coachChangeSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, manager);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase
    .from("group_coaches")
    .delete()
    .eq("club_id", ctx.clubId)
    .eq("group_id", parsed.data.groupId)
    .eq("member_id", parsed.data.memberId);
  revalidatePath(path(ctx.slug), "layout");
  updateTag(clubTag(ctx.clubId));
}
