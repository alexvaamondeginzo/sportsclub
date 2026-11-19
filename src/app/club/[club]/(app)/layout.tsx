import { Suspense } from "react";
import { ClubCorner, ClubMobileBar, ClubRail, type ClubNavProps } from "@/components/layout/club-rail";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { clubAssetUrl } from "@/core/branding/assets";
import { BrandStyleTag } from "@/core/branding/brand-style-tag";
import { createClient } from "@/core/db/server";
import { getTenantContext, requireTenant } from "@/core/tenant/context";
import { clubMetadata } from "@/modules/branding/metadata";
import { visibleNav } from "@/modules/registry";
import type { Metadata } from "next";

/**
 * Tab title, icon and installable app in the club's name — for members
 * only. Anyone else gets the same plain 404 as for a club that does not
 * exist (the public page /club/[slug] is the club's choice to be found).
 */
export async function generateMetadata({ params }: LayoutProps<"/club/[club]">): Promise<Metadata> {
  const { club } = await params;
  const ctx = await getTenantContext(club);
  return ctx ? clubMetadata({ slug: ctx.slug, displayName: ctx.branding.displayName }) : {};
}

/**
 * Club shell. Membership is verified in the database (my_club_context)
 * before anything renders: non-members get the same 404 as a club that
 * does not exist. The club's brand colours are applied here as CSS
 * variables, so every component below picks them up.
 */
export default function ClubLayout({ children, params }: LayoutProps<"/club/[club]">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <ClubShell params={params}>{children}</ClubShell>
    </Suspense>
  );
}

async function ClubShell({ params, children }: { params: LayoutProps<"/club/[club]">["params"]; children: React.ReactNode }) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  const user = await getSessionUser();
  const supabase = await createClient();
  const [{ data: myClubs }, { data: unread }] = await Promise.all([
    supabase.rpc("my_clubs"),
    ctx.modules.has("comms") ? supabase.rpc("my_unread_announcements", { p_club: ctx.clubId }) : Promise.resolve({ data: 0 }),
  ]);

  const navProps: ClubNavProps = {
    slug: ctx.slug,
    clubName: ctx.branding.displayName,
    logoUrl: clubAssetUrl(ctx.branding.logoPath),
    userLabel: user?.fullName || user?.email || "",
    roleLabel: ctx.roles.map((r) => ROLE_LABELS[r]).join(" · "),
    nav: visibleNav(ctx),
    multipleClubs: (myClubs?.length ?? 0) > 1,
    badges: { comms: unread ?? 0 },
  };

  return (
    <>
      <BrandStyleTag brand={{ primary: ctx.branding.primaryColor, secondary: ctx.branding.secondaryColor }} />
      <div className="print:hidden">
        <ClubRail {...navProps} />
        <ClubMobileBar {...navProps} />
      </div>
      <div className="relative min-h-dvh md:pl-[104px] print:pl-0">
        <div className="print:hidden">
          <ClubCorner clubName={navProps.clubName} userLabel={navProps.userLabel} />
        </div>
        <main>{children}</main>
        {!ctx.branding.whiteLabel ? <PoweredBy /> : null}
      </div>
    </>
  );
}

/** Small platform credit at the foot of club pages; premium clubs (white-label) do not show it. */
function PoweredBy() {
  return (
    <p className="px-6 pb-8 text-xs text-white/60 sm:px-10 md:px-12 print:hidden">
      Con <span className="font-medium text-white/80">SportsClub</span>
    </p>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true">
      <div className="fixed inset-y-0 left-0 hidden w-[104px] flex-col items-center gap-4 bg-black py-7 md:flex">
        <Skeleton className="size-14" />
        <Skeleton className="mt-8 size-10" />
        <Skeleton className="size-10" />
      </div>
      <div className="page md:pl-[152px]">
        <Skeleton className="h-24 w-96 max-w-full" />
      </div>
    </div>
  );
}
