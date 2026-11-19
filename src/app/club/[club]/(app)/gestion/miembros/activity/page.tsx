import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { requireClubPermission } from "@/core/tenant/context";
import { formatDateTime } from "@/lib/dates";
import { describeActivity } from "@/modules/members/activity";

export const metadata: Metadata = { title: "Actividad" };

const PAGE = 50;

export default function ActivityPage(props: PageProps<"/club/[club]/gestion/miembros/activity">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Activity params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Activity({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/gestion/miembros/activity">["params"];
  searchParams: PageProps<"/club/[club]/gestion/miembros/activity">["searchParams"];
}) {
  const { club } = await params;
  const { before } = await searchParams;
  const ctx = await requireClubPermission(club, "audit.read");
  const cursor = typeof before === "string" && /^\d{1,18}$/.test(before) ? Number(before) : undefined;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("club_activity", { p_club: ctx.clubId, p_before: cursor, p_limit: PAGE });
  const rows = data ?? [];
  const base = `/club/${ctx.slug}/gestion/miembros`;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <BackLink href={base}>Miembros</BackLink>
      <PageHeader
        title="Actividad"
        description="Quién invitó, cambió roles o permisos, suspendió o quitó a alguien, y cuándo. No se puede editar ni borrar."
      />

      {error ? (
        <p role="alert" className="text-destructive">
          No se ha podido cargar la actividad. Vuelve a intentarlo en unos minutos.
        </p>
      ) : rows.length === 0 ? (
        <p className="panel p-6 text-muted-foreground">
          {cursor ? "No hay actividad más antigua." : "Todavía no hay actividad registrada en el club."}
        </p>
      ) : (
        <ol className="border-t border-border">
          {rows.map((a) => {
            const d = describeActivity(a);
            return (
              <li
                key={a.id}
                className="grid gap-1 border-b border-border py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline sm:gap-8"
              >
                <p className="min-w-0">
                  <span className="text-lg"><span className="font-semibold">{d.actor}</span> <span className="text-foreground/80">{d.text}</span></span>
                </p>
                <time dateTime={a.occurred_at} className="text-sm text-muted-foreground tabular-nums">
                  {formatDateTime(a.occurred_at, ctx.timezone)}
                </time>
              </li>
            );
          })}
        </ol>
      )}

      {rows.length === PAGE ? (
        <div>
          <Button asChild variant="outline">
            <Link href={`${base}/activity?before=${rows[rows.length - 1].id}`}>Ver actividad más antigua</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
