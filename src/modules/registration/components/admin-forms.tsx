"use client";

import { useActionState } from "react";
import { CopyField } from "@/components/forms/copy-field";
import {
  FormMessage,
  SelectField,
  SubmitButton,
  TextField,
} from "@/components/forms/form-controls";
import { ActionButton } from "@/modules/institutions/components/forms";
import {
  approveRegistration,
  rejectRegistration,
  saveRegistrationSettings,
} from "../actions";

export function RegistrationSettingsForm({
  slug,
  open,
  note,
}: {
  slug: string;
  open: boolean;
  note: string;
}) {
  const [state, action] = useActionState(saveRegistrationSettings, null);
  return (
    <form action={action} className="grid max-w-2xl gap-6" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <label className="flex items-center gap-3 text-lg">
        <input
          type="checkbox"
          name="open"
          defaultChecked={open}
          className="size-5 accent-foreground"
        />
        Inscripción online abierta
      </label>
      <TextField
        name="note"
        label="Nota para las familias"
        optional
        defaultValue={note}
        hint="Se ve encima del formulario: plazos, cuotas, qué traer el primer día…"
        state={state}
      />
      <div>
        <SubmitButton pendingLabel="Guardando…">Guardar</SubmitButton>
      </div>
    </form>
  );
}

/**
 * Approve or discard a request. After approving, the access link stays on
 * screen (the request moves to «Resueltas» on the next visit).
 */
export function RequestActions({
  slug,
  requestId,
  groups,
  groupId,
}: {
  slug: string;
  requestId: string;
  groups: { id: string; name: string }[];
  groupId: string | null;
}) {
  const [state, action] = useActionState(approveRegistration, null);
  if (state?.ok && state.data) {
    return (
      <div className="grid gap-3">
        <FormMessage state={state} />
        <CopyField
          label="Enlace de acceso de la familia"
          value={state.data.inviteUrl}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <form
        action={action}
        className="flex flex-wrap items-end gap-4"
        noValidate
      >
        <FormMessage state={state} />
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="requestId" value={requestId} />
        {groups.length > 0 ? (
          <SelectField
            name="groupId"
            label="Grupo"
            defaultValue={groupId ?? ""}
            options={[
              { value: "", label: "Sin grupo por ahora" },
              ...groups.map((g) => ({ value: g.id, label: g.name })),
            ]}
            state={state}
            className="min-w-56"
          />
        ) : null}
        <SubmitButton pendingLabel="Aprobando…">Aprobar e invitar</SubmitButton>
      </form>
      <ActionButton
        action={rejectRegistration}
        fields={{ slug, requestId }}
        label="Descartar"
        confirm="No se crea la ficha ni se avisa a la familia."
      />
    </div>
  );
}
