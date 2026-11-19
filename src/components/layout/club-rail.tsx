"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  CalendarDays,
  Globe,
  Home,
  Layers,
  LogOut,
  Megaphone,
  Menu,
  Repeat,
  Settings,
  UserCog,
  UserRound,
  LayoutGrid,
  Trophy,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { initials } from "@/lib/text";
import { cn } from "@/lib/utils";
import { signOut } from "@/modules/auth/actions";
import type { NavEntry } from "@/modules/registry";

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

export type ClubNavProps = {
  slug: string;
  clubName: string;
  /** Public URL of the club's logo; the initials are used without one. */
  logoUrl: string | null;
  userLabel: string;
  roleLabel: string;
  nav: NavEntry[];
  multipleClubs: boolean;
  /** Unread counts by nav entry id (e.g. announcements). */
  badges?: Record<string, number>;
};

const badgeLabel = (n: number) => (n > 99 ? "99+" : String(n));

function useActive(slug: string) {
  const pathname = usePathname();
  const base = `/club/${slug}`;
  return (item: NavEntry) => {
    const href = base + item.path;
    return { href, active: pathname === href || pathname.startsWith(`${href}/`) };
  };
}

/** The club's logo, or its initials when there is none. */
export function ClubMark({ clubName, logoUrl, className }: { clubName: string; logoUrl: string | null; className?: string }) {
  if (logoUrl) {
    // A plain <img>: the logo is small, already resized on upload, and served by Supabase.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt="" className={cn("object-contain", className)} />;
  }
  return <span aria-hidden>{initials(clubName)}</span>;
}

/**
 * Desktop navigation: a black rail of thin icons. On screens under about
 * 1040 px tall the icons get smaller so the whole menu (admin included)
 * still fits; on very short screens the rail scrolls. Each icon's name slides
 * out as a black tab on hover or keyboard focus; the link text is also
 * there for screen readers. The club's initials sit on top.
 */
export function ClubRail({ slug, clubName, logoUrl, nav, multipleClubs, badges = {} }: ClubNavProps) {
  const resolve = useActive(slug);
  const clubItems = nav.filter((n) => n.section === "club");
  const adminItems = nav.filter((n) => n.section === "admin");

  return (
    <nav aria-label="Menú del club" className="fixed inset-y-0 left-0 z-40 hidden w-[104px] flex-col items-center bg-black py-7 md:flex [@media(max-height:1040px)]:py-4 [@media(max-height:760px)]:overflow-y-auto">
      <Link href={`/club/${slug}/mi-zona`} className="display flex h-16 w-16 shrink-0 items-center justify-center text-[2.5rem] [@media(max-height:1040px)]:h-12 [@media(max-height:1040px)]:w-12 [@media(max-height:1040px)]:text-[2rem]">
        <ClubMark clubName={clubName} logoUrl={logoUrl} className="max-h-16 max-w-16 [@media(max-height:1040px)]:max-h-12 [@media(max-height:1040px)]:max-w-12" />
        <span className="sr-only">{clubName}: portada</span>
      </Link>

      <ul className="mt-8 grid gap-2 [@media(max-height:1040px)]:mt-4 [@media(max-height:1040px)]:gap-0.5">
        {clubItems.map((item) => (
          <RailLink key={item.id} label={item.label} icon={ICONS[item.icon]} badge={badges[item.id]} {...resolve(item)} />
        ))}
      </ul>
      {adminItems.length > 0 ? (
        <ul className="mt-6 grid gap-2 border-t border-white/15 pt-6 [@media(max-height:1040px)]:mt-3 [@media(max-height:1040px)]:gap-0.5 [@media(max-height:1040px)]:pt-3" aria-label="Administración">
          {adminItems.map((item) => (
            <RailLink key={item.id} label={item.label} icon={ICONS[item.icon]} {...resolve(item)} />
          ))}
        </ul>
      ) : null}

      {multipleClubs ? (
        <ul className="mt-auto">
          <RailLink label="Cambiar de club" icon={Repeat} href="/clubs" active={false} />
        </ul>
      ) : null}
    </nav>
  );
}

