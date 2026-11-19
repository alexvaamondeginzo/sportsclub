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
  BrandArt,
  HeroSection,
  HighlightsSection,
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
    getPublishedPosts(brand.clubId, 3),
    getSchoolGroups(brand.clubId),
    getSiteStats(brand.clubId),
    getUpcomingEvents(brand.clubId),
    site.sections.includes("sponsors") ? getSponsors(brand.clubId) : Promise.resolve([]),
  ]);
  const now = new Date().getTime();

  return (
    <SiteFrame brand={brand} site={site} lang={lang} current="home" path={`/club/${brand.slug}`} signedIn={ctx.signedIn} member={ctx.member} overlay={site.sections.includes("hero")}>
      <main>
        {site.sections.includes("hero") ? (
          <>
            <HeroSection brand={brand} site={site} lang={lang} event={events[0] ?? null} hasSchool={groups.length > 0} now={now} />
            <HighlightsSection slug={brand.slug} site={site} lang={lang} groups={site.sections.includes("school") ? groups : []} post={posts[0] ?? null} />
          </>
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
                <div key={key} className="pt-20">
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
  const appHref = `/club/${brand.slug}/mi-zona`;
  const enter = ctx.signedIn ? appHref : `/login?next=${encodeURIComponent(appHref)}`;
  return (
    <SiteFrame brand={brand} site={ctx.site} lang={lang} current="home" path={`/club/${brand.slug}`} signedIn={ctx.signedIn} member={ctx.member} overlay>
      <main>
        <section className="site-stage relative isolate flex min-h-[min(80svh,760px)] items-end overflow-hidden">
          {ctx.site?.heroUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ctx.site.heroUrl} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
          ) : (
            <BrandArt className="-z-20" />
          )}
          <div aria-hidden className="site-shade absolute inset-0 -z-10" />
          <div className="site-rise mx-auto w-full max-w-[1240px] px-5 pt-60 pb-28 md:px-8 md:pt-44">
            <span className="inline-flex rounded-2xl bg-white p-2.5 shadow-lg">
              <ClubMark brand={brand} size={64} />
            </span>
            <h1 className="mt-8 text-[clamp(3.4rem,9.5vw,8.5rem)] leading-[0.84] break-words uppercase">{brand.displayName}</h1>
            <p className="mt-6 max-w-xl text-xl text-white/85">{t.comingSoon}</p>
            <Link href={enter} className="mt-9 inline-flex min-h-14 items-center rounded-full bg-white px-7 font-semibold text-[#111] transition hover:bg-white/90">
              {ctx.signedIn ? t.goToApp : t.enter}
            </Link>
          </div>
        </section>
        <section className="relative z-10 mx-auto -mt-14 grid max-w-[1240px] grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))] gap-4 px-5 pb-16 md:px-8">
          <div className="site-card grid content-start gap-3 p-8">
            <p className="site-eyebrow">{t.contact}</p>
            <h2 className="text-[2rem] leading-none uppercase">{t.findUs}</h2>
            {brand.address ? <p className="text-lg">{brand.address}</p> : null}
            {brand.contactEmail ? (
              <a href={`mailto:${brand.contactEmail}`} className="text-lg underline-offset-4 hover:underline">
                {brand.contactEmail}
              </a>
            ) : null}
            {brand.contactPhone ? <p className="text-lg">{brand.contactPhone}</p> : null}
            {!brand.address && !brand.contactEmail && !brand.contactPhone ? <p className="text-[#5c5c5c]">{t.noContact}</p> : null}
          </div>
          <div className="site-card grid content-start gap-3 p-8">
            <p className="site-eyebrow">{t.members}</p>
            <h2 className="text-[2rem] leading-none uppercase">{t.familyQuestion}</h2>
            <p className="text-lg text-[#3d3d3d]">{t.familyHelp}</p>
          </div>
        </section>
      </main>
    </SiteFrame>
  );
}
