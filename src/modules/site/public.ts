import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { clubAssetUrl } from "@/core/branding/assets";
import { createAdminClient } from "@/core/db/admin";
import { clubTag, PUBLIC_CACHE } from "./cache";
import { SECTION_KEYS, type SectionKey } from "./sections";

/*
 * What the public website shows, read on the server with the service key
 * (visitors have no database access). Every query is fixed to public
 * columns: names of groups and timetables, counts, published news and
 * sponsors. Never players, families, members or money.
 */

export type SiteSettings = {
  published: boolean;
  tagline: string | null;
  heroTitle: string | null;
  heroSubtitle: string | null;
  about: string | null;
  aboutEn: string | null;
  foundedYear: number | null;
  sections: SectionKey[];
  instagram: string | null;
  facebook: string | null;
  youtube: string | null;
  tiktok: string | null;
  english: boolean;
  trialsEnabled: boolean;
  /** Cover photo for the top of the home page, if the club uploaded one. */
  heroUrl: string | null;
};

/**
 * A failed read throws instead of returning «nothing»: an error is never
 * kept in the cache, so a database hiccup cannot show «web not published»
 * or an empty school for minutes. The next visit simply tries again.
 */
function must<T extends { error: unknown }>(res: T): T {
  if (res.error) throw new Error("Public read failed");
  return res;
}

export const getSiteSettings = async (clubId: string): Promise<SiteSettings | null> => {
  "use cache";
  cacheLife(PUBLIC_CACHE);
  cacheTag(clubTag(clubId));
  const { data } = must(await createAdminClient().from("club_sites").select("*").eq("club_id", clubId).maybeSingle());
  if (!data) return null;
  return {
    published: data.published,
    tagline: data.tagline,
    heroTitle: data.hero_title,
    heroSubtitle: data.hero_subtitle,
    about: data.about,
    aboutEn: data.about_en,
    foundedYear: data.founded_year,
    sections: (data.sections ?? []).filter((s: string): s is SectionKey => (SECTION_KEYS as readonly string[]).includes(s)),
    instagram: data.instagram,
    facebook: data.facebook,
    youtube: data.youtube,
    tiktok: data.tiktok,
    english: data.english,
    heroUrl: clubAssetUrl(data.hero_path),
    trialsEnabled: data.trials_enabled,
  };
};

export type PostSummary = {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  excerpt: string | null;
  publishedAt: string;
  coverUrl: string | null;
};

export type Post = PostSummary & { body: string; bodyEn: string | null };

export const getPublishedPosts = async (clubId: string, limit: number): Promise<PostSummary[]> => {
  "use cache";
  cacheLife(PUBLIC_CACHE);
  cacheTag(clubTag(clubId));
  const { data } = must(await createAdminClient()
    .from("site_posts")
    .select("id, slug, title, title_en, excerpt, published_at, cover_path")
    .eq("club_id", clubId)
    .not("published_at", "is", null)
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(limit));
  return (data ?? []).map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    titleEn: p.title_en,
    excerpt: p.excerpt,
    publishedAt: p.published_at!,
    coverUrl: clubAssetUrl(p.cover_path),
  }));
};

export const getPost = async (clubId: string, slug: string): Promise<Post | null> => {
  "use cache";
  cacheLife(PUBLIC_CACHE);
  cacheTag(clubTag(clubId));
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 90) return null;
  const { data: p } = must(await createAdminClient()
    .from("site_posts")
    .select("id, slug, title, title_en, excerpt, body, body_en, published_at, cover_path")
    .eq("club_id", clubId)
    .eq("slug", slug)
    .not("published_at", "is", null)
    .lte("published_at", new Date().toISOString())
    .maybeSingle());
  if (!p) return null;
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    titleEn: p.title_en,
    excerpt: p.excerpt,
    body: p.body,
    bodyEn: p.body_en,
    publishedAt: p.published_at!,
    coverUrl: clubAssetUrl(p.cover_path),
  };
};

export type Sponsor = { id: string; name: string; url: string | null; logoUrl: string | null; tier: "main" | "gold" | "partner" };

export const getSponsors = async (clubId: string): Promise<Sponsor[]> => {
  "use cache";
  cacheLife(PUBLIC_CACHE);
  cacheTag(clubTag(clubId));
  const { data } = must(await createAdminClient()
    .from("sponsors")
    .select("id, name, url, logo_path, tier, sort")
    .eq("club_id", clubId)
    .eq("active", true)
    .order("sort")
    .order("name"));
  const rank = { main: 0, gold: 1, partner: 2 } as const;
  return (data ?? [])
    .map((s) => ({ id: s.id, name: s.name, url: s.url, logoUrl: clubAssetUrl(s.logo_path), tier: s.tier }))
    .sort((a, b) => rank[a.tier] - rank[b.tier]);
};

