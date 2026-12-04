import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { clubAssetUrl } from "@/core/branding/assets";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { PrintButton } from "@/modules/treasury/components/print-button";
import { PAYMENT_METHOD_LABELS, formatEuros, type PaymentMethod } from "@/modules/treasury/money";

export const metadata: Metadata = { title: "Justificante de pago" };

export default function ReceiptPage(props: PageProps<"/club/[club]/pagos/receipts/[paymentId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Receipt params={props.params} />
    </Suspense>
  );
}

/** One payment as a printable receipt. RLS lets the club's treasury and the player's family read it. */
async function Receipt({ params }: { params: PageProps<"/club/[club]/pagos/receipts/[paymentId]">["params"] }) {
  const { club, paymentId } = await params;
  if (!z.uuid().safeParse(paymentId).success) notFound();
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("treasury")) notFound();
  const supabase = await createClient();
  const { data: payment } = await supabase
    .from("payments")
    .select("id, charge_id, amount_cents, paid_on, method, reference, receipt_number")
    .eq("id", paymentId)
    .eq("club_id", ctx.clubId)
    .maybeSingle();
  if (!payment) notFound();
  const [{ data: charge }, { data: settings }, { data: siblings }] = await Promise.all([
    supabase.from("charges").select("description, amount_cents, player_id, discount_cents, discount_reason").eq("id", payment.charge_id).maybeSingle(),
    supabase.from("treasury_settings").select("legal_name, tax_id").eq("club_id", ctx.clubId).maybeSingle(),
    supabase.from("payments").select("amount_cents").eq("charge_id", payment.charge_id),
  ]);
  if (!charge) notFound();
  const { data: player } = await supabase.from("players").select("first_name, last_name").eq("id", charge.player_id).maybeSingle();
  const paidTotal = (siblings ?? []).reduce((n, p) => n + p.amount_cents, 0);
  const staff = can(ctx, "treasury.read.all");
  const back = staff ? `/club/${ctx.slug}/pagos/players/${charge.player_id}` : `/club/${ctx.slug}/gestion/jugadores/${charge.player_id}`;
  const b = ctx.branding;
  const row = (k: string, v: React.ReactNode) => (
    <div className="grid grid-cols-[10rem_minmax(0,1fr)] gap-4 border-b border-[#e5e5e5] py-3 max-sm:grid-cols-1 max-sm:gap-0">
      <dt className="text-sm text-[#555]">{k}</dt>
      <dd className="text-[#111]">{v}</dd>
    </div>
  );

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-10 print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-6 print:hidden">
        <BackLink href={back}>{staff ? "Ficha económica" : "Ficha del jugador"}</BackLink>
        <PrintButton />
      </div>

      <article className="mx-auto w-full max-w-3xl bg-white p-8 text-[#111] sm:p-12 print:max-w-none print:p-0" aria-label={`Justificante número ${payment.receipt_number}`}>
        <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-[#111] pb-6">
          <div className="min-w-0">
            {b.logoPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={clubAssetUrl(b.logoPath) ?? ""} alt="" className="mb-4 max-h-16 max-w-48 object-contain" />
            ) : null}
            <p className="display text-4xl text-[#111]">{b.displayName}</p>
            <p className="mt-2 text-sm text-[#555]">
              {[settings?.legal_name, settings?.tax_id ? `NIF ${settings.tax_id}` : null].filter(Boolean).join(" · ")}
            </p>
            {b.address ? <p className="text-sm text-[#555]">{b.address}</p> : null}
            <p className="text-sm text-[#555]">{[b.contactEmail, b.contactPhone].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="text-right">
            <p className="display text-3xl text-[#111]">Justificante de pago</p>
            <p className="figure text-4xl text-[#111]">nº {payment.receipt_number}</p>
          </div>
        </header>
        <dl className="mt-6">
          {row("Fecha de pago", formatDate(`${payment.paid_on}T12:00:00Z`, ctx.timezone))}
          {row("Jugador", player ? `${player.first_name} ${player.last_name}` : "—")}
          {row("Concepto", charge.description)}
          {charge.discount_reason ? row("Descuento", `${charge.discount_reason}: ${formatEuros(charge.discount_cents)} menos`) : null}
          {row("Forma de pago", PAYMENT_METHOD_LABELS[payment.method as PaymentMethod])}
          {payment.reference ? row("Referencia", payment.reference) : null}
          {paidTotal < charge.amount_cents
            ? row("Del recibo", `${formatEuros(charge.amount_cents)} · pagado ${formatEuros(paidTotal)} · pendiente ${formatEuros(charge.amount_cents - paidTotal)}`)
            : null}
        </dl>
        <div className="mt-8 flex items-end justify-between gap-6">
          <p className="text-sm text-[#555]">El club declara haber recibido este importe.</p>
          <p className="text-right">
            <span className="block text-sm text-[#555]">Importe</span>
            <span className="figure text-5xl text-[#111]">{formatEuros(payment.amount_cents)}</span>
          </p>
        </div>
      </article>
    </div>
  );
}
