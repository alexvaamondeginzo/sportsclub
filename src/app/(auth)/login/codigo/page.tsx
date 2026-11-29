import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/auth-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { safeNext } from "@/core/auth/redirect";
import { createClient } from "@/core/db/server";
import { signOut } from "@/modules/auth/actions";
import { LoginCodeForm } from "@/modules/auth/components/mfa-forms";

export const metadata: Metadata = { title: "Código de verificación" };

export default function LoginCodePage(props: PageProps<"/login/codigo">) {
  return (
    <AuthShell
      title="Escribe tu código"
      description="Abre tu app de códigos y escribe el de 6 cifras que aparece para MAGMA."
      footer={
        <form action={signOut}>
          ¿No eres tú?{" "}
          <button type="submit" className="cursor-pointer font-medium text-foreground underline-offset-4 hover:underline">
            Salir
          </button>
        </form>
      }
    >
      <Suspense fallback={<Skeleton className="h-32 w-full" />}>
        <Code searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function Code({ searchParams }: { searchParams: PageProps<"/login/codigo">["searchParams"] }) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : undefined);
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect(`/login?next=${encodeURIComponent(next)}`);
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  // Nothing to ask: no second step set up, or already passed.
  if (!aal || aal.nextLevel !== "aal2" || aal.currentLevel === "aal2") redirect(next);
  return <LoginCodeForm next={next} />;
}
