import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate, formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { KeepForOffline } from "@/modules/offline/components/keep-for-offline";
import { requireCompetitions } from "@/modules/competitions/access";
import { GAME_STATUS_LABELS } from "@/modules/competitions/catalog";
import { FormChips } from "@/modules/competitions/components/charts";
import { sportEvents } from "@/modules/competitions/events";
import { hasSuspensions, scoreWord, sheetKind } from "@/modules/competitions/sport-rules";
import { OUTCOME_LABELS, outcome, streakText, teamRecord } from "@/modules/competitions/stats";

export const metadata: Metadata = { title: "Competición" };

export default function CompetitionPage(props: PageProps<"/club/[club]/competicion">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Competition params={props.params} />
    </Suspense>
  );
}

async function Competition({ params }: { params: PageProps<"/club/[club]/competicion">["params"] }) {
  const { club } = await params;
  const { ctx, manage, team } = await requireCompetitions(club);
  return team ? <Games ctx={ctx} manage={manage} /> : <Meets ctx={ctx} manage={manage} />;
}

type Ctx = Awaited<ReturnType<typeof requireCompetitions>>["ctx"];

// ------------------------------------------------------------------ partidos

async function Games({ ctx, manage }: { ctx: Ctx; manage: boolean }) {
  const supabase = await createClient();
  const [{ data: games }, { data: groups }] = await Promise.all([
    supabase
      .from("games")
      .select("id, opponent, is_home, starts_at, competition, status, score_for, score_against, group_id")
      .eq("club_id", ctx.clubId)
      .order("starts_at", { ascending: true }),
    supabase.from("groups").select("id, name").eq("club_id", ctx.clubId),
  ]);
  const groupName = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const kind = sheetKind(ctx.sport);
  const list = games ?? [];
  const now = new Date().toISOString();
  const upcoming = list.filter((g) => g.status === "scheduled" && g.starts_at >= now);
  const pending = list.filter((g) => g.status === "scheduled" && g.starts_at < now);
  const played = list.filter((g) => g.status !== "scheduled").reverse();
  const record = teamRecord(
    list.filter((g) => g.status === "played" && g.score_for !== null && g.score_against !== null) as {
      id: string;
      starts_at: string;
      score_for: number;
      score_against: number;
    }[],
  );

  const row = (g: (typeof list)[number]) => {
    const res = g.status === "played" && g.score_for !== null && g.score_against !== null ? outcome({ score_for: g.score_for, score_against: g.score_against }) : null;
    const [home, away] = g.is_home ? [ctx.branding.displayName, g.opponent] : [g.opponent, ctx.branding.displayName];
    const [h, a] = g.is_home ? [g.score_for, g.score_against] : [g.score_against, g.score_for];
    return (
      <li key={g.id}>
        <Link
          href={`/club/${ctx.slug}/competicion/partido/${g.id}`}
          className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-5 hover:bg-muted/60"
        >
          <span className="min-w-0">
            <span className="display block truncate text-2xl md:text-3xl">
              {home} <span className="text-muted-foreground">–</span> {away}
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">
              {formatDateTime(g.starts_at, ctx.timezone)}
              {g.competition ? ` · ${g.competition}` : ""}
              {g.group_id && groupName.get(g.group_id) ? ` · ${groupName.get(g.group_id)}` : ""}
            </span>
          </span>
          <span className="flex items-center gap-4">
            {res ? (
              <span className="flex items-center gap-3">
                <span className="figure text-3xl">
                  {h}–{a}
                </span>
                <span className={cn("display text-base", res === "win" ? "text-primary" : "text-muted-foreground")}>{OUTCOME_LABELS[res]}</span>
              </span>
            ) : (
              <span className="display text-lg text-muted-foreground">{GAME_STATUS_LABELS[g.status]}</span>
            )}
            <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </Link>
      </li>
    );
  };

  // Matches of the next 24 hours: their live page opens without signal too.
  const soon = new Date(Date.parse(now) + 86_400_000).toISOString();
  const keep = manage
    ? list.filter((g) => g.status === "scheduled" && g.starts_at <= soon && g.starts_at >= new Date(Date.parse(now) - 4 * 3_600_000).toISOString())
    : [];

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <KeepForOffline urls={keep.map((g) => `/club/${ctx.slug}/competicion/partido/${g.id}/directo`)} />
      <PageHeader title="Partidos" description="Convocatorias, resultados y estadísticas de la temporada.">
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link href={`/club/${ctx.slug}/competicion/estadisticas`}>Estadísticas</Link>
          </Button>
          {hasSuspensions(kind) ? (
            <Button asChild variant="outline">
              <Link href={`/club/${ctx.slug}/competicion/sanciones`}>Tarjetas y sanciones</Link>
            </Button>
          ) : null}
          {kind === "rugby" ? (
            <Button asChild variant="outline">
              <Link href={`/club/${ctx.slug}/competicion/conmociones`}>Conmociones</Link>
            </Button>
          ) : null}
          {manage ? (
            <Button asChild>
              <Link href={`/club/${ctx.slug}/competicion/nuevo`}>Nuevo partido</Link>
            </Button>
          ) : null}
        </div>
      </PageHeader>

      {record.played > 0 ? (
        <section aria-label="Resumen de la temporada" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Jugados" value={String(record.played)} sub={`${record.wins} V · ${record.draws} E · ${record.losses} D`} />
          <Stat label={scoreWord(kind)} value={`${record.scored}–${record.conceded}`} sub="a favor y en contra" />
          <Stat label="Racha" value={record.current ? String(record.current.length) : "—"} sub={streakText(record.current)} />
          <div className="panel grid content-start gap-3 p-6">
            <span className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">Últimos</span>
            <FormChips form={record.form} />
          </div>
        </section>
      ) : null}

      {list.length === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">
          Todavía no hay partidos.{manage ? " Crea el primero con «Nuevo partido» y haz la convocatoria." : ""}
        </p>
      ) : null}

      {pending.length > 0 && manage ? (
        <section aria-labelledby="c-pending" className="grid gap-4">
          <h2 id="c-pending" className="display text-3xl">
            Falta el resultado
          </h2>
          <ul className="border-t border-border">{pending.map(row)}</ul>
        </section>
      ) : null}
      {upcoming.length > 0 ? (
        <section aria-labelledby="c-next" className="grid gap-4">
          <h2 id="c-next" className="display text-3xl">
            Próximos
          </h2>
          <ul className="border-t border-border">{upcoming.map(row)}</ul>
        </section>
      ) : null}
      {played.length > 0 ? (
        <section aria-labelledby="c-played" className="grid gap-4">
          <h2 id="c-played" className="display text-3xl text-muted-foreground">
            Jugados
          </h2>
          <ul className="border-t border-border">{played.map(row)}</ul>
        </section>
      ) : null}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="panel grid content-start gap-2 p-6">
      <span className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">{label}</span>
      <span className="figure text-5xl">{value}</span>
      <span className="text-sm text-muted-foreground">{sub}</span>
    </div>
  );
}

