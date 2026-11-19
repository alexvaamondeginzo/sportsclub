import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { siteBrandVars } from "@/core/branding/theme";
import { initials } from "@/lib/text";
import type { PublicClub } from "@/modules/branding/public";
import { dict, withLang, type Lang } from "../i18n";
import type { SiteSettings } from "../public";
import { PoweredBy } from "@/components/brand/powered-by";
import { ClubHeader, type HeaderMember } from "./club-header";

type Current = "home" | "news" | "school" | "privacy";

/** The light frame around every page of a club's website: header, content and footer. */
export function SiteFrame({
  brand,
  site,
  lang,
  current,
  path,
  signedIn,
  member = null,
  overlay = false,
  children,
}: {
  brand: PublicClub;
  site: SiteSettings | null;
  lang: Lang;
  current: Current;
  /** This page's path without the language, for the language switch. */
  path: string;
  signedIn: boolean;
  /** The signed-in member's menu (their sections and, for staff, «Gestión»). */
  member?: HeaderMember | null;
  /** Header drawn over the page's hero photo, in white. */
  overlay?: boolean;
  children: ReactNode;
}) {
  const t = dict(lang);
  const base = `/club/${brand.slug}`;
  const appHref = `/club/${brand.slug}/mi-zona`;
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
    <div lang={lang} className={`site min-h-dvh ${member ? "max-md:pb-16" : ""}`} style={siteBrandVars({ primary: brand.primaryColor }) as CSSProperties}>
      <ClubHeader
        slug={brand.slug}
        clubName={brand.displayName}
        logoUrl={brand.logoUrl}
        tagline={site?.tagline}
        tone={overlay ? "overlay" : "light"}
        publicNav={nav.map((n) => ({ key: n.key, label: n.label, href: withLang(n.href, lang) }))}
        currentPublic={current}
        langSwitch={site?.english && !member ? { lang, path, label: t.language } : null}
        enterHref={enter}
        enterLabel={signedIn ? t.goToApp : t.enter}
        trial={published && site?.trialsEnabled ? { href: withLang(`${base}/escuela#prueba`, lang), label: t.freeTrial } : null}
        member={member}
        labels={{ zone: lang === "en" ? "My area" : "Mi zona", admin: lang === "en" ? "Management" : "Gestión", menu: t.menu }}
      />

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
            {!brand.whiteLabel ? <PoweredBy tone="dark" label={t.poweredBy} className="text-[#c4c4c4]" /> : null}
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
