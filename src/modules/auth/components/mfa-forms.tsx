"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { verifyLoginCode } from "../mfa-actions";

function CodeField({ state }: { state: Parameters<typeof TextField>[0]["state"] }) {
  return (
    <TextField
      name="code"
      label="Código de 6 cifras"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9 ]*"
      maxLength={7}
      required
      autoFocus
      state={state}
    />
  );
}

/** The 6-digit code (only while the database still asks for it). */
export function LoginCodeForm({ next }: { next?: string }) {
  const [state, action] = useActionState(verifyLoginCode, null);
  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormMessage state={state} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <CodeField state={state} />
      <SubmitButton pendingLabel="Comprobando…">Entrar</SubmitButton>
    </form>
  );
}
