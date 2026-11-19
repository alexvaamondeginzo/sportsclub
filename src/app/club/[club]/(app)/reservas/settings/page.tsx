import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getBookingSettings, requireBookings } from "@/modules/bookings/access";
import { BookingSettingsForm } from "@/modules/bookings/components/booking-forms";

export const metadata: Metadata = { title: "Normas de reserva" };

export default function BookingSettingsPage(props: PageProps<"/club/[club]/reservas/settings">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Settings params={props.params} />
    </Suspense>
  );
}

async function Settings({ params }: { params: PageProps<"/club/[club]/reservas/settings">["params"] }) {
  const { club } = await params;
  const { ctx, manage } = await requireBookings(club);
  if (!manage) notFound();
  const settings = await getBookingSettings(ctx.clubId);
  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/reservas`}>Reservas</BackLink>
        <PageHeader title="Normas de reserva" description="Cuándo y cuánto pueden reservar los socios y las familias. El club no tiene estos límites." />
      </div>
      <BookingSettingsForm slug={ctx.slug} settings={settings} />
    </div>
  );
}
