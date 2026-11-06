"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { requestPasswordReset, resetPassword, signIn, signUp } from "../actions";

export function SignInForm({ next, email, notice }: { next?: string; email?: string; notice?: string }) {
  const [state, action] = useActionState(signIn, null);
  return (
    <form action={action} className="grid gap-5" noValidate>
      {notice && !state ? <FormMessage state={{ ok: false, error: notice }} /> : null}
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <TextField
        name="email"
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        defaultValue={email}
        required
        state={state}
      />
      <TextField
        name="password"
        label="Contraseña"
        type="password"
        autoComplete="current-password"
        required
        state={state}
      />
      <div className="-mt-2 text-sm">
        <Link href="/forgot-password" className="text-muted-foreground underline-offset-4 hover:underline">
          He olvidado mi contraseña
        </Link>
      </div>
      <SubmitButton pendingLabel="Entrando…">Entrar</SubmitButton>
    </form>
  );
}

export function SignUpForm({ next, email }: { next?: string; email?: string }) {
  const [state, action] = useActionState(signUp, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <TextField name="fullName" label="Nombre y apellidos" autoComplete="name" required state={state} />
      <TextField
        name="email"
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        defaultValue={email}
        required
        state={state}
      />
      <TextField
        name="password"
        label="Contraseña"
        type="password"
        autoComplete="new-password"
        hint="Mínimo 10 caracteres, con mayúsculas, minúsculas y números."
        required
        state={state}
      />
      <p className="text-sm text-muted-foreground">
        Al crear la cuenta aceptas los <Link href="/legal/terminos" className="underline underline-offset-4">términos de uso</Link> y la{" "}
        <Link href="/legal/privacidad" className="underline underline-offset-4">política de privacidad</Link>.
      </p>
      <SubmitButton pendingLabel="Creando cuenta…">Crear cuenta</SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormMessage state={state} />
      <TextField name="email" label="Correo electrónico" type="email" autoComplete="email" required state={state} />
      <SubmitButton pendingLabel="Enviando…">Enviar enlace</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action] = useActionState(resetPassword, null);
  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormMessage state={state} />
      <TextField
        name="password"
        label="Contraseña nueva"
        type="password"
        autoComplete="new-password"
        hint="Mínimo 10 caracteres, con mayúsculas, minúsculas y números."
        required
        state={state}
      />
      <TextField
        name="confirm"
        label="Repite la contraseña"
        type="password"
        autoComplete="new-password"
        required
        state={state}
      />
      <SubmitButton pendingLabel="Guardando…">Guardar contraseña</SubmitButton>
    </form>
  );
}
