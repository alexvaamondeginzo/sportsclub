import { csvCell } from "@/lib/csv";
import { TOO_MANY, allowAction } from "@/core/security/rate-limit";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, getTenantContext } from "@/core/tenant/context";
import { localDate } from "@/modules/training/time";

/** CSV of the new orders for the supplier: the totals, then each order with its player (treasury.read.all). */
export async function GET(_req: Request, { params }: RouteContext<"/club/[club]/tienda/export">) {
  const { club } = await params;
  const user = await getSessionUser();
  const ctx = user ? await getTenantContext(club) : null;
  if (!ctx || !ctx.modules.has("treasury") || !can(ctx, "treasury.read.all")) return new Response("No encontrado", { status: 404 });
  if (!(await allowAction("export"))) return new Response(TOO_MANY, { status: 429, headers: { "Retry-After": "600" } });

  const supabase = await createClient();
  const [{ data: totals }, { data: orders }, { data: players }, { data: products }] = await Promise.all([
    supabase.rpc("shop_supplier_list", { p_club: ctx.clubId }),
    supabase.from("shop_orders").select("player_id, product_id, size, quantity, personalization, created_at").eq("club_id", ctx.clubId).eq("status", "ordered").order("created_at"),
    supabase.from("players").select("id, first_name, last_name").eq("club_id", ctx.clubId),
    supabase.from("shop_products").select("id, name").eq("club_id", ctx.clubId),
  ]);
  const player = new Map((players ?? []).map((p) => [p.id, `${p.last_name}, ${p.first_name}`]));
  const product = new Map((products ?? []).map((p) => [p.id, p.name]));
  const rows = [
    ["Prenda", "Talla", "Personalización", "Unidades"].join(";"),
    ...(totals ?? []).map((t) => [t.product_name, t.size, t.personalization, t.quantity].map(csvCell).join(";")),
    "",
    ["Jugador", "Prenda", "Talla", "Personalización", "Unidades", "Fecha del pedido"].join(";"),
    ...(orders ?? []).map((o) =>
      [player.get(o.player_id), product.get(o.product_id), o.size, o.personalization, o.quantity, localDate(o.created_at, ctx.timezone)].map(csvCell).join(";"),
    ),
  ];
  const today = localDate(new Date(), ctx.timezone);
  return new Response(`﻿${rows.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pedidos-${ctx.slug}-${today}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
