import type { Metadata } from "next";
import { AuthShell } from "@/components/layout/auth-shell";
import { ResetPasswordForm } from "@/modules/auth/components/auth-forms";

export const metadata: Metadata = { title: "Contraseña nueva" };

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Elige una contraseña nueva">
      <ResetPasswordForm />
    </AuthShell>
  );
}
