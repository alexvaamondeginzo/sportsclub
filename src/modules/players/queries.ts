import "server-only";
import { createClient } from "@/core/db/server";

export type Catalogs = {
  categories: { id: string; name: string; min_age: number | null; max_age: number | null; active: boolean; sort: number }[];
  levels: { id: string; name: string; active: boolean; sort: number }[];
  groups: { id: string; name: string; active: boolean; category_id: string | null }[];
};

export type Places = {
  venues: { id: string; name: string; address: string | null; active: boolean }[];
  courts: { id: string; venue_id: string; name: string; active: boolean }[];
};

/** Venues and courts of the club. */
export async function getPlaces(clubId: string): Promise<Places> {
  const supabase = await createClient();
  const [v, c] = await Promise.all([
    supabase.from("venues").select("id, name, address, active").eq("club_id", clubId).order("name"),
    supabase.from("courts").select("id, venue_id, name, active").eq("club_id", clubId).order("name"),
  ]);
  return { venues: v.data ?? [], courts: c.data ?? [] };
}

/** "Polideportivo · Pista 1" options for selects (active courts only, plus the current one). */
export function courtOptions(places: Places, keep?: string | null) {
  const venue = new Map(places.venues.map((v) => [v.id, v.name]));
  return places.courts
    .filter((c) => c.active || c.id === keep)
    .map((c) => ({ value: c.id, label: `${venue.get(c.venue_id) ?? "Sede"} · ${c.name}` }));
}

/** Categories, levels and groups of the club, for forms and filters. */
export async function getCatalogs(clubId: string): Promise<Catalogs> {
  const supabase = await createClient();
  const [cats, levels, groups] = await Promise.all([
    supabase.from("categories").select("id, name, min_age, max_age, active, sort").eq("club_id", clubId).order("sort").order("name"),
    supabase.from("levels").select("id, name, active, sort").eq("club_id", clubId).order("sort").order("name"),
    supabase.from("groups").select("id, name, active, category_id").eq("club_id", clubId).order("name"),
  ]);
  return { categories: cats.data ?? [], levels: levels.data ?? [], groups: groups.data ?? [] };
}
