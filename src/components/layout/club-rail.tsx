"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CalendarDays, Home, LogOut, Megaphone, Menu, Repeat, Settings, UserCog, UserRound, Users, Wallet } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { initials } from "@/lib/text";
import { cn } from "@/lib/utils";
import { signOut } from "@/modules/auth/actions";
import type { NavEntry } from "@/modules/registry";

const ICONS = {
  home: Home,
  users: Users,
  "user-cog": UserCog,
  calendar: CalendarDays,
  wallet: Wallet,
  megaphone: Megaphone,
  settings: Settings,
} as const;

export type ClubNavProps = {
  slug: string;
  clubName: string;
  userLabel: string;
  roleLabel: string;
  nav: NavEntry[];
  multipleClubs: boolean;
};

function useActive(slug: string) {
  const pathname = usePathname();
  const base = `/c/${slug}`;
  return (item: NavEntry) => {
    const href = base + item.path;
    return { href, active: item.path === "" ? pathname === base : pathname.startsWith(href) };
  };
}

/**
 * Desktop navigation: a narrow pure-black rail of icons. Each icon names
 * itself in a tooltip on hover or keyboard focus; the link text is there
 * for screen readers. The club's monogram sits on top, the person at the
 * bottom.
 */
export function ClubRail({ slug, clubName, userLabel, roleLabel, nav, multipleClubs }: ClubNavProps) {
  const resolve = useActive(slug);
  const clubItems = nav.filter((n) => n.section === "club");
  const adminItems = nav.filter((n) => n.section === "admin");

  return (
    <TooltipProvider delayDuration={120}>
      <nav
        aria-label="Menú del club"
        className="fixed inset-y-0 left-0 z-30 hidden w-[76px] flex-col items-center bg-rail py-5 shadow-[1px_0_0_rgb(255_255_255_/_0.04),12px_0_32px_-12px_rgb(0_0_0_/_0.8)] md:flex"
      >
        <RailTip label={clubName}>
          <Link
            href={`/c/${slug}`}
            className="flex size-11 items-center justify-center rounded-xl bg-brand-fill font-display text-sm font-extrabold tracking-tight text-brand-fill-foreground uppercase outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60"
          >
            <span aria-hidden>{initials(clubName)}</span>
            <span className="sr-only">{clubName}: portada</span>
          </Link>
        </RailTip>

        <ul className="mt-8 grid gap-1.5">
          {clubItems.map((item) => (
            <RailLink key={item.id} item={item} {...resolve(item)} />
          ))}
        </ul>
        {adminItems.length > 0 ? (
          <>
            <span aria-hidden className="my-4 h-px w-6 bg-white/10" />
            <ul className="grid gap-1.5" aria-label="Administración">
              {adminItems.map((item) => (
                <RailLink key={item.id} item={item} {...resolve(item)} />
              ))}
            </ul>
          </>
        ) : null}

        <div className="mt-auto grid justify-items-center gap-1.5">
          {multipleClubs ? (
            <RailTip label="Cambiar de club">
              <Link href="/clubs" className={railButton}>
                <Repeat aria-hidden className="size-5" />
                <span className="sr-only">Cambiar de club</span>
              </Link>
            </RailTip>
          ) : null}
          <form action={signOut}>
            <RailTip label="Cerrar sesión">
              <button type="submit" className={railButton}>
                <LogOut aria-hidden className="size-5" />
                <span className="sr-only">Cerrar sesión</span>
              </button>
            </RailTip>
          </form>
          <RailTip label={`Mi cuenta · ${userLabel} · ${roleLabel}`}>
            <Link
              href="/account"
              className="mt-2 flex size-9 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-foreground outline-none hover:bg-white/20 focus-visible:ring-[3px] focus-visible:ring-ring/60"
            >
              <span aria-hidden>{initials(userLabel)}</span>
              <span className="sr-only">Mi cuenta ({userLabel}, {roleLabel})</span>
            </Link>
          </RailTip>
        </div>
      </nav>
    </TooltipProvider>
  );
}

const railButton =
  "relative flex size-11 items-center justify-center rounded-xl text-muted-foreground transition-colors outline-none hover:bg-white/[0.07] hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/60";

function RailLink({ item, href, active }: { item: NavEntry; href: string; active: boolean }) {
  const Icon = ICONS[item.icon];
  return (
    <li>
      <RailTip label={item.label}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            railButton,
            active &&
              "bg-white/[0.08] text-foreground before:absolute before:top-2.5 before:bottom-2.5 before:-left-4 before:w-[3px] before:rounded-r-full before:bg-brand",
          )}
        >
          <Icon aria-hidden className={cn("size-5", active && "text-brand")} />
          <span className="sr-only">{item.label}</span>
        </Link>
      </RailTip>
    </li>
  );
}

function RailTip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={14}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

/** Phones and small tablets: a slim top bar that opens the full menu with labels. */
export function ClubMobileBar({ slug, clubName, userLabel, roleLabel, nav, multipleClubs }: ClubNavProps) {
  const resolve = useActive(slug);
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 bg-rail/95 px-4 backdrop-blur md:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger className={railButton} aria-label="Abrir menú">
          <Menu aria-hidden className="size-5" />
        </SheetTrigger>
        <SheetContent side="left" className="w-72 border-0 bg-rail p-0">
          <div className="flex items-center gap-3 px-5 pt-6 pb-4">
            <span
              aria-hidden
              className="flex size-10 items-center justify-center rounded-xl bg-brand-fill font-display text-sm font-extrabold text-brand-fill-foreground uppercase"
            >
              {initials(clubName)}
            </span>
            <div className="min-w-0">
              <SheetTitle className="truncate font-display font-bold uppercase">{clubName}</SheetTitle>
              <SheetDescription className="truncate text-xs">{roleLabel}</SheetDescription>
            </div>
          </div>
          <ul className="grid gap-1 px-3">
            {nav.map((item) => {
              const { href, active } = resolve(item);
              const Icon = ICONS[item.icon];
              return (
                <li key={item.id}>
                  <Link
                    href={href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-11 items-center gap-3 rounded-lg px-3 text-muted-foreground outline-none hover:bg-white/[0.06] hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/60",
                      active && "bg-white/[0.08] text-foreground",
                    )}
                  >
                    <Icon aria-hidden className={cn("size-5", active && "text-brand")} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-auto grid gap-1 px-3 pb-6">
            <p className="truncate px-3 pb-2 text-sm text-muted-foreground">{userLabel}</p>
            <Link href="/account" className="flex h-11 items-center gap-3 rounded-lg px-3 text-muted-foreground hover:bg-white/[0.06] hover:text-foreground">
              <UserRound aria-hidden className="size-5" />
              Mi cuenta
            </Link>
            {multipleClubs ? (
              <Link href="/clubs" className="flex h-11 items-center gap-3 rounded-lg px-3 text-muted-foreground hover:bg-white/[0.06] hover:text-foreground">
                <Repeat aria-hidden className="size-5" />
                Cambiar de club
              </Link>
            ) : null}
            <form action={signOut}>
              <button type="submit" className="flex h-11 w-full items-center gap-3 rounded-lg px-3 text-muted-foreground hover:bg-white/[0.06] hover:text-foreground">
                <LogOut aria-hidden className="size-5" />
                Cerrar sesión
              </button>
            </form>
          </div>
        </SheetContent>
      </Sheet>
      <span className="truncate font-display font-bold uppercase">{clubName}</span>
    </header>
  );
}
