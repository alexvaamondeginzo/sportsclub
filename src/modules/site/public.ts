import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { clubAssetUrl } from "@/core/branding/assets";
import { createAdminClient } from "@/core/db/admin";
import { clubTag, PUBLIC_CACHE } from "./cache";

/**
 * The club's cover photo for the top of «Inicio», if it uploaded one
 * (club_sites.hero_path). Read with the service key and cached per club;
 * a failed read throws so an error is never kept in the cache.
 */
export const getCoverPhoto = async (clubId: string): Promise<{ path: string | null; url: string | null }> => {
  "use cache";
  cacheLife(PUBLIC_CACHE);
  cacheTag(clubTag(clubId));
  const { data, error } = await createAdminClient().from("club_sites").select("hero_path").eq("club_id", clubId).maybeSingle();
  if (error) throw new Error("Cover photo read failed");
  return { path: data?.hero_path ?? null, url: clubAssetUrl(data?.hero_path) };
};
