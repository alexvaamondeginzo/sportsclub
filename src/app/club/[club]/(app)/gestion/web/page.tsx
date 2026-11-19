import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { clubAssetUrl } from "@/core/branding/assets";
import { requireSite } from "@/modules/site/access";
import { SiteSettingsForm } from "@/modules/site/components/admin-forms";
import { WebTabs } from "@/modules/site/components/web-tabs";
import { SECTION_KEYS, type SectionKey } from "@/modules/site/sections";

export const metadata: Metadata = { title: "Web del club" };

export default function WebPage(props: PageProps<"/club/[club]/gestion/web">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Web params={props.params} />
    </Suspense>
  );
}

async function Web({ params }: { params: PageProps<"/club/[club]/gestion/web">["params"] }) {
  const { club } = await params;
  const { ctx, site, newRequests } = await requireSite(club);
  const s = site;
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-12">
      <PageHeader title="Web del club" description="Tu página pública: portada, escuela con plazas libres, noticias y patrocinadores. Los colores y el escudo son los del club." />
      <WebTabs slug={ctx.slug} current="settings" published={!!s?.published} newRequests={newRequests} />
      <SiteSettingsForm
        slug={ctx.slug}
        clubId={ctx.clubId}
        initial={{
          published: s?.published ?? false,
          tagline: s?.tagline ?? null,
          heroTitle: s?.hero_title ?? null,
          heroSubtitle: s?.hero_subtitle ?? null,
          about: s?.about ?? null,
          aboutEn: s?.about_en ?? null,
          foundedYear: s?.founded_year ?? null,
          sections: (s?.sections ?? [...SECTION_KEYS]).filter((k): k is SectionKey => (SECTION_KEYS as readonly string[]).includes(k)),
          instagram: s?.instagram ?? null,
          tiktok: s?.tiktok ?? null,
          facebook: s?.facebook ?? null,
          youtube: s?.youtube ?? null,
          english: s?.english ?? false,
          trialsEnabled: s?.trials_enabled ?? true,
          heroPath: s?.hero_path ?? null,
          heroUrl: clubAssetUrl(s?.hero_path),
        }}
      />
    </div>
  );
}
