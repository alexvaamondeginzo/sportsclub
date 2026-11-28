import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BadgeCheck, CircleX } from "lucide-react";
import { AuthShell } from "@/components/layout/auth-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { createAdminClient } from "@/core/db/admin";
import { readCardToken } from "@/modules/families/card-token";

export const metadata: Metadata = { title: "Comprobar carnet", robots: { index: false, follow: false } };

type Verified = { valid: boolean; renewed: boolean; first_name: string; last_name: string; club: string; category: string | null; season: string | null };

export default function VerifyCardPage(props: PageProps<"/c/[token]">) {
  return (
    <Suspense
      fallback={
        <AuthShell title="Comprobando carnet…">
          <Skeleton className="h-24 w-full" />
        </AuthShell>
      }
    >
      <Verify params={props.params} />
    </Suspense>
  );
}

/**
 * What anyone sees when scanning a card: valid or not, and only the name,
 * first surname, club, category and season. No birth date, no contact.
 */
async function Verify({ params }: { params: PageProps<"/c/[token]">["params"] }) {
  const { token } = await params;
  await connection();
  const parsed = readCardToken(token);
  let data: Verified | null = null;
  if (parsed) {
    const { data: row } = await createAdminClient().rpc("verify_player_card", { p_player: parsed.playerId, p_version: parsed.version });
    data = (row as Verified | null) ?? null;
  }
  if (!data || !data.valid) {
    return (
      <AuthShell
        title="Carnet no válido"
        description={data?.renewed ? "Este código es de un carnet anterior que se ha renovado. Pide que te enseñen el actual." : "Este código no corresponde a ningún carnet en vigor."}
      >
        <CircleX className="size-16 text-destructive" aria-hidden strokeWidth={1.25} />
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Carnet válido" description={data.club}>
      <div className="grid gap-5">
        <BadgeCheck className="size-16 text-[var(--color-success,#15803d)]" aria-hidden strokeWidth={1.25} />
        <p className="display text-4xl leading-tight">
          {data.first_name} {data.last_name}
        </p>
        <dl className="grid gap-2 text-lg">
          <div className="flex gap-3">
            <dt className="text-muted-foreground">Categoría</dt>
            <dd>{data.category ?? "—"}</dd>
          </div>
          <div className="flex gap-3">
            <dt className="text-muted-foreground">Temporada</dt>
            <dd>{data.season ?? "—"}</dd>
          </div>
        </dl>
        <p className="text-sm text-muted-foreground">Comprobado ahora mismo con los datos del club.</p>
      </div>
    </AuthShell>
  );
}
