import { Suspense } from "react";
import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { AppSplash } from "@/components/brand/app-splash";
import { PoweredBy } from "@/components/brand/powered-by";
import { Skeleton } from "@/components/ui/skeleton";
import { clubAssetUrl } from "@/core/branding/assets";
import { BrandStyleTag } from "@/core/branding/brand-style-tag";
import { siteBrandVars } from "@/core/branding/theme";
import { getTenantContext, requireTenant } from "@/core/tenant/context";
import { clubMetadata } from "@/modules/branding/metadata";
import { ClubHeader } from "@/modules/site/components/club-header";
import { headerMember } from "@/modules/site/member-nav";
import { getSiteSettings } from "@/modules/site/public";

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
  const [member, site] = await Promise.all([headerMember(ctx), getSiteSettings(ctx.clubId)]);
  const base = `/club/${ctx.slug}`;
  const publicNav = site?.published
    ? [
        { key: "home", label: "El club", href: base },
        { key: "news", label: "Noticias", href: `${base}/noticias` },
        { key: "school", label: "Escuela", href: `${base}/escuela` },
      ]
    : [];

  return (
    <>
      <BrandStyleTag brand={{ primary: ctx.branding.primaryColor, secondary: ctx.branding.secondaryColor }} />
      {!ctx.branding.whiteLabel ? <AppSplash /> : null}
      <div className="site min-h-dvh max-md:pb-16 print:pb-0" style={siteBrandVars({ primary: ctx.branding.primaryColor }) as CSSProperties}>
        {/* Same header and light look as the club's public website. */}
        <ClubHeader
          slug={ctx.slug}
          clubName={ctx.branding.displayName}
          logoUrl={clubAssetUrl(ctx.branding.logoPath)}
          tagline={site?.tagline}
          tone="light"
          publicNav={publicNav}
          enterHref={`${base}/mi-zona`}
          enterLabel="Mi zona"
          member={member}
        />
        <main>{children}</main>
        {!ctx.branding.whiteLabel ? <ClubCredit /> : null}
      </div>
    </>
  );
}

/** Small platform credit at the foot of club pages; premium clubs (white-label) do not show it. */
function ClubCredit() {
  return (
    <p className="mx-auto max-w-[1240px] px-5 pb-8 text-muted-foreground md:px-8 print:hidden">
      <PoweredBy tone="light" />
    </p>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-dvh" aria-busy="true">
      <div className="flex h-20 items-center gap-3 border-b border-[#e3e3df] bg-white px-5 md:px-8">
        <Skeleton className="size-11" />
        <Skeleton className="h-7 w-48" />
      </div>
      <div className="page">
        <Skeleton className="h-24 w-96 max-w-full" />
      </div>
    </div>
  );
}
