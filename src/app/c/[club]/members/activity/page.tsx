import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { requireClubPermission } from "@/core/tenant/context";
import { formatDateTime } from "@/lib/dates";
import { describeActivity } from "@/modules/members/activity";

export const metadata: Metadata = { title: "Actividad" };

const PAGE = 50;

export default function ActivityPage(props: PageProps<"/c/[club]/members/activity">) {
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
  params: PageProps<"/c/[club]/members/activity">["params"];
  searchParams: PageProps<"/c/[club]/members/activity">["searchParams"];
}) {
  const { club } = await params;
  const { before } = await searchParams;
  const ctx = await requireClubPermission(club, "audit.read");
  const cursor = typeof before === "string" && /^\d{1,18}$/.test(before) ? Number(before) : undefined;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("club_activity", { p_club: ctx.clubId, p_before: cursor, p_limit: PAGE });
  const rows = data ?? [];
  const base = `/c/${ctx.slug}/members`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <Link href={base} className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Miembros
      </Link>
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
        <ol className="grid gap-1">
          {rows.map((a) => {
            const d = describeActivity(a);
            return (
              <li
                key={a.id}
                className="grid gap-1 rounded-lg px-4 py-3.5 transition-colors hover:bg-white/[0.04] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline sm:gap-6"
              >
                <p className="min-w-0">
                  <span className="font-semibold">{d.actor}</span> <span className="text-foreground/85">{d.text}</span>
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
