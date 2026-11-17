import "server-only";
import { cache } from "react";
import { clubAssetUrl, isClubLogoPath, LOGO_MAX_BYTES, LOGO_TYPES } from "@/core/branding/assets";
import { createAdminClient } from "@/core/db/admin";

export type PublicClub = {
  clubId: string;
  slug: string;
  displayName: string;
  legalName: string | null;
  logoUrl: string | null;
  /** Path in the club-assets bucket (for server-side reads). */
  logoPath: string | null;
  primaryColor: string;
  secondaryColor: string;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  website: string | null;
  whiteLabel: boolean;
};

const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * What anyone may see of a club, signed in or not: its brand and public
 * contact. Read with the server key because anonymous visitors have no
 * database access at all (and must not); the query is fixed to these
 * columns and to clubs that are trial or active. Nothing about members,
 * players or money ever goes through here.
 */
export function getPublicClub(by: { slug: string } | { id: string }, opts?: { anyStatus?: boolean }): Promise<PublicClub | null> {
  return "slug" in by ? load("slug", by.slug, !!opts?.anyStatus) : load("id", by.id, !!opts?.anyStatus);
}

// Primitive arguments, so React's per-request cache shares one query between layout, metadata and page.
const load = cache(async (field: "slug" | "id", value: string, anyStatus: boolean): Promise<PublicClub | null> => {
  if (field === "slug" ? !SLUG.test(value) : !UUID.test(value)) return null;
  const admin = createAdminClient();
  let q = admin
    .from("clubs")
    .select(
      "id, slug, status, club_branding(display_name, legal_name, logo_path, primary_color, secondary_color, contact_email, contact_phone, address, website, white_label)",
    )
    .eq(field, value);
  if (!anyStatus) q = q.in("status", ["trial", "active"]);
  const { data, error } = await q.maybeSingle();
  if (error || !data) return null;
  const b = Array.isArray(data.club_branding) ? data.club_branding[0] : data.club_branding;
  if (!b) return null;
  return {
    clubId: data.id,
    slug: data.slug,
    displayName: b.display_name,
    legalName: b.legal_name,
    logoUrl: clubAssetUrl(b.logo_path),
    logoPath: b.logo_path,
    primaryColor: b.primary_color,
    secondaryColor: b.secondary_color,
    contactEmail: b.contact_email,
    contactPhone: b.contact_phone,
    address: b.address,
    website: b.website,
    whiteLabel: b.white_label,
  };
});

export { slugFromPath } from "./paths";

/**
 * The club's logo as a data URI, for generated images. Read from the
 * public URL (never with the service key), and only for a path with the
 * exact logo shape, so a crafted path cannot reach other files.
 */
export async function logoDataUri(club: PublicClub): Promise<string | null> {
  if (!club.logoPath || !isClubLogoPath(club.clubId, club.logoPath)) return null;
  const url = clubAssetUrl(club.logoPath);
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (!LOGO_TYPES.includes(type as (typeof LOGO_TYPES)[number])) return null;
    const body = await res.arrayBuffer();
    if (body.byteLength > LOGO_MAX_BYTES) return null;
    return `data:${type};base64,${Buffer.from(body).toString("base64")}`;
  } catch {
    return null;
  }
}
