import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { SignOutButton } from "@/components/layout/app-header";
import { AuthShell } from "@/components/layout/auth-shell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { maskEmail } from "@/lib/text";
import { AcceptInvitationForm } from "@/modules/invitations/components/accept-form";
import { getPublicClub } from "@/modules/branding/public";
import { getInvitationPreview } from "@/modules/invitations/queries";

export const metadata: Metadata = { title: "Invitación", robots: { index: false, follow: false } };

export default function InvitePage(props: PageProps<"/invite/[token]">) {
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

async function Invitation({ params }: { params: PageProps<"/invite/[token]">["params"] }) {
  const { token } = await params;
  // Request-time only: the lookup must never run while Next prerenders
  // (its fetch would be cut off) and the result depends on the clock.
  await connection();
  const preview = await getInvitationPreview(token);
  const club = "clubId" in preview ? await getPublicClub({ id: preview.clubId }) : null;

  if (preview.state !== "valid") {
    const messages = {
      error: "No hemos podido comprobar la invitación ahora mismo. Vuelve a intentarlo en unos minutos; si sigue pasando, avisa al club.",
      invalid: "Este enlace de invitación no es válido. Comprueba que lo has copiado entero.",
      expired: "Esta invitación ha caducado. Pide al club que te envíe una nueva.",
      used: "Esta invitación ya se ha usado. Si eras tú, entra con tu cuenta.",
      revoked: "Esta invitación se ha anulado. Pide al club que te envíe una nueva.",
    } as const;
    return (
      <AuthShell
        title={
          preview.state === "invalid"
            ? "Invitación no válida"
            : preview.state === "error"
              ? "No se puede comprobar la invitación"
              : `Invitación a ${preview.clubName}`
        }
        description={messages[preview.state]}
        club={club}
      >
        <Button asChild variant="outline">
          <Link href="/login">Ir a entrar</Link>
        </Button>
      </AuthShell>
    );
  }

  const user = await getSessionUser();
  const next = `/invite/${token}`;
  const role = ROLE_LABELS[preview.role].toLowerCase();
  const title = `Te han invitado a ${preview.clubName}`;

  if (!user) {
    return (
      <AuthShell title={title} club={club} description={<>Como {role}. La invitación es para {maskEmail(preview.email)}.</>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Button asChild>
            <Link href={`/signup?next=${encodeURIComponent(next)}&email=${encodeURIComponent(preview.email)}`}>
              Crear mi cuenta
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/login?next=${encodeURIComponent(next)}&email=${encodeURIComponent(preview.email)}`}>
              Ya tengo cuenta
            </Link>
          </Button>
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Usa el mismo correo al que va dirigida la invitación. Si creas la cuenta ahora, confirma el correo y vuelve a
          abrir este enlace.
        </p>
      </AuthShell>
    );
  }

  if (user.email.toLowerCase() !== preview.email.toLowerCase()) {
    return (
      <AuthShell
        title={title}
        club={club}
        description={
          <>
            Has entrado como {user.email}, pero la invitación es para {maskEmail(preview.email)}. Sal y entra con esa
            cuenta.
          </>
        }
      >
        <SignOutButton />
      </AuthShell>
    );
  }

  return (
    <AuthShell title={title} club={club} description={<>Entrarás como {role} con la cuenta {user.email}.</>}>
      <AcceptInvitationForm token={token} clubName={preview.clubName} />
    </AuthShell>
  );
}
