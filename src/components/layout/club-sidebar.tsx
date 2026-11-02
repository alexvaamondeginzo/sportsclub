"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Home, LogOut, Megaphone, Repeat, Settings, UserCog, Users, Wallet } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import type { NavEntry } from "@/modules/registry";
import { signOut } from "@/modules/auth/actions";

const ICONS = {
  home: Home,
  users: Users,
  "user-cog": UserCog,
  calendar: CalendarDays,
  wallet: Wallet,
  megaphone: Megaphone,
  settings: Settings,
} as const;

export function ClubSidebar({
  slug,
  clubName,
  userLabel,
  roleLabel,
  nav,
  multipleClubs,
}: {
  slug: string;
  clubName: string;
  userLabel: string;
  roleLabel: string;
  nav: NavEntry[];
  multipleClubs: boolean;
}) {
  const pathname = usePathname();
  const base = `/c/${slug}`;
  const sections = [
    { id: "club", label: null, items: nav.filter((n) => n.section === "club") },
    { id: "admin", label: "Administración", items: nav.filter((n) => n.section === "admin") },
  ].filter((s) => s.items.length > 0);

  return (
    <Sidebar>
      <SidebarHeader className="border-b px-4 py-4">
        <Link href={base} className="flex items-center gap-3 rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/50">
          <span aria-hidden className="size-8 shrink-0 rounded-md bg-brand" />
          <span className="min-w-0 truncate font-semibold">{clubName}</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {sections.map((section) => (
          <SidebarGroup key={section.id}>
            {section.label ? <SidebarGroupLabel>{section.label}</SidebarGroupLabel> : null}
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => {
                  const href = base + item.path;
                  const active = item.path === "" ? pathname === base : pathname.startsWith(href);
                  const Icon = ICONS[item.icon];
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        className="data-[active=true]:bg-brand/10 data-[active=true]:text-foreground data-[active=true]:shadow-[inset_2px_0_0_var(--brand-primary)]"
                      >
                        <Link href={href} aria-current={active ? "page" : undefined}>
                          <Icon aria-hidden />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t">
        <div className="px-2 py-1">
          <p className="truncate text-sm font-medium">{userLabel}</p>
          <p className="truncate text-xs text-muted-foreground">{roleLabel}</p>
        </div>
        <SidebarMenu>
          {multipleClubs ? (
            <SidebarMenuItem>
              <SidebarMenuButton asChild>
                <Link href="/clubs">
                  <Repeat aria-hidden />
                  <span>Cambiar de club</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}
          <SidebarMenuItem>
            <form action={signOut}>
              <SidebarMenuButton type="submit">
                <LogOut aria-hidden />
                <span>Cerrar sesión</span>
              </SidebarMenuButton>
            </form>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