export type SchoolGroup = {
  id: string;
  name: string;
  category: string | null;
  capacity: number | null;
  enrolled: number;
  /** null = no limit set; 0 = full. */
  freePlaces: number | null;
  schedule: { weekday: number; start: string; end: string; venue: string | null }[];
};

export const getSchoolGroups = async (clubId: string): Promise<SchoolGroup[]> => {
  "use cache";
  cacheLife(PUBLIC_CACHE);
  cacheTag(clubTag(clubId));
  const admin = createAdminClient();
  const today = new Date().toISOString().slice(0, 10);
  const school = await Promise.all([
    admin
      .from("groups")
      .select("id, name, capacity, categories(name), training_schedules(weekday, start_time, end_time, active, valid_until, venues(name))")
      .eq("club_id", clubId)
      .eq("active", true)
      .eq("show_on_site", true)
      .order("name"),
    admin.from("group_players").select("group_id, players!inner(status)").eq("club_id", clubId).eq("players.status", "active"),
  ]);
  school.forEach(must);
  const [{ data: groups }, { data: members }] = school;
  const counts = new Map<string, number>();
  for (const m of members ?? []) counts.set(m.group_id, (counts.get(m.group_id) ?? 0) + 1);
  return (groups ?? []).map((g) => {
    const category = Array.isArray(g.categories) ? g.categories[0] : g.categories;
    const enrolled = counts.get(g.id) ?? 0;
    const schedule = (g.training_schedules ?? [])
      .filter((s) => s.active && (!s.valid_until || s.valid_until >= today))
      .map((s) => {
        const venue = Array.isArray(s.venues) ? s.venues[0] : s.venues;
        return { weekday: s.weekday, start: s.start_time.slice(0, 5), end: s.end_time.slice(0, 5), venue: venue?.name ?? null };
      })
      .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
    return {
      id: g.id,
      name: g.name,
      category: category?.name ?? null,
      capacity: g.capacity,
      enrolled,
      freePlaces: g.capacity == null ? null : Math.max(0, g.capacity - enrolled),
      schedule,
    };
  });
};

export type SiteStats = { players: number; groups: number; coaches: number };

export const getSiteStats = async (clubId: string): Promise<SiteStats> => {
  "use cache";
  cacheLife(PUBLIC_CACHE);
  cacheTag(clubTag(clubId));
  const admin = createAdminClient();
  const counts = await Promise.all([
    admin.from("players").select("id", { count: "exact", head: true }).eq("club_id", clubId).eq("status", "active"),
    admin.from("groups").select("id", { count: "exact", head: true }).eq("club_id", clubId).eq("active", true),
    admin.from("club_members").select("user_id", { count: "exact", head: true }).eq("club_id", clubId).eq("status", "active").in("role", ["coach", "assistant"]),
  ]);
  counts.forEach(must);
  const [players, groups, coaches] = counts;
  return { players: players.count ?? 0, groups: groups.count ?? 0, coaches: coaches.count ?? 0 };
};

export type SiteEvent = { id: string; kind: "tournament"; title: string; startsOn: string; endsOn: string | null };

/** Upcoming public events: open or running tournaments for now (matches arrive with the leagues package). */
export const getUpcomingEvents = async (clubId: string): Promise<SiteEvent[]> => {
  "use cache";
  cacheLife(PUBLIC_CACHE);
  cacheTag(clubTag(clubId));
  const admin = createAdminClient();
  const today = new Date().toISOString().slice(0, 10);
  const { data: mod } = must(await admin.from("club_modules").select("enabled").eq("club_id", clubId).eq("module_key", "tournaments").maybeSingle());
  if (!mod?.enabled) return [];
  const { data } = must(await admin
    .from("tournaments")
    .select("id, name, starts_on, ends_on, status")
    .eq("club_id", clubId)
    .in("status", ["registration", "in_progress"])
    .gte("starts_on", today)
    .order("starts_on")
    .limit(3));
  return (data ?? []).map((t) => ({ id: t.id, kind: "tournament" as const, title: t.name, startsOn: t.starts_on!, endsOn: t.ends_on }));
};
