"use client";

import { useActionState, useState } from "react";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { changePassword, leaveClub, updateProfile } from "../actions";

export function ProfileForm({ fullName, email }: { fullName: string; email: string }) {
  const [state, action] = useActionState(updateProfile, null);
  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormMessage state={state} />
      <TextField name="fullName" label="Nombre y apellidos" defaultValue={fullName} autoComplete="name" required state={state} />
      <TextField name="email" label="Correo electrónico" value={email} readOnly hint="Es tu usuario para entrar; no se puede cambiar desde aquí." />
      <div>
        <SubmitButton pendingLabel="Guardando…">Guardar nombre</SubmitButton>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePassword, null);
  const [key, setKey] = useState(0);
  return (
    <form
      key={key}
      action={async (fd) => {
        await action(fd);
        setKey((k) => k + 1);
      }}
      className="grid gap-5"
      noValidate
    >
      <FormMessage state={state} />
      <TextField name="current" label="Contraseña actual" type="password" autoComplete="current-password" required state={state} />
      <TextField
        name="password"
        label="Contraseña nueva"
        type="password"
        autoComplete="new-password"
        hint="Mínimo 10 caracteres, con mayúsculas, minúsculas y números."
        required
        state={state}
      />
      <TextField name="confirm" label="Repite la contraseña nueva" type="password" autoComplete="new-password" required state={state} />
      <div>
        <SubmitButton pendingLabel="Cambiando…">Cambiar contraseña</SubmitButton>
      </div>
    </form>
  );
}

export function LeaveClub({ clubId, clubName }: { clubId: string; clubName: string }) {
  const [state, action] = useActionState(leaveClub, null);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="grid gap-2">
      <FormMessage state={state} />
      {confirming ? (
        <form action={action} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="clubId" value={clubId} />
          <span className="text-sm">¿Salir de {clubName}? Para volver necesitarás otra invitación.</span>
          <SubmitButton variant="destructive" size="sm" pendingLabel="Saliendo…">
            Sí, salir
          </SubmitButton>
          <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)}>
            Cancelar
          </Button>
        </form>
      ) : (
        <div>
          <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(true)}>
            Salir del club
          </Button>
        </div>
      )}
    </div>
  );
}
