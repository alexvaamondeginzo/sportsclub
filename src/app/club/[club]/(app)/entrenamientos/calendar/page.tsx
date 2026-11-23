import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { removeClosure } from "@/modules/training/actions";
import { ClosureForm, DeadlineForm } from "@/modules/training/components/calendar-forms";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Calendario del club" };

export default function CalendarPage(props: PageProps<"/club/[club]/entrenamientos/calendar">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Calendar params={props.params} />
    </Suspense>
  );
}

async function Calendar({ params }: { params: PageProps<"/club/[club]/entrenamientos/calendar">["params"] }) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("training") || !can(ctx, "training.manage.all")) notFound();
  const supabase = await createClient();
  const today = localDate(new Date(), ctx.timezone);
  const [{ data: closures }, { data: clubRow }] = await Promise.all([
    supabase.from("club_closures").select("id, starts_on, ends_on, reason").eq("club_id", ctx.clubId).gte("ends_on", today).order("starts_on"),
    supabase.from("clubs").select("rsvp_close_hours, training_reminders").eq("id", ctx.clubId).maybeSingle(),
  ]);
  const d = (iso: string) => formatDate(`${iso}T12:00:00Z`, ctx.timezone);

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-20">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/entrenamientos`}>Entrenamientos</BackLink>
        <PageHeader title="Calendario del club" description="Días sin entrenamiento y hasta cuándo pueden avisar las familias." />
      </div>

      <section aria-labelledby="t-closed" className="grid gap-8">
        <SectionTitle id="t-closed">Días sin entrenamiento</SectionTitle>
        <p className="max-w-3xl text-muted-foreground">
          Festivos, vacaciones o cierres de la instalación. Las sesiones de esos días se cancelan con el motivo, y no se vuelven a crear. Si quitas el día,
          vuelven.
        </p>
        {(closures ?? []).length > 0 ? (
          <ul className="border-t border-border">
            {(closures ?? []).map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-4 border-b border-border py-5">
                <span className="display min-w-0 flex-1 text-3xl">{c.reason}</span>
                <span className="text-muted-foreground">{c.starts_on === c.ends_on ? d(c.starts_on) : `${d(c.starts_on)} – ${d(c.ends_on)}`}</span>
                <form action={removeClosure}>
                  <input type="hidden" name="slug" value={ctx.slug} />
                  <input type="hidden" name="closureId" value={c.id} />
                  <Button type="submit" variant="ghost" size="sm">
                    Quitar
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">No hay días sin entrenamiento próximos.</p>
        )}
        <div className="panel p-6 sm:p-8">
          <ClosureForm slug={ctx.slug} today={today} />
        </div>
      </section>

      {can(ctx, "club.manage") ? (
        <section aria-labelledby="t-deadline" className="grid gap-8">
          <SectionTitle id="t-deadline">Convocatoria</SectionTitle>
          <p className="max-w-3xl text-muted-foreground">
            Se cuenta con que cada jugador va. Las familias avisan si no puede ir, hasta este momento. Si activas el correo,
            esa misma mañana les llega un «¿Vienes?» con dos botones (Va / No va) que funcionan sin entrar en la app.
          </p>
          <DeadlineForm slug={ctx.slug} hours={clubRow?.rsvp_close_hours ?? 0} reminders={clubRow?.training_reminders ?? false} />
        </section>
      ) : null}
    </div>
  );
}
