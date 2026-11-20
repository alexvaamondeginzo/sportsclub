"use server";

import { createClient } from "@/core/db/server";
import { can, getTenantContext } from "@/core/tenant/context";

export type SearchHit = { kind: "player" | "group"; label: string; detail: string; href: string };

/**
 * The quick search (Ctrl+K) for staff: players and groups by name. Runs
 * with the user's own session, so RLS returns only what they may see (a
 * coach, the players of their groups).
 */
export async function searchClub(slug: string, query: string): Promise<SearchHit[]> {
  // Letters, digits and spaces only: the text goes into a PostgREST filter.
  const q = query.normalize("NFC").replace(/[^\p{L}\p{N} ]+/gu, " ").trim().slice(0, 40);
  if (q.length < 2) return [];
  const ctx = await getTenantContext(slug);
  if (!ctx) return [];
  const supabase = await createClient();
  const base = `/club/${ctx.slug}`;
  const words = q.split(/\s+/).slice(0, 3);
  const hits: SearchHit[] = [];

  if (can(ctx, "players.read.all") || can(ctx, "players.read.assigned")) {
    let req = supabase.from("players").select("id, first_name, last_name, status").eq("club_id", ctx.clubId);
    for (const w of words) req = req.or(`first_name.ilike.*${w}*,last_name.ilike.*${w}*`);
    const { data } = await req.order("last_name").limit(6);
    for (const p of data ?? []) {
      hits.push({
        kind: "player",
        label: `${p.first_name} ${p.last_name}`.trim(),
        detail: p.status === "active" ? "Jugador" : "Jugador · de baja",
        href: `${base}/gestion/jugadores/${p.id}`,
      });
    }
  }

  if (can(ctx, "players.read.all") || can(ctx, "groups.manage") || can(ctx, "groups.roster.assigned")) {
    const { data } = await supabase.from("groups").select("id, name").eq("club_id", ctx.clubId).eq("active", true).ilike("name", `%${q}%`).limit(4);
    for (const g of data ?? []) hits.push({ kind: "group", label: g.name, detail: "Grupo", href: `${base}/gestion/grupos/${g.id}` });
  }
  return hits;
}
