"use client";

import { useActionState, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { centsToInput } from "@/modules/treasury/money";
import { placeOrder, saveProduct, setOrderStatus } from "../actions";
import { ORDER_STATUS_LABELS, type OrderStatus } from "../schemas";

export function ProductForm({
  slug,
  product,
}: {
  slug: string;
  product?: { id: string; name: string; description: string | null; price_cents: number; sizes: string[]; personalization: boolean };
}) {
  const [state, action] = useActionState(saveProduct, null);
  return (
    <form action={action} className="grid gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {product ? <input type="hidden" name="productId" value={product.id} /> : null}
      <div className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,2fr)] md:items-end">
        <TextField name="name" label="Prenda" placeholder="Ej.: Camiseta oficial" defaultValue={product?.name} required state={state} />
        <TextField name="price" label="Precio (€)" inputMode="decimal" placeholder="25" defaultValue={centsToInput(product?.price_cents)} required state={state} />
        <TextField name="sizes" label="Tallas, separadas por comas" placeholder="6, 8, 10, 12, S, M, L" defaultValue={product?.sizes.join(", ")} optional state={state} />
      </div>
      <TextField name="description" label="Descripción" placeholder="Ej.: Primera equipación, color del club" defaultValue={product?.description ?? ""} optional state={state} />
      <div className="flex flex-wrap items-center gap-6">
        <label className="flex items-center gap-3">
          <input type="checkbox" name="personalization" defaultChecked={product?.personalization ?? false} className="size-5 accent-foreground" />
          Se puede personalizar (nombre y dorsal)
        </label>
        <SubmitButton variant={product ? "outline" : "default"} pendingLabel="Guardando…">
          {product ? "Guardar" : "Poner a la venta"}
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function OrderForm({
  slug,
  product,
  players,
}: {
  slug: string;
  product: { id: string; name: string; sizes: string[]; personalization: boolean };
  players: { id: string; name: string }[];
}) {
  const [state, action] = useActionState(placeOrder, null);
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={cn(buttonVariants(), "justify-self-start")}>
        Pedir {product.name}
      </button>
    );
  }
  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2" noValidate aria-label={`Pedir ${product.name}`}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="productId" value={product.id} />
      {players.length === 1 ? (
        <input type="hidden" name="playerId" value={players[0].id} />
      ) : (
        <SelectField name="playerId" label="Para" options={players.map((p) => ({ value: p.id, label: p.name }))} state={state} />
      )}
      {product.sizes.length > 0 ? (
        <SelectField name="size" label="Talla" options={[{ value: "", label: "Elige talla" }, ...product.sizes.map((s) => ({ value: s, label: s }))]} state={state} />
      ) : null}
      <SelectField name="quantity" label="Cantidad" defaultValue="1" options={Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} state={state} />
      {product.personalization ? (
        <TextField name="personalization" label="Nombre y dorsal" placeholder="Ej.: LUCÍA 7" maxLength={40} optional state={state} />
      ) : null}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <SubmitButton pendingLabel="Pidiendo…">Hacer pedido</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          Cancelar
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

/** Status buttons for one order (staff: the next steps; families: cancel while just ordered). */
export function OrderStatusButtons({ slug, orderId, next }: { slug: string; orderId: string; next: OrderStatus[] }) {
  const [state, action] = useActionState(setOrderStatus, null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {next.map((s) => (
        <form key={s} action={action}>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="status" value={s} />
          <SubmitButton variant={s === "cancelled" ? "ghost" : "outline"} size="sm">
            {s === "cancelled" ? "Cancelar pedido" : `Marcar: ${ORDER_STATUS_LABELS[s].toLowerCase()}`}
          </SubmitButton>
        </form>
      ))}
      <FormMessage state={state} />
    </div>
  );
}
