import type { Metadata } from "next";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { createClient } from "@/core/db/server";
import { requireClubPermission } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { initials } from "@/lib/text";
import { revokeInvitation } from "@/modules/members/actions";
import { InviteMemberForm } from "@/modules/members/components/invite-member-form";

export const metadata: Metadata = { title: "Miembros" };

export default function MembersPage(props: PageProps<"/c/[club]/members">) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <Members params={props.params} />
    </Suspense>
  );
}

async function Members({ params }: { params: PageProps<"/c/[club]/members">["params"] }) {
  const { club } = await params;
  const ctx = await requireClubPermission(club, "members.manage");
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

  return (
    <div className="grid gap-12">
      <PageHeader title="Miembros" description={`Las personas con acceso a ${ctx.branding.displayName} y su rol.`} />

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
              <li key={inv.id} className="flex flex-wrap items-center gap-3 rounded-lg px-4 py-4 transition-colors hover:bg-white/[0.05]">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{inv.email}</p>
                  <p className="text-sm text-muted-foreground">
                    {isRole(inv.role) ? ROLE_LABELS[inv.role] : inv.role} · caduca el {formatDate(inv.expires_at, ctx.timezone)}
                  </p>
                </div>
                <form action={revokeInvitation}>
                  <input type="hidden" name="slug" value={ctx.slug} />
                  <input type="hidden" name="invitationId" value={inv.id} />
                  <Button type="submit" variant="ghost" size="sm">
                    Anular
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="list" className="grid gap-4">
        <h2 id="list" className="text-xl">
          Con acceso
        </h2>
        <div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Correo</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>Desde</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(members ?? []).map((m) => (
                <TableRow key={m.member_id}>
                  <TableCell>
                    <span className="flex items-center gap-3">
                      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-xs font-semibold">
                        {initials(m.full_name || m.email)}
                      </span>
                      <span className="font-medium">{m.full_name || "Sin nombre"}</span>
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{m.email}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-2">
                      {isRole(m.role) ? ROLE_LABELS[m.role] : m.role}
                      {m.status === "suspended" ? <Badge variant="destructive">Suspendido</Badge> : null}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">{formatDate(m.created_at, ctx.timezone)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
