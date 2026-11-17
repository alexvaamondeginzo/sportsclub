import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { siteBrandVars } from "@/core/branding/theme";
import { initials } from "@/lib/text";
import type { PublicClub } from "@/modules/branding/public";
import { dict, withLang, type Lang } from "../i18n";
import type { SiteSettings } from "../public";

type Current = "home" | "news" | "school" | "privacy";

/** The light frame around every page of a club's website: header, content and footer. */
export function SiteFrame({
  brand,
  site,
  lang,
  current,
  path,
  signedIn,
  children,
}: {
  brand: PublicClub;
  site: SiteSettings | null;
  lang: Lang;
  current: Current;
  /** This page's path without the language, for the language switch. */
  path: string;
  signedIn: boolean;
  children: ReactNode;
}) {
  const t = dict(lang);
  const base = `/club/${brand.slug}`;
  const appHref = `/c/${brand.slug}`;
  const enter = signedIn ? appHref : `/login?next=${encodeURIComponent(appHref)}`;
  const published = !!site?.published;
  const nav: { key: Current; href: string; label: string }[] = published
    ? [
        { key: "home", href: base, label: t.about },
        { key: "news", href: `${base}/noticias`, label: t.news },
        { key: "school", href: `${base}/escuela`, label: t.school },
      ]
    : [];

  return (
    <div lang={lang} className="site min-h-dvh" style={siteBrandVars({ primary: brand.primaryColor }) as CSSProperties}>
      <header className="border-b border-[#e3e3df] bg-white">
        <div className="mx-auto flex min-h-20 max-w-[1240px] flex-wrap items-center gap-x-8 gap-y-3 px-5 py-3 md:px-8">
          <Link href={withLang(base, lang)} className="flex min-w-0 items-center gap-3">
            <ClubMark brand={brand} />
            <span className="grid min-w-0">
              <span className="display truncate text-[1.6rem] leading-none">{brand.displayName}</span>
              {site?.tagline ? <span className="truncate text-sm text-[#5c5c5c]">{site.tagline}</span> : null}
            </span>
          </Link>
          {nav.length > 0 ? (
            <nav aria-label={t.menu} className="display flex flex-1 gap-x-6 text-[1.05rem] tracking-[0.06em] max-md:order-last max-md:basis-full max-md:justify-around max-md:border-t max-md:border-[#eeeeea] max-md:pt-2 md:justify-center">
              {nav.map((n) => (
                <Link
                  key={n.key}
                  href={withLang(n.href, lang)}
                  aria-current={current === n.key ? "page" : undefined}
                  className={`border-b-2 py-1 ${current === n.key ? "border-[var(--site-brand)]" : "border-transparent text-[#5c5c5c] hover:text-[#111]"}`}
                >
                  {n.label}
                </Link>
              ))}
            </nav>
          ) : (
            <span className="flex-1" />
          )}
          <div className="flex items-center gap-2 max-md:ml-auto">
            {site?.english ? <LangSwitch lang={lang} path={path} label={t.language} /> : null}
            <Link href={enter} className="inline-flex min-h-11 items-center rounded-full border border-[#cfcfca] px-4 text-[0.95rem] font-semibold hover:bg-[#f4f4f2]">
              {signedIn ? t.goToApp : t.enter}
            </Link>
            {published && site?.trialsEnabled ? (
              <Link
                href={withLang(`${base}/escuela#prueba`, lang)}
                className="inline-flex min-h-11 items-center rounded-full bg-[#111] px-5 text-[0.95rem] font-semibold text-white hover:bg-[#2a2a2a] max-sm:hidden"
              >
                {t.freeTrial}
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      {children}

      <footer className="mt-8 bg-[#111] text-white">
        <div className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-8 px-5 py-12 md:px-8">
          <div className="grid content-start gap-2">
            <span className="display text-3xl">{brand.displayName}</span>
            {brand.address ? <span className="text-[#c4c4c4]">{brand.address}</span> : null}
            {brand.contactEmail ? (
              <a href={`mailto:${brand.contactEmail}`} className="underline-offset-4 hover:underline">
                {brand.contactEmail}
              </a>
            ) : null}
            {brand.contactPhone ? (
              <a href={`tel:${brand.contactPhone.replace(/[^\d+]/g, "")}`} className="text-[#c4c4c4] hover:text-white">
                {brand.contactPhone}
              </a>
            ) : null}
            <SocialLinks site={site} label={t.followUs} />
          </div>
          <nav aria-label="Textos legales" className="flex flex-wrap items-end gap-x-5 gap-y-2 text-sm">
            {published ? (
              <Link href={withLang(`${base}/privacidad`, lang)} className="hover:underline">
                {t.legalPrivacy}
              </Link>
            ) : (
              <Link href="/legal/privacidad" className="hover:underline">
                {t.legalPrivacy}
              </Link>
            )}
            <Link href="/legal/terminos" className="hover:underline">
              {t.legalTerms}
            </Link>
            <Link href="/legal/aviso-legal" className="hover:underline">
              {t.legalNotice}
            </Link>
            {!brand.whiteLabel ? <span className="text-[#c4c4c4]">{lang === "en" ? t.poweredBy : "Con SportsClub"}</span> : null}
          </nav>
        </div>
      </footer>
    </div>
  );
}

export function ClubMark({ brand, size = 48 }: { brand: PublicClub; size?: number }) {
  if (brand.logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={brand.logoUrl} alt="" style={{ maxHeight: size, maxWidth: size * 2 }} className="object-contain" />;
  }
  return (
    <span
      aria-hidden
      className="display flex shrink-0 items-center justify-center rounded-[14px] text-xl text-white"
      style={{ width: size, height: size, background: "var(--site-brand)" }}
    >
      {initials(brand.displayName)}
    </span>
  );
}

function LangSwitch({ lang, path, label }: { lang: Lang; path: string; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-full bg-[#f4f4f2] p-1 text-sm font-semibold">
      {(["es", "en"] as const).map((l) => (
        <Link
          key={l}
          href={withLang(path, l)}
          hrefLang={l}
          lang={l}
          aria-current={lang === l ? "true" : undefined}
          className={`flex min-h-9 min-w-10 items-center justify-center rounded-full px-2 uppercase ${lang === l ? "bg-[#111] text-white" : "text-[#5c5c5c] hover:text-[#111]"}`}
        >
          {l}
        </Link>
      ))}
    </div>
  );
}

function SocialLinks({ site, label }: { site: SiteSettings | null; label: string }) {
  if (!site) return null;
  const links = [
    site.instagram ? { name: "Instagram", href: `https://www.instagram.com/${site.instagram}/` } : null,
    site.facebook ? { name: "Facebook", href: site.facebook } : null,
    site.youtube ? { name: "YouTube", href: site.youtube } : null,
    site.tiktok ? { name: "TikTok", href: `https://www.tiktok.com/@${site.tiktok}` } : null,
  ].filter((l): l is { name: string; href: string } => l !== null);
  if (links.length === 0) return null;
  return (
    <ul aria-label={label} className="mt-3 flex flex-wrap gap-2">
      {links.map((l) => (
        <li key={l.name}>
          <a href={l.href} rel="noopener noreferrer" target="_blank" className="inline-flex min-h-10 items-center rounded-full border border-white/30 px-4 text-sm hover:bg-white/10">
            {l.name}
          </a>
        </li>
      ))}
    </ul>
  );
}
