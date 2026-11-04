import "server-only";
import { notFound } from "next/navigation";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";

export async function requireBookings(slug: string) {
  const ctx = await requireTenant(slug);
  if (!ctx.modules.has("bookings")) notFound();
  return { ctx, manage: can(ctx, "bookings.manage") };
}

export async function getBookingSettings(clubId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("booking_settings").select("*").eq("club_id", clubId).maybeSingle();
  return (
    data ?? {
      club_id: clubId,
      open_time: "08:00:00",
      close_time: "23:00:00",
      slot_minutes: 60,
      max_minutes: 90,
      days_ahead: 7,
      max_active: 2,
      cancel_hours: 2,
      members_can_book: true,
      updated_at: "",
    }
  );
}

export async function getBookableCourts(clubId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courts")
    .select("id, name, venue_id, venues!inner(name, active)")
    .eq("club_id", clubId)
    .eq("active", true)
    .eq("venues.active", true)
    .order("name");
  return (data ?? [])
    .map((c) => {
      const v = Array.isArray(c.venues) ? c.venues[0] : c.venues;
      return { id: c.id, name: c.name, venue: v?.name ?? "" };
    })
    .sort((a, b) => a.venue.localeCompare(b.venue, "es") || a.name.localeCompare(b.name, "es", { numeric: true }));
}
