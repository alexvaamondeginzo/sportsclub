import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { onlinePaymentsConfigured } from "@/core/payments/stripe";
import { can, requireTenant } from "@/core/tenant/context";
import { formatDateTime } from "@/lib/dates";
import { setOnlinePayments } from "@/modules/payments/actions";
import { ConnectStripeForm } from "@/modules/payments/components/forms";
import { refreshAccountStatus } from "@/modules/payments/status";
import { formatEuros } from "@/modules/treasury/money";

export const metadata: Metadata = { title: "Cobro online" };

export default function OnlinePage(props: PageProps<"/club/[club]/pagos/online">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Online params={props.params} />
    </Suspense>
  );
}

const STATUS_LABELS: Record<string, string> = {
  open: "Sin terminar",
  paid: "Pagado",
  failed: "Fallido",
  expired: "Caducado",
  paid_on_closed: "Pagado sobre un recibo anulado: devuélvelo desde Stripe",
};

async function Online({ params }: { params: PageProps<"/club/[club]/pagos/online">["params"] }) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("treasury") || !can(ctx, "treasury.read.all")) notFound();
  const manage = can(ctx, "club.manage");
  const configured = onlinePaymentsConfigured();
  const state = configured ? await refreshAccountStatus(ctx.clubId) : "not_connected";
  const supabase = await createClient();
  const [{ data: clubRow }, { data: recent }] = await Promise.all([
    supabase.from("clubs").select("online_payments_enabled").eq("id", ctx.clubId).single(),
    supabase
      .from("online_payments")
      .select("id, amount_cents, status, created_at, paid_at, charges!inner(description, players!inner(first_name, last_name))")
      .eq("club_id", ctx.clubId)
      .neq("status", "open")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  const enabled = !!clubRow?.online_payments_enabled;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-12">
      <BackLink href={`/club/${ctx.slug}/pagos`}>Pagos</BackLink>
      <PageHeader
        title="Cobro online"
        description="Las familias pagan los recibos con tarjeta, Apple Pay o Google Pay desde la app. El dinero va directo a la cuenta de Stripe del club y el recibo se marca como pagado solo. MAGMA no cobra comisión: solo la de Stripe."
      />

      {!configured ? (
        <p className="panel p-8 text-lg text-muted-foreground">
          El cobro online se está terminando de activar en MAGMA. En cuanto esté, podrás conectar aquí la cuenta del club.
        </p>
      ) : state === "not_connected" ? (
        <section aria-labelledby="t-connect" className="grid gap-4">
          <SectionTitle id="t-connect">Conectar la cuenta del club</SectionTitle>
          <p className="max-w-3xl text-muted-foreground">
            Se abre Stripe para dar de alta al club: datos de la entidad, de quien la representa y la cuenta bancaria donde llegará el dinero. Se tarda unos 10
            minutos. El club tendrá su propio panel de Stripe para ver los cobros, hacer devoluciones y sacar informes.
          </p>
          {manage ? <ConnectStripeForm slug={ctx.slug} label="Conectar con Stripe" /> : <p>Lo hace quien administra el club.</p>}
        </section>
      ) : state === "active" ? (
        <section aria-labelledby="t-on" className="grid gap-4">
          <SectionTitle id="t-on">Cuenta conectada</SectionTitle>
          <p className="text-lg">
            {enabled ? "Las familias ya ven «Pagar con tarjeta» en sus recibos pendientes." : "La cuenta puede cobrar. Actívalo para que las familias vean «Pagar con tarjeta»."}
          </p>
          <div className="flex flex-wrap gap-3">
            {manage ? (
              <form action={setOnlinePayments}>
                <input type="hidden" name="slug" value={ctx.slug} />
                <input type="hidden" name="enabled" value={enabled ? "off" : "on"} />
                <Button type="submit" variant={enabled ? "outline" : "default"}>
                  {enabled ? "Desactivar el pago online" : "Activar el pago online"}
                </Button>
              </form>
            ) : null}
            <Button asChild variant="outline">
              <a href="https://dashboard.stripe.com" target="_blank" rel="noreferrer">
                Abrir el panel de Stripe
              </a>
            </Button>
          </div>
        </section>
      ) : (
        <section aria-labelledby="t-pending" className="grid gap-4">
          <SectionTitle id="t-pending">{state === "restricted" ? "Stripe necesita más datos" : "Alta sin terminar"}</SectionTitle>
          <p className="max-w-3xl text-muted-foreground">
            {state === "restricted"
              ? "La cuenta no puede cobrar hasta que completes lo que pide Stripe."
              : "Falta terminar el alta en Stripe o Stripe la está revisando (suele tardar minutos)."}
          </p>
          {manage ? <ConnectStripeForm slug={ctx.slug} label="Seguir con el alta en Stripe" /> : null}
        </section>
      )}

      {(recent ?? []).length > 0 ? (
        <section aria-labelledby="t-recent" className="grid gap-4">
          <SectionTitle id="t-recent">Últimos pagos online</SectionTitle>
          <ul className="border-t border-border">
            {(recent ?? []).map((p) => (
              <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-3">
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {p.charges.description} · {`${p.charges.players.first_name} ${p.charges.players.last_name ?? ""}`.trim()}
                  </span>
                  <span className={p.status === "paid" ? "text-sm text-muted-foreground" : "text-sm text-destructive"}>
                    {STATUS_LABELS[p.status] ?? p.status} · {formatDateTime(p.paid_at ?? p.created_at, ctx.timezone)}
                  </span>
                </span>
                <span className="figure text-2xl">{formatEuros(p.amount_cents)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
