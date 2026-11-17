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

/** Background for clubs without a photo: light from the brand colour, fine lines, the crest shape and grain. */
export function BrandArt({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`site-art site-grain absolute inset-0 overflow-hidden ${className}`}>
      <Crest className="absolute top-[8%] right-[-6%] h-[120%] text-white opacity-[0.06]" />
    </div>
  );
}

/** Big title with its last word as an outline ("FÚTBOL PARA CRECER" + outlined "JUNTOS"). */
function SplitTitle({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  if (words.length < 2) return <>{text}</>;
  const last = words.pop();
  return (
    <>
      {words.join(" ")} <span className="site-outline">{last}</span>
    </>
  );
}

export function HeroSection({
  brand,
  site,
  lang,
  event,
  hasSchool,
  now,
}: {
  brand: PublicClub;
  site: SiteSettings;
  lang: Lang;
  event: SiteEvent | null;
  hasSchool: boolean;
  now: number;
}) {
  const t = dict(lang);
  const base = `/club/${brand.slug}`;
  const eventStart = event ? `${event.startsOn}T00:00:00+01:00` : null;
  return (
    <section aria-labelledby="hero-title" className="site-stage relative isolate flex min-h-[min(94svh,920px)] items-end overflow-hidden">
      {site.heroUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={site.heroUrl} alt="" fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover" />
      ) : (
        <BrandArt className="-z-20" />
      )}
      <div aria-hidden className="site-shade absolute inset-0 -z-10" />
      <div className={`${wrap} flex w-full flex-wrap items-end gap-x-12 gap-y-10 pt-60 pb-28 md:pt-44 md:pb-36`}>
        <div className="site-rise min-w-0 flex-[1_1_560px]">
          {site.tagline ? (
            <p className="flex items-center gap-3 text-[0.82rem] font-semibold tracking-[0.22em] text-white/90 uppercase">
              <span aria-hidden className="h-[3px] w-10 rounded-full bg-[var(--site-brand-light)]" />
              {site.tagline}
            </p>
          ) : null}
          <h1 id="hero-title" className="mt-6 text-[clamp(3.4rem,9.5vw,9rem)] leading-[0.84] break-words uppercase">
            <SplitTitle text={site.heroTitle || brand.displayName} />
          </h1>
          {site.heroSubtitle ? <p className="mt-7 max-w-[34rem] text-lg leading-relaxed text-white/85 md:text-xl">{site.heroSubtitle}</p> : null}
          <div className="mt-9 flex flex-wrap gap-3">
            {hasSchool && site.trialsEnabled ? (
              <Link
                href={withLang(`${base}/escuela#prueba`, lang)}
                className="group inline-flex min-h-14 items-center gap-3 rounded-full bg-[var(--site-brand)] pr-3 pl-7 font-semibold text-white shadow-[0_18px_40px_-18px_var(--site-brand)] transition hover:brightness-110"
              >
                {t.requestTrial}
                <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-white/20 transition-transform group-hover:translate-x-1">
                  →
                </span>
              </Link>
            ) : null}
            <Link
              href={withLang(`${base}/noticias`, lang)}
              className="inline-flex min-h-14 items-center rounded-full border border-white/40 bg-white/5 px-7 font-semibold backdrop-blur-sm transition hover:bg-white/15"
            >
              {t.newsTitle}
            </Link>
          </div>
        </div>
        {event && eventStart ? (
          <div className="site-rise grid w-full max-w-[380px] gap-4 rounded-[24px] border border-white/15 bg-black/35 p-6 backdrop-blur-md [animation-delay:150ms]">
            <div>
              <p className="text-[0.78rem] font-semibold tracking-[0.2em] text-white/75 uppercase">{t.nextEvent}</p>
              <p className="display mt-1.5 text-[2rem] leading-none">{event.title}</p>
              <p className="mt-1 text-white/80 first-letter:uppercase">{formatDay(event.startsOn, lang)}</p>
            </div>
            <Countdown to={eventStart} labels={[t.countdownDays, t.countdownHours, t.countdownMinutes]} initial={splitSpan(new Date(eventStart).getTime() - now)} />
          </div>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Three cards that overlap the bottom of the hero: free places in the
 * academy, the latest news and the free trial. Missing pieces are left out.
 */
export function HighlightsSection({
  slug,
  site,
  lang,
  groups,
  post,
}: {
  slug: string;
  site: SiteSettings;
  lang: Lang;
  groups: SchoolGroup[];
  post: PostSummary | null;
}) {
  const t = dict(lang);
  const limited = groups.filter((g) => g.freePlaces !== null);
  const free = limited.reduce((n, g) => n + (g.freePlaces ?? 0), 0);
  const cards = [
    groups.length > 0 ? "school" : null,
    post ? "news" : null,
    site.trialsEnabled && groups.length > 0 ? "trial" : null,
  ].filter(Boolean);
  if (cards.length === 0) return null;
  const title = post ? (lang === "en" && post.titleEn) || post.title : "";
  return (
    <section aria-label={t.discover} className={`${wrap} relative z-10 -mt-16 md:-mt-20`}>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-4">
        {groups.length > 0 ? (
          <li className="site-card site-lift relative grid content-between gap-6 p-7">
            <div>
              <p className="site-eyebrow">{t.school}</p>
              {limited.length > 0 ? (
                <p className="mt-3 flex items-baseline gap-3">
                  <span className="display text-[4.2rem] leading-[0.8]" style={{ color: "var(--site-brand)" }}>
                    {free}
                  </span>
                  <span className="text-lg leading-tight text-[#3d3d3d]">{t.freeTotal(free)}</span>
                </p>
              ) : (
                <p className="display mt-3 text-[2.2rem] leading-none">{t.openPlaces}</p>
              )}
            </div>
            <Link href={withLang(`/club/${slug}/escuela`, lang)} className="font-semibold after:absolute after:inset-0 hover:underline">
              {t.seeGroups} →
            </Link>
          </li>
        ) : null}
        {post ? (
          <li className="site-card site-lift group relative flex gap-5 overflow-hidden p-4">
            <div className="relative aspect-square w-[40%] shrink-0 self-center overflow-hidden rounded-[14px]">
              {post.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={post.coverUrl} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105" />
              ) : (
                <BrandArt />
              )}
            </div>
            <div className="grid min-w-0 content-between gap-3 py-2 pr-2">
              <div className="grid gap-2">
                <p className="site-eyebrow">{t.latestNews}</p>
                <p className="display text-[1.55rem] leading-[1.02]">{title}</p>
              </div>
              <Link href={withLang(`/club/${slug}/noticias/${post.slug}`, lang)} className="text-sm font-semibold after:absolute after:inset-0 hover:underline">
                {t.readNews} →
              </Link>
            </div>
          </li>
        ) : null}
        {site.trialsEnabled && groups.length > 0 ? (
          <li className="site-lift relative grid content-between gap-6 overflow-hidden rounded-[1.25rem] p-7 text-white shadow-[0_20px_44px_-22px_var(--site-brand)]" style={{ background: "linear-gradient(150deg, var(--site-brand), var(--site-brand-deep))" }}>
            <Crest className="absolute -right-8 -bottom-12 h-56 text-white opacity-10" />
            <div>
              <p className="text-[0.875rem] font-semibold tracking-[0.18em] text-white/80 uppercase">{t.freeTrial}</p>
              <p className="display mt-3 text-[2.2rem] leading-[0.95]">{t.formTitle}</p>
              <p className="mt-3 text-white/85">{t.trialCardText}</p>
            </div>
            <Link href={withLang(`/club/${slug}/escuela#prueba`, lang)} className="relative inline-flex min-h-12 w-fit items-center rounded-full bg-white px-6 font-semibold text-[#111] hover:bg-white/90">
              {t.requestTrial}
            </Link>
          </li>
        ) : null}
      </ul>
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
    <section aria-label={t.stats} className={`${wrap} pt-20 pb-6`}>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-y-8">
        {items.map((i) => (
          <li key={i.label} className="grid gap-2 border-l-2 pl-6" style={{ borderColor: "var(--site-brand)" }}>
            <span className="display text-[clamp(3.4rem,6vw,5rem)] leading-[0.85]">{i.value}</span>
            <span className="text-[#5c5c5c] uppercase tracking-[0.12em] text-sm font-semibold">{i.label}</span>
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
    <section aria-labelledby="t-events" className={`${wrap} pt-20`}>
      <SectionHead eyebrow={t.upcoming} title={lang === "en" ? "Events" : "Eventos"} id="t-events" />
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))] gap-4">
        {events.map((e) => (
          <li key={e.id} className="site-card site-lift flex items-center gap-6 p-5">
            <span className="grid h-24 w-20 shrink-0 place-content-center rounded-2xl text-center text-white" style={{ background: "linear-gradient(160deg, var(--site-brand), var(--site-brand-deep))" }}>
              <span className="display text-[2.6rem] leading-none">{formatDay(e.startsOn, lang, { day: "numeric" })}</span>
              <span className="text-xs font-bold tracking-[0.12em] uppercase">{formatDay(e.startsOn, lang, { month: "short" })}</span>
            </span>
            <span className="grid min-w-0 gap-1">
              <span className="text-sm font-semibold tracking-[0.12em] text-[#5c5c5c] uppercase">{t.eventTournament}</span>
              <span className="display truncate text-[1.8rem] leading-none uppercase">{e.title}</span>
              <span className="text-[#5c5c5c] first-letter:uppercase">{formatDay(e.startsOn, lang)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SectionHead({ eyebrow, title, id, heading = "h2", action, dark }: { eyebrow: string; title: string; id: string; heading?: "h1" | "h2"; action?: React.ReactNode; dark?: boolean }) {
  const H = heading;
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className={`site-eyebrow mb-3 flex items-center gap-3 ${dark ? "text-white/70" : ""}`}>
          <span aria-hidden className="h-[3px] w-8 rounded-full" style={{ background: dark ? "var(--site-brand-light)" : "var(--site-brand)" }} />
          {eyebrow}
        </p>
        <H id={id} className="text-[clamp(2.8rem,6vw,4.6rem)] leading-[0.86] uppercase">
          {title}
        </H>
      </div>
      {action}
    </div>
  );
}

export function NewsSection({ slug, posts, lang, heading = "h2" }: { slug: string; posts: PostSummary[]; lang: Lang; heading?: "h1" | "h2" }) {
  const t = dict(lang);
  return (
    <section aria-labelledby="t-news" className={`${wrap} py-20`}>
      <SectionHead
        eyebrow={t.latestNews}
        title={t.newsTitle}
        id="t-news"
        heading={heading}
        action={
          heading === "h2" && posts.length > 0 ? (
            <Link href={withLang(`/club/${slug}/noticias`, lang)} className="inline-flex min-h-12 items-center rounded-full border border-[#d6d6d1] px-6 font-semibold hover:bg-white">
              {t.allNews} →
            </Link>
          ) : null
        }
      />
      {posts.length === 0 ? (
        <p className="site-card p-6 text-[#5c5c5c]">{t.noNews}</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-6">
          {posts.map((p) => (
            <li key={p.id}>
              <PostCard slug={slug} post={p} lang={lang} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PostCard({ slug, post, lang }: { slug: string; post: PostSummary; lang: Lang }) {
  const title = (lang === "en" && post.titleEn) || post.title;
  const href = withLang(`/club/${slug}/noticias/${post.slug}`, lang);
  return (
    <article className="site-card site-lift group relative flex h-full min-w-0 flex-col overflow-hidden">
      <div className="relative aspect-[16/10] overflow-hidden">
        {post.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.coverUrl} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105" />
        ) : (
          <BrandArt />
        )}
        <span className="absolute top-4 left-4 rounded-full bg-white/95 px-3 py-1.5 text-[0.75rem] font-bold tracking-[0.08em] text-[#111] uppercase">
          {formatDay(post.publishedAt, lang, { day: "numeric", month: "short" })}
        </span>
      </div>
      <div className="grid flex-1 content-start gap-3 p-7">
        <h3 className="text-[1.75rem] leading-[1] uppercase">
          <Link href={href} className="after:absolute after:inset-0">
            {title}
          </Link>
        </h3>
        {post.excerpt && (lang === "es" || !post.titleEn) ? <p className="text-[#4a4a4a]">{post.excerpt}</p> : null}
        <span aria-hidden className="mt-auto pt-2 text-sm font-semibold" style={{ color: "var(--site-brand)" }}>
          {dict(lang).readNews} →
        </span>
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
    <section aria-labelledby="t-school" className="site-stage relative isolate overflow-hidden">
      <BrandArt className="-z-10 opacity-60" />
      <div className={`${wrap} flex flex-wrap gap-14 py-24`}>
        <div className="min-w-0 flex-[1_1_340px]">
          <SectionHead eyebrow={t.schoolEyebrow} title={t.schoolTitle} id="t-school" dark />
          <p className="-mt-4 max-w-md text-lg leading-relaxed text-white/80">{t.schoolText}</p>
          {site.trialsEnabled && compact ? (
            <Link
              href={withLang(`/club/${slug}/escuela#prueba`, lang)}
              className="mt-9 inline-flex min-h-14 items-center rounded-full bg-white px-7 font-semibold text-[#111] transition hover:bg-white/90"
            >
              {t.requestTrial}
            </Link>
          ) : null}
        </div>
        <ul className="grid min-w-0 flex-[2_1_560px] grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] content-start gap-4">
          {groups.length === 0 ? <li className="text-white/75">{t.noGroups}</li> : null}
          {groups.map((g) => (
            <li key={g.id} className="grid content-start gap-4 rounded-[20px] border border-white/12 bg-white/[0.06] p-6 backdrop-blur-sm">
              <div className="flex items-baseline justify-between gap-2">
                <span className="display text-[1.9rem] leading-none uppercase">{g.name}</span>
                {g.category ? <span className="text-sm text-white/70">{g.category}</span> : null}
              </div>
              {g.schedule.length > 0 ? (
                <ul className="grid gap-1 text-[0.95rem] text-white/80">
                  {g.schedule.map((sc, i) => (
                    <li key={i} className="flex justify-between gap-3">
                      <span className="font-semibold text-white">{t.weekdays[sc.weekday]}</span>
                      <span>
                        {sc.start}–{sc.end}
                        {sc.venue ? <span className="text-white/60"> · {sc.venue}</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <Occupancy group={g} lang={lang} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Places of a group on the dark band: a bar when the club set a capacity. */
function Occupancy({ group, lang }: { group: SchoolGroup; lang: Lang }) {
  const t = dict(lang);
  if (group.capacity === null) {
    return <span className="text-sm font-semibold text-[var(--site-brand-light)]">{t.openPlaces}</span>;
  }
  const pct = Math.min(100, Math.round((group.enrolled / group.capacity) * 100));
  const full = group.freePlaces === 0;
  return (
    <div className="grid gap-2">
      <div className="h-1.5 overflow-hidden rounded-full bg-white/15" role="img" aria-label={t.occupancy(group.enrolled, group.capacity)}>
        <div className="h-full rounded-full" style={{ width: `${Math.max(pct, 4)}%`, background: full ? "#f5b544" : "var(--site-brand-light)" }} />
      </div>
      <span className={`text-sm font-semibold ${full ? "text-[#f5b544]" : "text-white"}`}>{full ? t.full : t.freePlaces(group.freePlaces ?? 0)}</span>
    </div>
  );
}

export function SponsorsSection({ sponsors, lang }: { sponsors: Sponsor[]; lang: Lang }) {
  const t = dict(lang);
  if (sponsors.length === 0) return null;
  return (
    <section aria-labelledby="t-sponsors" className="border-b border-[#e6e6e1] bg-white">
      <div className={`${wrap} py-14`}>
        <h2 id="t-sponsors" className="site-eyebrow mb-8 text-center">
          {t.sponsors}
        </h2>
        <ul className="flex flex-wrap items-center justify-center gap-x-14 gap-y-8">
          {sponsors.map((s) => {
            const inner = s.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.logoUrl} alt={s.name} className="max-h-14 max-w-[180px] object-contain opacity-70 grayscale transition hover:opacity-100 hover:grayscale-0" />
            ) : (
              <span className={`display uppercase text-[#3d3d3d] transition hover:text-[#111] ${s.tier === "main" ? "text-[1.9rem]" : "text-[1.4rem]"}`}>{s.name}</span>
            );
            return (
              <li key={s.id}>
                {s.url ? (
                  <a href={s.url} rel="noopener noreferrer sponsored" target="_blank" className="block">
                    {inner}
                  </a>
                ) : (
                  inner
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
