import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { Skeleton } from "@/components/ui/skeleton";
import { safeNext } from "@/core/auth/redirect";
import { platformStatus, requireUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { EnrollTotp, RemoveFactor } from "@/modules/auth/components/mfa-forms";

export const metadata: Metadata = { title: "Verificación en dos pasos" };

export default function SecurityPage(props: PageProps<"/account/seguridad">) {
  return (
    <Suspense fallback={<Skeleton className="m-8 h-96" />}>
      <Security searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Security({ searchParams }: { searchParams: PageProps<"/account/seguridad">["searchParams"] }) {
  const user = await requireUser("/account/seguridad");
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNext(sp.next) : undefined;
  const supabase = await createClient();
  const [{ data: factors }, { data: aal }, platform] = await Promise.all([
    supabase.auth.mfa.listFactors(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    platformStatus(),
  ]);
  const verified = (factors?.totp ?? []).filter((f) => f.status === "verified");

  // Only the platform console asks for the second step; club accounts do
  // not see it, unless they turned it on before and come to turn it off.
  const isPlatform = platform !== "none";
  if (!isPlatform && verified.length === 0) redirect("/account");

  // Set up but not typed in this session: the code comes first.
  if (verified.length > 0 && aal?.currentLevel !== "aal2") {
    redirect(`/login/codigo?next=${encodeURIComponent(next ?? "/account/seguridad")}`);
  }
  // Already done and came here on the way to somewhere else.
  if (verified.length > 0 && next) redirect(next);


  const dateFmt = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "Europe/Madrid" });

  return (
    <>
      <AppHeader email={user.email} />
      <main className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-14 px-5 pt-14 pb-24 md:px-12 md:pt-20">
        <header className="grid gap-5">
          <Link href="/account" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            Mi cuenta
          </Link>
          <h1 className="text-[clamp(3rem,7vw,6rem)]">Verificación en dos pasos</h1>
          <p className="max-w-2xl text-lg text-muted-foreground">
            Al entrar te pediremos, además de la contraseña, un código de 6 cifras que cambia cada 30 segundos en una app de tu móvil.
          </p>
        </header>

        {sp.quitada === "1" && verified.length === 0 ? (
          <p role="status" className="max-w-2xl px-4 py-3 text-sm shadow-[inset_2px_0_0_#fff]">
            Verificación en dos pasos desactivada. Te hemos enviado un aviso por correo.
          </p>
        ) : null}

        {isPlatform && verified.length === 0 ? (
          <p role="alert" className="max-w-2xl px-4 py-3 text-sm shadow-[inset_2px_0_0_var(--destructive)]">
            Para entrar en la consola de la plataforma necesitas activarla. Solo tardas un minuto.
          </p>
        ) : null}

        <section className="grid max-w-2xl gap-6">
          {verified.length > 0 ? (
            <>
              <p className="px-4 py-3 shadow-[inset_2px_0_0_#fff]" role="status">
                Verificación en dos pasos activada desde el {dateFmt.format(new Date(verified[0].created_at))}. Te pediremos el código cada vez que entres.
              </p>
              <RemoveFactor factorId={verified[0].id} locked={isPlatform} />
            </>
          ) : (
            <EnrollTotp next={next} />
          )}
        </section>
      </main>
    </>
  );
}
