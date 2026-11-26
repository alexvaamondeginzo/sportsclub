import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { requireClubPermission } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { unlinkInstitution } from "@/modules/institutions/actions";
import { INSTITUTION_KIND_LABELS, type InstitutionKind } from "@/modules/institutions/catalog";
import { ActionButton, LinkInstitutionForm } from "@/modules/institutions/components/forms";

export const metadata: Metadata = { title: "Instituciones" };

export default function InstitutionsPage(props: PageProps<"/club/[club]/gestion/instituciones">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Institutions params={props.params} />
    </Suspense>
  );
}

async function Institutions({ params }: { params: PageProps<"/club/[club]/gestion/instituciones">["params"] }) {
  const { club } = await params;
  const ctx = await requireClubPermission(club, "club.manage");
  const supabase = await createClient();
  const [{ data: links }, { data: all }] = await Promise.all([
    supabase.from("club_institution_links").select("institution_id, created_at, institutions(name, kind)").eq("club_id", ctx.clubId),
    supabase.from("institutions").select("id, name, kind").eq("status", "active").order("name"),
  ]);
  const linked = new Set((links ?? []).map((l) => l.institution_id));

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <PageHeader
        title="Instituciones"
        description="Vincula el club con el Cabildo o tu ayuntamiento. Así pueden apoyar al club con datos reales sin ver nunca a quién: cifras agregadas, horarios en sus instalaciones y los Juegos Escolares."
      />

      <section aria-labelledby="t-linked" className="grid gap-6">
        <SectionTitle id="t-linked">Vinculado con</SectionTitle>
        {(links ?? []).length === 0 ? <p className="text-muted-foreground">El club no está vinculado con ninguna institución.</p> : null}
        <ul className="max-w-4xl border-t border-border">
          {(links ?? []).map((l) => {
            const inst = l.institutions as { name: string; kind: string } | null;
            return (
              <li key={l.institution_id} className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-5">
                <div>
                  <p className="display text-2xl">{inst?.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {INSTITUTION_KIND_LABELS[(inst?.kind ?? "other") as InstitutionKind]} · desde el {formatDate(l.created_at, ctx.timezone)}
                  </p>
                </div>
                <ActionButton
                  action={unlinkInstitution}
                  fields={{ slug: ctx.slug, institutionId: l.institution_id }}
                  label="Desvincular"
                  confirm="Dejará de ver vuestras cifras y perderéis los horarios que os haya asignado en sus instalaciones."
                  variant="destructive"
                />
              </li>
            );
          })}
        </ul>
        {(links ?? []).length > 0 ? (
          <p className="text-muted-foreground">
            Juegos Escolares: <Link href={`/club/${ctx.slug}/escolares`} className="underline underline-offset-4">inscribir equipos del club</Link>.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="t-link" className="grid gap-6">
        <SectionTitle id="t-link">Vincular</SectionTitle>
        <LinkInstitutionForm
          slug={ctx.slug}
          institutions={(all ?? [])
            .filter((i) => !linked.has(i.id))
            .map((i) => ({ id: i.id, label: `${i.name} (${INSTITUTION_KIND_LABELS[i.kind as InstitutionKind]})` }))}
        />
      </section>
    </div>
  );
}
