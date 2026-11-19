import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { can, requireTenant } from "@/core/tenant/context";
import { ATTENDANCE_LABELS, ATTENDANCE_STATUSES } from "@/modules/training/catalog";
import { attendanceRange, loadAttendance } from "@/modules/training/stats";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Asistencia" };

export default function AttendancePage(props: PageProps<"/club/[club]/entrenamientos/attendance">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Attendance params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

const pct = (n: number | null) => (n === null ? "—" : `${n}%`);

async function Attendance({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/entrenamientos/attendance">["params"];
  searchParams: PageProps<"/club/[club]/entrenamientos/attendance">["searchParams"];
}) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  const staff = ["training.manage.all", "training.manage.assigned", "attendance.record.all", "attendance.record.assigned"].some((p) =>
    can(ctx, p as Parameters<typeof can>[1]),
  );
  if (!ctx.modules.has("training") || !staff) notFound();

  const range = attendanceRange(await searchParams, localDate(new Date(), ctx.timezone));
  const stats = await loadAttendance(ctx, range);
  const base = `/club/${ctx.slug}/entrenamientos/attendance`;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/entrenamientos`}>Entrenamientos</BackLink>
        <PageHeader title="Asistencia" description="Quién vino a entrenar, por grupo y por jugador.">
          <Button asChild variant="outline">
            <a href={`${base}/export?desde=${range.from}&hasta=${range.to}`} download>
              Descargar CSV
            </a>
          </Button>
        </PageHeader>
      </div>

      <form method="get" action={base} className="grid max-w-2xl gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <label className="grid gap-2">
          <span className="text-sm text-muted-foreground">Desde</span>
          <input type="date" name="desde" defaultValue={range.from} className="field" />
        </label>
        <label className="grid gap-2">
          <span className="text-sm text-muted-foreground">Hasta</span>
          <input type="date" name="hasta" defaultValue={range.to} className="field" />
        </label>
        <Button type="submit" variant="outline">
          Ver
        </Button>
      </form>

      <dl className="grid grid-cols-3 border-y border-white/15">
        {[
          ["Sesiones", String(stats.sessions)],
          ["Con lista pasada", String(stats.recorded)],
          ["Asistencia", pct(stats.rate)],
        ].map(([k, v]) => (
          <div key={k} className="grid gap-1 border-r border-white/15 py-6 pr-4 last:border-r-0 [&:not(:first-child)]:pl-4 sm:[&:not(:first-child)]:pl-8">
            <dt className="text-sm text-muted-foreground">{k}</dt>
            <dd className="figure text-5xl">{v}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="t-groups" className="grid gap-8">
        <SectionTitle id="t-groups">Por grupo</SectionTitle>
        {stats.groups.length === 0 ? (
          <p className="text-muted-foreground">No hubo sesiones en estas fechas.</p>
        ) : (
          <ul className="border-t border-white/15">
            {stats.groups.map((g) => (
              <li key={g.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-white/15 py-5">
                <span className="min-w-0">
                  <Link href={`/club/${ctx.slug}/gestion/grupos/${g.id}`} className="display block truncate text-3xl hover:underline">
                    {g.name}
                  </Link>
                  <span className="text-sm text-muted-foreground">
                    {g.sessions} {g.sessions === 1 ? "sesión" : "sesiones"} · lista pasada en {g.recorded}
                  </span>
                </span>
                <span className="figure text-4xl">{pct(g.rate)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="t-players" className="grid gap-8">
        <SectionTitle id="t-players">Por jugador</SectionTitle>
        {stats.players.length === 0 ? (
          <p className="text-muted-foreground">Todavía no se ha pasado lista en estas fechas.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Jugador</TableHead>
                  {ATTENDANCE_STATUSES.map((s) => (
                    <TableHead key={s} className="text-right">
                      {ATTENDANCE_LABELS[s]}
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Asistencia</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.players.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link href={`/club/${ctx.slug}/gestion/jugadores/${p.id}`} className="hover:underline">
                        {p.name}
                      </Link>
                      <span className="block text-xs text-muted-foreground">{p.groups.join(" · ")}</span>
                    </TableCell>
                    {ATTENDANCE_STATUSES.map((s) => (
                      <TableCell key={s} className="text-right tabular-nums">
                        {p.counts[s] ?? 0}
                      </TableCell>
                    ))}
                    <TableCell className="figure text-right text-2xl">{pct(p.rate)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <p className="text-sm text-muted-foreground">La asistencia cuenta «Presente» y «Tarde» sobre las sesiones en que se pasó lista.</p>
      </section>
    </div>
  );
}
