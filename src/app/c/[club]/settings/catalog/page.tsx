import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireClubPermission } from "@/core/tenant/context";
import { CategoryForm, LevelForm } from "@/modules/catalogs/components/catalog-forms";
import { getCatalogs } from "@/modules/players/queries";

export const metadata: Metadata = { title: "Categorías y niveles" };

export default function CatalogPage(props: PageProps<"/c/[club]/settings/catalog">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Catalog params={props.params} />
    </Suspense>
  );
}

async function Catalog({ params }: { params: PageProps<"/c/[club]/settings/catalog">["params"] }) {
  const { club } = await params;
  const ctx = await requireClubPermission(club, "club.manage");
  const { categories, levels } = await getCatalogs(ctx.clubId);
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-20">
      <div className="grid gap-10">
        <BackLink href={`/c/${ctx.slug}/settings`}>Ajustes del club</BackLink>
        <PageHeader
          title="Categorías y niveles"
          description="Las categorías agrupan por edad y sirven para proponer la de cada jugador. Los niveles, por habilidad. Archivar no borra: las fichas que ya los usan los conservan."
        />
      </div>
      <section aria-labelledby="t-cat" className="grid gap-8">
        <SectionTitle id="t-cat">Categorías</SectionTitle>
        <div className="max-w-4xl border-t border-white/15">
          {categories.map((c) => (
            <CategoryForm key={c.id} slug={ctx.slug} category={c} />
          ))}
        </div>
        <div className="panel max-w-4xl p-6 sm:p-8">
          <CategoryForm slug={ctx.slug} />
        </div>
      </section>
      <section aria-labelledby="t-lvl" className="grid gap-8">
        <SectionTitle id="t-lvl">Niveles</SectionTitle>
        <div className="max-w-2xl border-t border-white/15">
          {levels.map((l) => (
            <LevelForm key={l.id} slug={ctx.slug} level={l} />
          ))}
        </div>
        <div className="panel max-w-2xl p-6 sm:p-8">
          <LevelForm slug={ctx.slug} />
        </div>
      </section>
    </div>
  );
}
