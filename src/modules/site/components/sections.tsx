import Link from "next/link";
import type { PublicClub } from "@/modules/branding/public";
import { dict, withLang, type Lang } from "../i18n";
import type { PostSummary, SchoolGroup, SiteEvent, SiteSettings, SiteStats, Sponsor } from "../public";
import { paragraphs } from "../sections";
import { splitSpan } from "../time";
import { Countdown } from "./countdown";

const wrap = "mx-auto max-w-[1240px] px-5 md:px-8";

export function formatDay(iso: string, lang: Lang, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) {
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "es-ES", { timeZone: "Europe/Madrid", ...opts }).format(new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso));
}

function Crest({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 44 52" className={className}>
      <path d="M22 2 L41 9 V26 C41 38 32 46 22 50 C12 46 3 38 3 26 V9 Z" fill="currentColor" />
    </svg>
  );
}

export function HeroSection({
  brand,
  site,
  lang,
  event,
  stats,
  hasSchool,
  now,
}: {
  brand: PublicClub;
  site: SiteSettings;
  lang: Lang;
  event: SiteEvent | null;
  stats: SiteStats;
  hasSchool: boolean;
  now: number;
}) {
  const t = dict(lang);
  const base = `/club/${brand.slug}`;
  const eventStart = event ? `${event.startsOn}T00:00:00+01:00` : null;
  return (
    <section aria-labelledby="hero-title" className={`${wrap} pt-8 pb-6`}>
      <div className="site-hero relative isolate overflow-hidden rounded-[28px]">
        <svg aria-hidden viewBox="0 0 1200 520" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 -z-10 size-full opacity-[0.13]">
          <g fill="none" stroke="#fff" strokeWidth="2">
            <rect x="40" y="40" width="1120" height="440" rx="6" />
            <line x1="600" y1="40" x2="600" y2="480" />
            <circle cx="600" cy="260" r="80" />
            <rect x="40" y="150" width="140" height="220" />
            <rect x="1020" y="150" width="140" height="220" />
          </g>
        </svg>
        <Crest className="absolute -top-16 -right-20 -z-10 h-[560px] text-white opacity-10" />
        <div className="flex flex-wrap items-end gap-10 px-6 pt-14 pb-12 md:px-14 md:pt-16 md:pb-14">
          <div className="min-w-0 flex-[1_1_480px]">
            {site.tagline ? (
              <span className="site-glass inline-block rounded-full px-3.5 py-1.5 text-[0.8rem] font-semibold tracking-[0.1em] uppercase">{site.tagline}</span>
            ) : null}
            <h1 id="hero-title" className="mt-5 text-[clamp(3rem,7vw,6.4rem)] leading-[0.86] break-words">
              {site.heroTitle || brand.displayName}
            </h1>
            {site.heroSubtitle ? <p className="mt-5 max-w-2xl text-lg text-white/90 md:text-xl">{site.heroSubtitle}</p> : null}
            <div className="mt-8 flex flex-wrap gap-3">
              {hasSchool && site.trialsEnabled ? (
                <Link href={withLang(`${base}/escuela#prueba`, lang)} className="inline-flex min-h-12 items-center rounded-full bg-white px-6 font-semibold text-[#111] hover:bg-white/90">
                  {t.requestTrial}
                </Link>
              ) : null}
              <Link href={withLang(`${base}/noticias`, lang)} className="inline-flex min-h-12 items-center rounded-full border border-white/45 px-6 font-semibold hover:bg-white/10">
                {t.newsTitle}
              </Link>
            </div>
          </div>
          {event && eventStart ? (
            <div className="grid flex-[0_1_400px] gap-4">
              <div>
                <p className="text-sm font-semibold tracking-[0.12em] text-white/80 uppercase">{t.nextEvent}</p>
                <p className="display mt-1 text-3xl">{event.title}</p>
                <p className="text-white/85 first-letter:uppercase">{formatDay(event.startsOn, lang)}</p>
              </div>
              <Countdown to={eventStart} labels={[t.countdownDays, t.countdownHours, t.countdownMinutes]} initial={splitSpan(new Date(eventStart).getTime() - now)} />
            </div>
          ) : stats.players > 0 ? (
            <div className="grid flex-[0_1_340px] grid-cols-2 gap-3">
              <div className="site-glass rounded-[18px] p-5">
                <div className="display text-5xl leading-none">{stats.players}</div>
                <div className="mt-2 text-sm text-white/85">{t.statPlayers}</div>
              </div>
              <div className="site-glass rounded-[18px] p-5">
                <div className="display text-5xl leading-none">{stats.groups}</div>
                <div className="mt-2 text-sm text-white/85">{t.statGroups}</div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function StatsSection({ site, stats, lang }: { site: SiteSettings; stats: SiteStats; lang: Lang }) {
  const t = dict(lang);
  const items = [
    stats.players > 0 ? { value: String(stats.players), label: t.statPlayers } : null,
    stats.groups > 0 ? { value: String(stats.groups), label: t.statGroups } : null,
    stats.coaches > 0 ? { value: String(stats.coaches), label: t.statCoaches } : null,
    site.foundedYear ? { value: String(site.foundedYear), label: t.statFounded } : null,
  ].filter((i): i is { value: string; label: string } => i !== null);
  if (items.length === 0) return null;
  return (
    <section aria-label={t.stats} className={`${wrap} pb-10`}>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        {items.map((i) => (
          <li key={i.label} className="site-card grid gap-1 px-6 py-5">
            <span className="display text-[2.9rem] leading-none">{i.value}</span>
            <span className="text-[#5c5c5c]">{i.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function EventsSection({ events, lang }: { events: SiteEvent[]; lang: Lang }) {
  const t = dict(lang);
  if (events.length === 0) return null;
  return (
    <section aria-labelledby="t-events" className={`${wrap} pb-12`}>
      <p className="site-eyebrow mb-1.5">{t.upcoming}</p>
      <h2 id="t-events" className="mb-5 text-[2.6rem] leading-none">
        {lang === "en" ? "Events" : "Eventos"}
      </h2>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-4">
        {events.map((e) => (
          <li key={e.id} className="site-card flex items-center gap-5 p-5">
            <span className="grid h-[72px] w-16 shrink-0 place-content-center rounded-2xl text-center" style={{ background: "color-mix(in srgb, var(--site-brand) 12%, #fff)", color: "var(--site-brand)" }}>
              <span className="display text-3xl leading-none">{formatDay(e.startsOn, lang, { day: "numeric" })}</span>
              <span className="text-xs font-bold uppercase">{formatDay(e.startsOn, lang, { month: "short" })}</span>
            </span>
            <span className="grid min-w-0 gap-0.5">
              <span className="text-sm font-semibold tracking-[0.08em] text-[#5c5c5c] uppercase">{t.eventTournament}</span>
              <span className="display truncate text-2xl">{e.title}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NewsSection({ slug, posts, lang, heading = "h2" }: { slug: string; posts: PostSummary[]; lang: Lang; heading?: "h1" | "h2" }) {
  const t = dict(lang);
  const H = heading;
  const [first, ...rest] = posts;
  return (
    <section aria-labelledby="t-news" className={`${wrap} pb-14`}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="site-eyebrow mb-1.5">{t.latestNews}</p>
          <H id="t-news" className="text-[clamp(2.6rem,5vw,3.4rem)] leading-[0.9]">
            {t.newsTitle}
          </H>
        </div>
        {heading === "h2" && posts.length > 0 ? (
          <Link href={withLang(`/club/${slug}/noticias`, lang)} className="font-semibold underline-offset-4 hover:underline">
            {t.allNews}
          </Link>
        ) : null}
      </div>
      {!first ? (
        <p className="site-card p-6 text-[#5c5c5c]">{t.noNews}</p>
      ) : (
        <div className="flex flex-wrap gap-6">
          <PostCard slug={slug} post={first} lang={lang} big />
          {rest.length > 0 ? (
            <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
              {rest.map((p) => (
                <PostCard key={p.id} slug={slug} post={p} lang={lang} />
              ))}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

function PostCard({ slug, post, lang, big }: { slug: string; post: PostSummary; lang: Lang; big?: boolean }) {
  const title = (lang === "en" && post.titleEn) || post.title;
  const href = withLang(`/club/${slug}/noticias/${post.slug}`, lang);
  return (
    <article className={`site-card group relative flex min-w-0 flex-col overflow-hidden ${big ? "flex-[2_1_520px]" : "flex-1"}`}>
      {big ? (
        post.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.coverUrl} alt="" className="h-[300px] w-full object-cover" />
        ) : (
          <div aria-hidden className="site-hero relative h-[220px] overflow-hidden">
            <Crest className="absolute -top-10 -right-8 h-72 text-white opacity-10" />
          </div>
        )
      ) : null}
      <div className={`grid gap-2.5 ${big ? "p-7" : "p-6"}`}>
        <span className="site-eyebrow">{formatDay(post.publishedAt, lang, { day: "numeric", month: "long", year: "numeric" })}</span>
        <h3 className={`${big ? "text-[2.1rem]" : "text-[1.6rem]"} leading-[1.02]`}>
          <Link href={href} className="after:absolute after:inset-0 hover:underline">
            {title}
          </Link>
        </h3>
        {post.excerpt && (big || lang === "es") ? <p className="text-[#3d3d3d]">{post.excerpt}</p> : null}
      </div>
    </article>
  );
}

export function PlacesBadge({ group, lang }: { group: SchoolGroup; lang: Lang }) {
  const t = dict(lang);
  if (group.freePlaces === null) return <span className="self-start rounded-full bg-[#e3f4ec] px-3 py-1.5 text-[0.8rem] font-bold text-[#0a5c3b]">{t.openPlaces}</span>;
  if (group.freePlaces === 0) return <span className="self-start rounded-full bg-[#fdf1dc] px-3 py-1.5 text-[0.8rem] font-bold text-[#7a4a00]">{t.full}</span>;
  return <span className="self-start rounded-full bg-[#e3f4ec] px-3 py-1.5 text-[0.8rem] font-bold text-[#0a5c3b]">{t.freePlaces(group.freePlaces)}</span>;
}

export function scheduleText(group: SchoolGroup, lang: Lang): string {
  const t = dict(lang);
  return group.schedule.map((s) => `${t.weekdays[s.weekday]} ${s.start}–${s.end}${s.venue ? ` · ${s.venue}` : ""}`).join(" · ");
}

export function SchoolSection({ slug, site, groups, lang, compact }: { slug: string; site: SiteSettings; groups: SchoolGroup[]; lang: Lang; compact?: boolean }) {
  const t = dict(lang);
  return (
    <section aria-labelledby="t-school" className="border-y border-[#e3e3df] bg-white">
      <div className={`${wrap} flex flex-wrap gap-12 py-16`}>
        <div className="min-w-0 flex-[1_1_320px]">
          <p className="site-eyebrow mb-2">{t.schoolEyebrow}</p>
          <h2 id="t-school" className="text-[clamp(2.8rem,6vw,4rem)] leading-[0.88]">
            {t.schoolTitle}
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-[#3d3d3d]">{t.schoolText}</p>
          {site.trialsEnabled && compact ? (
            <Link
              href={withLang(`/club/${slug}/escuela#prueba`, lang)}
              className="mt-7 inline-flex min-h-12 items-center rounded-full bg-[var(--site-brand)] px-6 font-semibold text-white shadow-[0_12px_24px_-12px_var(--site-brand)] hover:brightness-110"
            >
              {t.requestTrial}
            </Link>
          ) : null}
        </div>
        <div className="grid min-w-0 flex-[2_1_520px] grid-cols-[repeat(auto-fit,minmax(240px,1fr))] content-start gap-4">
          {groups.length === 0 ? <p className="text-[#5c5c5c]">{t.noGroups}</p> : null}
          {groups.map((g) => (
            <div key={g.id} className="grid content-start gap-2 rounded-[18px] border border-[#ececea] bg-[#f8f8f6] p-5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="display text-[1.7rem] leading-none">{g.name}</span>
                {g.category ? <span className="text-sm text-[#5c5c5c]">{g.category}</span> : null}
              </div>
              {g.schedule.length > 0 ? <span className="text-[0.95rem] text-[#3d3d3d]">{scheduleText(g, lang)}</span> : null}
              <PlacesBadge group={g} lang={lang} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SponsorsSection({ sponsors, lang }: { sponsors: Sponsor[]; lang: Lang }) {
  const t = dict(lang);
  if (sponsors.length === 0) return null;
  return (
    <section aria-labelledby="t-sponsors" className={`${wrap} py-14`}>
      <div className="site-card p-7">
        <h2 id="t-sponsors" className="site-eyebrow mb-5 text-center">
          {t.sponsors}
        </h2>
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3">
          {sponsors.map((s) => {
            const inner = s.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.logoUrl} alt={s.name} className="max-h-14 max-w-[80%] object-contain" />
            ) : (
              <span className="display text-xl text-[#3d3d3d]">{s.name}</span>
            );
            return (
              <li key={s.id}>
                {s.url ? (
                  <a href={s.url} rel="noopener noreferrer sponsored" target="_blank" className="flex min-h-20 items-center justify-center rounded-2xl bg-[#f8f8f6] p-3 text-center hover:bg-[#efefec]">
                    {inner}
                  </a>
                ) : (
                  <span className="flex min-h-20 items-center justify-center rounded-2xl bg-[#f8f8f6] p-3 text-center">{inner}</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function ContactSection({ brand, site, lang }: { brand: PublicClub; site: SiteSettings; lang: Lang }) {
  const t = dict(lang);
  const about = (lang === "en" && site.aboutEn) || site.about;
  const mapHref = brand.address ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(brand.address)}` : null;
  if (!about && !brand.address && !brand.contactEmail && !brand.contactPhone) return null;
  return (
    <section aria-labelledby="t-about" className={`${wrap} flex flex-wrap gap-6 pb-8`}>
      {about ? (
        <div className="site-card min-w-0 flex-[2_1_520px] p-8">
          <p className="site-eyebrow mb-1.5">{brand.displayName}</p>
          <h2 id="t-about" className="mb-4 text-[2.6rem] leading-none">
            {t.about}
          </h2>
          <div className="grid gap-4 text-lg leading-relaxed text-[#3d3d3d]">
            {paragraphs(about).map((lines, i) => (
              <p key={i}>
                {lines.map((l, j) => (
                  <span key={j}>
                    {j > 0 ? <br /> : null}
                    {l}
                  </span>
                ))}
              </p>
            ))}
          </div>
        </div>
      ) : null}
      <div className="site-card grid min-w-0 flex-[1_1_300px] content-start gap-3 p-8">
        <p className="site-eyebrow">{t.contact}</p>
        <h2 id={about ? undefined : "t-about"} className="text-[2rem] leading-none">
          {t.findUs}
        </h2>
        {brand.address ? (
          <a href={mapHref!} rel="noopener noreferrer" target="_blank" className="text-lg underline-offset-4 hover:underline">
            {brand.address}
          </a>
        ) : null}
        {brand.contactEmail ? (
          <a href={`mailto:${brand.contactEmail}`} className="text-lg underline-offset-4 hover:underline">
            {brand.contactEmail}
          </a>
        ) : null}
        {brand.contactPhone ? (
          <a href={`tel:${brand.contactPhone.replace(/[^\d+]/g, "")}`} className="text-lg underline-offset-4 hover:underline">
            {brand.contactPhone}
          </a>
        ) : null}
        {!brand.address && !brand.contactEmail && !brand.contactPhone ? <p className="text-[#5c5c5c]">{t.noContact}</p> : null}
      </div>
    </section>
  );
}
