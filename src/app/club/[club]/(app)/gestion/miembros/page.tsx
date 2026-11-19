import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, requireClubPermission } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { initials } from "@/lib/text";
import { InviteMemberForm } from "@/modules/members/components/invite-member-form";
import { PendingInvitation } from "@/modules/members/components/pending-invitation";
import { groupMembers } from "@/modules/members/queries";

export const metadata: Metadata = { title: "Miembros" };

export default function MembersPage(props: PageProps<"/club/[club]/gestion/miembros">) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <Members params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Members({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/gestion/miembros">["params"];
  searchParams: PageProps<"/club/[club]/gestion/miembros">["searchParams"];
}) {
  const { club } = await params;
  const { removed } = await searchParams;
  const ctx = await requireClubPermission(club, "members.manage");
  const me = await getSessionUser();
  const supabase = await createClient();
  const [{ data: members }, { data: invitations }] = await Promise.all([
    supabase.rpc("club_member_list", { p_club: ctx.clubId }),
    supabase
      .from("invitations")
      .select("id, email, role, expires_at, created_at")
      .eq("club_id", ctx.clubId)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }),
  ]);
  const people = groupMembers(members ?? []);
  const base = `/club/${ctx.slug}`;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <PageHeader title="Miembros" description={`Las personas con acceso a ${ctx.branding.displayName} y su rol.`}>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link href={`${base}/gestion/miembros/roles`}>Roles y permisos</Link>
          </Button>
          {can(ctx, "audit.read") ? (
            <Button asChild variant="outline">
              <Link href={`${base}/gestion/miembros/activity`}>Actividad</Link>
            </Button>
          ) : null}
        </div>
      </PageHeader>

      {removed ? (
        <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_#fff]">
          La persona se ha quitado del club. Queda constancia en el registro de actividad.
        </p>
      ) : null}

      <section aria-labelledby="invite" className="panel grid gap-3 p-6 sm:p-10">
        <h2 id="invite" className="text-[clamp(2rem,4vw,3rem)]">
          Invitar al equipo técnico
        </h2>
        <p className="text-sm text-muted-foreground">
          Administradores y entrenadores. Las familias y los jugadores se invitarán desde la ficha de cada jugador.
        </p>
        <div className="mt-3">
          <InviteMemberForm slug={ctx.slug} />
        </div>
      </section>

      {invitations && invitations.length > 0 ? (
        <section aria-labelledby="pending" className="grid gap-4">
          <h2 id="pending" className="text-[clamp(2rem,4vw,3rem)]">
            Invitaciones pendientes
          </h2>
          <ul className="border-t border-border">
            {invitations.map((inv) => (
              <PendingInvitation
                key={inv.id}
                slug={ctx.slug}
                invitationId={inv.id}
                email={inv.email}
                detail={`${isRole(inv.role) ? ROLE_LABELS[inv.role] : inv.role} · caduca el ${formatDate(inv.expires_at, ctx.timezone)}`}
              />
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="list" className="grid gap-4">
        <h2 id="list" className="text-[clamp(2rem,4vw,3rem)]">
          Con acceso <span className="ml-3 text-muted-foreground">{people.length}</span>
        </h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Desde</TableHead>
              <TableHead>
                <span className="sr-only">Abrir</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map((p) => (
              <TableRow key={p.userId} className="relative">
                <TableCell>
                  <span className="flex items-center gap-3">
                    <span aria-hidden className="display flex size-11 shrink-0 items-center justify-center rounded-full ring-1 ring-input text-lg">
                      {initials(p.fullName || p.email)}
                    </span>
                    <span className="min-w-0">
                      <Link
                        href={`${base}/gestion/miembros/${p.userId}`}
                        className={`${p.fullName ? "display text-2xl" : "text-lg font-medium"} block truncate outline-none after:absolute after:inset-0 focus-visible:underline`}
                      >
                        {p.fullName || p.email}
                        {p.userId === me?.id ? <span className="ml-2 text-xs text-muted-foreground">(tú)</span> : null}
                      </Link>
                      {p.fullName ? <span className="block truncate text-xs text-muted-foreground">{p.email}</span> : null}
                    </span>
                  </span>
                </TableCell>
                <TableCell>
                  <span className="flex flex-wrap items-center gap-2">
                    {p.roles.map((r) => ROLE_LABELS[r]).join(", ")}
                    {p.status === "suspended" ? <Badge variant="destructive">Suspendido</Badge> : null}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground tabular-nums">{formatDate(p.joinedAt, ctx.timezone)}</TableCell>
                <TableCell className="w-8 text-right">
                  <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}
