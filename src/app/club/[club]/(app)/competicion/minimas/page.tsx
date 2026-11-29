import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { X } from "lucide-react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { PendingButton } from "@/components/forms/form-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { requireCompetitions } from "@/modules/competitions/access";
import { fullName } from "@/modules/competitions/catalog";
import { StandardForm } from "@/modules/competitions/components/sport-forms";
import { findEvent, formatMark, sportEvents, usesPool, windLegal } from "@/modules/competitions/events";
import { deleteStandard } from "@/modules/competitions/sport-actions";
import { meetsStandard, type Standard } from "@/modules/competitions/standards";

export const metadata: Metadata = { title: "Mínimas" };

export default function StandardsPage(props: PageProps<"/club/[club]/competicion/minimas">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Standards params={props.params} />
    </Suspense>
  );
}

const SEX = { female: "Chicas", male: "Chicos" } as const;

async function Standards({ params }: { params: PageProps<"/club/[club]/competicion/minimas">["params"] }) {
  const { club } = await params;
  const { ctx, manage, team } = await requireCompetitions(club);
  const events = sportEvents(ctx.sport);
  if (team || events.length === 0) notFound();
  const supabase = await createClient();
  const [{ data: standards }, { data: categories }, { data: results }, { data: players }] = await Promise.all([
    supabase.from("qualifying_standards").select("*").eq("club_id", ctx.clubId).order("label"),
    supabase.from("categories").select("id, name").eq("club_id", ctx.clubId).eq("active", true).order("sort"),
    supabase.from("meet_results").select("player_id, event, time_ms, distance_cm, score_milli, wind_ms, meets!inner(held_on, pool_length)").eq("club_id", ctx.clubId),
    supabase.from("players").select("id, first_name, last_name, sex, category_id").eq("club_id", ctx.clubId),
  ]);
  const list = (standards ?? []) as Standard[];
  const catName = new Map((categories ?? []).map((c) => [c.id, c.name]));
  const person = new Map((players ?? []).map((p) => [p.id, p]));
  const pool = usesPool(ctx.sport);

  // Who has reached each standard (best legal mark of each athlete).
  const reached = new Map<string, Set<string>>();
  for (const r of results ?? []) {
    const ev = findEvent(ctx.sport, r.event);
    const p = person.get(r.player_id);
    if (!ev || !p || windLegal(r.wind_ms) === false) continue;
    for (const s of list) {
      const res = { event: r.event, kind: ev.kind, value: r.time_ms ?? r.distance_cm ?? r.score_milli ?? 0, poolLength: r.meets.pool_length, heldOn: r.meets.held_on, sex: p.sex, categoryId: p.category_id };
      if (!meetsStandard(res, s)) continue;
      if (!reached.has(s.id)) reached.set(s.id, new Set());
      reached.get(s.id)!.add(r.player_id);
    }
  }

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <BackLink href={`/club/${ctx.slug}/competicion`}>Competiciones</BackLink>
      <PageHeader
        title="Mínimas"
        description="Las marcas que pide cada campeonato. Cuando un deportista llega a una, su marca sale con la etiqueta «Mínima». Las marcas con viento de más de +2,0 m/s no cuentan."
      />

      {manage ? (
        <section aria-labelledby="t-new" className="grid gap-6">
          <SectionTitle id="t-new">Añadir una mínima</SectionTitle>
          <StandardForm
            slug={ctx.slug}
            pool={pool}
            events={events.map((e) => ({ value: e.key, label: e.label, kind: e.kind }))}
            categories={(categories ?? []).map((c) => ({ value: c.id, label: c.name }))}
          />
        </section>
      ) : null}

      <section aria-labelledby="t-list" className="grid gap-4">
        <SectionTitle id="t-list">Mínimas del club</SectionTitle>
        {list.length === 0 ? <p className="text-muted-foreground">Todavía no hay mínimas.{manage ? " Añade la primera arriba." : ""}</p> : null}
        <ul className="border-t border-border">
          {list.map((s) => {
            const who = [...(reached.get(s.id) ?? [])].map((id) => fullName(person.get(id)!)).sort();
            return (
              <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 border-b border-border py-4">
                <span className="min-w-0">
                  <span className="block font-medium">
                    {s.label} · {findEvent(ctx.sport, s.event)?.label ?? s.event}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {[s.sex ? SEX[s.sex] : "Todos", s.category_id ? catName.get(s.category_id) : null, s.pool_length ? `piscina de ${s.pool_length} m` : null, s.valid_until ? `hasta el ${formatDate(`${s.valid_until}T12:00:00Z`, ctx.timezone)}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <span className="block text-sm">{who.length ? `La tienen: ${who.join(", ")}` : "Nadie la tiene todavía."}</span>
                </span>
                <span className="figure text-2xl">{formatMark(s)}</span>
                {manage ? (
                  <form action={deleteStandard}>
                    <input type="hidden" name="slug" value={ctx.slug} />
                    <input type="hidden" name="standardId" value={s.id} />
                    <PendingButton aria-label={`Borrar la mínima ${s.label}`} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                      <X className="size-4" aria-hidden />
                    </PendingButton>
                  </form>
                ) : (
                  <span />
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
