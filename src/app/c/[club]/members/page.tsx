import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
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

export default function MembersPage(props: PageProps<"/c/[club]/members">) {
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
  params: PageProps<"/c/[club]/members">["params"];
  searchParams: PageProps<"/c/[club]/members">["searchParams"];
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
  const base = `/c/${ctx.slug}`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12">
      <PageHeader title="Miembros" description={`Las personas con acceso a ${ctx.branding.displayName} y su rol.`}>
        <div className="flex gap-2 text-sm">
          <Link href={`${base}/members/roles`} className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-white/[0.06] hover:text-foreground">
            Roles y permisos
          </Link>
          {can(ctx, "audit.read") ? (
            <Link href={`${base}/members/activity`} className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-white/[0.06] hover:text-foreground">
              Actividad
            </Link>
          ) : null}
        </div>
      </PageHeader>

      {removed ? (
        <p role="status" className="rounded-lg bg-brand/10 px-4 py-3 text-sm shadow-[inset_3px_0_0_var(--brand-primary)]">
          La persona se ha quitado del club. Queda constancia en el registro de actividad.
        </p>
      ) : null}

      <section aria-labelledby="invite" className="panel grid gap-3 p-6 sm:p-8">
        <h2 id="invite" className="text-xl">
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
          <h2 id="pending" className="text-xl">
            Invitaciones pendientes
          </h2>
          <ul className="grid gap-1">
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
        <h2 id="list" className="text-xl">
          Con acceso <span className="figure ml-2 text-base text-muted-foreground">{people.length}</span>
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
                    <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-xs font-semibold">
                      {initials(p.fullName || p.email)}
                    </span>
                    <span className="min-w-0">
                      <Link
                        href={`${base}/members/${p.userId}`}
                        className="block truncate font-medium outline-none after:absolute after:inset-0 focus-visible:underline"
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
