"use client";

import { useActionState } from "react";
import { CopyField } from "@/components/forms/copy-field";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { ROLE_LABELS, STAFF_ROLES } from "@/core/auth/roles";
import { inviteMember } from "../actions";

const ROLE_OPTIONS = STAFF_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));

export function InviteMemberForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(inviteMember, null);
  return (
    <div className="grid gap-4">
      <form action={action} className="grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end" noValidate>
        <input type="hidden" name="slug" value={slug} />
        <TextField name="email" label="Correo electrónico" type="email" autoComplete="off" required state={state} />
        <SelectField name="role" label="Rol" options={ROLE_OPTIONS} defaultValue="coach" state={state} />
        <SubmitButton pendingLabel="Creando…">Invitar</SubmitButton>
      </form>
      <FormMessage state={state} />
      {state?.ok && state.data ? (
        <>
          <CopyField label="Enlace de invitación" value={state.data.inviteUrl} />
          <p className="text-sm text-muted-foreground">
            Envíale este enlace a la persona invitada. Solo se muestra ahora y caduca en 7 días.
          </p>
        </>
      ) : null}
    </div>
  );
}