function RailLink({
  label,
  icon: Icon,
  href,
  active,
  badge,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>;
  href: string;
  active: boolean;
  badge?: number;
}) {
  return (
    <li className="group relative">
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex size-16 items-center justify-center transition-colors [@media(max-height:1040px)]:size-12",
          active ? "text-white" : "text-white/65 hover:text-white",
        )}
      >
        <Icon aria-hidden className="size-7 [@media(max-height:1040px)]:size-6" strokeWidth={1.25} />
        {active ? <span aria-hidden className="absolute bottom-2 h-[2px] w-7 bg-white [@media(max-height:1040px)]:bottom-1" /> : null}
        {badge ? (
          <span aria-hidden className="absolute top-2.5 right-2.5 [@media(max-height:1040px)]:top-0.5 [@media(max-height:1040px)]:right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-semibold text-black">
            {badgeLabel(badge)}
          </span>
        ) : null}
        <span className="sr-only">
          {label}
          {badge ? ` (${badge} sin leer)` : ""}
        </span>
      </Link>
      <span
        aria-hidden
        className="display pointer-events-none absolute top-0 left-full z-50 flex h-16 [@media(max-height:1040px)]:h-12 [@media(max-height:1040px)]:text-xl -translate-x-2 items-center bg-black pr-7 pl-1 text-2xl whitespace-nowrap opacity-0 transition-[opacity,transform] duration-200 group-focus-within:translate-x-0 group-focus-within:opacity-100 group-hover:translate-x-0 group-hover:opacity-100"
      >
        {label}
      </span>
    </li>
  );
}

/** Top right on desktop: the club's name on a white block, then account and sign-out. */
export function ClubCorner({ clubName, userLabel }: { clubName: string; userLabel: string }) {
  return (
    <div className="absolute top-0 right-0 z-30 hidden items-stretch md:flex">
      <div className="flex h-[88px] items-center bg-white px-10 text-black">
        <span className="display max-w-[22rem] truncate text-[1.65rem]">{clubName}</span>
      </div>
      <div className="flex h-[88px] items-center gap-2 bg-black px-6">
        <Link href="/account" className="flex size-11 items-center justify-center text-white/85 hover:text-white" title="Mi cuenta">
          <UserRound aria-hidden className="size-6" strokeWidth={1.25} />
          <span className="sr-only">Mi cuenta ({userLabel})</span>
        </Link>
        <form action={signOut}>
          <button type="submit" className="flex size-11 items-center justify-center text-white/85 hover:text-white" title="Cerrar sesión">
            <LogOut aria-hidden className="size-6" strokeWidth={1.25} />
            <span className="sr-only">Cerrar sesión</span>
          </button>
        </form>
      </div>
    </div>
  );
}

/** Phones and small tablets: black top bar; the menu opens full screen with large names. */
export function ClubMobileBar({ slug, clubName, logoUrl, userLabel, roleLabel, nav, multipleClubs, badges = {} }: ClubNavProps) {
  const resolve = useActive(slug);
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between bg-black px-4 md:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger className="flex size-10 items-center justify-center" aria-label="Abrir menú">
          <Menu aria-hidden className="size-6" strokeWidth={1.25} />
        </SheetTrigger>
        <SheetContent side="left" showCloseButton={false} className="w-full max-w-none border-0 bg-black p-6 sm:max-w-none">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <SheetTitle className="display truncate text-3xl">{clubName}</SheetTitle>
              <SheetDescription className="mt-2 truncate">
                {userLabel} · {roleLabel}
              </SheetDescription>
            </div>
            <SheetClose className="flex size-10 shrink-0 items-center justify-center" aria-label="Cerrar menú">
              <X aria-hidden className="size-6" strokeWidth={1.25} />
            </SheetClose>
          </div>
          <ul className="mt-8 grid gap-3">
            {nav.map((item) => {
              const { href, active } = resolve(item);
              return (
                <li key={item.id}>
                  <Link
                    href={href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn("display flex items-center gap-3 text-5xl", active ? "text-white" : "text-white/60 hover:text-white")}
                  >
                    {item.label}
                    {badges[item.id] ? (
                      <span className="rounded-full bg-white px-2.5 py-0.5 font-sans text-base font-semibold text-black">
                        {badgeLabel(badges[item.id])}
                        <span className="sr-only"> sin leer</span>
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-auto grid gap-4 border-t border-white/15 pt-6">
            <Link href="/account" onClick={() => setOpen(false)} className="display text-2xl">
              Mi cuenta
            </Link>
            {multipleClubs ? (
              <Link href="/clubs" className="display text-2xl">
                Cambiar de club
              </Link>
            ) : null}
            <form action={signOut}>
              <button type="submit" className="display text-2xl text-white/70 hover:text-white">
                Cerrar sesión
              </button>
            </form>
          </div>
        </SheetContent>
      </Sheet>
      <Link href={`/club/${slug}/mi-zona`} className="display flex h-10 items-center text-3xl" aria-label={`${clubName}: portada`}>
        <ClubMark clubName={clubName} logoUrl={logoUrl} className="max-h-10 max-w-24" />
      </Link>
      <Link href="/account" className="flex size-10 items-center justify-center" aria-label="Mi cuenta">
        <UserRound aria-hidden className="size-6" strokeWidth={1.25} />
      </Link>
    </header>
  );
}