// ------------------------------------------------------------------ competiciones (marcas)

async function Meets({ ctx, manage }: { ctx: Ctx; manage: boolean }) {
  const supabase = await createClient();
  const [{ data: meets }, { data: results }] = await Promise.all([
    supabase.from("meets").select("id, name, held_on, place, pool_length").eq("club_id", ctx.clubId).order("held_on", { ascending: false }),
    supabase.from("meet_results").select("meet_id").eq("club_id", ctx.clubId),
  ]);
  const count = new Map<string, number>();
  for (const r of results ?? []) count.set(r.meet_id, (count.get(r.meet_id) ?? 0) + 1);
  const hasEvents = sportEvents(ctx.sport).length > 0;
  const d = (iso: string) => formatDate(`${iso}T12:00:00Z`, ctx.timezone);

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <PageHeader title="Competiciones" description="Pruebas, marcas y marcas personales de tus deportistas.">
        <div className="flex flex-wrap gap-3">
          {hasEvents ? (
            <>
              <Button asChild variant="outline">
                <Link href={`/club/${ctx.slug}/competicion/marcas`}>Marcas personales</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href={`/club/${ctx.slug}/competicion/minimas`}>Mínimas</Link>
              </Button>
            </>
          ) : null}
          {manage ? (
            <Button asChild>
              <Link href={`/club/${ctx.slug}/competicion/nuevo`}>Nueva competición</Link>
            </Button>
          ) : null}
        </div>
      </PageHeader>
      {!hasEvents ? (
        <p className="panel p-8 text-lg text-muted-foreground">
          Las pruebas y marcas están disponibles para natación y atletismo. Para {ctx.terms.label.toLowerCase()} llegarán más adelante; de momento puedes apuntar las competiciones.
        </p>
      ) : null}
      {(meets ?? []).length === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">
          Todavía no hay competiciones.{manage ? " Crea la primera y apunta las marcas de cada deportista." : ""}
        </p>
      ) : (
        <ul className="border-t border-border">
          {(meets ?? []).map((m) => (
            <li key={m.id}>
              <Link
                href={`/club/${ctx.slug}/competicion/prueba/${m.id}`}
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-6 hover:bg-muted/60"
              >
                <span className="min-w-0">
                  <span className="display block truncate text-3xl">{m.name}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {d(m.held_on)}
                    {m.place ? ` · ${m.place}` : ""}
                    {m.pool_length ? ` · piscina de ${m.pool_length} m` : ""} · {count.get(m.id) ?? 0} marcas
                  </span>
                </span>
                <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
