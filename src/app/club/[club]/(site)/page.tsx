import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { clubMetadata } from "@/modules/branding/metadata";
import { getPublicClub } from "@/modules/branding/public";
import { ClubMark, SiteFrame } from "@/modules/site/components/site-frame";
import {
  ContactSection,
  EventsSection,
  HeroSection,
  NewsSection,
  SchoolSection,
  SponsorsSection,
  StatsSection,
} from "@/modules/site/components/sections";
import { dict } from "@/modules/site/i18n";
import { loadSite, type SiteContext } from "@/modules/site/load";
import { getPublishedPosts, getSchoolGroups, getSiteSettings, getSiteStats, getSponsors, getUpcomingEvents } from "@/modules/site/public";

export async function generateMetadata(props: PageProps<"/club/[club]">): Promise<Metadata> {
  const { club } = await props.params;
  const brand = await getPublicClub({ slug: club });
  if (!brand) return { title: "Club no encontrado" };
  const site = await getSiteSettings(brand.clubId);
  const base = clubMetadata(brand, { index: !!site?.published });
  const description = site?.heroSubtitle ?? site?.tagline ?? base.description;
  return {
    ...base,
    title: { absolute: brand.displayName },
    description,
    openGraph: { ...base.openGraph, description: description ?? undefined },
    alternates: site?.english ? { canonical: `/club/${brand.slug}`, languages: { es: `/club/${brand.slug}`, en: `/club/${brand.slug}?lang=en` } } : { canonical: `/club/${brand.slug}` },
  };
}

export default function PublicClubPage(props: PageProps<"/club/[club]">) {
  return (
    <Suspense fallback={<Skeleton className="h-dvh w-full rounded-none" />}>
      <ClubHome params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

/**
 * The club's website. While the club has not published it, a simple page
 * with its brand, contact and the way into the app. Nothing about members,
 * players or money appears on either.
 */
async function ClubHome({ params, searchParams }: Pick<PageProps<"/club/[club]">, "params" | "searchParams">) {
  const { club } = await params;
  const ctx = await loadSite(club, (await searchParams).lang);
  if (!ctx.site?.published) return <ComingSoon ctx={ctx} />;
  await connection();
  const { brand, site, lang } = ctx;
  const [posts, groups, stats, events, sponsors] = await Promise.all([
    site.sections.includes("news") ? getPublishedPosts(brand.clubId, 3) : Promise.resolve([]),
    getSchoolGroups(brand.clubId),
    getSiteStats(brand.clubId),
    getUpcomingEvents(brand.clubId),
    site.sections.includes("sponsors") ? getSponsors(brand.clubId) : Promise.resolve([]),
  ]);
  const now = new Date().getTime();

  return (
    <SiteFrame brand={brand} site={site} lang={lang} current="home" path={`/club/${brand.slug}`} signedIn={ctx.signedIn}>
      <main>
        {site.sections.includes("hero") ? (
          <HeroSection brand={brand} site={site} lang={lang} event={events[0] ?? null} stats={stats} hasSchool={groups.length > 0} now={now} />
        ) : (
          <h1 className="sr-only">{brand.displayName}</h1>
        )}
        {site.sections.map((key) => {
          switch (key) {
            case "stats":
              return <StatsSection key={key} site={site} stats={stats} lang={lang} />;
            case "events":
              return <EventsSection key={key} events={events} lang={lang} />;
            case "news":
              return <NewsSection key={key} slug={brand.slug} posts={posts} lang={lang} />;
            case "school":
              return <SchoolSection key={key} slug={brand.slug} site={site} groups={groups} lang={lang} compact />;
            case "sponsors":
              return <SponsorsSection key={key} sponsors={sponsors} lang={lang} />;
            case "contact":
              return (
                <div key={key} className="pt-12">
                  <ContactSection brand={brand} site={site} lang={lang} />
                </div>
              );
            default:
              return null;
          }
        })}
      </main>
    </SiteFrame>
  );
}

function ComingSoon({ ctx }: { ctx: SiteContext }) {
  const { brand, lang } = ctx;
  const t = dict(lang);
  const appHref = `/c/${brand.slug}`;
  const enter = ctx.signedIn ? appHref : `/login?next=${encodeURIComponent(appHref)}`;
  return (
    <SiteFrame brand={brand} site={ctx.site} lang={lang} current="home" path={`/club/${brand.slug}`} signedIn={ctx.signedIn}>
      <main className="mx-auto max-w-[1240px] px-5 pt-8 md:px-8">
        <section className="site-hero relative isolate overflow-hidden rounded-[28px] px-6 pt-16 pb-14 md:px-14">
          <div className="flex items-center gap-4">
            <span className="rounded-2xl bg-white p-2">
              <ClubMark brand={brand} size={56} />
            </span>
          </div>
          <h1 className="mt-8 text-[clamp(3.2rem,9vw,7.5rem)] leading-[0.86] break-words">{brand.displayName}</h1>
          <p className="mt-5 max-w-2xl text-xl text-white/90">{t.comingSoon}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={enter} className="inline-flex min-h-12 items-center rounded-full bg-white px-6 font-semibold text-[#111]">
              {ctx.signedIn ? t.goToApp : t.enter}
            </Link>
          </div>
        </section>
        <section className="flex flex-wrap gap-6 py-10">
          <div className="site-card grid min-w-0 flex-[1_1_320px] content-start gap-3 p-8">
            <h2 className="text-[2rem] leading-none">{t.contact}</h2>
            {brand.address ? <p className="text-lg">{brand.address}</p> : null}
            {brand.contactEmail ? (
              <a href={`mailto:${brand.contactEmail}`} className="text-lg underline-offset-4 hover:underline">
                {brand.contactEmail}
              </a>
            ) : null}
            {brand.contactPhone ? <p className="text-lg">{brand.contactPhone}</p> : null}
            {!brand.address && !brand.contactEmail && !brand.contactPhone ? <p className="text-[#5c5c5c]">{t.noContact}</p> : null}
          </div>
          <div className="site-card grid min-w-0 flex-[1_1_320px] content-start gap-3 p-8">
            <p className="display text-[1.8rem] leading-none">{t.familyQuestion}</p>
            <p className="text-[#3d3d3d]">{t.familyHelp}</p>
          </div>
        </section>
      </main>
    </SiteFrame>
  );
}
