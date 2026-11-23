"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { publicEnv } from "@/core/env";
import { requestPasswordReset, resetPassword, signIn, signInWithGoogle, signUp } from "../actions";

/** «Continuar con Google», with an «o» divider below. Hidden until Google is configured. */
export function GoogleSignIn({ next }: { next?: string }) {
  if (!publicEnv().NEXT_PUBLIC_GOOGLE_SIGNIN) return null;
  return (
    <div className="grid gap-5">
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next ?? ""} />
        <GoogleButton />
      </form>
      <div className="flex items-center gap-4 text-sm text-muted-foreground" aria-hidden>
        <span className="h-px flex-1 bg-border" />o con tu correo<span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outline" className="w-full gap-3" disabled={pending}>
      <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
        <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
      </svg>
      {pending ? "Abriendo Google…" : "Continuar con Google"}
    </Button>
  );
}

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
