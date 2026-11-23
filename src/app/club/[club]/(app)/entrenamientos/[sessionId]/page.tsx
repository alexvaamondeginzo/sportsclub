import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { createClient } from "@/core/db/server";
import { requireTenant } from "@/core/tenant/context";
import { courtOptions, getPlaces } from "@/modules/players/queries";
import { SESSION_STATUS_LABELS } from "@/modules/training/catalog";
import { AttendanceTaker } from "@/modules/training/components/attendance-taker";
import { FamilyUpcoming } from "@/modules/training/components/family-upcoming";
import { SessionForm, SessionStatusControls } from "@/modules/training/components/session-forms";
import { dayLabel, localDate, localTime } from "@/modules/training/time";

export const metadata: Metadata = { title: "Sesión" };

export default function SessionPage(props: PageProps<"/club/[club]/entrenamientos/[sessionId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Session params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Session({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/entrenamientos/[sessionId]">["params"];
  searchParams: PageProps<"/club/[club]/entrenamientos/[sessionId]">["searchParams"];
}) {
  const { club, sessionId } = await params;
  const { created } = await searchParams;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("training") || !z.uuid().safeParse(sessionId).success) notFound();

  const supabase = await createClient();
  const { data: s } = await supabase.from("training_sessions").select("*").eq("id", sessionId).eq("club_id", ctx.clubId).maybeSingle();
  if (!s) notFound();
  const day = localDate(s.starts_at, ctx.timezone);
  const window = new Date(new Date(s.starts_at).getTime() + 1).toISOString();
  const [{ data: info }, places, { data: staff }, { data: group }] = await Promise.all([
    supabase.rpc("club_sessions", { p_club: ctx.clubId, p_from: s.starts_at, p_to: window }),
    getPlaces(ctx.clubId),
    supabase.rpc("club_staff", { p_club: ctx.clubId }),
    supabase.from("groups").select("name").eq("id", s.group_id).maybeSingle(),
  ]);
  const me = (info ?? []).find((x) => x.id === s.id);
  const canManage = !!me?.can_manage;
  const canRecord = !!me?.can_record;
  const { data: roster } = canRecord || canManage ? await supabase.rpc("session_roster", { p_session: s.id }) : { data: null };
  const title = group?.name ?? "Sesión";

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-20">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/entrenamientos?semana=${day}`}>Entrenamientos</BackLink>
        {created ? (
          <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_#fff]">
            Sesión extra creada.
          </p>
        ) : null}
        <PageHeader
          title={title}
          description={`${dayLabel(day)}, de ${localTime(s.starts_at, ctx.timezone)} a ${localTime(s.ends_at, ctx.timezone)}${
            me?.court_name ? ` · ${me.venue_name ?? ""} ${me.court_name}` : ""
          }${me?.coach_name ? ` · ${me.coach_name}` : ""}`}
        >
          <div className="flex flex-wrap gap-2">
            <Badge variant={s.status === "cancelled" ? "destructive" : s.status === "completed" ? "default" : "outline"}>
              {SESSION_STATUS_LABELS[s.status]}
            </Badge>
            {!s.schedule_id ? <Badge variant="outline">Extra</Badge> : null}
          </div>
        </PageHeader>
        {s.status === "cancelled" && s.cancelled_reason ? <p className="text-xl">Motivo: {s.cancelled_reason}</p> : null}
        {s.notes && (canManage || canRecord) ? <p className="max-w-3xl text-lg text-foreground/85">Nota: {s.notes}</p> : null}
      </div>

      {canRecord && s.status !== "cancelled" ? (
        <section aria-labelledby="t-list" className="grid gap-8">
          <SectionTitle id="t-list">Pasar lista</SectionTitle>
          <AttendanceTaker slug={ctx.slug} sessionId={s.id} roster={roster ?? []} canAdd={s.status === "scheduled"} />
        </section>
      ) : null}

      {!canRecord && canManage && roster ? (
        <section aria-labelledby="t-roster" className="grid gap-8">
          <SectionTitle id="t-roster">Convocados</SectionTitle>
          <ul className="border-t border-border">
            {roster.map((r) => (
              <li key={r.player_id} className="flex justify-between border-b border-border py-4">
                <span className="display text-2xl">
                  {r.last_name}, {r.first_name}
                </span>
                <span className="text-muted-foreground">{r.rsvp === "no" ? "No va" : "Va"}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!canRecord && !canManage ? <FamilyUpcoming ctx={ctx} /> : null}

      {canManage ? (
        <section aria-labelledby="t-edit" className="grid gap-8">
          <SectionTitle id="t-edit">Cambiar esta sesión</SectionTitle>
          <p className="max-w-3xl text-muted-foreground">
            Solo cambia este día. Para cambiar todas las semanas, edita el horario en la página del grupo.
          </p>
          <SessionForm
            place={ctx.terms.place}
            group={ctx.terms.group}
            slug={ctx.slug}
            sessionId={s.id}
            groups={[]}
            initial={{
              groupId: s.group_id,
              day,
              startTime: localTime(s.starts_at, ctx.timezone),
              endTime: localTime(s.ends_at, ctx.timezone),
              courtId: s.court_id ?? "",
              coachId: s.coach_member_id ?? "",
              notes: s.notes ?? "",
            }}
            courts={courtOptions(places, s.court_id)}
            coaches={(staff ?? []).map((m) => ({ value: m.member_id, label: `${m.full_name} · ${isRole(m.role) ? ROLE_LABELS[m.role] : m.role}` }))}
            submitLabel="Guardar sesión"
          />
          <SessionStatusControls slug={ctx.slug} sessionId={s.id} status={s.status} extra={!s.schedule_id} />
        </section>
      ) : null}
    </div>
  );
}
