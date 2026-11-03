import { Suspense } from "react";
import { ClubMobileBar, ClubRail, type ClubNavProps } from "@/components/layout/club-rail";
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

  const navProps: ClubNavProps = {
    slug: ctx.slug,
    clubName: ctx.branding.displayName,
    userLabel: user?.fullName || user?.email || "",
    roleLabel: ctx.roles.map((r) => ROLE_LABELS[r]).join(" · "),
    nav: visibleNav(ctx),
    multipleClubs: (myClubs?.length ?? 0) > 1,
  };

  return (
    <>
      <BrandStyleTag brand={{ primary: ctx.branding.primaryColor, secondary: ctx.branding.secondaryColor }} />
      <ClubRail {...navProps} />
      <ClubMobileBar {...navProps} />
      <div className="min-h-dvh md:pl-[76px]">
        <main className="mx-auto w-full max-w-6xl px-4 pt-8 pb-16 sm:px-8 lg:px-12 lg:pt-12">{children}</main>
      </div>
    </>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true">
      <div className="fixed inset-y-0 left-0 hidden w-[76px] flex-col items-center gap-3 bg-rail py-5 md:flex">
        <Skeleton className="size-11 rounded-xl" />
        <Skeleton className="mt-6 size-11 rounded-xl" />
        <Skeleton className="size-11 rounded-xl" />
      </div>
      <div className="flex-1 p-8 md:pl-[124px]">
        <Skeleton className="h-14 w-80" />
      </div>
    </div>
  );
}
