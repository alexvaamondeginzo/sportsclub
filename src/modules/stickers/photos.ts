import "server-only";
import { createAdminClient } from "@/core/db/admin";
import { PLAYER_PHOTOS_BUCKET } from "./catalog";

/**
 * Signed links (1 h) for player photos. Server-only, never a server
 * action: callers pass only paths the database already allowed
 * (sticker_album returns a photo only with the family's consent; the
 * player file only to staff).
 */
export async function signPhotos(paths: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => !!p))];
  if (!unique.length) return new Map();
  const { data } = await createAdminClient().storage.from(PLAYER_PHOTOS_BUCKET).createSignedUrls(unique, 3600);
  return new Map((data ?? []).flatMap((d) => (d.signedUrl && d.path ? [[d.path, d.signedUrl] as [string, string]] : [])));
}
