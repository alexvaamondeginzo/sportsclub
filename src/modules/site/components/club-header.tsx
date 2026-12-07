"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  Gamepad2,
  GalleryVerticalEnd,
  Home,
  Layers,
  LayoutGrid,
  LogOut,
  Megaphone,
  Menu,
  MoreHorizontal,
  Repeat,
  Settings,
  Shirt,
  Camera,
  CreditCard,
  ChartColumn,
  ShieldCheck,
  Trophy,
  ChartNoAxesColumn,
  UserCog,
  UserRound,
  Users,
  Wallet,
  X,
  Lock,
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
import { signOut } from "@/modules/auth/actions";
import { Volcano } from "@/modules/volcano/components/volcano";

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
  gamepad: Gamepad2,
  sticker: GalleryVerticalEnd,
  chart: ChartNoAxesColumn,
  shirt: Shirt,
  camera: Camera,
} as const;

export type MemberNavItem = {
  id: string;
  label: string;
  href: string;
  icon: keyof typeof ICONS;
  badge?: number;
  /** Still in progress («Próximamente»): shown with a closed lock. */
  locked?: boolean;
};

export type HeaderMember = {
  userLabel: string;
  roleLabel: string;
  multipleClubs: boolean;
  /** «Ajustes del club», in the account menu (admins only). */
  settingsHref: string | null;
  /** «Panel del club»: alerts and growth (admins only). */
  panelHref: string | null;
  /** «Suscripción»: how the club pays MAGMA (admins only). */
  subscriptionHref: string | null;
  /** «Protección y ayuda»: the club's child protection delegate and the help form (every member). */
  protectionHref: string;
  /** Every section this person can open, in the order of the bar. */
  items: MemberNavItem[];
  /** Volcano, the assistant (null when the club has it switched off). */
  volcano: { firstName: string | null; suggestions: string[] } | null;
};

type Props = {
  slug: string;
  clubName: string;
  logoUrl: string | null;
  member: HeaderMember;
};

/** The closed lock beside a section that is still in progress. */
function LockMark({ className }: { className?: string }) {
  return (
    <>
      <Lock aria-hidden className={cn("shrink-0 text-muted-foreground", className)} strokeWidth={1.75} />
      <span className="sr-only"> (próximamente)</span>
    </>
  );
}

