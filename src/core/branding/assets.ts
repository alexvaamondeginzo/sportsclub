import { publicEnv } from "@/core/env";

/** Public Storage bucket for club logos (see migration 1600). */
export const CLUB_ASSETS_BUCKET = "club-assets";
export const LOGO_MAX_BYTES = 1024 * 1024;
export const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

/** Public URL of a file in the club assets bucket, or null. */
export function clubAssetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const clean = path.split("/").map(encodeURIComponent).join("/");
  return `${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${CLUB_ASSETS_BUCKET}/${clean}`;
}

/** A logo path is only valid inside the club's own folder, one level deep. */
export function isClubLogoPath(clubId: string, path: string): boolean {
  return new RegExp(`^${clubId}/logo-[0-9]{10,16}\\.(png|webp|jpg)$`).test(path);
}
