import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireClubPermission } from "@/core/tenant/context";
import { setPlaceActive } from "@/modules/catalogs/actions";
import { CategoryForm, LevelForm, LoadSportCategories } from "@/modules/catalogs/components/catalog-forms";
import { CourtForm, VenueForm } from "@/modules/catalogs/components/place-forms";
import { PendingButton, SubmitButton } from "@/components/forms/form-controls";
import { getCatalogs, getPlaces } from "@/modules/players/queries";

export const metadata: Metadata = { title: "Categorías y niveles" };

export default function CatalogPage(props: PageProps<"/club/[club]/gestion/ajustes/catalog">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Catalog params={props.params} />
    </Suspense>
  );
}

async function Catalog({ params }: { params: PageProps<"/club/[club]/gestion/ajustes/catalog">["params"] }) {
  const { club } = await params;
  const ctx = await requireClubPermission(club, "club.manage");
  const [{ categories, levels }, places] = await Promise.all([getCatalogs(ctx.clubId), getPlaces(ctx.clubId)]);
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-20">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/gestion/ajustes`}>Ajustes del club</BackLink>
        <PageHeader
          title="Catálogos del club"
          description={`Categorías (por edad), niveles (por habilidad) y las sedes y ${ctx.terms.places} donde se entrena. Archivar no borra: lo que ya los usa los conserva.`}
        />
      </div>
      <section aria-labelledby="t-cat" className="grid gap-8">
        <SectionTitle id="t-cat">Categorías</SectionTitle>
        {ctx.sport ? (
          <div className="grid max-w-4xl gap-4">
            <p className="text-muted-foreground">
              Vienen las habituales de {ctx.terms.label.toLowerCase()} en España. Las federaciones las cuentan por año de nacimiento y
              temporada: cambia las edades si en tu federación son otras.
            </p>
            <LoadSportCategories slug={ctx.slug} sportLabel={ctx.terms.label} />
          </div>
        ) : null}
        <div className="max-w-4xl border-t border-border">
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
        <div className="max-w-2xl border-t border-border">
          {levels.map((l) => (
            <LevelForm key={l.id} slug={ctx.slug} level={l} />
          ))}
        </div>
        <div className="panel max-w-2xl p-6 sm:p-8">
          <LevelForm slug={ctx.slug} />
        </div>
      </section>
      <section aria-labelledby="t-places" className="grid gap-8">
        <SectionTitle id="t-places">Sedes y {ctx.terms.places}</SectionTitle>
        {places.venues.length === 0 ? <p className="text-muted-foreground">Todavía no hay sedes.</p> : null}
        <ul className="max-w-4xl border-t border-border">
          {places.venues.map((v) => (
            <li key={v.id} className="grid gap-3 border-b border-border py-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className={v.active ? "display text-3xl" : "display text-3xl text-muted-foreground"}>
                  {v.name}
                  {v.address ? <span className="ml-3 font-sans text-base font-normal normal-case text-muted-foreground">{v.address}</span> : null}
                </p>
                <form action={setPlaceActive}>
                  <input type="hidden" name="slug" value={ctx.slug} />
                  <input type="hidden" name="id" value={v.id} />
                  <input type="hidden" name="kind" value="venue" />
                  <input type="hidden" name="active" value={v.active ? "false" : "true"} />
                  <SubmitButton variant="ghost" size="sm">
                    {v.active ? "Archivar sede" : "Recuperar sede"}
                  </SubmitButton>
                </form>
              </div>
              <ul className="flex flex-wrap gap-2">
                {places.courts
                  .filter((c) => c.venue_id === v.id)
                  .map((c) => (
                    <li key={c.id}>
                      <form action={setPlaceActive} className="flex items-center gap-1 px-3 py-1 ring-1 ring-border">
                        <input type="hidden" name="slug" value={ctx.slug} />
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="kind" value="court" />
                        <input type="hidden" name="active" value={c.active ? "false" : "true"} />
                        <span className={c.active ? "" : "text-muted-foreground line-through"}>{c.name}</span>
                        <PendingButton className="ml-2 text-sm text-muted-foreground hover:text-foreground" aria-label={c.active ? `Archivar ${c.name}` : `Recuperar ${c.name}`}>
                          {c.active ? "×" : "↺"}
                        </PendingButton>
                      </form>
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
        <div className="panel grid max-w-4xl gap-8 p-6 sm:p-8">
          <VenueForm slug={ctx.slug} />
          <CourtForm place={ctx.terms.place} slug={ctx.slug} venues={places.venues.filter((v) => v.active)} />
        </div>
      </section>
    </div>
  );
}
