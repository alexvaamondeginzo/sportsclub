import "server-only";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/core/auth/session";
import { getPublicClub, type PublicClub } from "@/modules/branding/public";
import { langFrom, type Lang } from "./i18n";
import { getSiteSettings, type SiteSettings } from "./public";

export type SiteContext = { brand: PublicClub; site: SiteSettings | null; lang: Lang; signedIn: boolean };

/** Club, site settings, language and session for a public page; 404 when the club is not public. */
export async function loadSite(slug: string, langParam: string | string[] | undefined, opts: { requirePublished?: boolean } = {}): Promise<SiteContext> {
  const brand = await getPublicClub({ slug });
  if (!brand) notFound();
  const [site, user] = await Promise.all([getSiteSettings(brand.clubId), getSessionUser()]);
  if (opts.requirePublished && !site?.published) notFound();
  return { brand, site, lang: langFrom(langParam, !!site?.english), signedIn: !!user };
}
