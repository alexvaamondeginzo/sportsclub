import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { deleteSchool, removeSchoolMember, revokeInstitutionInvitation } from "@/modules/institutions/actions";
import { requireInstitution } from "@/modules/institutions/access";
import { SCHOOL_KIND_LABELS, type SchoolKind } from "@/modules/institutions/catalog";
import { ActionButton, SchoolForm, SchoolInviteForm } from "@/modules/institutions/components/forms";

export const metadata: Metadata = { title: "Centros educativos" };

export default function SchoolsPage(props: PageProps<"/institucion/[slug]/centros">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Schools params={props.params} />
    </Suspense>
  );
}

async function Schools({ params }: { params: PageProps<"/institucion/[slug]/centros">["params"] }) {
  const { slug } = await params;
  const ctx = await requireInstitution(slug);
  const supabase = await createClient();
  const [{ data: schools }, { data: people }, { data: invites }] = await Promise.all([
    supabase.from("schools").select("id, name, municipality, kind, code").eq("institution_id", ctx.id).order("name"),
    supabase.rpc("institution_people", { p_institution: ctx.id }),
    supabase
      .from("institution_invitations")
      .select("id, email, school_id")
      .eq("institution_id", ctx.id)
      .eq("role", "school")
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString()),
  ]);
  const contacts = (people ?? []).filter((p) => p.kind === "school");

  return (
    <>
      <PageHeader
        title="Centros"
        description="Colegios e institutos que participan en los Juegos Escolares. Cada centro tiene su propia cuenta para inscribir equipos y ver calendario y resultados."
      />

      <section aria-labelledby="t-list" className="grid gap-6">
        <SectionTitle id="t-list">{(schools ?? []).length === 1 ? "1 centro" : `${(schools ?? []).length} centros`}</SectionTitle>
        {(schools ?? []).length === 0 ? <p className="text-muted-foreground">Añade el primer centro más abajo.</p> : null}
        <ul className="grid max-w-5xl gap-4">
          {(schools ?? []).map((s) => {
            const mine = contacts.filter((c) => c.school_id === s.id);
            const pending = (invites ?? []).filter((i) => i.school_id === s.id);
            return (
              <li key={s.id} className="panel grid gap-5 p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="display text-3xl">{s.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {[s.municipality, SCHOOL_KIND_LABELS[s.kind as SchoolKind], s.code ? `Código ${s.code}` : null].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <ActionButton
                    action={deleteSchool}
                    fields={{ slug: ctx.slug, schoolId: s.id }}
                    label="Eliminar centro"
                    confirm="Se borran también sus equipos inscritos y sus accesos."
                    variant="destructive"
                  />
                </div>
                <div className="grid gap-2">
                  <p className="text-sm font-medium">Acceso del centro</p>
                  {mine.length === 0 && pending.length === 0 ? <p className="text-sm text-muted-foreground">Nadie todavía.</p> : null}
                  <ul className="grid gap-2">
                    {mine.map((m) => (
                      <li key={m.row_id} className="flex flex-wrap items-center justify-between gap-3">
                        <span>
                          {m.full_name || m.email} <span className="text-sm text-muted-foreground">· {m.email}</span>
                        </span>
                        <ActionButton action={removeSchoolMember} fields={{ slug: ctx.slug, memberId: m.row_id }} label="Quitar acceso" />
                      </li>
                    ))}
                    {pending.map((i) => (
                      <li key={i.id} className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-muted-foreground">{i.email} · invitación pendiente</span>
                        <ActionButton action={revokeInstitutionInvitation} fields={{ slug: ctx.slug, invitationId: i.id }} label="Anular" />
                      </li>
                    ))}
                  </ul>
                </div>
                <SchoolInviteForm slug={ctx.slug} schoolId={s.id} schoolName={s.name} />
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="t-new" className="grid gap-6">
        <SectionTitle id="t-new">Añadir un centro</SectionTitle>
        <SchoolForm slug={ctx.slug} />
      </section>
    </>
  );
}
