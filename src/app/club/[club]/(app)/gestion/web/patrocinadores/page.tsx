import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { PendingButton } from "@/components/forms/form-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { clubAssetUrl } from "@/core/branding/assets";
import { deleteSponsor } from "@/modules/site/actions";
import { requireSite } from "@/modules/site/access";
import { SponsorForm } from "@/modules/site/components/admin-forms";
import { WebTabs } from "@/modules/site/components/web-tabs";

export const metadata: Metadata = { title: "Patrocinadores" };

const TIER_LABEL: Record<string, string> = { main: "Principal", gold: "Oro", partner: "Colaborador" };

export default function SponsorsPage(props: PageProps<"/club/[club]/gestion/web/patrocinadores">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Sponsors params={props.params} />
    </Suspense>
  );
}

async function Sponsors({ params }: { params: PageProps<"/club/[club]/gestion/web/patrocinadores">["params"] }) {
  const { club } = await params;
  const { ctx, supabase, site, newRequests } = await requireSite(club);
  const { data } = await supabase.from("sponsors").select("*").eq("club_id", ctx.clubId).order("tier").order("name");
  const sponsors = data ?? [];
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-12">
      <PageHeader title="Patrocinadores" description="Salen en la portada de la web, ordenados por nivel. Sube el logotipo en PNG con fondo transparente si lo tienes." />
      <WebTabs slug={ctx.slug} current="sponsors" published={!!site?.published} newRequests={newRequests} />
      <section aria-labelledby="t-new" className="grid gap-6">
        <SectionTitle id="t-new">Añadir</SectionTitle>
        <SponsorForm slug={ctx.slug} clubId={ctx.clubId} />
      </section>
      {sponsors.length > 0 ? (
        <section aria-labelledby="t-list" className="grid gap-6">
          <SectionTitle id="t-list">Patrocinadores actuales</SectionTitle>
          <ul className="grid gap-6">
            {sponsors.map((s) => (
              <li key={s.id} className="grid gap-4 rounded-2xl border border-border p-6">
                <details>
                  <summary className="flex cursor-pointer flex-wrap items-center gap-4">
                    <span className="text-xl font-medium">{s.name}</span>
                    <span className="text-sm text-muted-foreground">{TIER_LABEL[s.tier] ?? s.tier}</span>
                    <span className="ml-auto text-sm underline underline-offset-4">Editar</span>
                  </summary>
                  <div className="mt-6">
                    <SponsorForm
                      slug={ctx.slug}
                      clubId={ctx.clubId}
                      initial={{ id: s.id, name: s.name, url: s.url, tier: s.tier, logoPath: s.logo_path, logoUrl: clubAssetUrl(s.logo_path) }}
                    />
                  </div>
                </details>
                <form action={deleteSponsor}>
                  <input type="hidden" name="slug" value={ctx.slug} />
                  <input type="hidden" name="sponsorId" value={s.id} />
                  <PendingButton type="submit" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" aria-label={`Quitar ${s.name}`}>
                    Quitar
                  </PendingButton>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
