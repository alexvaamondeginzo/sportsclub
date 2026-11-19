import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getBookableCourts, getBookingSettings, requireBookings } from "@/modules/bookings/access";
import { BookForm } from "@/modules/bookings/components/booking-forms";
import { durationOptions, isHHMM } from "@/modules/bookings/slots";
import { dayLabel, isIsoDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Reservar pista" };

export default function NewBookingPage(props: PageProps<"/club/[club]/reservas/new">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <NewBooking params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function NewBooking({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/reservas/new">["params"];
  searchParams: PageProps<"/club/[club]/reservas/new">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const { ctx, manage } = await requireBookings(club);
  if (!z.uuid().safeParse(sp.pista).success || !isIsoDate(sp.dia) || !isHHMM(sp.hora)) notFound();
  const [settings, courts] = await Promise.all([getBookingSettings(ctx.clubId), getBookableCourts(ctx.clubId)]);
  const court = courts.find((c) => c.id === sp.pista);
  if (!court) notFound();
  const durations = manage
    ? durationOptions(sp.hora, "23:59", settings.slot_minutes, 240)
    : durationOptions(sp.hora, settings.close_time, settings.slot_minutes, settings.max_minutes);

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/reservas?dia=${sp.dia}`}>Reservas</BackLink>
        <PageHeader title={`${court.name} · ${sp.hora}`} description={`${court.venue} · ${dayLabel(sp.dia)}`} />
      </div>
      {durations.length === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">A esa hora ya no se puede reservar.</p>
      ) : (
        <BookForm slug={ctx.slug} courtId={court.id} day={sp.dia} time={sp.hora} durations={durations} manage={manage} />
      )}
    </div>
  );
}
