import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, HowItWorks, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { requireCompetitions } from "@/modules/competitions/access";
import { fullName, zonedParts } from "@/modules/competitions/catalog";
import { ConcussionForm } from "@/modules/competitions/components/sport-forms";
import { concussionStatus, MIN_DAYS_OUT, MINOR_SYMPTOM_FREE_DAYS } from "@/modules/competitions/concussion";
import { deleteConcussion } from "@/modules/competitions/sport-actions";
import { sheetKind } from "@/modules/competitions/sport-rules";

export const metadata: Metadata = { title: "Conmociones" };

export default function ConcussionsPage(props: PageProps<"/club/[club]/competicion/conmociones">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Concussions params={props.params} />
    </Suspense>
  );
}

async function Concussions({ params }: { params: PageProps<"/club/[club]/competicion/conmociones">["params"] }) {
  const { club } = await params;
  const { ctx, manage } = await requireCompetitions(club);
  if (sheetKind(ctx.sport) !== "rugby") notFound();
  const supabase = await createClient();
  const today = zonedParts(new Date().toISOString(), ctx.timezone).day;
  const [{ data: rows }, { data: players }, { data: games }] = await Promise.all([
    supabase
      .from("concussions")
      .select("id, player_id, game_id, happened_on, symptoms_cleared_on, medical_clearance_on, notes, players!inner(first_name, last_name, birth_date)")
      .eq("club_id", ctx.clubId)
      .order("happened_on", { ascending: false }),
    manage ? supabase.from("players").select("id, first_name, last_name, status").eq("club_id", ctx.clubId).order("first_name") : Promise.resolve({ data: [] }),
    manage
      ? supabase.from("games").select("id, opponent, starts_at").eq("club_id", ctx.clubId).lte("starts_at", new Date().toISOString()).order("starts_at", { ascending: false }).limit(30)
      : Promise.resolve({ data: [] }),
  ]);
  const d = (day: string) => formatDate(`${day}T12:00:00Z`, ctx.timezone);
  const list = (rows ?? []).map((c) => ({ ...c, status: concussionStatus(c, c.players.birth_date, today) }));
  const open = list.filter((c) => !c.status.canPlay);
  const closed = list.filter((c) => c.status.canPlay);
  const gameOptions = (games ?? []).map((g) => ({ value: g.id, label: `${g.opponent}, ${formatDate(g.starts_at, ctx.timezone)}` }));

  const item = (c: (typeof list)[number]) => (
    <li key={c.id} className="grid gap-3 border-b border-border py-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <span>
          <span className="display block text-2xl">{fullName(c.players)}</span>
          <span className="block text-sm text-muted-foreground">
            Golpe el {d(c.happened_on)}
            {c.symptoms_cleared_on ? `, sin síntomas desde el ${d(c.symptoms_cleared_on)}` : ""}
            {c.medical_clearance_on ? `, alta médica el ${d(c.medical_clearance_on)}` : ""}
          </span>
        </span>
        <span className="text-right">
          {c.status.canPlay ? (
            <span className="display text-xl text-primary">Puede jugar</span>
          ) : c.status.returnOn ? (
            <span className="display text-xl text-destructive">Vuelve el {d(c.status.returnOn)}</span>
          ) : (
            <span className="display text-xl text-destructive">No puede jugar</span>
          )}
          {!c.status.canPlay && c.status.missing.length ? (
            <span className="block text-sm text-muted-foreground">
              Falta {c.status.missing.join(" y ")}. Como pronto, el {d(c.status.earliest)}.
            </span>
          ) : null}
        </span>
      </div>
      {c.notes ? <p className="text-muted-foreground whitespace-pre-line">{c.notes}</p> : null}
      {manage ? (
        <details>
          <summary className="w-fit cursor-pointer text-sm underline underline-offset-4">Actualizar fechas</summary>
          <div className="grid gap-4 pt-4">
            <ConcussionForm
              slug={ctx.slug}
              players={[]}
              games={gameOptions}
              today={today}
              initial={{
                id: c.id,
                playerId: c.player_id,
                gameId: c.game_id,
                happenedOn: c.happened_on,
                symptomsClearedOn: c.symptoms_cleared_on,
                clearanceOn: c.medical_clearance_on,
                notes: c.notes,
              }}
            />
            <form action={deleteConcussion}>
              <input type="hidden" name="slug" value={ctx.slug} />
              <input type="hidden" name="concussionId" value={c.id} />
              <Button type="submit" variant="destructive" size="sm">
                Borrar este registro
              </Button>
            </form>
          </div>
        </details>
      ) : null}
    </li>
  );

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <BackLink href={`/club/${ctx.slug}/competicion`}>Partidos</BackLink>
      <PageHeader
        title="Conmociones"
      />
      <p className="max-w-3xl text-sm text-muted-foreground">
        Es información de salud: solo la ven quienes gestionan la competición y la familia del jugador. Ante cualquier duda, manda el criterio médico.
      </p>

      {manage ? (
        <section aria-labelledby="t-new" className="grid gap-6">
          <SectionTitle id="t-new">Apuntar una conmoción</SectionTitle>
          <ConcussionForm
            slug={ctx.slug}
            today={today}
            games={gameOptions}
            players={(players ?? []).filter((p) => p.status === "active" || p.status === "trial").map((p) => ({ value: p.id, label: fullName(p) }))}
          />
        </section>
      ) : null}

      <section aria-labelledby="t-open" className="grid gap-4">
        <SectionTitle id="t-open">En el protocolo</SectionTitle>
        {open.length === 0 ? <p className="text-muted-foreground">Nadie está ahora en el protocolo de conmoción.</p> : <ul className="border-t border-border">{open.map(item)}</ul>}
      </section>
      {closed.length > 0 ? (
        <section aria-labelledby="t-closed" className="grid gap-4">
          <SectionTitle id="t-closed">Ya pueden jugar</SectionTitle>
          <ul className="border-t border-border">{closed.map(item)}</ul>
        </section>
      ) : null}
      <HowItWorks title="Protocolo">
        <p>{`Protocolo de vuelta al juego de World Rugby para el rugby no profesional: al menos ${MIN_DAYS_OUT} días sin competir (el día del golpe es el día 0) y alta médica. Menores de 19 años, además, ${MINOR_SYMPTOM_FREE_DAYS} días sin síntomas. Mientras tanto, la app no deja convocarlo.`}</p>
      </HowItWorks>
    </div>
  );
}
