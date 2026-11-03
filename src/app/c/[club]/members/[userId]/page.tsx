import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, STAFF_ROLES, isRole, type Role } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { requireClubPermission } from "@/core/tenant/context";
import { formatDate, formatDateTime } from "@/lib/dates";
import { MemberAccess } from "@/modules/members/components/member-access";
import { MemberRolesForm } from "@/modules/members/components/member-roles-form";
import { z } from "zod";

export const metadata: Metadata = { title: "Miembro" };

export default function MemberPage(props: PageProps<"/c/[club]/members/[userId]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Member params={props.params} />
    </Suspense>
  );
}

async function Member({ params }: { params: PageProps<"/c/[club]/members/[userId]">["params"] }) {
  const { club, userId } = await params;
  const ctx = await requireClubPermission(club, "members.manage");
  if (!z.uuid().safeParse(userId).success) notFound();

  const supabase = await createClient();
  const { data } = await supabase.rpc("club_member_detail", { p_club: ctx.clubId, p_user: userId });
  const m = data?.[0];
  if (!m) notFound();
  const me = await getSessionUser();
  const self = me?.id === m.user_id;

  const roles = (m.roles ?? []).filter(isRole);
  const staff = roles.filter((r): r is Role => (STAFF_ROLES as readonly string[]).includes(r));
  const family = roles.filter((r) => !(STAFF_ROLES as readonly string[]).includes(r));
  const name = m.full_name || m.email || "Este miembro";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <Link
        href={`/c/${ctx.slug}/members`}
        className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Todos los miembros
      </Link>

      <PageHeader title={name} description={m.full_name ? m.email : undefined}>
        <div className="flex flex-wrap items-center gap-2">
          {roles.map((r) => (
            <Badge key={r} variant="outline">
              {ROLE_LABELS[r]}
            </Badge>
          ))}
          {m.status === "suspended" ? <Badge variant="destructive">Suspendido</Badge> : null}
        </div>
      </PageHeader>

      <dl className="grid gap-6 sm:grid-cols-2">
        <div className="panel p-5">
          <dt className="text-sm text-muted-foreground">En el club desde</dt>
          <dd className="figure mt-2 text-3xl">{formatDate(m.joined_at, ctx.timezone)}</dd>
        </div>
        <div className="panel p-5">
          <dt className="text-sm text-muted-foreground">Último acceso a la aplicación</dt>
          <dd className="figure mt-2 text-3xl">{m.last_sign_in_at ? formatDateTime(m.last_sign_in_at, ctx.timezone) : "Nunca"}</dd>
        </div>
      </dl>

      {self ? (
        <p className="panel p-5 text-muted-foreground">
          Esta es tu propia ficha. Tus roles y tu acceso solo los puede cambiar otro administrador. Para salir del club, ve a{" "}
          <Link href="/account" className="text-brand underline-offset-4 hover:underline">
            Mi cuenta
          </Link>
          .
        </p>
      ) : null}

      <section aria-labelledby="roles" className="panel grid gap-4 p-6 sm:p-8">
        <div>
          <h2 id="roles" className="text-xl">
            Roles
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Puede tener varios a la vez. Lo que puede hacer cada rol se ajusta en{" "}
            <Link href={`/c/${ctx.slug}/members/roles`} className="text-brand underline-offset-4 hover:underline">
              Roles y permisos
            </Link>
            .
          </p>
        </div>
        <MemberRolesForm slug={ctx.slug} userId={m.user_id} roles={staff} otherRoles={family} disabled={self} />
      </section>

      {self ? null : (
        <section aria-labelledby="access" className="panel grid gap-4 p-6 sm:p-8">
          <h2 id="access" className="text-xl">
            Acceso
          </h2>
          <MemberAccess slug={ctx.slug} userId={m.user_id} name={name} status={m.status} />
        </section>
      )}
    </div>
  );
}
