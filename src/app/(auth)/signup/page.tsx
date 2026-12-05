import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/auth-shell";
import { safeNext } from "@/core/auth/redirect";
import { GoogleSignIn, SignUpForm } from "@/modules/auth/components/auth-forms";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function SignUpPage(props: PageProps<"/signup">) {
  return (
    <AuthShell
      title="Crear cuenta"
      description={<Suspense fallback="Para unirte a un club necesitas la invitación que te envíe el club."><Intro searchParams={props.searchParams} /></Suspense>}
      footer={
        <Suspense>
          <LoginLink searchParams={props.searchParams} />
        </Suspense>
      }
    >
      <Suspense>
        <Form searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/signup">["searchParams"] }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNext(sp.next) : undefined;
  const email = typeof sp.email === "string" ? sp.email : undefined;
  return (
    <div className="grid gap-5">
      <GoogleSignIn next={next} />
      <SignUpForm next={next} email={email} />
    </div>
  );
}

async function LoginLink({ searchParams }: { searchParams: PageProps<"/signup">["searchParams"] }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNext(sp.next) : undefined;
  return (
    <p>
      ¿Ya tienes cuenta?{" "}
      <Link
        href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
        className="font-medium text-foreground underline-offset-4 hover:underline"
      >
        Entrar
      </Link>
    </p>
  );
}

async function Intro({ searchParams }: { searchParams: PageProps<"/signup">["searchParams"] }) {
  const sp = await searchParams;
  return sp.next === "/alta"
    ? "Con esta cuenta administrarás tu club. Después de confirmar el correo, sigues con el alta."
    : "Para unirte a un club necesitas la invitación que te envíe el club.";
}
