import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/auth-shell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublicClub } from "@/modules/branding/public";
import { AnswerLink } from "@/modules/training/components/answer-link";
import { getRsvpLinkView } from "@/modules/training/rsvp-link";

export const metadata: Metadata = {
  title: "¿Vienes al entrenamiento?",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * Landing page of the "¿Vienes?" e-mail. Opening it changes nothing (mail
 * scanners open links too): the answer is saved only when a button is
 * pressed. No account needed.
 */
export default function AnswerPage(props: PageProps<"/r/[token]">) {
  return (
    <Suspense
      fallback={
        <AuthShell title="¿Vienes al entrenamiento?">
          <Skeleton className="h-24 w-full" />
        </AuthShell>
      }
    >
      <Answer params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Answer({
  params,
  searchParams,
}: {
  params: PageProps<"/r/[token]">["params"];
  searchParams: PageProps<"/r/[token]">["searchParams"];
}) {
  await connection();
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  const view = await getRsvpLinkView(token);

  if (view.state !== "ok") {
    return (
      <AuthShell
        title={view.state === "error" ? "No podemos abrir el enlace ahora" : "Este enlace ya no sirve"}
        description={
          view.state === "error"
            ? "Vuelve a intentarlo en unos minutos."
            : "El entrenamiento ya ha empezado o el enlace está incompleto. Si quieres avisar de algo, entra en la app del club."
        }
      >
        <Button asChild variant="outline">
          <Link href="/login">Entrar en la app</Link>
        </Button>
      </AuthShell>
    );
  }

  const club = await getPublicClub({ slug: view.slug });
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-ES", { ...o, timeZone: view.timezone }).format(new Date(view.startsAt));
  const when = `${fmt({ weekday: "long", day: "numeric", month: "long" })}, a las ${fmt({ hour: "2-digit", minute: "2-digit" })}`;
  const first = view.playerName.split(" ")[0];
  const suggested = sp.a === "yes" || sp.a === "no" ? sp.a : null;

  return (
    <AuthShell
      club={club}
      title={`¿Va ${first} al entrenamiento?`}
      description={
        <>
          {view.groupName} · {when}
          {!view.isOpen ? (
            <>
              <br />
              La convocatoria ya está cerrada. Si hay un cambio, avisa al entrenador.
            </>
          ) : null}
        </>
      }
      footer={<p>Puedes cambiar la respuesta mientras la convocatoria siga abierta.</p>}
    >
      <AnswerLink token={token} current={view.response} suggested={suggested} disabled={!view.isOpen} />
    </AuthShell>
  );
}
