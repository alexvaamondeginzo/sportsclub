"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  Globe,
  Home,
  Layers,
  LayoutGrid,
  LogOut,
  Megaphone,
  Menu,
  MoreHorizontal,
  Repeat,
  Settings,
  Trophy,
  UserCog,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { initials } from "@/lib/text";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";
import { signOut } from "@/modules/auth/actions";

const ICONS = {
  home: Home,
  users: Users,
  layers: Layers,
  "user-cog": UserCog,
  calendar: CalendarDays,
  wallet: Wallet,
  megaphone: Megaphone,
  settings: Settings,
  court: LayoutGrid,
  trophy: Trophy,
  globe: Globe,
} as const;

export type MemberNavItem = {
  id: string;
  label: string;
  href: string;
  icon: keyof typeof ICONS;
  /** "zone": the members' area; "admin": «Gestión», staff only. */
  area: "zone" | "admin";
  badge?: number;
};

export type HeaderMember = {
  userLabel: string;
  roleLabel: string;
  multipleClubs: boolean;
  items: MemberNavItem[];
  /** Shortcuts for the quick search (Ctrl+K); staff only. */
  actions?: { label: string; href: string; keywords?: string }[];
  canSearch?: boolean;
};

export type PublicNavItem = { key: string; label: string; href: string };

/**
 * "light": white bar (public pages and, from phase U3, the members' area);
 * "overlay": white text over the home page photo; "dark": black bar.
 */
export type HeaderTone = "light" | "overlay" | "dark";

type Props = {
  slug: string;
  clubName: string;
  logoUrl: string | null;
  tagline?: string | null;
  tone: HeaderTone;
  publicNav: PublicNavItem[];
  currentPublic?: string;
  /** ES/EN switch, on public pages of clubs with English turned on. */
  langSwitch?: { lang: "es" | "en"; path: string; label: string } | null;
  enterHref: string;
  enterLabel: string;
  trial?: { href: string; label: string } | null;
  member: HeaderMember | null;
  labels?: { zone: string; admin: string; menu: string };
};

const badgeLabel = (n: number) => (n > 99 ? "99+" : String(n));
const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** The club's crest, or its initials on the brand colour. */
export function HeaderCrest({ clubName, logoUrl, size = 44 }: { clubName: string; logoUrl: string | null; size?: number }) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt="" width={size} height={size} className="shrink-0 object-contain" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden
      className="display flex shrink-0 items-center justify-center rounded-xl text-white"
      style={{ width: size, height: size, fontSize: size * 0.42, background: "var(--site-brand, var(--brand-fill, #111))" }}
    >
      {initials(clubName)}
    </span>
  );
}

/**
 * The one header of a club's website. Everyone sees the public sections;
 * members also get «Mi zona» and staff «Gestión», with a row of tabs for
 * the area they are in. On phones the menu opens from the side and
 * members get a bottom bar with their main sections.
 */
