import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { publicEnv } from "@/core/env";
import { requireTenant } from "@/core/tenant/context";
import { CalendarLinkForm } from "@/modules/families/components/forms";
import { myPlayers } from "@/modules/families/queries";
import { PushToggle } from "@/modules/notifications/components/push-toggle";
import { CONSENTS, CONSENT_KINDS } from "@/modules/players/catalog";
import { RsvpButton } from "@/modules/training/components/rsvp-button";
import { addDays, dayLabel, isIsoDate, localDate, localTime, mondayOf, weekLabel } from "@/modules/training/time";
import { formatEuros } from "@/modules/treasury/money";

export const metadata: Metadata = { title: "Mi semana" };

export default function WeekPage(props: PageProps<"/club/[club]/mi-semana">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Week params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

type Item = { at: string; key: string; kind: "session" | "game" | "charge"; node: React.ReactNode };

async function Week({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/mi-semana">["params"];
  searchParams: PageProps<"/club/[club]/mi-semana">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const ctx = await requireTenant(club);
  const tz = ctx.timezone;
  const today = localDate(new Date(), tz);
  const monday = mondayOf(isIsoDate(sp.semana) ? sp.semana : today);
  const sunday = addDays(monday, 6);
  const base = `/club/${ctx.slug}/mi-semana`;
  const mine = await myPlayers(ctx.clubId);
  const ids = mine.map((p) => p.id);
  const several = mine.length > 1;
  const name = new Map(mine.map((p) => [p.id, p.first_name]));
  const supabase = await createClient();
  const from = new Date(`${addDays(monday, -1)}T00:00:00Z`).toISOString();
  const to = new Date(`${addDays(monday, 8)}T00:00:00Z`).toISOString();

  const [memberships, sessions, rsvps, games, callups, charges, consents, feed, clubRow] = await Promise.all([
    ids.length ? supabase.from("group_players").select("group_id, player_id").in("player_id", ids) : Promise.resolve({ data: [] }),
    ids.length && ctx.modules.has("training") ? supabase.rpc("club_sessions", { p_club: ctx.clubId, p_from: from, p_to: to }) : Promise.resolve({ data: [] }),
    ids.length ? supabase.from("session_rsvps").select("session_id, player_id, response").in("player_id", ids) : Promise.resolve({ data: [] }),
    ids.length && ctx.modules.has("competitions")
      ? supabase.from("games").select("id, group_id, opponent, is_home, starts_at, place, status, score_for, score_against").eq("club_id", ctx.clubId).gte("starts_at", from).lt("starts_at", to)
      : Promise.resolve({ data: [] }),
    ids.length && ctx.modules.has("competitions") ? supabase.from("game_players").select("game_id, player_id, starter").in("player_id", ids) : Promise.resolve({ data: [] }),
    ids.length && ctx.modules.has("treasury")
      ? supabase.from("charges").select("id, player_id, description, amount_cents, due_on, status").in("player_id", ids).in("status", ["pending", "partially_paid"]).lte("due_on", sunday).order("due_on")
      : Promise.resolve({ data: [] }),
    ids.length ? supabase.from("consents").select("player_id, kind").in("player_id", ids).is("revoked_at", null) : Promise.resolve({ data: [] }),
    supabase.from("calendar_feeds").select("id").eq("club_id", ctx.clubId).maybeSingle(),
    supabase.from("clubs").select("rsvp_close_hours").eq("id", ctx.clubId).maybeSingle(),
  ]);

  const groupsOf = new Map<string, string[]>();
  for (const m of memberships.data ?? []) groupsOf.set(m.group_id, [...(groupsOf.get(m.group_id) ?? []), m.player_id]);
  const no = new Set((rsvps.data ?? []).filter((r) => r.response === "no").map((r) => `${r.session_id}:${r.player_id}`));
  const closeMs = (clubRow.data?.rsvp_close_hours ?? 0) * 3_600_000;
  const now = new Date().getTime();
  const inWeek = (iso: string) => {
    const d = localDate(iso, tz);
    return d >= monday && d <= sunday;
  };

  const items: Item[] = [];
  for (const s of (sessions.data ?? []).filter((s) => inWeek(s.starts_at))) {
    for (const pid of groupsOf.get(s.group_id) ?? []) {
      const cancelled = s.status === "cancelled";
      items.push({
        at: s.starts_at,
        key: `s:${s.id}:${pid}`,
        kind: "session",
        node: (
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0">
              <p className="text-lg">
                <span className="tabular-nums">{localTime(s.starts_at, tz)}</span> · Entrenamiento{several ? ` de ${name.get(pid)}` : ""}
              </p>
              <p className="text-sm text-muted-foreground">
                {[s.group_name, s.venue_name, s.court_name].filter(Boolean).join(" · ")}
              </p>
            </div>
            {cancelled ? (
              <Badge variant="outline">Cancelado{s.cancelled_reason ? `: ${s.cancelled_reason}` : ""}</Badge>
            ) : new Date(s.ends_at).getTime() < now ? null : (
              <RsvpButton
                slug={ctx.slug}
                sessionId={s.id}
                playerId={pid}
                attending={!no.has(`${s.id}:${pid}`)}
                open={new Date(s.starts_at).getTime() - closeMs > now}
                playerName={name.get(pid) ?? ""}
              />
            )}
          </div>
        ),
      });
    }
  }
  const calledBy = new Map<string, { player_id: string; starter: boolean }[]>();
  for (const c of callups.data ?? []) calledBy.set(c.game_id, [...(calledBy.get(c.game_id) ?? []), c]);
  for (const g of (games.data ?? []).filter((g) => inWeek(g.starts_at))) {
    const called = calledBy.get(g.id) ?? [];
    const followed = g.group_id ? (groupsOf.get(g.group_id) ?? []) : [];
    if (called.length === 0 && followed.length === 0) continue;
    items.push({
      at: g.starts_at,
      key: `g:${g.id}`,
      kind: "game",
      node: (
        <div className="grid gap-1">
          <p className="text-lg">
            <span className="tabular-nums">{localTime(g.starts_at, tz)}</span> · Partido {g.is_home ? "en casa" : "fuera"} contra {g.opponent}
            {g.status === "played" ? ` · ${g.score_for}–${g.score_against}` : ""}
          </p>
          <p className="text-sm text-muted-foreground">
            {[
              g.place,
              g.status === "cancelled"
                ? "Suspendido"
                : called.length
                  ? `Convocatoria: ${called.map((c) => `${name.get(c.player_id)}${c.starter ? " (titular)" : ""}`).join(", ")}`
                  : "Convocatoria todavía sin publicar",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      ),
    });
  }
  const overdue = (charges.data ?? []).filter((c) => c.due_on < monday);
  for (const c of (charges.data ?? []).filter((c) => c.due_on >= monday)) {
    items.push({
      at: `${c.due_on}T23:59:00Z`,
      key: `c:${c.id}`,
      kind: "charge",
      node: (
        <p className="text-lg">
          Vence: {c.description}
          {several ? ` (${name.get(c.player_id)})` : ""} · <span className="tabular-nums">{formatEuros(c.amount_cents)}</span>
        </p>
      ),
    });
  }
  const given = new Map<string, Set<string>>();
  for (const c of consents.data ?? []) given.set(c.player_id, (given.get(c.player_id) ?? new Set()).add(c.kind));
  const missingRequired = mine.filter((p) => p.canManage && CONSENT_KINDS.some((k) => CONSENTS[k].required && !given.get(p.id)?.has(k)));

  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const byDay = new Map(days.map((d) => [d, items.filter((i) => (i.kind === "charge" ? i.at.slice(0, 10) : localDate(i.at, tz)) === d).sort((a, b) => a.at.localeCompare(b.at))]));
  const q = (m: string) => `${base}?semana=${m}`;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <PageHeader
        title="Mi semana"
        description={mine.length ? `Entrenamientos, partidos y pagos de ${mine.map((p) => p.first_name).join(", ")}.` : "Aquí verás la semana de tus jugadores."}
      >
        {mine.length ? (
          <Link href={`/club/${ctx.slug}/carnet`} className="display inline-flex h-12 items-center rounded-full border border-input px-6 text-lg hover:bg-foreground hover:text-background">
            {mine.length === 1 ? "Carnet" : "Carnets"}
          </Link>
        ) : null}
      </PageHeader>

      {mine.length === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">Todavía no tienes ningún jugador vinculado. Pide al club que te invite desde su ficha.</p>
      ) : null}

      {overdue.length || missingRequired.length ? (
        <section aria-label="Pendiente" className="grid gap-3">
          {overdue.length ? (
            <Link href={`/club/${ctx.slug}/pagos`} className="panel flex flex-wrap items-center justify-between gap-3 p-5 hover:ring-1 hover:ring-foreground">
              <span className="text-lg">
                {overdue.length === 1 ? "Tienes 1 pago vencido" : `Tienes ${overdue.length} pagos vencidos`} ·{" "}
                <span className="tabular-nums">{formatEuros(overdue.reduce((a, c) => a + c.amount_cents, 0))}</span>
              </span>
              <ArrowRight className="size-5" aria-hidden strokeWidth={1.5} />
            </Link>
          ) : null}
          {missingRequired.map((p) => (
            <Link key={p.id} href={`/club/${ctx.slug}/gestion/jugadores/${p.id}`} className="panel flex flex-wrap items-center justify-between gap-3 p-5 hover:ring-1 hover:ring-foreground">
              <span className="text-lg">Falta una autorización obligatoria de {p.first_name}</span>
              <ArrowRight className="size-5" aria-hidden strokeWidth={1.5} />
            </Link>
          ))}
        </section>
      ) : null}

      {mine.length ? (
        <section aria-labelledby="t-week" className="grid gap-8">
          <div className="flex flex-wrap items-center gap-2">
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
          {items.length === 0 ? <p className="text-lg text-muted-foreground">Nada esta semana.</p> : null}
          <ol className="grid gap-8">
            {days
              .filter((d) => (byDay.get(d) ?? []).length > 0)
              .map((d) => (
                <li key={d} className="grid gap-3">
                  <h3 className={`text-2xl capitalize ${d === today ? "" : "text-foreground/80"}`}>
                    {dayLabel(d)}
                    {d === today ? " · hoy" : ""}
                  </h3>
                  <ul className="border-t border-border">
                    {(byDay.get(d) ?? []).map((i) => (
                      <li key={i.key} className="border-b border-border py-4">
                        {i.node}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
          </ol>
        </section>
      ) : null}

      <section aria-labelledby="t-tools" className="grid gap-6">
        <SectionTitle id="t-tools">En tu móvil y tu calendario</SectionTitle>
        <div className="grid gap-4 lg:grid-cols-2">
          <PushToggle vapidKey={publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY} />
          <div className="panel grid gap-3 p-6">
            <p className="display text-2xl">Calendario</p>
            <p className="text-muted-foreground">Añade los entrenamientos y partidos a Google Calendar, el calendario del iPhone u Outlook. Los cambios llegan solos.</p>
            <CalendarLinkForm slug={ctx.slug} hasFeed={Boolean(feed.data)} />
          </div>
        </div>
      </section>
    </div>
  );
}
