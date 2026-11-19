import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { cn } from "@/lib/utils";
import { cancelBooking } from "@/modules/bookings/actions";
import { getBookableCourts, getBookingSettings, requireBookings } from "@/modules/bookings/access";
import { buildSlots, zonedToUtc } from "@/modules/bookings/slots";
import { addDays, dayLabel, isIsoDate, localDate, localTime } from "@/modules/training/time";

export const metadata: Metadata = { title: "Reservas" };

export default function BookingsPage(props: PageProps<"/club/[club]/reservas">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Bookings params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Bookings({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/reservas">["params"];
  searchParams: PageProps<"/club/[club]/reservas">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const { ctx, manage } = await requireBookings(club);
  const now = new Date();
  const today = localDate(now, ctx.timezone);
  const day = isIsoDate(sp.dia) ? sp.dia : today;
  const base = `/club/${ctx.slug}/reservas`;

  const supabase = await createClient();
  const [settings, courts, { data: entries }, { data: mine }] = await Promise.all([
    getBookingSettings(ctx.clubId),
    getBookableCourts(ctx.clubId),
    supabase.rpc("court_day", { p_club: ctx.clubId, p_day: day }),
    supabase.rpc("my_bookings", { p_club: ctx.clubId }),
  ]);
  const slots = buildSlots(settings.open_time, settings.close_time, settings.slot_minutes);
  const lastDay = addDays(today, settings.days_ahead);
  const canBook = manage || settings.members_can_book;
  const strip = Array.from({ length: Math.min(settings.days_ahead, 13) + 1 }, (_, i) => addDays(today, i));
  const notice =
    sp.reservado === "1" ? "Reserva hecha." : sp.anulado === "1" ? "Reserva anulada." : typeof sp.error === "string" ? sp.error.slice(0, 200) : null;

  const cell = (courtId: string, slot: string) => {
    const from = new Date(zonedToUtc(day, slot, ctx.timezone)).getTime();
    const to = from + settings.slot_minutes * 60_000;
    const hit = (entries ?? []).find((e) => e.court_id === courtId && new Date(e.starts_at).getTime() < to && new Date(e.ends_at).getTime() > from);
    if (hit) {
      const first = new Date(hit.starts_at).getTime() >= from;
      const ownBooking = hit.mine && hit.kind === "member";
      const tone =
        hit.kind === "training"
          ? "bg-[color:var(--brand-fill)]/25 text-foreground"
          : ownBooking
            ? "bg-foreground text-background"
            : hit.kind === "member"
              ? "bg-muted text-muted-foreground"
              : "bg-muted text-muted-foreground";
      // Club bookings and blocks always show what they are for, even to whoever made them.
      const label = hit.kind !== "member" ? hit.label : ownBooking ? "Tu reserva" : manage ? (hit.booker ?? "Reservada") : "Reservada";
      return (
        <td key={courtId} className={cn("h-14 border-b border-l border-border px-3 text-sm", tone)}>
          {first ? <span className="line-clamp-2">{label}</span> : <span aria-hidden className="opacity-40">·</span>}
          {!first ? <span className="sr-only">{label}</span> : null}
        </td>
      );
    }
    const future = from > now.getTime();
    const allowed = future && canBook && (manage || day <= lastDay);
    return (
      <td key={courtId} className="h-14 border-b border-l border-border p-0">
        {allowed ? (
          <Link
            href={`${base}/new?pista=${courtId}&dia=${day}&hora=${slot}`}
            className="flex h-full w-full items-center px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={`Libre: reservar ${courts.find((c) => c.id === courtId)?.name ?? "pista"} a las ${slot}`}
          >
            Libre
          </Link>
        ) : (
          <span className="flex h-full items-center px-3 text-sm text-muted-foreground">{future ? "—" : ""}</span>
        )}
      </td>
    );
  };

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <PageHeader title="Reservas" description="Reserva pista dentro de las normas del club. Los entrenamientos bloquean su pista solos.">
        {manage ? (
          <Button asChild variant="outline">
            <Link href={`${base}/settings`}>Normas de reserva</Link>
          </Button>
        ) : null}
      </PageHeader>

      {notice ? (
        <p role={sp.error ? "alert" : "status"} className={cn("panel p-5 text-lg", sp.error && "text-destructive")}>
          {notice}
        </p>
      ) : null}

      {(mine ?? []).length > 0 ? (
        <section aria-labelledby="t-mine" className="grid grid-cols-[minmax(0,1fr)] gap-6">
          <SectionTitle id="t-mine">Tus reservas</SectionTitle>
          <ul className="border-t border-border">
            {(mine ?? []).map((b) => (
              <li
                key={b.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 border-b border-border py-4 sm:grid-cols-[13rem_9rem_minmax(0,1fr)_auto]"
              >
                <span className="display text-2xl capitalize">{dayLabel(localDate(b.starts_at, ctx.timezone))}</span>
                <span className="figure text-2xl max-sm:order-3">
                  {localTime(b.starts_at, ctx.timezone)}–{localTime(b.ends_at, ctx.timezone)}
                </span>
                <span className="min-w-0 text-muted-foreground max-sm:order-4 max-sm:col-span-2">
                  {b.venue_name} · {b.court_name}
                  {b.note ? ` · ${b.note}` : ""}
                </span>
                {b.can_cancel ? (
                  <form action={cancelBooking} className="max-sm:order-2">
                    <input type="hidden" name="slug" value={ctx.slug} />
                    <input type="hidden" name="bookingId" value={b.id} />
                    <input type="hidden" name="day" value={day} />
                    <Button type="submit" variant="ghost" size="sm">
                      Anular
                    </Button>
                  </form>
                ) : (
                  <span className="text-sm text-muted-foreground max-sm:order-2">Ya no se puede anular</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="t-day" className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`${base}?dia=${addDays(day, -1)}`} className="flex size-12 items-center justify-center rounded-full border border-input hover:bg-foreground hover:text-background" aria-label="Día anterior">
            <ArrowLeft className="size-5" aria-hidden strokeWidth={1.5} />
          </Link>
          <h2 id="t-day" className="px-3 text-[clamp(2rem,4vw,3rem)] capitalize">
            {day === today ? "Hoy · " : ""}
            {dayLabel(day)}
          </h2>
          <Link href={`${base}?dia=${addDays(day, 1)}`} className="flex size-12 items-center justify-center rounded-full border border-input hover:bg-foreground hover:text-background" aria-label="Día siguiente">
            <ArrowRight className="size-5" aria-hidden strokeWidth={1.5} />
          </Link>
        </div>
        <nav aria-label="Elegir día" className="no-scrollbar flex gap-2 overflow-x-auto">
          {strip.map((d) => (
            <Link
              key={d}
              href={`${base}?dia=${d}`}
              aria-current={d === day ? "date" : undefined}
              className={cn("display shrink-0 px-3 py-1.5 text-lg capitalize", d === day ? "bg-foreground text-background" : "text-muted-foreground ring-1 ring-input hover:text-foreground")}
            >
              {d === today ? "Hoy" : dayLabel(d).split(",")[0]}
            </Link>
          ))}
        </nav>

        {courts.length === 0 ? (
          <p className="panel p-8 text-lg text-muted-foreground">
            El club todavía no tiene pistas. {manage ? "Añádelas en Ajustes → Catálogos → Sedes y pistas." : ""}
          </p>
        ) : (
          <div className="relative overflow-x-auto border-t border-border">
            <table className="w-full min-w-[36rem] table-fixed border-collapse text-left">
              <caption className="sr-only">Ocupación de las pistas el {dayLabel(day)}</caption>
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 z-10 w-20 bg-background py-3 pr-3 text-sm font-normal text-muted-foreground">
                    Hora
                  </th>
                  {courts.map((c) => (
                    <th key={c.id} scope="col" className="border-l border-border px-3 py-3">
                      <span className="display block text-xl">{c.name}</span>
                      <span className="block text-xs font-normal text-muted-foreground">{c.venue}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {slots.map((s) => (
                  <tr key={s}>
                    <th scope="row" className="figure sticky left-0 z-10 border-b border-border bg-background pr-3 text-xl font-normal">
                      {s}
                    </th>
                    {courts.map((c) => cell(c.id, s))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {manage && (entries ?? []).some((e) => e.booking_id) ? (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
            <h3 className="display text-2xl">Reservas y bloqueos del día</h3>
            <ul className="border-t border-border">
              {(entries ?? [])
                .filter((e) => e.booking_id)
                .map((e) => (
                  <li
                    key={e.booking_id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 border-b border-border py-3 sm:grid-cols-[9rem_8rem_minmax(0,1fr)_auto]"
                  >
                    <span className="figure text-xl">
                      {localTime(e.starts_at, ctx.timezone)}–{localTime(e.ends_at, ctx.timezone)}
                    </span>
                    <span className="text-muted-foreground max-sm:order-3">{courts.find((c) => c.id === e.court_id)?.name}</span>
                    <span className="min-w-0 truncate max-sm:order-4">{e.kind === "member" ? (e.booker ?? "Reservada") : e.label}</span>
                    <form action={cancelBooking} className="max-sm:order-2">
                      <input type="hidden" name="slug" value={ctx.slug} />
                      <input type="hidden" name="bookingId" value={e.booking_id} />
                      <input type="hidden" name="day" value={day} />
                      <Button type="submit" variant="ghost" size="sm">
                        Anular
                      </Button>
                    </form>
                  </li>
                ))}
            </ul>
          </div>
        ) : null}
        <p className="text-sm text-muted-foreground">
          {settings.members_can_book
            ? `Hasta ${settings.days_ahead} días de antelación, ${settings.max_active} ${settings.max_active === 1 ? "reserva activa" : "reservas activas"} por persona. Se puede anular hasta ${settings.cancel_hours} h antes.`
            : "En este club las reservas las hace el propio club."}
        </p>
      </section>
    </div>
  );
}