export function ClubHeader(props: Props) {
  const { slug, clubName, logoUrl, tagline, tone, publicNav, currentPublic, langSwitch, enterHref, enterLabel, trial, member } = props;
  const labels = props.labels ?? { zone: "Mi zona", admin: "Gestión", menu: "Menú" };
  const pathname = usePathname();
  const zone = member?.items.filter((i) => i.area === "zone") ?? [];
  const admin = member?.items.filter((i) => i.area === "admin") ?? [];
  const inAdmin = admin.some((i) => isActive(pathname, i.href));
  const inZone = !inAdmin && zone.some((i) => isActive(pathname, i.href));
  const tabs = inAdmin ? admin : inZone ? zone : [];
  const zoneHome = zone[0]?.href ?? `/club/${slug}/mi-zona`;
  const adminHome = admin[0]?.href;

  const dark = tone !== "light";
  const bar = tone === "overlay" ? "absolute inset-x-0 top-0 z-30 text-white" : tone === "dark" ? "bg-black text-white" : "border-b border-[#e3e3df] bg-white text-[#111]";
  const muted = dark ? "text-white/75 hover:text-white" : "text-[#5c5c5c] hover:text-[#111]";
  const activeLine = dark ? "border-white" : "border-[var(--site-brand,#111)]";

  const topLink = (href: string, label: string, active: boolean) => (
    <Link
      key={href}
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn("border-b-2 py-1 whitespace-nowrap", active ? activeLine : cn("border-transparent", muted))}
    >
      {label}
    </Link>
  );

  return (
    <>
      <header className={cn(bar, "print:hidden")}>
        <div className="mx-auto flex min-h-20 max-w-[1240px] items-center gap-x-8 px-5 py-3 md:px-8">
          <Link href={`/club/${slug}`} className="flex min-w-0 items-center gap-3">
            <span className={dark && logoUrl ? "rounded-xl bg-white p-1.5" : undefined}>
              <HeaderCrest clubName={clubName} logoUrl={logoUrl} />
            </span>
            <span className="grid min-w-0">
              <span className="display truncate text-[1.6rem] leading-none uppercase">{clubName}</span>
              {tagline ? <span className={cn("truncate text-sm max-sm:hidden", dark ? "text-white/75" : "text-[#5c5c5c]")}>{tagline}</span> : null}
            </span>
          </Link>

          <nav aria-label={labels.menu} className="display hidden flex-1 items-center justify-center gap-x-7 text-[1.05rem] tracking-[0.08em] uppercase lg:flex">
            {publicNav.map((n) => topLink(n.href, n.label, !inZone && !inAdmin && currentPublic === n.key))}
            {member && zone.length > 0 ? topLink(zoneHome, labels.zone, inZone) : null}
            {member && adminHome ? topLink(adminHome, labels.admin, inAdmin) : null}
          </nav>
          <span className="flex-1 lg:hidden" />

          <div className="flex items-center gap-2">
            {langSwitch ? <LangSwitch {...langSwitch} dark={dark} /> : null}
            {member && admin.length > 0 ? <CommandPalette slug={slug} member={member} dark={dark} /> : null}
            {member ? (
              <AccountMenu member={member} dark={dark} />
            ) : (
              <Link
                href={enterHref}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-4 text-[0.95rem] font-semibold max-sm:hidden",
                  dark ? "border-white/35 hover:bg-white/10" : "border-[#cfcfca] hover:bg-[#f4f4f2]",
                )}
              >
                {enterLabel}
              </Link>
            )}
            {!member && trial ? (
              <Link
                href={trial.href}
                className="inline-flex min-h-11 items-center rounded-full bg-[var(--site-brand,#111)] px-5 text-[0.95rem] font-semibold text-white hover:brightness-110 max-md:hidden"
              >
                {trial.label}
              </Link>
            ) : null}
            <MobileMenu {...props} labels={labels} zone={zone} admin={admin} dark={dark} pathname={pathname} />
          </div>
        </div>

        {tabs.length > 0 ? (
          <div className={cn("border-t", dark ? "border-white/12" : "border-[#ececE8]")}>
            <nav
              aria-label={inAdmin ? labels.admin : labels.zone}
              className="mx-auto flex max-w-[1240px] gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none] md:px-6"
            >
              {tabs.map((i) => {
                const active = i.href === zoneHome ? pathname === i.href : isActive(pathname, i.href);
                return (
                  <Link
                    key={i.id}
                    href={i.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[0.95rem] font-semibold whitespace-nowrap",
                      active ? (dark ? "bg-white text-black" : "bg-[#111] text-white") : muted,
                    )}
                  >
                    {i.label}
                    {i.badge ? (
                      <span className="rounded-full bg-[var(--site-brand,#111)] px-2 text-xs leading-5 text-white">
                        {badgeLabel(i.badge)}
                        <span className="sr-only"> sin leer</span>
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>
        ) : null}
      </header>
      {member && zone.length > 0 ? <BottomBar zone={zone} zoneHome={zoneHome} pathname={pathname} /> : null}
      {!member && trial ? <TrialBar href={trial.href} label={trial.label} /> : null}
    </>
  );
}

/**
 * Phones, visitors: «Prueba gratis» always at hand at the bottom of the
 * screen while reading the website. It steps aside while the request form
 * itself is on screen.
 */
function TrialBar({ href, label }: { href: string; label: string }) {
  const [formVisible, setFormVisible] = useState(false);
  useEffect(() => {
    const form = document.getElementById("prueba");
    if (!form) return;
    const io = new IntersectionObserver(([e]) => setFormVisible(e.isIntersecting), { rootMargin: "0px 0px -20% 0px" });
    io.observe(form);
    return () => io.disconnect();
  }, []);
  return (
    <>
      <div aria-hidden className="h-20 md:hidden" />
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur transition-transform duration-300 md:hidden",
          formVisible && "translate-y-full",
        )}
      >
        <Link
          href={href}
          tabIndex={formVisible ? -1 : undefined}
          aria-hidden={formVisible || undefined}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--site-brand,#111)] px-6 text-base font-semibold text-white"
        >
          {label}
          <span aria-hidden>→</span>
        </Link>
      </div>
    </>
  );
}

function LangSwitch({ lang, path, label, dark }: { lang: "es" | "en"; path: string; label: string; dark: boolean }) {
  return (
    <div role="group" aria-label={label} className={cn("flex rounded-full p-1 text-sm font-semibold", dark ? "bg-white/12 backdrop-blur-sm" : "bg-[#f4f4f2]")}>
      {(["es", "en"] as const).map((l) => (
        <Link
          key={l}
          href={l === "es" ? path : `${path}?lang=en`}
          aria-current={lang === l ? "true" : undefined}
          lang={l}
          className={cn(
            "flex min-h-9 min-w-10 items-center justify-center rounded-full px-2 uppercase",
            lang === l ? (dark ? "bg-white text-[#111]" : "bg-[#111] text-white") : dark ? "text-white/80 hover:text-white" : "text-[#5c5c5c] hover:text-[#111]",
          )}
        >
          {l}
        </Link>
      ))}
    </div>
  );
}

function AccountMenu({ member, dark }: { member: HeaderMember; dark: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex min-h-11 items-center gap-2 rounded-full border px-2 pr-3 text-[0.95rem] font-semibold max-lg:hidden",
          dark ? "border-white/35 hover:bg-white/10" : "border-[#cfcfca] hover:bg-[#f4f4f2]",
        )}
      >
        <span aria-hidden className={cn("flex size-8 items-center justify-center rounded-full text-xs", dark ? "bg-white text-black" : "bg-[#111] text-white")}>
          {initials(member.userLabel || "?")}
        </span>
        <span className="sr-only">Mi cuenta ({member.userLabel})</span>
        <ChevronDown aria-hidden className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="grid gap-0.5">
          <span className="truncate">{member.userLabel}</span>
          <span className="truncate text-xs font-normal text-muted-foreground">{member.roleLabel}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account">
            <UserRound aria-hidden /> Mi cuenta
          </Link>
        </DropdownMenuItem>
        {member.multipleClubs ? (
          <DropdownMenuItem asChild>
            <Link href="/clubs">
              <Repeat aria-hidden /> Cambiar de club
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <form action={signOut}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full">
              <LogOut aria-hidden /> Cerrar sesión
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileMenu({
  slug,
  clubName,
  publicNav,
  enterHref,
  enterLabel,
  trial,
  member,
  labels,
  zone,
  admin,
  dark,
  pathname,
}: Props & { labels: { zone: string; admin: string; menu: string }; zone: MemberNavItem[]; admin: MemberNavItem[]; dark: boolean; pathname: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const group = (title: string, items: { key: string; label: string; href: string; badge?: number }[]) =>
    items.length > 0 ? (
      <section className="grid gap-1">
        <h2 className="mb-1 text-xs font-semibold tracking-[0.18em] text-[#5c5c5c] uppercase">{title}</h2>
        {items.map((i) => (
          <Link
            key={i.key}
            href={i.href}
            onClick={close}
            aria-current={isActive(pathname, i.href) ? "page" : undefined}
            className="display flex items-center gap-3 py-1 text-[1.9rem] leading-tight uppercase aria-[current=page]:text-[var(--site-brand,#111)]"
          >
            {i.label}
            {i.badge ? <span className="rounded-full bg-[var(--site-brand,#111)] px-2 font-sans text-xs leading-5 text-white">{badgeLabel(i.badge)}</span> : null}
          </Link>
        ))}
      </section>
    ) : null;
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className={cn("flex size-11 items-center justify-center rounded-full border lg:hidden", dark ? "border-white/35" : "border-[#cfcfca]")}
        aria-label={labels.menu}
      >
        <Menu aria-hidden className="size-5" />
      </SheetTrigger>
      <SheetContent side="right" showCloseButton={false} className="site w-full max-w-sm overflow-y-auto border-0 bg-white p-6 text-[#111]">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <SheetTitle className="display truncate text-3xl text-[#111] uppercase">{clubName}</SheetTitle>
            <SheetDescription className="mt-1 truncate text-[#5c5c5c]">{member ? `${member.userLabel} · ${member.roleLabel}` : labels.menu}</SheetDescription>
          </div>
          <SheetClose className="flex size-11 shrink-0 items-center justify-center rounded-full border border-[#cfcfca]" aria-label="Cerrar menú">
            <X aria-hidden className="size-5" />
          </SheetClose>
        </div>
        <div className="mt-8 grid gap-8">
          {group(
            clubName,
            publicNav.map((n) => ({ key: n.key, label: n.label, href: n.href })),
          )}
          {group(
            labels.zone,
            zone.map((i) => ({ key: i.id, label: i.label, href: i.href, badge: i.badge })),
          )}
          {group(
            labels.admin,
            admin.map((i) => ({ key: i.id, label: i.label, href: i.href })),
          )}
        </div>
        <div className="mt-10 grid gap-3 border-t border-[#e3e3df] pt-6">
          {member ? (
            <>
              <Link href="/account" onClick={close} className="text-lg font-semibold">
                Mi cuenta
              </Link>
              {member.multipleClubs ? (
                <Link href="/clubs" onClick={close} className="text-lg font-semibold">
                  Cambiar de club
                </Link>
              ) : null}
              <form action={signOut}>
                <button type="submit" className="text-lg font-semibold text-[#5c5c5c]">
                  Cerrar sesión
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href={enterHref} onClick={close} className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#cfcfca] font-semibold">
                {enterLabel}
              </Link>
              {trial ? (
                <Link href={trial.href} onClick={close} className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--site-brand,#111)] font-semibold text-white">
                  {trial.label}
                </Link>
              ) : null}
            </>
          )}
        </div>
        <span className="sr-only">{slug}</span>
      </SheetContent>
    </Sheet>
  );
}

/** Phones: the members' main sections at the bottom of the screen, the rest under «Más». */
function BottomBar({ zone, zoneHome, pathname }: { zone: MemberNavItem[]; zoneHome: string; pathname: string }) {
  const main = zone.slice(0, 4);
  const more = zone.length > 4;
  return (
    <nav
      aria-label="Accesos rápidos"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e3e3df] bg-white/95 pb-[env(safe-area-inset-bottom)] text-[#111] backdrop-blur md:hidden print:hidden"
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${main.length + (more ? 1 : 0)}, minmax(0, 1fr))` }}>
        {main.map((i) => {
          const Icon = ICONS[i.icon];
          const active = i.href === zoneHome ? pathname === i.href : isActive(pathname, i.href);
          return (
            <li key={i.id}>
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex min-h-16 flex-col items-center justify-center gap-1 text-[0.72rem] font-semibold", active ? "text-[var(--site-brand,#111)]" : "text-[#5c5c5c]")}
              >
                <Icon aria-hidden className="size-6" strokeWidth={1.5} />
                <span className="max-w-full truncate px-1">{i.label}</span>
                {i.badge ? (
                  <span className="absolute top-2 left-1/2 ml-2 rounded-full bg-[var(--site-brand,#111)] px-1.5 text-[0.65rem] leading-4 text-white">
                    {badgeLabel(i.badge)}
                    <span className="sr-only"> sin leer</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
        {more ? (
          <li>
            <MoreLink items={zone.slice(4)} pathname={pathname} />
          </li>
        ) : null}
      </ul>
    </nav>
  );
}

function MoreLink({ items, pathname }: { items: MemberNavItem[]; pathname: string }) {
  const [open, setOpen] = useState(false);
  const active = items.some((i) => isActive(pathname, i.href));
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className={cn("flex min-h-16 w-full flex-col items-center justify-center gap-1 text-[0.72rem] font-semibold", active ? "text-[var(--site-brand,#111)]" : "text-[#5c5c5c]")}
      >
        <MoreHorizontal aria-hidden className="size-6" strokeWidth={1.5} />
        Más
      </SheetTrigger>
      <SheetContent side="bottom" className="site rounded-t-3xl border-0 bg-white p-6 text-[#111]">
        <SheetTitle className="display text-2xl text-[#111] uppercase">Más</SheetTitle>
        <SheetDescription className="sr-only">Otras secciones de tu zona</SheetDescription>
        <ul className="mt-4 grid gap-1">
          {items.map((i) => {
            const Icon = ICONS[i.icon];
            return (
              <li key={i.id}>
                <Link href={i.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center gap-4 text-lg font-semibold">
                  <Icon aria-hidden className="size-6" strokeWidth={1.5} />
                  {i.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
