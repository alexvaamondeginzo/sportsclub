import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { X } from "lucide-react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { ConfirmButton } from "@/components/forms/confirm-button";
import { PendingButton } from "@/components/forms/form-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { deleteMark, deleteMeet } from "@/modules/competitions/actions";
import { deleteRelay } from "@/modules/competitions/sport-actions";
import { RelayForm } from "@/modules/competitions/components/sport-forms";
import { standardsMet, type Standard } from "@/modules/competitions/standards";
import { requireCompetitions } from "@/modules/competitions/access";
import { fullName } from "@/modules/competitions/catalog";
import { MarkForm, MeetForm } from "@/modules/competitions/components/competition-forms";
import { findEvent, formatMark, formatScore, formatTime, formatWind, relayEvents, sportEvents, usesDE, usesPool, usesWind, windLegal } from "@/modules/competitions/events";
import { isPersonalBest, personalBests } from "@/modules/competitions/stats";

export const metadata: Metadata = { title: "Competición" };

export default function MeetPage(props: PageProps<"/club/[club]/competicion/prueba/[meetId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Meet params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Meet({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/competicion/prueba/[meetId]">["params"];
  searchParams: PageProps<"/club/[club]/competicion/prueba/[meetId]">["searchParams"];
}) {
  const { club, meetId } = await params;
  const sp = await searchParams;
  const { ctx, manage, team } = await requireCompetitions(club);
  if (team || !/^[0-9a-f-]{36}$/i.test(meetId)) notFound();
  const supabase = await createClient();
  const { data: m } = await supabase.from("meets").select("*").eq("id", meetId).eq("club_id", ctx.clubId).maybeSingle();
  if (!m) notFound();

  const [{ data: results }, { data: players }, { data: standards }, { data: relays }] = await Promise.all([
    // All the visible marks of the club: they say which ones here are personal bests.
    supabase
      .from("meet_results")
      .select("id, player_id, event, time_ms, distance_cm, score_milli, d_score_milli, e_score_milli, penalty_milli, wind_ms, position, meet_id, meets!inner(held_on, pool_length)")
      .eq("club_id", ctx.clubId),
    supabase.from("players").select("id, first_name, last_name, status, sex, category_id").eq("club_id", ctx.clubId).order("first_name"),
    supabase.from("qualifying_standards").select("*").eq("club_id", ctx.clubId),
    supabase.from("meet_relays").select("id, event, team_name, time_ms, position, meet_relay_legs(leg, player_id)").eq("meet_id", meetId).eq("club_id", ctx.clubId),
  ]);
  const relayList = relayEvents(ctx.sport);
  const person = new Map((players ?? []).map((p) => [p.id, p]));
  const metFor = (r: { event: string; player_id: string; time_ms: number | null; distance_cm: number | null; score_milli: number | null; wind_ms: number | null }) => {
    const ev = findEvent(ctx.sport, r.event);
    if (!ev || windLegal(r.wind_ms) === false) return [];
    const p = person.get(r.player_id);
    return standardsMet(
      { event: r.event, kind: ev.kind, value: r.time_ms ?? r.distance_cm ?? r.score_milli ?? 0, poolLength: m.pool_length, heldOn: m.held_on, sex: p?.sex ?? null, categoryId: p?.category_id ?? null },
      (standards ?? []) as Standard[],
    );
  };
  const pool = usesPool(ctx.sport);
  const rows = (results ?? []).map((r) => ({ ...r, held_on: r.meets.held_on, pool_length: r.meets.pool_length }));
  const bests = personalBests(rows, pool);
  const here = rows.filter((r) => r.meet_id === m.id);
  const name = new Map((players ?? []).map((p) => [p.id, fullName(p)]));
  const events = sportEvents(ctx.sport);
  const order = new Map(events.map((e, i) => [e.key, i]));
  const byEvent = new Map<string, typeof here>();
  for (const r of [...here].sort((a, b) => (a.position ?? 999) - (b.position ?? 999) || (a.time_ms ?? 0) - (b.time_ms ?? 0) || (b.distance_cm ?? 0) - (a.distance_cm ?? 0) || (b.score_milli ?? 0) - (a.score_milli ?? 0))) {
    byEvent.set(r.event, [...(byEvent.get(r.event) ?? []), r]);
  }
  const eventKeys = [...byEvent.keys()].sort((a, b) => (order.get(a) ?? 999) - (order.get(b) ?? 999));

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <BackLink href={`/club/${ctx.slug}/competicion`}>Competiciones</BackLink>
      <PageHeader
        title={m.name}
        meta={
          <>
            {formatDate(`${m.held_on}T12:00:00Z`, ctx.timezone)}
            {m.place ? `, ${m.place}` : ""}
            {m.pool_length ? `, piscina de ${m.pool_length} m` : ""}
          </>
        }
      />
      {sp.creada ? <p role="status" className="panel p-5">Competición creada. Ahora apunta las marcas.</p> : null}
      {m.notes ? <p className="max-w-3xl text-lg whitespace-pre-line text-muted-foreground">{m.notes}</p> : null}

      {manage && events.length > 0 ? (
        <section aria-labelledby="t-add" className="grid gap-6">
          <SectionTitle id="t-add">Apuntar marca</SectionTitle>
          <MarkForm
            slug={ctx.slug}
            meetId={m.id}
            players={(players ?? []).filter((p) => p.status === "active" || p.status === "trial").map((p) => ({ value: p.id, label: fullName(p) }))}
            events={events.map((e) => ({ value: e.key, label: e.label, kind: e.kind, wind: usesWind(e.key), de: usesDE(e.key) }))}
          />
        </section>
      ) : null}

      <section aria-labelledby="t-results" className="grid gap-8">
        <SectionTitle id="t-results">Marcas</SectionTitle>
        {eventKeys.length === 0 ? <p className="text-muted-foreground">Todavía no hay marcas{manage ? "" : " de los tuyos"} en esta competición.</p> : null}
        {eventKeys.map((key) => (
          <div key={key} className="grid gap-2">
            <h3 className="display text-2xl">{findEvent(ctx.sport, key)?.label ?? key}</h3>
            <ul className="border-t border-border">
              {byEvent.get(key)!.map((r) => (
                <li key={r.id} className="grid grid-cols-[3rem_minmax(0,1fr)_auto_auto] items-center gap-4 border-b border-border py-3">
                  <span className="figure text-xl text-muted-foreground">{r.position ? `${r.position}º` : "—"}</span>
                  <span className="min-w-0 truncate font-medium">{name.get(r.player_id) ?? "Deportista"}</span>
                  <span className="flex flex-wrap items-center justify-end gap-3">
                    {metFor(r).map((label) => (
                      <span key={label} className="rounded-full border border-primary px-2.5 py-0.5 text-xs font-semibold text-primary uppercase">
                        Mínima: {label}
                      </span>
                    ))}
                    {r.wind_ms !== null ? (
                      <span className={windLegal(r.wind_ms) ? "text-sm text-muted-foreground" : "text-sm font-semibold text-destructive"}>
                        {formatWind(r.wind_ms)}
                        {windLegal(r.wind_ms) ? "" : ", no homologable"}
                      </span>
                    ) : null}
                    {r.d_score_milli !== null && r.e_score_milli !== null ? (
                      <span className="text-sm text-muted-foreground">
                        D {formatScore(r.d_score_milli)} + E {formatScore(r.e_score_milli)}
                        {r.penalty_milli ? ` − ${formatScore(r.penalty_milli)}` : ""}
                      </span>
                    ) : null}
                    {isPersonalBest(r, bests, pool) ? (
                      <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground uppercase">Mejor marca</span>
                    ) : null}
                    <span className="figure text-2xl">{formatMark(r)}</span>
                  </span>
                  {manage ? (
                    <form action={deleteMark}>
                      <input type="hidden" name="slug" value={ctx.slug} />
                      <input type="hidden" name="resultId" value={r.id} />
                      <PendingButton aria-label={`Borrar la marca de ${name.get(r.player_id) ?? "este deportista"}`} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                        <X className="size-4" aria-hidden />
                      </PendingButton>
                    </form>
                  ) : (
                    <span />
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {relayList.length > 0 && (manage || (relays ?? []).length > 0) ? (
        <section aria-labelledby="t-relays" className="grid gap-6">
          <SectionTitle id="t-relays">Relevos</SectionTitle>
          {(relays ?? []).length === 0 ? <p className="text-muted-foreground">Todavía no hay relevos en esta competición.</p> : null}
          <ul className="border-t border-border">
            {(relays ?? [])
              .sort((a, b) => a.event.localeCompare(b.event) || (a.position ?? 999) - (b.position ?? 999))
              .map((r) => (
                <li key={r.id} className="grid grid-cols-[3rem_minmax(0,1fr)_auto_auto] items-center gap-4 border-b border-border py-3">
                  <span className="figure text-xl text-muted-foreground">{r.position ? `${r.position}º` : "—"}</span>
                  <span className="min-w-0">
                    <span className="block font-medium">
                      {relayList.find((e) => e.key === r.event)?.label ?? r.event}, {r.team_name}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {[...r.meet_relay_legs]
                        .sort((a, b) => a.leg - b.leg)
                        .map((l) => name.get(l.player_id) ?? "Deportista")
                        .join(", ")}
                    </span>
                  </span>
                  <span className="figure text-2xl">{r.time_ms ? formatTime(r.time_ms) : "—"}</span>
                  {manage ? (
                    <form action={deleteRelay}>
                      <input type="hidden" name="slug" value={ctx.slug} />
                      <input type="hidden" name="relayId" value={r.id} />
                      <PendingButton aria-label={`Borrar el relevo ${r.team_name}`} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                        <X className="size-4" aria-hidden />
                      </PendingButton>
                    </form>
                  ) : (
                    <span />
                  )}
                </li>
              ))}
          </ul>
          {manage ? (
            <RelayForm
              slug={ctx.slug}
              meetId={m.id}
              events={relayList.map((e) => ({ value: e.key, label: e.label }))}
              players={(players ?? []).filter((p) => p.status === "active" || p.status === "trial").map((p) => ({ value: p.id, label: fullName(p) }))}
            />
          ) : null}
        </section>
      ) : null}

      {manage ? (
        <section aria-labelledby="t-edit" className="grid gap-6">
          <SectionTitle id="t-edit">Datos de la competición</SectionTitle>
          <MeetForm slug={ctx.slug} pool={pool} initial={{ id: m.id, name: m.name, day: m.held_on, place: m.place, pool: m.pool_length, notes: m.notes }} />
          <form action={deleteMeet}>
            <input type="hidden" name="slug" value={ctx.slug} />
            <input type="hidden" name="meetId" value={m.id} />
            <ConfirmButton variant="outline" question="Se borran la competición y todas sus marcas.">
                Borrar competición y sus marcas
              </ConfirmButton>
          </form>
        </section>
      ) : null}
    </div>
  );
}
