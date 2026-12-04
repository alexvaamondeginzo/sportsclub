"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { orderSchema, orderStatusSchema, productActiveSchema, productSchema } from "./schemas";

const write = { module: "treasury", permission: "treasury.write" } as const;
const refresh = (slug: string) => revalidatePath(`/club/${slug}`, "layout");

export async function saveProduct(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(productSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, write);
  if (!ctx) return fail("Solo quien lleva los pagos gestiona la tienda.");
  const supabase = await createClient();
  const row = { name: d.name, description: d.description || null, price_cents: d.price, sizes: d.sizes, personalization: d.personalization };
  const { error } = d.productId
    ? await supabase.from("shop_products").update(row).eq("id", d.productId).eq("club_id", ctx.clubId)
    : await supabase.from("shop_products").insert({ ...row, club_id: ctx.clubId });
  if (error) return fail(error.code === "23505" ? "Ya hay una prenda con ese nombre." : friendlyDbError(error));
  refresh(ctx.slug);
  return ok(d.productId ? "Prenda guardada. Los pedidos ya hechos no cambian de precio." : `«${d.name}» ya está a la venta.`);
}

export async function setProductActive(formData: FormData): Promise<void> {
  const parsed = parseForm(productActiveSchema, formData);
  if (parsed.error) return;
  const ctx = await authorizeClubAction(parsed.data.slug, write);
  if (!ctx) return;
  const supabase = await createClient();
  await supabase.from("shop_products").update({ active: parsed.data.active }).eq("id", parsed.data.productId).eq("club_id", ctx.clubId);
  refresh(ctx.slug);
}

export async function placeOrder(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(orderSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { module: "treasury" });
  if (!ctx) return fail("No puedes hacer pedidos en este club.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("place_order", {
    p_player: d.playerId,
    p_product: d.productId,
    p_size: d.size || undefined,
    p_quantity: d.quantity,
    p_personalization: d.personalization || undefined,
  });
  if (error) {
    if (error.code === "22023") return fail(error.message.includes("size") ? "Elige una talla." : "Esta prenda ya no está a la venta.");
    return fail(error.code === "42501" ? "Solo la familia del jugador o el club pueden pedir para él." : friendlyDbError(error));
  }
  refresh(ctx.slug);
  return ok("Pedido hecho. Tienes el recibo en Pagos para pagarlo.");
}

export async function setOrderStatus(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(orderStatusSchema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { module: "treasury" });
  if (!ctx) return fail("No puedes cambiar este pedido.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_order_status", { p_order: d.orderId, p_status: d.status });
  if (error) {
    if (error.message.includes("payments")) return fail("Ya tiene pagos: devuelve el dinero y borra el pago antes de cancelarlo.");
    return fail(error.code === "42501" ? "Ya no se puede cambiar: pregunta al club." : friendlyDbError(error));
  }
  refresh(ctx.slug);
  return ok(d.status === "cancelled" ? "Pedido cancelado y su recibo anulado." : "Estado guardado.");
}
