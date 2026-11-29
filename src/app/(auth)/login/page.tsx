import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/auth-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { safeNext } from "@/core/auth/redirect";
import { GoogleSignIn, SignInForm } from "@/modules/auth/components/auth-forms";
import { getPublicClub, slugFromPath } from "@/modules/branding/public";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <Suspense
      fallback={
        <AuthShell title="Entrar" description="Accede al espacio de tu club.">
          <Skeleton className="h-48 w-full" />
        </AuthShell>
      }
    >
      <Login searchParams={props.searchParams} />
    </Suspense>
  );
}

/** Coming from a club's link (its page or one of its screens), the screen wears the club's brand. */
async function Login({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNext(sp.next) : undefined;
  const slug = slugFromPath(next);
  const club = slug ? await getPublicClub({ slug }) : null;
  return (
    <AuthShell
      title="Entrar"
      description={club ? `Accede a ${club.displayName}.` : "Accede al espacio de tu club."}
      club={club}
      footer={<SignUpLink searchParams={searchParams} />}
    >
      <Form searchParams={searchParams} />
    </AuthShell>
  );
}

type SP = PageProps<"/login">["searchParams"];

async function Form({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNext(sp.next) : undefined;
  const email = typeof sp.email === "string" ? sp.email : undefined;
  const notice =
    sp.error === "link"
      ? "El enlace no es válido o ha caducado. Vuelve a intentarlo."
      : sp.error === "google"
        ? "No hemos podido abrir Google ahora mismo. Vuelve a intentarlo o entra con tu correo."
        : sp.motivo === "inactividad"
          ? "Has estado un tiempo sin usar la app y hemos cerrado tu sesión para proteger tus datos. Vuelve a entrar."
          : sp.cuenta === "borrada"
        ? "Tu cuenta se ha borrado. Gracias por haber usado la app."
        : undefined;
  return (
    <div className="grid gap-5">
      <GoogleSignIn next={next} />
      <SignInForm next={next} email={email} notice={notice} />
    </div>
  );
}

async function SignUpLink({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNext(sp.next) : undefined;
  const href = next ? `/signup?next=${encodeURIComponent(next)}` : "/signup";
  return (
    <p>
      ¿No tienes cuenta?{" "}
      <Link href={href} className="font-medium text-foreground underline-offset-4 hover:underline">
        Crear una cuenta
      </Link>
    </p>
  );
}
