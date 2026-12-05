import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { SubmitButton } from "@/components/forms/form-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { billingConfigured } from "@/core/payments/stripe";
import { requireClubPermission } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { openBillingPortal, startSubscription } from "@/modules/billing/actions";
import { daysLeft } from "@/modules/billing/rules";
import { formatEuros } from "@/modules/treasury/money";

export const metadata: Metadata = { title: "Suscripción" };

const ERRORS: Record<string, string> = {
  stripe: "No se ha podido abrir el pago con tarjeta. Vuelve a intentarlo en un rato.",
  precio: "MAGMA todavía no ha fijado el precio. Te avisaremos antes de que acabe tu prueba.",
  portal: "No se ha podido abrir la gestión del pago. Vuelve a intentarlo en un rato.",
};

export default function SubscriptionPage(props: PageProps<"/club/[club]/gestion/suscripcion">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Subscription {...props} />
    </Suspense>
  );
}

async function Subscription({ params, searchParams }: PageProps<"/club/[club]/gestion/suscripcion">) {
  const { club } = await params;
  const sp = await searchParams;
  const ctx = await requireClubPermission(club, "club.manage");
  const supabase = await createClient();
  const { data: s } = await supabase.rpc("club_subscription", { p_club: ctx.clubId }).maybeSingle();
  const day = (iso: string | null) => (iso ? formatDate(iso, ctx.timezone) : "");
  const price = s?.price_cents ? `${formatEuros(s.price_cents)} al mes con IVA` : null;
  const left = daysLeft(s?.trial_ends_at ?? null);
  const hidden = <input type="hidden" name="slug" value={ctx.slug} />;
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-12">
      <PageHeader title="Suscripción" description="Cómo paga tu club MAGMA." />

      {sp.tarjeta === "1" ? (
        <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_#fff]">
          Tarjeta guardada. Gracias por confiar en MAGMA. En unos segundos verás aquí la suscripción al día.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="px-4 py-3 text-destructive shadow-[inset_2px_0_0_var(--destructive)]">
          {error}
        </p>
      ) : null}

      {!s ? (
        <p className="text-muted-foreground">Este club no tiene suscripción.</p>
      ) : s.mode === "institution" ? (
        <p className="panel max-w-3xl p-6 text-lg">MAGMA lo paga una institución con la que el club está vinculado. Tu club no tiene que pagar nada.</p>
      ) : s.mode === "invoice" ? (
        <p className="panel max-w-3xl p-6 text-lg">Tu club tiene un acuerdo propio con MAGMA y se factura aparte. Para cualquier cambio, escríbenos.</p>
      ) : (
        <section aria-label="Estado" className="grid max-w-3xl gap-6">
          <dl className="grid gap-x-8 gap-y-4 border-y border-border py-6 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Estado</dt>
              <dd className="display text-2xl">
                {s.read_only
                  ? "Sin pagar · solo lectura"
                  : s.status === "active"
                    ? "Al día"
                    : s.status === "past_due"
                      ? "Pago pendiente"
                      : s.status === "canceled"
                        ? "Cancelada"
                        : s.has_card
                          ? "Prueba gratis, con tarjeta"
                          : "Prueba gratis"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Precio</dt>
              <dd className="display text-2xl">{price ?? "Por decidir"}</dd>
            </div>
            {s.status === "trialing" && s.trial_ends_at ? (
              <div>
                <dt className="text-sm text-muted-foreground">La prueba termina</dt>
                <dd className="text-lg">
                  {day(s.trial_ends_at)}
                  {left !== null && left > 0 ? ` (en ${left} ${left === 1 ? "día" : "días"})` : ""}
                </dd>
              </div>
            ) : null}
            {s.status !== "trialing" && s.period_end ? (
              <div>
                <dt className="text-sm text-muted-foreground">{s.cancel_at ? "Se cancela el" : "Próximo cobro"}</dt>
                <dd className="text-lg">{day(s.cancel_at ?? s.period_end)}</dd>
              </div>
            ) : null}
          </dl>

          {!billingConfigured() ? (
            <p className="text-muted-foreground">El pago con tarjeta todavía no está activado en MAGMA. Te avisaremos antes de que acabe tu prueba.</p>
          ) : !s.has_card ? (
            <form action={startSubscription} className="grid gap-3">
              {hidden}
              <p className="text-muted-foreground">
                {s.status === "trialing" && left !== null && left > 2
                  ? `Añade la tarjeta ahora y no se cobra nada hasta el ${day(s.trial_ends_at)}. Puedes cancelar cuando quieras.`
                  : "Se cobra el primer mes al añadir la tarjeta y después cada mes. Puedes cancelar cuando quieras."}
              </p>
              <SubmitButton size="lg" className="w-fit" pendingLabel="Abriendo el pago…" disabled={!s.price_cents}>
                Añadir tarjeta
              </SubmitButton>
            </form>
          ) : null}
          {s.stripe_customer_id && billingConfigured() ? (
            <form action={openBillingPortal} className="grid gap-3">
              {hidden}
              <p className="text-muted-foreground">Cambia la tarjeta, descarga las facturas o cancela la suscripción.</p>
              <SubmitButton variant="outline" className="w-fit" pendingLabel="Abriendo…">
                Gestionar el pago y las facturas
              </SubmitButton>
            </form>
          ) : null}
          <p className="text-sm text-muted-foreground">
            El pago lo gestiona Stripe: MAGMA nunca ve los datos de tu tarjeta. Si un mes no se puede cobrar, tienes 7 días para arreglarlo; después el club
            queda en solo lectura (las familias siguen viendo lo suyo) hasta que se pague.{" "}
            <Link href="/legal/terminos" className="underline underline-offset-4">
              Condiciones
            </Link>
            .
          </p>
        </section>
      )}
    </div>
  );
}
