"use server";

import { after } from "next/server";
import { pushAnnouncement } from "@/core/push/notify";
import { emailAnnouncement } from "@/core/email/notify";
import { emailConfigured } from "@/core/email/send";

import { TOO_MANY, allowAction } from "@/core/security/rate-limit";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction, can } from "@/core/tenant/context";
import { formToObject } from "@/lib/forms";
import { zonedToUtc } from "@/modules/bookings/slots";
import { announcementSchema, distinctOptions, pollSchema, toTargets } from "./schemas";

const all = (fd: FormData, key: string) => fd.getAll(key).filter((v): v is string => typeof v === "string" && v !== "");

export async function postAnnouncement(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = announcementSchema.safeParse({
    ...formToObject(formData),
    roles: all(formData, "roles"),
    groups: all(formData, "groups"),
    players: all(formData, "players"),
  });
  const poll = pollSchema.safeParse({ ...formToObject(formData), pollOptions: formData.getAll("pollOptions").filter((v) => typeof v === "string") });
  if (!parsed.success || !poll.success) {
    return fail("Revisa los campos marcados.", {
      ...(parsed.success ? {} : (z.flattenError(parsed.error).fieldErrors as Record<string, string[]>)),
      ...(poll.success ? {} : (z.flattenError(poll.error).fieldErrors as Record<string, string[]>)),
    });
  }
  const d = parsed.data;
  const p = poll.data;
  const ctx = await authorizeClubAction(d.slug, { module: "comms" });
  if (!ctx || !(can(ctx, "comms.send.all") || can(ctx, "comms.send.assigned"))) return fail("No tienes permiso para enviar avisos en este club.");
  if (!(await allowAction("announce"))) return fail(TOO_MANY);
  if ((d.audience === "club" || d.roles.length > 0) && !can(ctx, "comms.send.all")) {
    return fail("Solo puedes enviar avisos a tus grupos y a sus jugadores.");
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("post_announcement", {
    p_club: ctx.clubId,
    p_title: d.title,
    p_body: d.body,
    p_targets: toTargets(d),
  });
  if (error || !data) {
    if (error?.code === "42501") return fail("Solo puedes enviar avisos a tus grupos y a sus jugadores.");
    return fail(error ? friendlyDbError(error) : "No se ha podido enviar el aviso. Vuelve a intentarlo.");
  }
  const announcementId = data;
  if (p.poll) {
    const { error: pollError } = await supabase.rpc("add_poll", {
      p_announcement: announcementId,
      p_question: p.pollQuestion ?? "",
      p_options: distinctOptions(p.pollOptions),
      p_multiple: p.pollMultiple,
      p_anonymous: !p.pollNamed,
      p_closes_at: p.pollCloses ? zonedToUtc(p.pollCloses, "23:59", ctx.timezone) : undefined,
    });
    if (pollError) {
      // Without its poll the announcement would make no sense: take it back.
      await supabase.from("announcements").delete().eq("id", announcementId);
      return fail(pollError.code === "22023" ? "Revisa la encuesta: necesita dos opciones distintas y, si cierra, una fecha futura." : friendlyDbError(pollError));
    }
  }
  revalidatePath(`/club/${ctx.slug}`, "layout");
  // E-mail copies go out after the response, so posting stays instant.
  if (emailConfigured()) {
    after(() => emailAnnouncement({ announcementId, slug: ctx.slug, clubName: ctx.branding.displayName }));
  }
  after(() => pushAnnouncement({ announcementId, slug: ctx.slug, clubName: ctx.branding.displayName }));
  redirect(`/club/${ctx.slug}/avisos/${data}?enviado=1`);
}

const refSchema = z.object({ slug: z.string(), announcementId: z.uuid() });

export async function markAnnouncementRead(input: { slug: string; announcementId: string }): Promise<void> {
  const parsed = refSchema.safeParse(input);
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "comms" });
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.rpc("mark_announcement_read", { p_announcement: parsed.data.announcementId });
  revalidatePath(`/club/${ctx.slug}`, "layout");
}

export async function deleteAnnouncement(formData: FormData): Promise<void> {
  const parsed = refSchema.safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "comms" });
  if (!ctx) return;
  const supabase = await createClient();
  const { error } = await supabase.from("announcements").delete().eq("id", parsed.data.announcementId).eq("club_id", ctx.clubId);
  revalidatePath(`/club/${ctx.slug}`, "layout");
  if (!error) redirect(`/club/${ctx.slug}/avisos`);
}

export async function setAnnouncementPinned(formData: FormData): Promise<void> {
  const parsed = refSchema.extend({ pinned: z.enum(["true", "false"]) }).safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "comms", permission: "comms.send.all" });
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("announcements").update({ pinned: parsed.data.pinned === "true" }).eq("id", parsed.data.announcementId).eq("club_id", ctx.clubId);
  revalidatePath(`/club/${ctx.slug}`, "layout");
}

// ------------------------------------------------------------------ polls

const voteSchema = z.object({ slug: z.string(), announcementId: z.uuid(), options: z.array(z.uuid()).min(1).max(10) });

export async function votePoll(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = voteSchema.safeParse({ ...formToObject(formData), options: formData.getAll("options").filter((v) => typeof v === "string") });
  if (!parsed.success) return fail("Elige una opción.");
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "comms" });
  if (!ctx) return fail("No puedes votar en esta encuesta.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("vote_poll", { p_announcement: parsed.data.announcementId, p_options: parsed.data.options });
  if (error) {
    if (error.code === "22023") return fail(error.message.includes("closed") ? "La encuesta ya está cerrada." : "Elige una opción válida.");
    return fail(error.code === "42501" ? "No puedes votar en esta encuesta." : friendlyDbError(error));
  }
  revalidatePath(`/club/${ctx.slug}/avisos/${parsed.data.announcementId}`);
  return ok("Voto guardado. Puedes cambiarlo mientras siga abierta.");
}

export async function closePoll(formData: FormData): Promise<void> {
  const parsed = refSchema.safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "comms" });
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.rpc("close_poll", { p_announcement: parsed.data.announcementId });
  revalidatePath(`/club/${ctx.slug}/avisos/${parsed.data.announcementId}`);
}
