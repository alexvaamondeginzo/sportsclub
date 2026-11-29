import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { deleteInjury } from "@/modules/coach/actions";
import { requireCoach } from "@/modules/coach/access";
import { INJURY_LABELS, type InjuryKind } from "@/modules/coach/catalog";
import { InjuryForm } from "@/modules/coach/components/injury-form";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Lesiones" };

export default function InjuriesPage(props: PageProps<"/club/[club]/entrenamientos/lesiones">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Injuries params={props.params} />
    </Suspense>
  );
}

async function Injuries({ params }: { params: PageProps<"/club/[club]/entrenamientos/lesiones">["params"] }) {
  const { club } = await params;
  const { ctx, manage } = await requireCoach(club);
  const supabase = await createClient();
  const today = localDate(new Date(), ctx.timezone);
  const [{ data: rows }, { data: players }] = await Promise.all([
    supabase
      .from("injuries")
      .select("id, player_id, kind, body_part, happened_on, expected_return_on, returned_on, notes, players!inner(first_name, last_name)")
      .eq("club_id", ctx.clubId)
      .order("happened_on", { ascending: false }),
    supabase.from("players").select("id, first_name, last_name, status").eq("club_id", ctx.clubId).in("status", ["active", "trial"]).order("first_name"),
  ]);
  const d = (day: string) => formatDate(`${day}T12:00:00Z`, ctx.timezone);
  const list = rows ?? [];
  const open = list.filter((r) => !r.returned_on || r.returned_on > today);
  const closed = list.filter((r) => r.returned_on && r.returned_on <= today);
  const name = (p: { first_name: string; last_name: string | null }) => `${p.first_name} ${p.last_name ?? ""}`.trim();

  const item = (r: (typeof list)[number]) => (
    <li key={r.id} className="grid gap-3 border-b border-border py-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <span>
          <span className="display block text-2xl">{name(r.players)}</span>
          <span className="block text-sm text-muted-foreground">
            {INJURY_LABELS[r.kind as InjuryKind]} · {r.body_part} · desde el {d(r.happened_on)}
          </span>
        </span>
        <span className="text-right">
          {r.returned_on && r.returned_on <= today ? (
            <span className="display text-xl text-primary">Recuperado el {d(r.returned_on)}</span>
          ) : (
            <span className="display text-xl text-destructive">{r.expected_return_on ? `Vuelta prevista el ${d(r.expected_return_on)}` : "Lesionado"}</span>
          )}
        </span>
      </div>
      {r.notes ? <p className="whitespace-pre-line text-muted-foreground">{r.notes}</p> : null}
      {manage ? (
        <details>
          <summary className="w-fit cursor-pointer text-sm underline underline-offset-4">{r.returned_on ? "Cambiar" : "Actualizar o dar el alta"}</summary>
          <div className="grid gap-4 pt-4">
            <InjuryForm
              slug={ctx.slug}
              players={[]}
              today={today}
              initial={{
                id: r.id,
                playerId: r.player_id,
                kind: r.kind,
                bodyPart: r.body_part,
                happenedOn: r.happened_on,
                expectedReturnOn: r.expected_return_on,
                returnedOn: r.returned_on,
                notes: r.notes,
              }}
            />
            <form action={deleteInjury}>
              <input type="hidden" name="slug" value={ctx.slug} />
              <input type="hidden" name="injuryId" value={r.id} />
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
      <BackLink href={`/club/${ctx.slug}/entrenamientos`}>Entrenamientos</BackLink>
      <PageHeader
        title="Lesiones"
        description="Mientras un jugador está lesionado sale como «no disponible» al pasar lista y al convocar. Para darle el alta, apunta el día desde el que está recuperado."
      />
      <p className="max-w-3xl text-sm text-muted-foreground">
        Es información de salud: solo la ven sus entrenadores, la dirección del club y su familia. Ante cualquier duda, manda el criterio médico.
      </p>
      {manage ? (
        <section aria-labelledby="t-new" className="grid gap-6">
          <SectionTitle id="t-new">Apuntar una lesión</SectionTitle>
          <InjuryForm slug={ctx.slug} today={today} players={(players ?? []).map((p) => ({ value: p.id, label: name(p) }))} />
        </section>
      ) : null}
      <section aria-labelledby="t-open" className="grid gap-4">
        <SectionTitle id="t-open">Lesionados ahora</SectionTitle>
        {open.length === 0 ? <p className="text-muted-foreground">Nadie está lesionado ahora mismo.</p> : <ul className="border-t border-border">{open.map(item)}</ul>}
      </section>
      {closed.length ? (
        <section aria-labelledby="t-closed" className="grid gap-4">
          <SectionTitle id="t-closed">Historial</SectionTitle>
          <ul className="border-t border-border">{closed.map(item)}</ul>
        </section>
      ) : null}
    </div>
  );
}
