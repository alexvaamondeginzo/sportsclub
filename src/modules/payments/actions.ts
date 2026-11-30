"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser } from "@/core/auth/session";
import { createAdminClient } from "@/core/db/admin";
import { createClient } from "@/core/db/server";
import { publicEnv } from "@/core/env";
import { fail, type ActionResult } from "@/core/errors/result";
import { onlinePaymentsConfigured, stripeClient } from "@/core/payments/stripe";
import { authorizeClubAction } from "@/core/tenant/context";
import { formToObject } from "@/lib/forms";
import { MIN_ONLINE_CENTS } from "./rules";
import { refreshAccountStatus } from "./status";

const uuid = z.uuid();
const NOT_READY = "El cobro online todavía no está activado en MAGMA.";
const board = { module: "treasury", permission: "club.manage" } as const;
// Tags these sessions in the Stripe Dashboard (fixed label + 8 random letters).
const INTEGRATION = "magma_cuotas_kqvhtrzw";

const pagos = (slug: string) => `/club/${slug}/pagos`;

/** The board connects (or finishes connecting) the club's own Stripe account. */
export async function connectStripe(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const v = formToObject(formData);
  const ctx = await authorizeClubAction(v.slug, board);
  if (!ctx) return fail("Solo quien administra el club puede conectar la cuenta de cobro.");
  const stripe = stripeClient();
  if (!stripe || !onlinePaymentsConfigured()) return fail(NOT_READY);
  const user = await getSessionUser();
  const admin = createAdminClient();

  const { data: existing } = await admin.from("club_payment_accounts").select("stripe_account_id").eq("club_id", ctx.clubId).maybeSingle();
  let accountId = existing?.stripe_account_id ?? null;
  if (!accountId) {
    try {
      const account = await stripe.v2.core.accounts.create(
        {
          display_name: ctx.branding.displayName,
          contact_email: user?.email ?? undefined,
          identity: { country: "es" },
          dashboard: "full",
          defaults: {
            currency: "eur",
            locales: ["es-ES"],
            responsibilities: { fees_collector: "stripe", losses_collector: "stripe" },
          },
          configuration: { merchant: { capabilities: { card_payments: { requested: true } } } },
          metadata: { club_id: ctx.clubId, club_slug: ctx.slug },
        },
        { idempotencyKey: `magma-account-${ctx.clubId}` },
      );
      accountId = account.id;
    } catch (err) {
      logStripeError("accounts.create", err);
      return fail("Stripe no ha podido crear la cuenta. Inténtalo de nuevo en unos minutos.");
    }
    const { error } = await admin.from("club_payment_accounts").insert({ club_id: ctx.clubId, stripe_account_id: accountId });
    if (error) return fail("No se ha podido guardar la cuenta. Inténtalo de nuevo.");
  }

  const site = publicEnv().NEXT_PUBLIC_SITE_URL;
  let url: string;
  try {
    const link = await stripe.v2.core.accountLinks.create({
      account: accountId,
      use_case: {
        type: "account_onboarding",
        account_onboarding: {
          refresh_url: `${site}${pagos(ctx.slug)}/online?repetir=1`,
          return_url: `${site}${pagos(ctx.slug)}/online?vuelta=1`,
        },
      },
    });
    url = link.url;
  } catch (err) {
    logStripeError("accountLinks.create", err);
    return fail("Stripe no ha podido abrir el alta. Inténtalo de nuevo en unos minutos.");
  }
  redirect(url);
}

const toggleSchema = z.object({ slug: z.string(), enabled: z.enum(["on", "off"]) });

/** Shows or hides «Pagar con tarjeta» to families. Only with an account that can take card payments. */
export async function setOnlinePayments(formData: FormData): Promise<void> {
  const parsed = toggleSchema.safeParse(formToObject(formData));
  if (!parsed.success) return;
  const ctx = await authorizeClubAction(parsed.data.slug, board);
  if (!ctx) return;
  const on = parsed.data.enabled === "on";
  if (on) {
    const state = await refreshAccountStatus(ctx.clubId);
    if (state !== "active") return;
  }
  const supabase = await createClient();
  await supabase.from("clubs").update({ online_payments_enabled: on }).eq("id", ctx.clubId);
  revalidatePath(pagos(ctx.slug), "layout");
}

