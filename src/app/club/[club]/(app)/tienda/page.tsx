import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { SubmitButton } from "@/components/forms/form-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { setProductActive } from "@/modules/shop/actions";
import { OrderForm, OrderStatusButtons, ProductForm } from "@/modules/shop/components/shop-forms";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/modules/shop/schemas";
import { CHARGE_STATUS_LABELS, formatEuros, type ChargeStatus } from "@/modules/treasury/money";

export const metadata: Metadata = { title: "Tienda" };

export default function ShopPage(props: PageProps<"/club/[club]/tienda">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Shop params={props.params} />
    </Suspense>
  );
}

const STAFF_NEXT: Record<OrderStatus, OrderStatus[]> = {
  ordered: ["with_supplier", "cancelled"],
  with_supplier: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

async function Shop({ params }: { params: PageProps<"/club/[club]/tienda">["params"] }) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("treasury")) notFound();
  const staff = can(ctx, "treasury.write");
  const reader = can(ctx, "treasury.read.all");
  const user = await getSessionUser();
  const supabase = await createClient();

  const [{ data: products }, { data: orders }, { data: guardianOf }, { data: players }, { data: supplier }] = await Promise.all([
    supabase.from("shop_products").select("id, name, description, price_cents, sizes, personalization, active").eq("club_id", ctx.clubId).order("active", { ascending: false }).order("name"),
    supabase
      .from("shop_orders")
      .select("id, player_id, product_id, size, quantity, personalization, unit_price_cents, status, charge_id, created_at")
      .eq("club_id", ctx.clubId)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.from("player_guardians").select("player_id").eq("club_id", ctx.clubId).eq("user_id", user?.id ?? "").eq("can_manage", true),
    supabase.from("players").select("id, first_name, last_name, status, user_id").eq("club_id", ctx.clubId).eq("status", "active").order("last_name"),
    reader ? supabase.rpc("shop_supplier_list", { p_club: ctx.clubId }) : Promise.resolve({ data: null }),
  ]);
  const chargeIds = (orders ?? []).map((o) => o.charge_id).filter((x): x is string => !!x);
  const { data: charges } = chargeIds.length ? await supabase.from("charges").select("id, status").in("id", chargeIds) : { data: [] };
  const chargeStatus = new Map((charges ?? []).map((c) => [c.id, c.status as ChargeStatus]));

  const mine = new Set([...(guardianOf ?? []).map((g) => g.player_id), ...(players ?? []).filter((p) => p.user_id === user?.id).map((p) => p.id)]);
  const orderFor = (players ?? [])
    .filter((p) => staff || mine.has(p.id))
    .map((p) => ({ id: p.id, name: staff ? `${p.last_name}, ${p.first_name}` : `${p.first_name} ${p.last_name}` }));
  const playerName = new Map((players ?? []).map((p) => [p.id, `${p.first_name} ${p.last_name}`]));
  const productName = new Map((products ?? []).map((p) => [p.id, p.name]));
  const onSale = (products ?? []).filter((p) => p.active);
  const shown = staff ? (products ?? []) : onSale;
  const live = (orders ?? []).filter((o) => o.status === "ordered" || o.status === "with_supplier");
  const done = (orders ?? []).filter((o) => o.status === "delivered" || o.status === "cancelled").slice(0, 60);
  const base = `/club/${ctx.slug}`;

  const orderRow = (o: NonNullable<typeof orders>[number]) => {
    const status = o.status as OrderStatus;
    const cs = o.charge_id ? chargeStatus.get(o.charge_id) : undefined;
    const next = staff ? STAFF_NEXT[status] : status === "ordered" && cs !== "paid" && cs !== "partially_paid" ? (["cancelled"] as OrderStatus[]) : [];
    return (
      <li key={o.id} className="grid gap-3 border-b border-border py-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4">
          <div className="min-w-0">
            <p className={cn("display text-2xl", status === "cancelled" && "text-muted-foreground line-through")}>
              {productName.get(o.product_id) ?? "Prenda"}
              {o.size ? ` · talla ${o.size}` : ""}
              {o.quantity > 1 ? ` · ${o.quantity} uds.` : ""}
            </p>
            <p className="text-sm text-muted-foreground">
              {playerName.get(o.player_id) ?? ""} · {formatDate(o.created_at, ctx.timezone)} · {ORDER_STATUS_LABELS[status]}
              {o.personalization ? ` · «${o.personalization}»` : ""}
              {cs && status !== "cancelled" ? ` · recibo ${CHARGE_STATUS_LABELS[cs].toLowerCase()}` : ""}
            </p>
          </div>
          <span className="figure text-2xl">{formatEuros(o.unit_price_cents * o.quantity)}</span>
        </div>
        {next.length > 0 ? <OrderStatusButtons slug={ctx.slug} orderId={o.id} next={next} /> : null}
      </li>
    );
  };

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <PageHeader
        title="Tienda"
        description={
          staff
            ? "Las equipaciones del club. Las familias piden desde aquí y cada pedido crea su recibo, que se paga como las cuotas."
            : "Equipaciones del club. Cada pedido crea un recibo que puedes pagar como las cuotas."
        }
      />

      <section aria-labelledby="t-items" className="grid gap-8">
        <SectionTitle id="t-items">Prendas</SectionTitle>
        {shown.length === 0 ? (
          <p className="text-muted-foreground">{staff ? "Todavía no hay prendas. Añade la primera abajo." : "El club todavía no tiene prendas a la venta."}</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {shown.map((p) => (
              <li key={p.id} className={cn("site-card grid content-between gap-5 rounded-[1.25rem] p-6", !p.active && "opacity-60")}>
                <div className="grid gap-2">
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="display text-3xl">{p.name}</h3>
                    <span className="figure text-3xl">{formatEuros(p.price_cents)}</span>
                  </div>
                  {p.description ? <p className="text-muted-foreground">{p.description}</p> : null}
                  <p className="text-sm text-muted-foreground">
                    {p.sizes.length > 0 ? `Tallas: ${p.sizes.join(", ")}` : "Talla única"}
                    {p.personalization ? " · se puede personalizar" : ""}
                    {!p.active ? " · retirada" : ""}
                  </p>
                </div>
                {p.active && orderFor.length > 0 ? <OrderForm slug={ctx.slug} product={p} players={orderFor} /> : null}
                {staff ? (
                  <details>
                    <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">Editar</summary>
                    <div className="mt-4 grid gap-4">
                      <ProductForm slug={ctx.slug} product={p} />
                      <form action={setProductActive}>
                        <input type="hidden" name="slug" value={ctx.slug} />
                        <input type="hidden" name="productId" value={p.id} />
                        <input type="hidden" name="active" value={p.active ? "false" : "true"} />
                        <SubmitButton variant="ghost" size="sm">
                          {p.active ? "Retirar de la venta" : "Volver a poner a la venta"}
                        </SubmitButton>
                      </form>
                    </div>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {staff ? (
          <div className="panel grid gap-4 p-6 sm:p-8">
            <h3 className="display text-2xl">Nueva prenda</h3>
            <ProductForm slug={ctx.slug} />
          </div>
        ) : null}
      </section>

      {reader && supplier ? (
        <section aria-labelledby="t-supplier" className="grid gap-6">
          <SectionTitle
            id="t-supplier"
            action={
              <a href={`${base}/tienda/export`} className="text-sm text-muted-foreground underline hover:text-foreground" download>
                Descargar CSV
              </a>
            }
          >
            Para el proveedor
          </SectionTitle>
          {supplier.length === 0 ? (
            <p className="text-muted-foreground">No hay pedidos nuevos por encargar.</p>
          ) : (
            <table className="w-full max-w-3xl text-left">
              <thead className="text-sm text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="py-2 font-normal">Prenda</th>
                  <th className="py-2 font-normal">Talla</th>
                  <th className="py-2 font-normal">Personalización</th>
                  <th className="py-2 text-right font-normal">Unidades</th>
                </tr>
              </thead>
              <tbody>
                {supplier.map((s, i) => (
                  <tr key={i} className="border-b border-border">
                    <td className="py-3">{s.product_name}</td>
                    <td className="py-3">{s.size ?? "—"}</td>
                    <td className="py-3">{s.personalization ?? "—"}</td>
                    <td className="figure py-3 text-right text-xl">{s.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="text-sm text-muted-foreground">Cuando hagas el encargo, marca cada pedido como «encargado al proveedor» y desaparecerá de esta lista.</p>
        </section>
      ) : null}

      <section aria-labelledby="t-orders" className="grid gap-6">
        <SectionTitle id="t-orders">
          {reader ? "Pedidos en curso" : "Tus pedidos"} <span className="ml-3 text-muted-foreground">{live.length}</span>
        </SectionTitle>
        {live.length === 0 ? <p className="text-muted-foreground">No hay pedidos en curso.</p> : <ul className="border-t border-border">{live.map(orderRow)}</ul>}
        {!reader && live.length > 0 ? (
          <p className="text-sm text-muted-foreground">
            Paga los recibos en tu{" "}
            <Link href={`${base}/mi-zona`} className="underline underline-offset-4">
              inicio
            </Link>
            . Mientras el club no lo haya encargado, puedes cancelar el pedido.
          </p>
        ) : null}
      </section>

      {done.length > 0 ? (
        <section aria-labelledby="t-done" className="grid gap-6">
          <SectionTitle id="t-done">Entregados y cancelados</SectionTitle>
          <ul className="border-t border-border">{done.map(orderRow)}</ul>
        </section>
      ) : null}
    </div>
  );
}
