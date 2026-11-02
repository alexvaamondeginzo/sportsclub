import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/layout/auth-shell";
import { ForgotPasswordForm } from "@/modules/auth/components/auth-forms";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Recuperar contraseña"
      description="Te enviaremos un enlace para elegir una contraseña nueva."
      footer={
        <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          Volver a entrar
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