/** A family pays what is still owed on a charge, on Stripe's page, straight to the club. */
export async function payCharge(formData: FormData): Promise<void> {
  const v = formToObject(formData);
  if (!uuid.safeParse(v.chargeId).success) return;
  const ctx = await authorizeClubAction(v.slug, { module: "treasury" });
  if (!ctx) return;
  const back = (r: string) => redirect(`${pagos(ctx.slug)}?pago=${r}`);
  const stripe = stripeClient();
  const user = await getSessionUser();
  if (!stripe || !onlinePaymentsConfigured() || !user) back("no-disponible");

  // Through RLS: only the family of the player (or the board) sees the charge.
  const supabase = await createClient();
  const { data: charge } = await supabase
    .from("charges")
    .select("id, club_id, description, amount_cents, status, players!inner(first_name, last_name), payments(amount_cents)")
    .eq("id", v.chargeId!)
    .eq("club_id", ctx.clubId)
    .maybeSingle();
  if (!charge || (charge.status !== "pending" && charge.status !== "partially_paid")) back("no-disponible");
  const due = charge!.amount_cents - (charge!.payments ?? []).reduce((a, p) => a + p.amount_cents, 0);
  if (due < MIN_ONLINE_CENTS) back("no-disponible");

  const admin = createAdminClient();
  const [{ data: club }, { data: account }] = await Promise.all([
    admin.from("clubs").select("online_payments_enabled").eq("id", ctx.clubId).single(),
    admin.from("club_payment_accounts").select("stripe_account_id, card_payments").eq("club_id", ctx.clubId).maybeSingle(),
  ]);
  if (!club?.online_payments_enabled || !account || account.card_payments !== "active") back("no-disponible");

  const site = publicEnv().NEXT_PUBLIC_SITE_URL;
  const player = `${charge!.players.first_name} ${charge!.players.last_name ?? ""}`.trim();
  let session: { id: string; url: string | null };
  try {
    session = await stripe!.checkout.sessions.create(
      {
        mode: "payment",
        line_items: [
          {
            quantity: 1,
            price_data: { currency: "eur", unit_amount: due, product_data: { name: `${charge!.description} · ${player}`.slice(0, 250) } },
          },
        ],
        customer_email: user!.email ?? undefined,
        locale: "es",
        success_url: `${site}${pagos(ctx.slug)}?pago=hecho`,
        cancel_url: `${site}${pagos(ctx.slug)}?pago=cancelado`,
        metadata: { club_id: ctx.clubId, charge_id: charge!.id },
        payment_intent_data: { description: `${charge!.description} · ${player}`.slice(0, 250), metadata: { club_id: ctx.clubId, charge_id: charge!.id } },
        integration_identifier: INTEGRATION,
      },
      // Same charge, amount and minute → the same session (double clicks).
      { stripeAccount: account!.stripe_account_id, idempotencyKey: `magma-pay-${charge!.id}-${due}-${Math.floor(Date.now() / 60_000)}` },
    );
  } catch (err) {
    logStripeError("checkout.sessions.create", err);
    back("error");
    return;
  }
  const { error } = await admin.from("online_payments").upsert(
    {
      club_id: ctx.clubId,
      charge_id: charge!.id,
      amount_cents: due,
      stripe_account_id: account!.stripe_account_id,
      stripe_session_id: session.id,
      created_by: user!.id,
    },
    { onConflict: "stripe_session_id", ignoreDuplicates: true },
  );
  if (error || !session.url) back("error");
  redirect(session.url!);
}

/** What Stripe answered (type, code, message, request id): never keys or personal data. */
function logStripeError(step: string, err: unknown) {
  const e = err as { type?: string; code?: string; statusCode?: number; message?: string; requestId?: string };
  console.error(`[stripe] ${step} failed`, { type: e?.type, code: e?.code, status: e?.statusCode, message: e?.message, requestId: e?.requestId });
}
