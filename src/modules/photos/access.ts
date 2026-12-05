import "server-only";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/core/auth/session";
import { createAdminClient } from "@/core/db/admin";
import { createClient } from "@/core/db/server";
import { can, requireTenant, type TenantContext } from "@/core/tenant/context";
import { CLUB_PHOTOS_BUCKET } from "./paths";

export async function requirePhotos(slug: string) {
  const ctx = await requireTenant(slug);
  if (!ctx.modules.has("photos")) notFound();
  return { ctx, manage: can(ctx, "photos.manage"), board: can(ctx, "photos.manage") && can(ctx, "club.manage") };
}

/** Teams this person can make albums for: the board, every active group; a coach, the ones they coach. */
export async function albumGroups(ctx: TenantContext, board: boolean): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  if (board) {
    const { data } = await supabase.from("groups").select("id, name").eq("club_id", ctx.clubId).eq("active", true).order("name");
    return data ?? [];
  }
  const user = await getSessionUser();
  if (!user) return [];
  const { data: members } = await supabase.from("club_members").select("id").eq("club_id", ctx.clubId).eq("user_id", user.id).eq("status", "active");
  if (!members?.length) return [];
  const { data: rows } = await supabase.from("group_coaches").select("group_id").in("member_id", members.map((m) => m.id));
  const ids = [...new Set((rows ?? []).map((r) => r.group_id))];
  if (!ids.length) return [];
  const { data } = await supabase.from("groups").select("id, name").in("id", ids).eq("active", true).order("name");
  return data ?? [];
}

/**
 * Signed links (1 h) for album photos. Server-only, never a server action:
 * callers pass only paths the database already let this person see (RLS on
 * album_items hides other teams' and hidden photos).
 */
export async function signAlbumPhotos(paths: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (!unique.length) return new Map();
  const { data } = await createAdminClient().storage.from(CLUB_PHOTOS_BUCKET).createSignedUrls(unique, 3600);
  return new Map((data ?? []).flatMap((d) => (d.signedUrl && d.path ? [[d.path, d.signedUrl] as [string, string]] : [])));
}
