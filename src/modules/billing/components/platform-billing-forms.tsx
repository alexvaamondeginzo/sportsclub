"use client";

import { useActionState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { savePricing, setBillingMode } from "../actions";
import { BILLING_MODE_LABELS } from "../schemas";

export function PricingForm({ priceCents, trialDays, open }: { priceCents: number | null; trialDays: number; open: boolean }) {
  const [state, action] = useActionState(savePricing, null);
  return (
    <form action={action} className="grid max-w-2xl gap-6" noValidate>
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField name="price" label="Precio al mes, IVA incluido (€)" inputMode="decimal" defaultValue={priceCents ? String(priceCents / 100).replace(".", ",") : ""} required state={state} />
        <TextField name="trialDays" label="Días de prueba gratis" type="number" min={1} max={90} defaultValue={String(trialDays)} required state={state} />
      </div>
      <label className="flex items-center gap-3">
        <input type="checkbox" name="signupOpen" defaultChecked={open} className="size-5 accent-foreground" />
        <span>Alta directa abierta (cualquier club puede darse de alta en /alta)</span>
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Guardando…">Guardar precio y prueba</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function BillingModeForm({ clubId, mode, trialEndsOn }: { clubId: string; mode: "self" | "institution" | "invoice"; trialEndsOn: string | null }) {
  const [state, action] = useActionState(setBillingMode, null);
  return (
    <form action={action} className="grid max-w-2xl gap-6" noValidate>
      <input type="hidden" name="clubId" value={clubId} />
      <div className="grid gap-6 sm:grid-cols-2">
        <SelectField name="mode" label="Quién paga" defaultValue={mode} options={Object.entries(BILLING_MODE_LABELS).map(([value, label]) => ({ value, label }))} state={state} />
        <TextField name="trialEndsOn" label="Prueba gratis hasta" type="date" optional defaultValue={trialEndsOn ?? ""} state={state} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton variant="outline" pendingLabel="Guardando…">
          Guardar forma de pago
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
