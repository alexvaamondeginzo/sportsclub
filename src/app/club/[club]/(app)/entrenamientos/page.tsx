import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { cn } from "@/lib/utils";
import { FamilyUpcoming } from "@/modules/training/components/family-upcoming";
import { addDays, dayLabel, isIsoDate, localDate, localTime, mondayOf, weekLabel } from "@/modules/training/time";
import { getCatalogs } from "@/modules/players/queries";
import { visibleNav } from "@/modules/registry";
import { ClubMunicipalSlots } from "@/modules/institutions/components/club-slots";

export const metadata: Metadata = { title: "Entrenamientos" };

export default function TrainingPage(props: PageProps<"/club/[club]/entrenamientos">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Training params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Training({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/entrenamientos">["params"];
  searchParams: PageProps<"/club/[club]/entrenamientos">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("training")) notFound();

  const staff = ["training.manage.all", "training.manage.assigned", "attendance.record.all", "attendance.record.assigned"].some((p) =>
    can(ctx, p as Parameters<typeof can>[1]),
  );
  const family = ctx.roles.includes("guardian") || ctx.roles.includes("player");

  const today = localDate(new Date(), ctx.timezone);
  const monday = mondayOf(isIsoDate(sp.semana) ? sp.semana : today);
  const group = typeof sp.grupo === "string" ? sp.grupo : "";
  const base = `/club/${ctx.slug}/entrenamientos`;
  const q = (m: string, g = group) => `${base}?semana=${m}${g ? `&grupo=${g}` : ""}`;

  const supabase = await createClient();
  // One day of margin each side; the exact local week is filtered below.
  const from = new Date(`${addDays(monday, -1)}T00:00:00Z`).toISOString();
  const to = new Date(`${addDays(monday, 8)}T00:00:00Z`).toISOString();
  const [{ data }, catalogs] = await Promise.all([
    supabase.rpc("club_sessions", { p_club: ctx.clubId, p_from: from, p_to: to }),
    getCatalogs(ctx.clubId),
  ]);
  const sessions = (data ?? [])
    .map((s) => ({ ...s, day: localDate(s.starts_at, ctx.timezone) }))
    .filter((s) => s.day >= monday && s.day <= addDays(monday, 6) && (!group || s.group_id === group));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const groupIds = new Set((data ?? []).map((s) => s.group_id));
  const groups = catalogs.groups.filter((g) => g.active && (groupIds.has(g.id) || can(ctx, "training.manage.all")));
  const canAdd = can(ctx, "training.manage.all") || can(ctx, "training.manage.assigned");
  const seesGroups = visibleNav(ctx).some((e) => e.id === "groups");
  const admin = ctx.roles.includes("admin");

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <PageHeader
        title="Entrenamientos"
        description={staff ? "Las sesiones de la semana. Abre una para pasar lista o cambiarla." : "Los entrenamientos de tus jugadores."}
      >
        {staff ? (
          <div className="flex flex-wrap gap-3">
            {canAdd ? (
              <Button asChild>
                <Link href={`${base}/new${group ? `?grupo=${group}` : ""}`}>Sesión extra</Link>
              </Button>
            ) : null}
            {seesGroups ? (
              <Button asChild variant="outline">
                <Link href={`/club/${ctx.slug}/gestion/grupos`}>{admin ? ctx.terms.groups : `Mis ${ctx.terms.groups.toLowerCase()}`}</Link>
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link href={`${base}/attendance`}>Asistencia</Link>
            </Button>
            {ctx.modules.has("coaches") ? (
              <Button asChild variant="outline">
                <Link href={`${base}/hours`}>{admin ? "Horas" : "Mis horas"}</Link>
              </Button>
            ) : null}
            {can(ctx, "training.manage.all") ? (
              <Button asChild variant="outline">
                <Link href={`${base}/calendar`}>Días sin entrenamiento</Link>
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link href={`${base}/biblioteca`}>Biblioteca</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`${base}/evaluaciones`}>Evaluaciones</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`${base}/lesiones`}>Lesiones</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`${base}/pizarra`}>Pizarra</Link>
            </Button>
          </div>
        ) : null}
      </PageHeader>

      {family && !staff ? <FamilyUpcoming ctx={ctx} /> : null}

      <section aria-labelledby="t-week" className="grid gap-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-center gap-2">
            <Link href={q(addDays(monday, -7))} className="flex size-12 items-center justify-center rounded-full border border-input hover:bg-foreground hover:text-background" aria-label="Semana anterior">
              <ArrowLeft className="size-5" aria-hidden strokeWidth={1.5} />
            </Link>
            <h2 id="t-week" className="px-3 text-[clamp(2rem,4vw,3rem)]">
              {weekLabel(monday)}
            </h2>
            <Link href={q(addDays(monday, 7))} className="flex size-12 items-center justify-center rounded-full border border-input hover:bg-foreground hover:text-background" aria-label="Semana siguiente">
              <ArrowRight className="size-5" aria-hidden strokeWidth={1.5} />
            </Link>
            {monday !== mondayOf(today) ? (
              <Link href={q(mondayOf(today))} className="display ml-2 text-lg text-muted-foreground hover:text-foreground">
                Hoy
              </Link>
            ) : null}
          </div>
          {groups.length > 1 ? (
            <nav aria-label="Filtrar por grupo" className="flex flex-wrap gap-2">
              <Link href={q(monday, "")} className={cn("display px-3 py-1.5 text-lg", !group ? "bg-foreground text-background" : "text-muted-foreground ring-1 ring-input hover:text-foreground")}>
                Todos
              </Link>
              {groups.map((g) => (
                <Link
                  key={g.id}
                  href={q(monday, g.id)}
                  aria-current={group === g.id ? "true" : undefined}
                  className={cn("display px-3 py-1.5 text-lg", group === g.id ? "bg-foreground text-background" : "text-muted-foreground ring-1 ring-input hover:text-foreground")}
                >
                  {g.name}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>

        {sessions.length === 0 ? (
          <p className="panel p-8 text-lg text-muted-foreground">
            No hay entrenamientos esta semana.
            {canAdd ? ` Los horarios se configuran en la página de cada ${ctx.terms.group.toLowerCase()} (botón «${ctx.terms.groups}»); las sesiones se crean solas.` : ""}
          </p>
        ) : (
          <ol className="border-t border-border">
            {days.map((d) => {
              const list = sessions.filter((s) => s.day === d);
              if (list.length === 0) return null;
              return (
                <li key={d} className="grid gap-2 border-b border-border py-6 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-8">
                  <p className={cn("display text-2xl capitalize", d === today ? "text-foreground" : "text-muted-foreground")}>
                    {d === today ? "Hoy · " : ""}
                    {dayLabel(d)}
                  </p>
                  <ul className="grid gap-1">
                    {list.map((s) => {
                      const cancelled = s.status === "cancelled";
                      const coming = s.roster - s.not_coming;
                      return (
                        <li key={s.id} className="relative">
                          <Link
                            href={`${base}/${s.id}`}
                            className="group grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-4 py-3 transition-colors hover:bg-muted/60"
                          >
                            <span className={cn("figure text-4xl", cancelled && "text-muted-foreground line-through")}>{localTime(s.starts_at, ctx.timezone)}</span>
                            <span className="min-w-0">
                              <span className={cn("display block truncate text-3xl", cancelled && "text-muted-foreground line-through")}>{s.group_name}</span>
                              <span className="block truncate text-sm text-muted-foreground">
                                {cancelled
                                  ? `Cancelada${s.cancelled_reason ? `: ${s.cancelled_reason}` : ""}`
                                  : [
                                      `hasta las ${localTime(s.ends_at, ctx.timezone)}`,
                                      s.court_name ? `${s.venue_name ?? ""} · ${s.court_name}` : s.venue_name,
                                      s.coach_name,
                                    ]
                                      .filter(Boolean)
                                      .join(" · ")}
                              </span>
                            </span>
                            <span className="flex items-center gap-4 text-right">
                              {!cancelled && staff ? (
                                s.recorded > 0 ? (
                                  <span>
                                    <span className="figure text-3xl">{s.present}</span>
                                    <span className="text-muted-foreground">/{s.recorded}</span>
                                    <span className="block text-xs text-muted-foreground">asistieron</span>
                                  </span>
                                ) : (
                                  <span>
                                    <span className="figure text-3xl">{coming}</span>
                                    <span className="text-muted-foreground">/{s.roster}</span>
                                    <span className="block text-xs text-muted-foreground">{s.can_record ? "van · pasar lista" : "van"}</span>
                                  </span>
                                )
                              ) : null}
                              <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {staff ? <ClubMunicipalSlots clubId={ctx.clubId} timezone={ctx.timezone} today={today} /> : null}
    </div>
  );
}
