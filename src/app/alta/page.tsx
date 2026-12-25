import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/auth-shell";
import { Button } from "@/components/ui/button";
import { getSessionUser } from "@/core/auth/session";
import { createAdminClient } from "@/core/db/admin";
import { SignupClubForm } from "@/modules/billing/components/signup-club-form";
import { formatEuros } from "@/modules/treasury/money";

export const metadata: Metadata = {
  title: "Da de alta tu club deportivo",
  description: "Crea tu club en MAGMA y pruébalo gratis: jugadores, entrenamientos, asistencia, cuotas y avisos a las familias.",
};

export default function SignupClubPage() {
  return (
    <Suspense fallback={<AuthShell title="Da de alta tu club">{null}</AuthShell>}>
      <SignupClub />
    </Suspense>
  );
}

async function SignupClub() {
  const [user, { data: plan }] = await Promise.all([
    getSessionUser(),
    createAdminClient().from("plans").select("monthly_price_cents, trial_days, is_public, active").eq("key", "base").maybeSingle(),
  ]);
  const days = plan?.trial_days ?? 30;
  const open = !!plan?.active && !!plan?.is_public;
  const price = plan?.monthly_price_cents ? `Después, ${formatEuros(plan.monthly_price_cents)} al mes con IVA, sin permanencia.` : "Después, una cuota mensual sin permanencia.";

  return (
    <AuthShell
      title="Da de alta tu club"
      description={
        <>
          Gratis durante {days} días, sin tarjeta. {price} Lo montas tú en una tarde: te guiamos paso a paso.
        </>
      }
      footer={
        <p>
          ¿Prefieres que te lo montemos nosotros?{" "}
          <Link href="/web-a-medida" className="font-medium text-foreground underline-offset-4 hover:underline">
            Cuéntanos tu club
          </Link>
        </p>
      }
    >
      {!open ? (
        <p className="text-lg">
          Ahora mismo el alta directa está cerrada. Déjanos tus datos en la{" "}
          <Link href="/web-a-medida" className="underline underline-offset-4">
            página de web a medida
          </Link>{" "}
          y te escribimos.
        </p>
      ) : user ? (
        <div className="grid gap-6">
          <p className="text-sm text-muted-foreground">Serás la persona que administra el club ({user.email}). Luego puedes invitar a más gente.</p>
          <SignupClubForm />
        </div>
      ) : (
        <div className="grid gap-4">
          <p>Primero, tu cuenta: con ella entrarás como administrador del club.</p>
          <Button asChild size="lg" className="w-full">
            <Link href={`/signup?next=${encodeURIComponent("/alta")}`}>Crear cuenta</Link>
          </Button>
          <Link href={`/login?next=${encodeURIComponent("/alta")}`} className="text-center text-muted-foreground underline underline-offset-4 hover:text-foreground">
            Ya tengo cuenta
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
