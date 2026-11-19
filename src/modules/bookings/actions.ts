"use server";

import { TOO_MANY, allowAction } from "@/core/security/rate-limit";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { formToObject, parseForm } from "@/lib/forms";
import { bookingSettingsSchema, bookSchema } from "./schemas";
import { zonedToUtc } from "./slots";

export async function bookCourt(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(bookSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { module: "bookings" });
  if (!ctx) return fail("No puedes reservar en este club.");
  if (!(await allowAction("book"))) return fail(TOO_MANY);
  const supabase = await createClient();
  const { error } = await supabase.rpc("book_court", {
    p_club: ctx.clubId,
    p_court: d.courtId,
    p_starts: zonedToUtc(d.day, d.time, ctx.timezone),
    p_minutes: d.minutes,
    p_kind: d.kind,
    p_title: d.title ?? "",
    p_note: d.note ?? "",
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}/reservas`);
  redirect(`/club/${ctx.slug}/reservas?dia=${d.day}&reservado=1`);
}

const refSchema = z.object({ slug: z.string(), bookingId: z.uuid(), day: z.string().optional() });

export async function cancelBooking(formData: FormData): Promise<void> {
  const parsed = refSchema.safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, { module: "bookings" });
  if (!ctx) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_booking", { p_booking: parsed.data.bookingId });
  revalidatePath(`/club/${ctx.slug}/reservas`);
  const day = parsed.data.day ? `dia=${parsed.data.day}&` : "";
  redirect(`/club/${ctx.slug}/reservas?${day}${error ? `error=${encodeURIComponent(friendlyDbError(error))}` : "anulado=1"}`);
}

export async function saveBookingSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(bookingSettingsSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { module: "bookings", permission: "bookings.manage" });
  if (!ctx) return fail("No tienes permiso para cambiar las normas de reserva.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("booking_settings")
    .update({
      open_time: d.openTime,
      close_time: d.closeTime,
      slot_minutes: d.slotMinutes,
      max_minutes: d.maxMinutes,
      days_ahead: d.daysAhead,
      max_active: d.maxActive,
      cancel_hours: d.cancelHours,
      members_can_book: d.membersCanBook,
    })
    .eq("club_id", ctx.clubId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/club/${ctx.slug}/reservas`);
  return ok("Normas guardadas.");
}
