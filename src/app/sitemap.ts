import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { createAdminClient } from "@/core/db/admin";
import { publicEnv } from "@/core/env";

/** Published club websites and their news, for search engines. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const admin = createAdminClient();
  const { data: sites } = await admin
    .from("club_sites")
    .select("updated_at, english, clubs!inner(id, slug, status)")
    .eq("published", true)
    .in("clubs.status", ["trial", "active"]);
  const entries: MetadataRoute.Sitemap = [];
  for (const s of sites ?? []) {
    const club = Array.isArray(s.clubs) ? s.clubs[0] : s.clubs;
    if (!club) continue;
    const home = `${base}/club/${club.slug}`;
    const alt = (url: string) => (s.english ? { languages: { es: url, en: `${url}?lang=en` } } : undefined);
    entries.push({ url: home, lastModified: s.updated_at, alternates: alt(home) });
    entries.push({ url: `${home}/escuela`, lastModified: s.updated_at, alternates: alt(`${home}/escuela`) });
    entries.push({ url: `${home}/noticias`, lastModified: s.updated_at, alternates: alt(`${home}/noticias`) });
    const { data: posts } = await admin
      .from("site_posts")
      .select("slug, updated_at")
      .eq("club_id", club.id)
      .not("published_at", "is", null)
      .lte("published_at", new Date().toISOString())
      .order("published_at", { ascending: false })
      .limit(200);
    for (const p of posts ?? []) entries.push({ url: `${home}/noticias/${p.slug}`, lastModified: p.updated_at });
  }
  return entries;
}
