import "server-only";
import { createClient } from "@/core/db/server";
import { requireClubPermission } from "@/core/tenant/context";

/** For «Web del club» pages: needs site.manage (404 otherwise) and returns header data. */
export async function requireSite(slug: string) {
  const ctx = await requireClubPermission(slug, "site.manage");
  const supabase = await createClient();
  const [{ data: site }, { count }] = await Promise.all([
    supabase.from("club_sites").select("*").eq("club_id", ctx.clubId).maybeSingle(),
    supabase.from("trial_requests").select("id", { count: "exact", head: true }).eq("club_id", ctx.clubId).eq("status", "new"),
  ]);
  return { ctx, supabase, site, newRequests: count ?? 0 };
}
