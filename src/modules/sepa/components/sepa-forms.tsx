"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { collectBatch, createBatch, saveMandate } from "../actions";

/** The standard wording of a SEPA CORE mandate in Spain. */
export function MandateText({ creditorName, creditorId }: { creditorName: string; creditorId: string }) {
  return (
    <p className="text-sm text-muted-foreground">
      Mediante la firma de esta orden de domiciliación, el deudor autoriza a {creditorName} (identificador de acreedor {creditorId}) a enviar
      instrucciones a la entidad del deudor para adeudar su cuenta y a la entidad para efectuar los adeudos en su cuenta siguiendo las instrucciones
      del acreedor. Como parte de sus derechos, el deudor está legitimado al reembolso por su entidad en los términos y condiciones del contrato
      suscrito con la misma. La solicitud de reembolso deberá efectuarse dentro de las ocho semanas que siguen a la fecha de adeudo en cuenta.
      Pagos recurrentes.
    </p>
  );
}

export function MandateForm({
  slug,
  playerId,
  staff,
  creditorName,
  creditorId,
  today,
  defaultName,
}: {
  slug: string;
  playerId: string;
  staff: boolean;
  creditorName: string;
  creditorId: string;
  today: string;
  defaultName?: string;
}) {
  const [state, action] = useActionState(saveMandate, null);
  return (
    <form action={action} className="grid gap-5" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="playerId" value={playerId} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="debtorName" label="Titular de la cuenta" defaultValue={defaultName} autoComplete="name" required state={state} />
        <TextField name="iban" label="IBAN" placeholder="ES00 0000 0000 0000 0000 0000" autoComplete="off" required state={state} />
      </div>
      {staff ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="reference" label="Referencia del mandato" optional hint="Vacío = la crea la app" state={state} />
          <TextField name="signedOn" label="Firmado el" type="date" defaultValue={today} max={today} required state={state} />
        </div>
      ) : (
        <>
          <MandateText creditorName={creditorName} creditorId={creditorId} />
          <label className="flex items-start gap-3">
            <input type="checkbox" name="accept" className="mt-1 size-5 accent-foreground" />
            <span>Soy el titular de la cuenta (o tengo su autorización) y acepto esta orden de domiciliación.</span>
          </label>
          {state && !state.ok && state.fieldErrors?.accept ? <p className="text-sm text-destructive">{state.fieldErrors.accept[0]}</p> : null}
        </>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Guardando…">{staff ? "Guardar mandato" : "Domiciliar los recibos"}</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function BatchForm({ slug, minDate, today }: { slug: string; minDate: string; today: string }) {
  const [state, action] = useActionState(createBatch, null);
  return (
    <form action={action} className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <TextField name="collectionDate" label="Fecha de cobro" type="date" min={minDate} defaultValue={minDate} required state={state} />
      <TextField name="dueUntil" label="Recibos que vencen hasta" type="date" defaultValue={today} required state={state} />
      <SubmitButton pendingLabel="Preparando…">Preparar remesa</SubmitButton>
      <div className="sm:col-span-3">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function CollectForm({ slug, batchId, defaultDate }: { slug: string; batchId: string; defaultDate: string }) {
  const [state, action] = useActionState(collectBatch, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-4" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="batchId" value={batchId} />
      <TextField name="collectedOn" label="Cobrada el" type="date" defaultValue={defaultDate} required state={state} className="w-48" />
      <SubmitButton pendingLabel="Guardando…">Marcar como cobrada</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
