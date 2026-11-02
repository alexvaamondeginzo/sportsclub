import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/auth-shell";
import { safeNext } from "@/core/auth/redirect";
import { SignInForm } from "@/modules/auth/components/auth-forms";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <AuthShell
      title="Entrar"
      description="Accede al espacio de tu club."
      footer={
        <Suspense>
          <SignUpLink searchParams={props.searchParams} />
        </Suspense>
      }
    >
      <Suspense>
        <Form searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}

type SP = PageProps<"/login">["searchParams"];

async function Form({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNext(sp.next) : undefined;
  const email = typeof sp.email === "string" ? sp.email : undefined;
  const notice = sp.error === "link" ? "El enlace no es válido o ha caducado. Vuelve a intentarlo." : undefined;
  return <SignInForm next={next} email={email} notice={notice} />;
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
