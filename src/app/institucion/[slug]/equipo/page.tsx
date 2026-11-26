import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { removeInstitutionMember, revokeInstitutionInvitation } from "@/modules/institutions/actions";
import { requireInstitution } from "@/modules/institutions/access";
import { ActionButton, TeamInviteForm } from "@/modules/institutions/components/forms";
import { CANARY_TZ } from "@/modules/institutions/time";

export const metadata: Metadata = { title: "Equipo" };

export default function TeamPage(props: PageProps<"/institucion/[slug]/equipo">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Team params={props.params} />
    </Suspense>
  );
}

const ROLE = { admin: "Administración", staff: "Personal técnico", school: "Centro" } as Record<string, string>;

async function Team({ params }: { params: PageProps<"/institucion/[slug]/equipo">["params"] }) {
  const { slug } = await params;
  const ctx = await requireInstitution(slug);
  const supabase = await createClient();
  const [{ data: people }, { data: invites }, { data: clubs }] = await Promise.all([
    supabase.rpc("institution_people", { p_institution: ctx.id }),
    ctx.role === "admin"
      ? supabase
          .from("institution_invitations")
          .select("id, email, role, expires_at")
          .eq("institution_id", ctx.id)
          .neq("role", "school")
          .is("accepted_at", null)
          .is("revoked_at", null)
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as { id: string; email: string; role: string; expires_at: string }[] }),
    supabase.rpc("institution_clubs", { p_institution: ctx.id }),
  ]);
  const team = (people ?? []).filter((p) => p.kind === "team");
  const admin = ctx.role === "admin";

  return (
    <>
      <PageHeader title="Equipo" description={`Las personas de ${ctx.name} que entran en esta zona. Solo administración invita y quita.`} />

      <section aria-labelledby="t-team" className="grid gap-6">
        <SectionTitle id="t-team">Personas</SectionTitle>
        <ul className="max-w-4xl border-t border-border">
          {team.map((m) => (
            <li key={m.row_id} className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-5">
              <div className="min-w-0">
                <p className="display text-2xl">{m.full_name || m.email}</p>
                <p className="text-sm text-muted-foreground">
                  {m.email} · {ROLE[m.role] ?? m.role}
                  {m.user_id === ctx.userId ? " · tú" : ""}
                </p>
              </div>
              {admin && m.user_id !== ctx.userId ? (
                <ActionButton
                  action={removeInstitutionMember}
                  fields={{ slug: ctx.slug, memberId: m.row_id }}
                  label="Quitar"
                  confirm={`${m.full_name || m.email} dejará de entrar en la zona de ${ctx.name}.`}
                  variant="destructive"
                />
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      {admin ? (
        <section aria-labelledby="t-inv" className="grid gap-6">
          <SectionTitle id="t-inv">Invitar</SectionTitle>
          <TeamInviteForm slug={ctx.slug} />
          {(invites ?? []).length > 0 ? (
            <>
              <h3 className="text-2xl">Pendientes</h3>
              <ul className="max-w-4xl border-t border-border">
                {(invites ?? []).map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-4">
                    <div>
                      <p>{i.email}</p>
                      <p className="text-sm text-muted-foreground">
                        {ROLE[i.role]} · caduca el {formatDate(i.expires_at, CANARY_TZ)}
                      </p>
                    </div>
                    <ActionButton action={revokeInstitutionInvitation} fields={{ slug: ctx.slug, invitationId: i.id }} label="Anular" />
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="t-clubs" className="grid gap-6">
        <SectionTitle id="t-clubs">Clubes vinculados</SectionTitle>
        <p className="max-w-2xl text-muted-foreground">
          Cada club se vincula desde su propia app (Ajustes → Instituciones). Lo puede deshacer cuando quiera: entonces deja de salir en el panel y se
          liberan sus horarios en vuestras instalaciones.
        </p>
        {(clubs ?? []).length === 0 ? (
          <p className="text-muted-foreground">Todavía ninguno.</p>
        ) : (
          <ul className="flex max-w-4xl flex-wrap gap-2">
            {(clubs ?? []).map((c) => (
              <li key={c.club_id}>
                <Badge variant="outline" className="text-sm">
                  {c.name}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="t-set" className="grid gap-4">
        <SectionTitle id="t-set">Subvenciones</SectionTitle>
        <p className="max-w-2xl text-muted-foreground">
          {ctx.subsidyKeyword
            ? `En el panel salen los gastos que los clubes vinculados imputan a una subvención que contiene «${ctx.subsidyKeyword}». Para cambiar esta palabra, escribe a MAGMA: así ninguna institución puede ver más gastos de los clubes que los de sus propias subvenciones.`
            : "Vuestra institución no tiene palabra de subvenciones: el panel no muestra gastos de los clubes. Si la necesitáis, escribid a MAGMA."}
        </p>
      </section>
    </>
  );
}
