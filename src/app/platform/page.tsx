import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GnzLogo } from "@/components/brand/gnz-logo";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createClient } from "@/core/db/server";
import { CreateClubForm } from "@/modules/platform/components/create-club-form";
import { ClubStatusBadge } from "@/modules/platform/components/status";

export const metadata: Metadata = { title: "Plataforma" };

export default function PlatformPage() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-24">
      {/* The brand animation greets you on the console. */}
      <div
        className="-mt-6 flex items-center justify-center overflow-hidden rounded-[2rem] px-6 py-14 ring-1 ring-border md:py-20"
        style={{ background: "radial-gradient(70% 90% at 50% 40%, #44151f 0%, #2d0b12 80%)" }}
      >
        <GnzLogo tone="dark" tagline animate title="GNZ for clubs" className="w-[min(100%,26rem)]" />
      </div>
      <section aria-labelledby="clubs">
        <h1 id="clubs" className="text-[clamp(3.25rem,8vw,7rem)]">
          Clubes
        </h1>
        <Suspense fallback={<Skeleton className="mt-6 h-40 w-full" />}>
          <ClubTable />
        </Suspense>
      </section>
      <section aria-labelledby="new" className="max-w-2xl">
        <h2 id="new" className="text-[clamp(2.25rem,5vw,3.75rem)]">
          Dar de alta un club
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">
          Se crea con el plan GNZ (49 €/mes, IVA incluido, todo incluido) y 30 días de prueba, y se genera la invitación para su primer administrador.
        </p>
        <div className="mt-10">
          <CreateClubForm />
        </div>
      </section>
    </div>
  );
}

async function ClubTable() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("platform_clubs");
  if (error) return <p className="mt-6 text-destructive">No se han podido cargar los clubes.</p>;
  if (!data?.length) return <p className="mt-6 text-muted-foreground">Todavía no hay ningún club.</p>;
  return (
    <div className="mt-8">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Club</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right">Miembros</TableHead>
            <TableHead className="text-right">Jugadores</TableHead>
            <TableHead>Administración</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((c) => (
            <TableRow key={c.club_id} className="relative cursor-pointer">
              <TableCell>
                <Link
                  href={`/platform/clubs/${c.club_id}`}
                  className="display text-2xl text-white outline-none after:absolute after:inset-0 focus-visible:underline"
                >
                  {c.name}
                </Link>
                <span className="mt-0.5 block text-xs text-muted-foreground">/club/{c.slug}</span>
              </TableCell>
              <TableCell>
                <ClubStatusBadge status={c.status} />
              </TableCell>
              <TableCell className="figure text-right text-lg">{c.active_members}</TableCell>
              <TableCell className="figure text-right text-lg">{c.players}</TableCell>
              <TableCell>
                {c.admins > 0 ? (
                  <span className="text-sm text-muted-foreground">{c.admins === 1 ? "1 administrador" : `${c.admins} administradores`}</span>
                ) : c.pending_admin_invites > 0 ? (
                  <Badge variant="outline">Invitación pendiente</Badge>
                ) : (
                  <Badge variant="destructive">Sin administrador</Badge>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
