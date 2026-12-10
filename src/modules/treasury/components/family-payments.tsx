import Link from "next/link";
import { SectionTitle } from "@/components/layout/page-header";
import { createClient } from "@/core/db/server";
import type { TenantContext } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { formatEuros, formatIban, isOpen } from "../money";
import { createAdminClient } from "@/core/db/admin";
import { onlinePaymentsConfigured } from "@/core/payments/stripe";
import { payCharge } from "@/modules/payments/actions";
import { canPayOnline } from "@/modules/payments/rules";
import { PendingButton } from "@/components/forms/form-controls";
import { buttonVariants } from "@/components/ui/button";

/**
 * Families: what is pending for their players, how to pay it, and the
 * receipts of what they paid. RLS returns only their own players' data.
 */
export async function FamilyPayments({
  ctx,
  playerId,
  history = true,
  title = "Mis pagos",
  empty = null,
}: {
  ctx: TenantContext;
  playerId?: string;
  history?: boolean;
  title?: string;
  /** What to show when there is nothing at all (default: nothing). */
  empty?: React.ReactNode;
}) {
  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: ctx.timezone }).format(new Date());
  const [{ data: charges }, { data: settings }] = await Promise.all([
    supabase.rpc("club_charges", { p_club: ctx.clubId, p_from: "2000-01-01", p_to: "2100-12-31" }),
    supabase.from("treasury_settings").select("iban, payment_instructions, legal_name").eq("club_id", ctx.clubId).maybeSingle(),
  ]);
  const mine = (charges ?? []).filter((c) => !playerId || c.player_id === playerId);
  if (mine.length === 0) return empty;
  const open = mine.filter((c) => isOpen(c.status));
  const paidCharges = mine.filter((c) => Number(c.paid_cents) > 0).slice(-12).reverse();
  const ids = paidCharges.map((c) => c.id);
  const { data: payments } = history && ids.length
    ? await supabase.from("payments").select("id, charge_id, amount_cents, paid_on, receipt_number").in("charge_id", ids).order("paid_on", { ascending: false })
    : { data: [] };
  const desc = new Map(mine.map((c) => [c.id, c]));
  const pending = open.reduce((n, c) => n + c.amount_cents - Number(c.paid_cents), 0);
  const several = new Set(mine.map((c) => c.player_id)).size > 1;
  const online = open.length > 0 && (await onlineEnabled(ctx.clubId));

  return (
    <section aria-labelledby="t-pagos" className="grid gap-8">
      <SectionTitle id="t-pagos" action={<span className={cn("figure text-3xl", pending > 0 && "text-destructive")}>{formatEuros(pending)}</span>}>
        {title}
      </SectionTitle>
      {open.length === 0 ? (
        <p className="text-lg text-muted-foreground">Estáis al día. No hay nada pendiente.</p>
      ) : (
        <>
          <ul className="border-t border-border">
            {open.map((c) => (
              <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-4">
                <span className="min-w-0">
                  <span className="display block truncate text-2xl">{c.description}</span>
                  <span className={cn("text-sm", c.due_on < today ? "text-destructive" : "text-muted-foreground")}>
                    {several ? `${c.player_name.split(", ").reverse().join(" ")}, ` : ""}
                    {c.due_on < today ? "venció" : "vence"} el {formatDate(`${c.due_on}T12:00:00Z`, ctx.timezone)}
                    {Number(c.paid_cents) > 0 ? `, ya pagado ${formatEuros(c.paid_cents)}` : ""}
                    {c.discount_reason ? `, ${c.discount_reason}` : ""}
                  </span>
                </span>
                <span className="grid justify-items-end gap-2">
                  <span className="figure text-3xl">{formatEuros(c.amount_cents - Number(c.paid_cents))}</span>
                  {canPayOnline({ status: c.status, amount_cents: c.amount_cents, paid_cents: Number(c.paid_cents) }, online) ? (
                    <form action={payCharge}>
                      <input type="hidden" name="slug" value={ctx.slug} />
                      <input type="hidden" name="chargeId" value={c.id} />
                      <PendingButton className={cn(buttonVariants({ size: "sm" }), "disabled:opacity-50")}>
                        Pagar con tarjeta
                      </PendingButton>
                    </form>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
          {settings?.iban || settings?.payment_instructions ? (
            <div className="panel grid gap-2 p-6">
              <p className="display text-2xl">Cómo pagar</p>
              {settings.iban ? (
                <p>
                  Transferencia a <span className="font-medium tabular-nums">{formatIban(settings.iban)}</span>
                  {settings.legal_name ? ` (${settings.legal_name})` : ""}.
                </p>
              ) : null}
              {settings.payment_instructions ? <p className="text-muted-foreground">{settings.payment_instructions}</p> : null}
              <p className="text-sm text-muted-foreground">El club apunta el pago cuando lo recibe; entonces verás aquí el justificante.</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Paga al club como lo hagas siempre; cuando lo apunten, verás aquí el justificante.</p>
          )}
        </>
      )}
      {history && (payments ?? []).length > 0 ? (
        <div className="grid gap-3">
          <h3 className="display text-2xl text-muted-foreground">Pagado</h3>
          <ul className="border-t border-border">
            {(payments ?? []).slice(0, 12).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-border py-3">
                <span className="w-full min-w-0 font-medium sm:w-auto sm:flex-1 sm:truncate">{desc.get(p.charge_id)?.description}</span>
                <span className="text-muted-foreground">{formatDate(`${p.paid_on}T12:00:00Z`, ctx.timezone)}</span>
                <span className="figure text-2xl">{formatEuros(p.amount_cents)}</span>
                <Link href={`/club/${ctx.slug}/pagos/receipts/${p.id}`} className="text-sm underline-offset-4 hover:underline">
                  Justificante nº {p.receipt_number}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

/** «Pagar con tarjeta» shows only when MAGMA has Stripe set up and the club's account can take payments. */
async function onlineEnabled(clubId: string): Promise<boolean> {
  if (!onlinePaymentsConfigured()) return false;
  const admin = createAdminClient();
  const [{ data: club }, { data: account }] = await Promise.all([
    admin.from("clubs").select("online_payments_enabled").eq("id", clubId).single(),
    admin.from("club_payment_accounts").select("card_payments").eq("club_id", clubId).maybeSingle(),
  ]);
  return !!club?.online_payments_enabled && account?.card_payments === "active";
}
