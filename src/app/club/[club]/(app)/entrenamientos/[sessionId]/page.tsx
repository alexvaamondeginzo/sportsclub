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
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { PendingButton } from "@/components/forms/form-controls";
import { movePlanItem, removePlanItem } from "@/modules/coach/actions";
import { PHASE_LABELS, type Phase } from "@/modules/coach/catalog";
import { CopyPlanForm, PlanItemForm, type LibraryOption } from "@/modules/coach/components/plan-forms";
import { byPhase, totalMinutes } from "@/modules/coach/plan";
import { injuredLabels } from "@/modules/coach/queries";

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
  const coaching = canRecord || canManage;
  const [{ data: roster }, injured, plan] = await Promise.all([
    coaching ? supabase.rpc("session_roster", { p_session: s.id }) : Promise.resolve({ data: null }),
    coaching ? injuredLabels(ctx.clubId, ctx.timezone) : Promise.resolve({} as Record<string, string>),
    coaching ? sessionPlan(ctx.clubId, ctx.sport, s.id, s.group_id, canManage, ctx.timezone) : Promise.resolve(null),
  ]);
  const title = group?.name ?? "Sesión";

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-20">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/entrenamientos?semana=${day}`}>Entrenamientos</BackLink>
        {created ? (
          <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_var(--foreground)]">
            Sesión extra creada.
          </p>
        ) : null}
        <PageHeader
          title={title}
          meta={`${dayLabel(day)}, de ${localTime(s.starts_at, ctx.timezone)} a ${localTime(s.ends_at, ctx.timezone)}${
            me?.court_name ? `, ${me.venue_name ?? ""} ${me.court_name}` : ""
          }${me?.coach_name ? `, ${me.coach_name}` : ""}`}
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

      <div className="split gap-20">
        <div>
          {canRecord && s.status !== "cancelled" ? (
            <section aria-labelledby="t-list" className="grid gap-8">
              <SectionTitle id="t-list">Pasar lista</SectionTitle>
              <AttendanceTaker slug={ctx.slug} sessionId={s.id} roster={roster ?? []} canAdd={s.status === "scheduled"} injured={injured} />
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
                    <span className={injured[r.player_id] ? "text-destructive" : "text-muted-foreground"}>
                      {injured[r.player_id] ?? (r.rsvp === "no" ? "No va" : "Va")}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

        </div>
        <div>
          {plan && (canManage || plan.items.length > 0) ? (
            <section aria-labelledby="t-plan" className="grid gap-8">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <SectionTitle id="t-plan">Plan de la sesión</SectionTitle>
                {plan.items.length ? (
                  <span className="text-muted-foreground">
                    {totalMinutes(plan.items)} min de {plan.sessionMinutes}
                    {totalMinutes(plan.items) > plan.sessionMinutes ? ", se pasa de tiempo" : ""}
                  </span>
                ) : null}
              </div>
              {plan.items.length === 0 ? (
                <p className="text-muted-foreground">
                  Todavía no hay plan. Añade ejercicios de la biblioteca o copia el de otra sesión del {ctx.terms.group.toLowerCase()}.
                </p>
              ) : (
                <div className="grid gap-8">
                  {byPhase(plan.items).map((g) => (
                    <div key={g.phase} className="grid gap-2">
                      <h3 className="display text-2xl">
                        {PHASE_LABELS[g.phase as Phase]} <span className="text-base text-muted-foreground"> {g.minutes} min</span>
                      </h3>
                      <ol className="border-t border-border">
                        {g.items.map((it) => (
                          <li key={it.id} className="grid grid-cols-[4rem_minmax(0,1fr)_auto] items-start gap-4 border-b border-border py-4">
                            <span className="figure text-xl tabular-nums">{it.minutes}′</span>
                            <span className="min-w-0">
                              <span className="block font-medium">{it.name}</span>
                              {it.description ? <span className="block text-sm text-muted-foreground">{it.description}</span> : null}
                            </span>
                            {canManage ? (
                              <span className="flex gap-1">
                                {(["up", "down"] as const).map((dir) => (
                                  <form key={dir} action={movePlanItem}>
                                    <input type="hidden" name="slug" value={ctx.slug} />
                                    <input type="hidden" name="sessionId" value={s.id} />
                                    <input type="hidden" name="itemId" value={it.id} />
                                    <input type="hidden" name="dir" value={dir} />
                                    <PendingButton
                                      aria-label={`${dir === "up" ? "Subir" : "Bajar"} ${it.name}`}
                                      className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                                    >
                                      {dir === "up" ? <ArrowUp className="size-4" aria-hidden /> : <ArrowDown className="size-4" aria-hidden />}
                                    </PendingButton>
                                  </form>
                                ))}
                                <form action={removePlanItem}>
                                  <input type="hidden" name="slug" value={ctx.slug} />
                                  <input type="hidden" name="sessionId" value={s.id} />
                                  <input type="hidden" name="itemId" value={it.id} />
                                  <PendingButton aria-label={`Quitar ${it.name}`} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                                    <X className="size-4" aria-hidden />
                                  </PendingButton>
                                </form>
                              </span>
                            ) : (
                              <span />
                            )}
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              )}
              {canManage ? (
                <div className="grid gap-8">
                  <PlanItemForm slug={ctx.slug} sessionId={s.id} library={plan.library} />
                  {plan.copyFrom.length ? <CopyPlanForm slug={ctx.slug} sessionId={s.id} sessions={plan.copyFrom} /> : null}
                </div>
              ) : null}
            </section>
          ) : null}

          {!canRecord && !canManage ? <FamilyUpcoming ctx={ctx} /> : null}

          {canManage ? (
            <section aria-labelledby="t-edit" className="grid gap-8">
              <SectionTitle id="t-edit">Cambiar esta sesión</SectionTitle>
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
                coaches={(staff ?? []).map((m) => ({ value: m.member_id, label: `${m.full_name}, ${isRole(m.role) ? ROLE_LABELS[m.role] : m.role}` }))}
                submitLabel="Guardar sesión"
              />
              <SessionStatusControls slug={ctx.slug} sessionId={s.id} status={s.status} extra={!s.schedule_id} />
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** The plan of the session, and for its coaches the library and other sessions to copy from. */
async function sessionPlan(clubId: string, sport: string | null, sessionId: string, groupId: string, canManage: boolean, timezone: string) {
  const supabase = await createClient();
  const [{ data: items }, { data: session }, templates, exercises, others] = await Promise.all([
    supabase.from("session_plan_items").select("id, position, phase, minutes, name, description").eq("session_id", sessionId).order("position"),
    supabase.from("training_sessions").select("starts_at, ends_at").eq("id", sessionId).single(),
    canManage
      ? supabase.from("exercise_templates").select("key, name, phase, minutes, sport").or(sport ? `sport.is.null,sport.eq.${sport}` : "sport.is.null").order("name")
      : Promise.resolve({ data: [] }),
    canManage ? supabase.from("exercises").select("id, name, phase, minutes").eq("club_id", clubId).order("name") : Promise.resolve({ data: [] }),
    canManage
      ? supabase
          .from("training_sessions")
          .select("id, starts_at, session_plan_items(count)")
          .eq("group_id", groupId)
          .neq("id", sessionId)
          .order("starts_at", { ascending: false })
          .limit(40)
      : Promise.resolve({ data: [] }),
  ]);
  const sessionMinutes = session ? Math.round((new Date(session.ends_at).getTime() - new Date(session.starts_at).getTime()) / 60_000) : 90;
  const library: LibraryOption[] = [
    ...(exercises.data ?? []).map((e) => ({ value: `e:${e.id}`, label: e.name, phase: e.phase as Phase, minutes: e.minutes, club: true })),
    // The sport's own exercises first, then the general ones.
    ...(templates.data ?? [])
      .sort((a, b) => Number(a.sport === null) - Number(b.sport === null))
      .map((t) => ({ value: `t:${t.key}`, label: t.name, phase: t.phase as Phase, minutes: t.minutes, club: false })),
  ];
  const copyFrom = (others.data ?? [])
    .filter((o) => (o.session_plan_items as unknown as { count: number }[])[0]?.count > 0)
    .slice(0, 12)
    .map((o) => ({ value: o.id, label: `${dayLabel(localDate(o.starts_at, timezone))}, ${localTime(o.starts_at, timezone)}` }));
  return { items: items ?? [], library, copyFrom, sessionMinutes };
}
