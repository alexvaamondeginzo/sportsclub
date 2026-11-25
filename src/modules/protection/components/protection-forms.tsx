"use client";

import { useActionState, useEffect, useRef } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { addRequestNote, askForHelp, saveProtectionSettings, setRequestStatus } from "../actions";
import { REQUEST_STATUS_LABELS, REQUEST_STATUSES, type RequestStatus } from "../schemas";

const textarea =
  "w-full resize-y border-b border-border bg-transparent py-2 text-lg outline-none focus:border-foreground";

/** «Pedir ayuda»: a message to the club's child protection delegate. */
export function HelpForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(askForHelp, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="grid max-w-3xl gap-6" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <div className="grid gap-2">
        <label htmlFor="help-message" className="text-sm font-medium">
          ¿Qué pasa?
        </label>
        <textarea id="help-message" name="message" rows={5} maxLength={4000} required className={textarea} />
        <p className="text-sm text-muted-foreground">
          Puedes contarlo con tus palabras. Solo lo lee el delegado de protección del club{" "}
          (o la directiva, si el club aún no tiene delegado).
        </p>
        {state && !state.ok && state.fieldErrors?.message ? (
          <p role="alert" className="text-sm text-destructive">
            {state.fieldErrors.message[0]}
          </p>
        ) : null}
      </div>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="wantsContact" defaultChecked className="mt-1 size-5 accent-foreground" />
        <span>Quiero que me contacten</span>
      </label>
      <TextField name="contactPhone" label="Teléfono para contactarte" type="tel" optional hint="Si prefieres que te llamen en vez de escribirte por la app." state={state} />
      <div>
        <SubmitButton pendingLabel="Enviando…">Enviar al delegado</SubmitButton>
      </div>
    </form>
  );
}

export function ProtectionSettingsForm({
  slug,
  delegate,
  email,
  phone,
  months,
  staff,
}: {
  slug: string;
  delegate: string;
  email: string;
  phone: string;
  months: number;
  staff: { id: string; label: string }[];
}) {
  const [state, action] = useActionState(saveProtectionSettings, null);
  return (
    <form action={action} className="grid max-w-3xl gap-8" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <SelectField
        name="delegate"
        label="Delegado o delegada de protección"
        defaultValue={delegate}
        options={[{ value: "", label: "Sin designar" }, ...staff.map((s) => ({ value: s.id, label: s.label }))]}
        state={state}
      />
      <div className="grid gap-8 sm:grid-cols-2">
        <TextField name="email" label="Correo de contacto" type="email" optional defaultValue={email} hint="Lo ven todos los miembros." state={state} />
        <TextField name="phone" label="Teléfono de contacto" type="tel" optional defaultValue={phone} state={state} />
      </div>
      <TextField
        name="certificateMonths"
        label="Pedir el certificado negativo cada (meses)"
        type="number"
        min={1}
        max={60}
        defaultValue={String(months)}
        hint="Pasado ese tiempo desde su fecha, el certificado aparece como caducado y hay que pedir uno nuevo."
        state={state}
      />
      <div>
        <SubmitButton pendingLabel="Guardando…">Guardar</SubmitButton>
      </div>
    </form>
  );
}

export function RequestStatusForm({ slug, requestId, status }: { slug: string; requestId: string; status: RequestStatus }) {
  const [state, action] = useActionState(setRequestStatus, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="requestId" value={requestId} />
      <SelectField
        name="status"
        label="Estado"
        defaultValue={status}
        options={REQUEST_STATUSES.map((s) => ({ value: s, label: REQUEST_STATUS_LABELS[s] }))}
        state={state}
      />
      <SubmitButton variant="outline" pendingLabel="Guardando…">
        Cambiar
      </SubmitButton>
      <div className="basis-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function RequestNoteForm({ slug, requestId }: { slug: string; requestId: string }) {
  const [state, action] = useActionState(addRequestNote, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="grid max-w-3xl gap-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="requestId" value={requestId} />
      <label htmlFor="note-body" className="text-sm font-medium">
        Nota privada
      </label>
      <textarea id="note-body" name="body" rows={3} maxLength={4000} className={textarea} />
      <p className="text-sm text-muted-foreground">Qué se ha hecho y a quién se ha avisado. Quien pidió ayuda no ve las notas.</p>
      <div>
        <SubmitButton variant="outline" pendingLabel="Guardando…">
          Guardar nota
        </SubmitButton>
      </div>
    </form>
  );
}