const badgeLabel = (n: number) => (n > 99 ? "99+" : String(n));
const isActive = (pathname: string, href: string, home: string) => (href === home ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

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
 * The one bar of a club: crest and name, every section this person can
 * open, and the account menu. Nothing else (no second row, no search).
 * On smaller screens the sections open from the side, and phones also
 * get a bottom bar with the first ones.
 */
export function ClubHeader({ slug, clubName, logoUrl, member }: Props) {
  const pathname = usePathname();
  const items = member.items;
  const home = items[0]?.href ?? `/club/${slug}/mi-zona`;

  return (
    <>
      <header className="border-b border-border bg-[#0b0b0c] text-foreground print:hidden">
        <div className="mx-auto flex min-h-20 max-w-[1440px] items-center gap-x-3 px-5 py-3 sm:gap-x-6 md:px-8">
          {member.volcano ? (
            <Volcano club={slug} placeName={clubName} firstName={member.volcano.firstName} suggestions={member.volcano.suggestions} />
          ) : null}
          <Link href={home} className="flex min-w-0 items-center gap-3">
            <HeaderCrest clubName={clubName} logoUrl={logoUrl} />
            <span className="display truncate text-[1.6rem] leading-none uppercase xl:max-w-[15rem]">{clubName}</span>
          </Link>

          <nav aria-label="Secciones del club" className="display hidden flex-1 items-center justify-center gap-x-5 text-[1rem] tracking-[0.06em] uppercase xl:flex">
            {items.map((i) => {
              const active = isActive(pathname, i.href, home);
              return (
                <Link
                  key={i.id}
                  href={i.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex items-center gap-1.5 border-b-2 py-1 whitespace-nowrap",
                    active ? "border-[var(--site-brand-light,#ff6a1a)]" : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {i.label}
                  {i.locked ? <LockMark className="size-3.5" /> : null}
                  {i.badge ? (
                    <span className="rounded-full bg-[var(--site-brand,#111)] px-1.5 font-sans text-[0.7rem] leading-4 tracking-normal text-white">
                      {badgeLabel(i.badge)}
                      <span className="sr-only"> sin leer</span>
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
          <span className="flex-1 xl:hidden" />

          <div className="flex items-center gap-2">
            <AccountMenu member={member} />
            <MobileMenu clubName={clubName} member={member} pathname={pathname} home={home} />
          </div>
        </div>
      </header>
      <BottomBar items={items} home={home} pathname={pathname} />
    </>
  );
}

function AccountMenu({ member }: { member: HeaderMember }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex min-h-11 items-center gap-2 rounded-full border border-input px-2 pr-3 text-[0.95rem] font-semibold hover:bg-muted max-xl:hidden">
        <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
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
        {member.panelHref ? (
          <DropdownMenuItem asChild>
            <Link href={member.panelHref}>
              <ChartColumn aria-hidden /> Panel del club
            </Link>
          </DropdownMenuItem>
        ) : null}
        {member.subscriptionHref ? (
          <DropdownMenuItem asChild>
            <Link href={member.subscriptionHref}>
              <CreditCard aria-hidden /> Suscripción
            </Link>
          </DropdownMenuItem>
        ) : null}
        {member.settingsHref ? (
          <DropdownMenuItem asChild>
            <Link href={member.settingsHref}>
              <Settings aria-hidden /> Ajustes del club
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem asChild>
          <Link href={member.protectionHref}>
            <ShieldCheck aria-hidden /> Protección y ayuda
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

function MobileMenu({ clubName, member, pathname, home }: { clubName: string; member: HeaderMember; pathname: string; home: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className="flex size-11 items-center justify-center rounded-full border border-input xl:hidden" aria-label="Menú">
        <Menu aria-hidden className="size-5" />
      </SheetTrigger>
      <SheetContent side="right" showCloseButton={false} className="site w-full max-w-sm overflow-y-auto border-0 bg-[#0b0b0c] p-6 text-foreground">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <SheetTitle className="display truncate text-3xl text-foreground uppercase">{clubName}</SheetTitle>
            <SheetDescription className="mt-1 truncate text-muted-foreground">
              {member.userLabel} · {member.roleLabel}
            </SheetDescription>
          </div>
          <SheetClose className="flex size-11 shrink-0 items-center justify-center rounded-full border border-input" aria-label="Cerrar menú">
            <X aria-hidden className="size-5" />
          </SheetClose>
        </div>
        <nav aria-label="Secciones del club" className="mt-8 grid gap-1">
          {member.items.map((i) => (
            <Link
              key={i.id}
              href={i.href}
              onClick={close}
              aria-current={isActive(pathname, i.href, home) ? "page" : undefined}
              className="display flex items-center gap-3 py-1 text-[1.9rem] leading-tight uppercase aria-[current=page]:text-[var(--site-brand-light,#ff6a1a)]"
            >
              {i.label}
              {i.locked ? <LockMark className="size-5" /> : null}
              {i.badge ? <span className="rounded-full bg-[var(--site-brand,#111)] px-2 font-sans text-xs leading-5 text-white">{badgeLabel(i.badge)}</span> : null}
            </Link>
          ))}
        </nav>
        <div className="mt-10 grid gap-3 border-t border-border pt-6">
          <Link href="/account" onClick={close} className="text-lg font-semibold">
            Mi cuenta
          </Link>
          {member.panelHref ? (
            <Link href={member.panelHref} onClick={close} className="text-lg font-semibold">
              Panel del club
            </Link>
          ) : null}
          {member.subscriptionHref ? (
            <Link href={member.subscriptionHref} onClick={close} className="text-lg font-semibold">
              Suscripción
            </Link>
          ) : null}
          {member.settingsHref ? (
            <Link href={member.settingsHref} onClick={close} className="text-lg font-semibold">
              Ajustes del club
            </Link>
          ) : null}
          <Link href={member.protectionHref} onClick={close} className="text-lg font-semibold">
            Protección y ayuda
          </Link>
          {member.multipleClubs ? (
            <Link href="/clubs" onClick={close} className="text-lg font-semibold">
              Cambiar de club
            </Link>
          ) : null}
          <form action={signOut}>
            <button type="submit" className="text-lg font-semibold text-muted-foreground">
              Cerrar sesión
            </button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Phones: the first sections at the bottom of the screen, the rest under «Más». */
function BottomBar({ items, home, pathname }: { items: MemberNavItem[]; home: string; pathname: string }) {
  if (items.length === 0) return null;
  const main = items.slice(0, 4);
  const more = items.length > 4;
  return (
    <nav
      aria-label="Accesos rápidos"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-[#0b0b0c]/95 pb-[env(safe-area-inset-bottom)] text-foreground backdrop-blur md:hidden print:hidden"
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${main.length + (more ? 1 : 0)}, minmax(0, 1fr))` }}>
        {main.map((i) => {
          const Icon = i.locked ? Lock : ICONS[i.icon];
          const active = isActive(pathname, i.href, home);
          return (
            <li key={i.id}>
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex min-h-16 flex-col items-center justify-center gap-1 text-[0.72rem] font-semibold", active ? "text-[var(--site-brand-light,#ff6a1a)]" : "text-muted-foreground")}
              >
                <Icon aria-hidden className="size-6" strokeWidth={1.5} />
                <span className="max-w-full truncate px-1">{i.label}</span>
                {i.locked ? <span className="sr-only"> (próximamente)</span> : null}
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
            <MoreLink items={items.slice(4)} pathname={pathname} home={home} />
          </li>
        ) : null}
      </ul>
    </nav>
  );
}

function MoreLink({ items, pathname, home }: { items: MemberNavItem[]; pathname: string; home: string }) {
  const [open, setOpen] = useState(false);
  const active = items.some((i) => isActive(pathname, i.href, home));
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className={cn("flex min-h-16 w-full flex-col items-center justify-center gap-1 text-[0.72rem] font-semibold", active ? "text-[var(--site-brand-light,#ff6a1a)]" : "text-muted-foreground")}
      >
        <MoreHorizontal aria-hidden className="size-6" strokeWidth={1.5} />
        Más
      </SheetTrigger>
      <SheetContent side="bottom" className="site rounded-t-3xl border-0 bg-[#0b0b0c] p-6 text-foreground">
        <SheetTitle className="display text-2xl text-foreground uppercase">Más</SheetTitle>
        <SheetDescription className="sr-only">Otras secciones del club</SheetDescription>
        <ul className="mt-4 grid gap-1">
          {items.map((i) => {
            const Icon = ICONS[i.icon];
            return (
              <li key={i.id}>
                <Link href={i.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center gap-4 text-lg font-semibold">
                  <Icon aria-hidden className="size-6" strokeWidth={1.5} />
                  {i.label}
                  {i.locked ? <LockMark className="size-4" /> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
