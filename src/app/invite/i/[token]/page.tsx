import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { SignOutButton } from "@/components/layout/app-header";
import { AuthShell } from "@/components/layout/auth-shell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/core/auth/session";
import { maskEmail } from "@/lib/text";
import { AcceptInstitutionInvitationForm } from "@/modules/institutions/components/forms";
import { getInstitutionInvitationPreview } from "@/modules/institutions/invitation-preview";

export const metadata: Metadata = { title: "Invitación", robots: { index: false, follow: false } };

const ROLE = { admin: "administración", staff: "personal técnico", school: "responsable del centro para los Juegos Escolares" } as const;

export default function InstitutionInvitePage(props: PageProps<"/invite/i/[token]">) {
  return (
    <Suspense
      fallback={
        <AuthShell title="Invitación">
          <Skeleton className="h-24 w-full" />
        </AuthShell>
      }
    >
      <Invitation params={props.params} />
    </Suspense>
  );
}

async function Invitation({ params }: { params: PageProps<"/invite/i/[token]">["params"] }) {
  const { token } = await params;
  await connection();
  const preview = await getInstitutionInvitationPreview(token);

  if (preview.state !== "valid") {
    const messages = {
      error: "No hemos podido comprobar la invitación ahora mismo. Vuelve a intentarlo en unos minutos.",
      invalid: "Este enlace de invitación no es válido. Comprueba que lo has copiado entero.",
      expired: "Esta invitación ha caducado. Pide que te envíen una nueva.",
      used: "Esta invitación ya se ha usado. Si eras tú, entra con tu cuenta.",
      revoked: "Esta invitación se ha anulado. Pide que te envíen una nueva.",
    } as const;
    return (
      <AuthShell
        title={"placeName" in preview ? `Invitación a ${preview.placeName}` : "Invitación no válida"}
        description={messages[preview.state]}
      >
        <Button asChild variant="outline">
          <Link href="/login">Ir a entrar</Link>
        </Button>
      </AuthShell>
    );
  }

  const user = await getSessionUser();
  const next = `/invite/i/${token}`;
  const title = `Te han invitado a ${preview.placeName}`;
  if (!user) {
    return (
      <AuthShell title={title} description={<>Como {ROLE[preview.role]}. La invitación es para {maskEmail(preview.email)}.</>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Button asChild>
            <Link href={`/signup?next=${encodeURIComponent(next)}&email=${encodeURIComponent(preview.email)}`}>Crear mi cuenta</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/login?next=${encodeURIComponent(next)}&email=${encodeURIComponent(preview.email)}`}>Ya tengo cuenta</Link>
          </Button>
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Usa el mismo correo al que va dirigida la invitación. Si creas la cuenta ahora, confirma el correo y vuelve a abrir este enlace.
        </p>
      </AuthShell>
    );
  }
  if (user.email.toLowerCase() !== preview.email.toLowerCase()) {
    return (
      <AuthShell
        title={title}
        description={<>Has entrado como {user.email}, pero la invitación es para {maskEmail(preview.email)}. Sal y entra con esa cuenta.</>}
      >
        <SignOutButton />
      </AuthShell>
    );
  }
  return (
    <AuthShell title={title} description={<>Entrarás como {ROLE[preview.role]} con la cuenta {user.email}.</>}>
      <AcceptInstitutionInvitationForm token={token} placeName={preview.placeName} />
    </AuthShell>
  );
}
