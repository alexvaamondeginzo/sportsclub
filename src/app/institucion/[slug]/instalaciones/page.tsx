import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { requireInstitution } from "@/modules/institutions/access";
import { hhmm } from "@/modules/institutions/catalog";
import { FacilityForm } from "@/modules/institutions/components/forms";
import { activeOn, hoursLabel, occupancy } from "@/modules/institutions/occupancy";
import { CANARY_TZ } from "@/modules/institutions/time";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Instalaciones" };

export default function FacilitiesPage(props: PageProps<"/institucion/[slug]/instalaciones">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Facilities params={props.params} />
    </Suspense>
  );
}

async function Facilities({ params }: { params: PageProps<"/institucion/[slug]/instalaciones">["params"] }) {
  const { slug } = await params;
  const ctx = await requireInstitution(slug);
  const supabase = await createClient();
  const today = localDate(new Date(), CANARY_TZ);
  const [{ data: facilities }, { data: spaces }, { data: slots }] = await Promise.all([
    supabase.from("facilities").select("id, name, address, municipality, opens_at, closes_at").eq("institution_id", ctx.id).order("name"),
    supabase.from("facility_spaces").select("id, facility_id").eq("institution_id", ctx.id),
    supabase.from("facility_slots").select("space_id, weekday, starts_at, ends_at, assigned_club, label, valid_from, valid_to").eq("institution_id", ctx.id),
  ]);
  const now = activeOn(slots ?? [], today);

  return (
    <>
      <PageHeader
        title="Instalaciones"
        description="Pabellones, campos y piscinas que gestionáis. Asignáis franjas semanales a los clubes vinculados y veis la ocupación de cada espacio."
      />
      <section aria-labelledby="t-list" className="grid gap-6">
        {(facilities ?? []).length === 0 ? <p className="text-muted-foreground">Todavía no hay instalaciones. Añade la primera más abajo.</p> : null}
        <ul className="grid gap-4 md:grid-cols-2">
          {(facilities ?? []).map((f) => {
            const ids = (spaces ?? []).filter((s) => s.facility_id === f.id).map((s) => s.id);
            const occ = occupancy(f, ids, now);
            return (
              <li key={f.id}>
                <Link
                  href={`/institucion/${ctx.slug}/instalaciones/${f.id}`}
                  className="group panel flex h-full flex-col justify-between gap-6 p-7 transition-shadow hover:ring-1 hover:ring-foreground"
                >
                  <span>
                    <span className="display block text-3xl">{f.name}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {[f.municipality, `${hhmm(f.opens_at)}–${hhmm(f.closes_at)}`, ids.length === 1 ? "1 espacio" : `${ids.length} espacios`]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="flex items-end justify-between gap-4">
                    <span>
                      <span className="figure block text-5xl">{occ.percent} %</span>
                      <span className="text-sm text-muted-foreground">
                        ocupado · {hoursLabel(occ.usedHours)} de {hoursLabel(occ.openHours)} a la semana
                      </span>
                    </span>
                    <ArrowRight className="size-6 transition-transform group-hover:translate-x-1" aria-hidden strokeWidth={1.5} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="t-new" className="grid gap-6">
        <SectionTitle id="t-new">Añadir una instalación</SectionTitle>
        <FacilityForm slug={ctx.slug} />
      </section>
    </>
  );
}
