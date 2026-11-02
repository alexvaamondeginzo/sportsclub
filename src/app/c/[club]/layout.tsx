import { Suspense } from "react";
import { ClubSidebar } from "@/components/layout/club-sidebar";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { BrandStyleTag } from "@/core/branding/brand-style-tag";
import { createClient } from "@/core/db/server";
import { requireTenant } from "@/core/tenant/context";
import { visibleNav } from "@/modules/registry";

/**
 * Club shell. Membership is verified in the database (my_club_context)
 * before anything renders: non-members get the same 404 as a club that
 * does not exist. The club's brand colours are applied here as CSS
 * variables, so every component below picks them up.
 */
export default function ClubLayout({ children, params }: LayoutProps<"/c/[club]">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <ClubShell params={params}>{children}</ClubShell>
    </Suspense>
  );
}

async function ClubShell({ params, children }: { params: LayoutProps<"/c/[club]">["params"]; children: React.ReactNode }) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  const user = await getSessionUser();
  const supabase = await createClient();
  const { data: myClubs } = await supabase.rpc("my_clubs");

  return (
    <>
      <BrandStyleTag brand={{ primary: ctx.branding.primaryColor, secondary: ctx.branding.secondaryColor }} />
      <SidebarProvider>
        <ClubSidebar
          slug={ctx.slug}
          clubName={ctx.branding.displayName}
          userLabel={user?.fullName || user?.email || ""}
          roleLabel={ctx.roles.map((r) => ROLE_LABELS[r]).join(" · ")}
          nav={visibleNav(ctx)}
          multipleClubs={(myClubs?.length ?? 0) > 1}
        />
        <SidebarInset>
          <header className="flex h-12 items-center gap-2 border-b px-4 md:hidden">
            <SidebarTrigger aria-label="Abrir menú" />
            <span className="truncate font-semibold">{ctx.branding.displayName}</span>
          </header>
          <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true">
      <div className="hidden w-64 border-r bg-card p-4 md:block">
        <Skeleton className="h-8 w-40" />
        <div className="mt-8 grid gap-3">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-3/4" />
        </div>
      </div>
      <div className="flex-1 p-8">
        <Skeleton className="h-8 w-64" />
      </div>
    </div>
  );
}
