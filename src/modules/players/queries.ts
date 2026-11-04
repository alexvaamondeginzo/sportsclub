import "server-only";
import { createClient } from "@/core/db/server";

export type Catalogs = {
  categories: { id: string; name: string; min_age: number | null; max_age: number | null; active: boolean; sort: number }[];
  levels: { id: string; name: string; active: boolean; sort: number }[];
  groups: { id: string; name: string; active: boolean; category_id: string | null }[];
};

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
