"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser, isPlatformAdmin } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { publicEnv } from "@/core/env";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { stripeClient } from "@/core/payments/stripe";
import { authorizeClubAction } from "@/core/tenant/context";
import { formToObject, parseForm } from "@/lib/forms";
import { checkoutTrialEnd } from "./rules";
import { billingModeSchema, pricingSchema, signupSchema } from "./schemas";

function logStripeError(step: string, err: unknown) {
  const e = err as { type?: string; code?: string; statusCode?: number; message?: string; requestId?: string };
  console.error(`[stripe billing] ${step} failed`, { type: e?.type, code: e?.code, status: e?.statusCode, message: e?.message, requestId: e?.requestId });
}

/** A club signs itself up: the person becomes its administrator and the trial starts. */
export async function signupClub(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(signupSchema, formData);
  if (parsed.error) return parsed.error;
  const user = await getSessionUser();
  if (!user) return fail("Entra con tu cuenta para dar de alta el club.");
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("signup_club", { p_name: d.name, p_slug: d.slug, p_sport: d.sport, p_timezone: d.timezone });
  if (error) {
    if (error.code === "23505") return fail("Esa dirección ya la usa otro club. Prueba con otra.", { slug: ["Esa dirección ya está cogida."] });
    if (error.code === "42501") return fail("Confirma primero tu correo (te enviamos un enlace al crear la cuenta) y vuelve a intentarlo.");
    if (error.message.includes("too many")) return fail("Ya has dado de alta 3 clubes. Para más, escríbenos y lo vemos contigo.");
    if (error.message.includes("closed")) return fail("Ahora mismo el alta directa está cerrada. Déjanos tus datos en la página de inicio y te llamamos.");
    return fail(friendlyDbError(error));
  }
  redirect(`/club/${d.slug}/gestion/empezar?bienvenida=1`);
}

/** The admin adds the card: Stripe Checkout for the monthly subscription (the rest of the trial stays free). */
export async function startSubscription(formData: FormData): Promise<void> {
  const v = formToObject(formData);
  const ctx = await authorizeClubAction(v.slug, { permission: "club.manage", whileUnpaid: true });
  if (!ctx) return;
  const base = `/club/${ctx.slug}/gestion/suscripcion`;
  const stripe = stripeClient();
  if (!stripe) redirect(`${base}?error=stripe`);
  const supabase = await createClient();
  const [{ data: sub }, user] = await Promise.all([supabase.rpc("club_subscription", { p_club: ctx.clubId }).maybeSingle(), getSessionUser()]);
  if (!sub || sub.mode !== "self") redirect(base);
  if (!sub.price_cents) redirect(`${base}?error=precio`);
  if (sub.has_card) redirect(base);

  const site = publicEnv().NEXT_PUBLIC_SITE_URL;
  let url: string | null = null;
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      ...(sub.stripe_customer_id ? { customer: sub.stripe_customer_id } : { customer_email: user?.email ?? undefined }),
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: sub.price_cents,
            recurring: { interval: "month" },
            tax_behavior: "inclusive",
            product_data: { name: `${sub.plan_name ?? "MAGMA"} · suscripción mensual` },
          },
        },
      ],
      subscription_data: {
        trial_end: checkoutTrialEnd(sub.trial_ends_at),
        description: ctx.branding.displayName,
        metadata: { club_id: ctx.clubId, kind: "magma_subscription" },
      },
      metadata: { club_id: ctx.clubId, kind: "magma_subscription" },
      client_reference_id: ctx.clubId,
      allow_promotion_codes: true,
      locale: "es",
      success_url: `${site}${base}?tarjeta=1`,
      cancel_url: `${site}${base}`,
    });
    url = session.url;
  } catch (err) {
    logStripeError("checkout", err);
  }
  redirect(url ?? `${base}?error=stripe`);
}

/** Change the card, see the invoices or cancel: Stripe's customer portal. */
export async function openBillingPortal(formData: FormData): Promise<void> {
  const v = formToObject(formData);
  const ctx = await authorizeClubAction(v.slug, { permission: "club.manage", whileUnpaid: true });
  if (!ctx) return;
  const base = `/club/${ctx.slug}/gestion/suscripcion`;
  const stripe = stripeClient();
  const supabase = await createClient();
  const { data: sub } = await supabase.rpc("club_subscription", { p_club: ctx.clubId }).maybeSingle();
  if (!stripe || !sub?.stripe_customer_id) redirect(base);
  let url: string | null = null;
  try {
    const portal = await stripe.billingPortal.sessions.create({ customer: sub.stripe_customer_id, return_url: `${publicEnv().NEXT_PUBLIC_SITE_URL}${base}`, locale: "es" });
    url = portal.url;
  } catch (err) {
    logStripeError("portal", err);
  }
  redirect(url ?? `${base}?error=portal`);
}

// ------------------------------------------------------------------ consola

export async function savePricing(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  if (!(await isPlatformAdmin())) return fail("No tienes permiso para hacer esto.");
  const parsed = parseForm(pricingSchema, formData);
  if (parsed.error) return parsed.error;
  const supabase = await createClient();
  const { error } = await supabase.rpc("platform_set_pricing", {
    p_price_cents: parsed.data.price,
    p_trial_days: parsed.data.trialDays,
    p_signup_open: parsed.data.signupOpen,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/platform");
  return ok("Guardado. El precio nuevo vale para las suscripciones que se hagan a partir de ahora.");
}

export async function setBillingMode(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  if (!(await isPlatformAdmin())) return fail("No tienes permiso para hacer esto.");
  const parsed = parseForm(billingModeSchema, formData);
  if (parsed.error) return parsed.error;
  const supabase = await createClient();
  // Moving to an institution or to invoices: the card stops being charged.
  if (parsed.data.mode !== "self") {
    const { data: current } = await supabase.from("club_subscriptions").select("stripe_subscription_id").eq("club_id", parsed.data.clubId).maybeSingle();
    const stripe = stripeClient();
    if (current?.stripe_subscription_id) {
      if (!stripe) return fail("Este club paga con tarjeta y Stripe no está configurado: cancélala primero en Stripe.");
      try {
        await stripe.subscriptions.cancel(current.stripe_subscription_id);
      } catch (err) {
        logStripeError("cancel", err);
        return fail("No se ha podido cancelar su suscripción en Stripe. Vuelve a intentarlo.");
      }
      await supabase.from("club_subscriptions").update({ stripe_subscription_id: null }).eq("club_id", parsed.data.clubId);
    }
  }
  const { error } = await supabase.rpc("platform_set_billing", {
    p_club: parsed.data.clubId,
    p_mode: parsed.data.mode,
    p_trial_ends_at: parsed.data.trialEndsOn ? `${parsed.data.trialEndsOn}T23:59:00+00:00` : undefined,
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/platform/clubs/${parsed.data.clubId}`);
  revalidatePath("/platform");
  return ok("Forma de pago guardada.");
}
