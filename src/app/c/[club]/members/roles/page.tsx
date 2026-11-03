import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, type Role } from "@/core/auth/roles";
import { createClient } from "@/core/db/server";
import { requireClubPermission } from "@/core/tenant/context";
import { CUSTOMIZABLE_ROLES, PERMISSION_GROUPS } from "@/modules/permissions/catalog";
import { LockedCell, PermissionSwitch } from "@/modules/permissions/components/permission-switch";
import { ResetRoleButton } from "@/modules/permissions/components/reset-role-button";

export const metadata: Metadata = { title: "Roles y permisos" };

const COLUMNS: Role[] = ["admin", "coach", "assistant"];

export default function RolesPage(props: PageProps<"/c/[club]/members/roles">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Roles params={props.params} />
    </Suspense>
  );
}

async function Roles({ params }: { params: PageProps<"/c/[club]/members/roles">["params"] }) {
  const { club } = await params;
  const ctx = await requireClubPermission(club, "members.manage");
  const supabase = await createClient();
  const { data } = await supabase.rpc("club_permission_matrix", { p_club: ctx.clubId });
  const cell = new Map((data ?? []).map((r) => [`${r.role_key}:${r.permission_key}`, r]));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <Link
        href={`/c/${ctx.slug}/members`}
        className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Miembros
      </Link>
      <PageHeader
        title="Roles y permisos"
        description="Qué puede hacer cada rol en tu club. Los cambios se guardan al momento y afectan a todas las personas con ese rol. Los administradores siempre pueden hacerlo todo."
      />

      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[640px] border-separate border-spacing-y-1 text-sm">
          <thead>
            <tr>
              <th scope="col" className="px-4 pb-2 text-left text-xs font-medium text-muted-foreground">
                Permiso
              </th>
              {COLUMNS.map((r) => (
                <th key={r} scope="col" className="w-36 px-2 pb-2 text-center text-xs font-medium text-muted-foreground">
                  {ROLE_LABELS[r]}
                </th>
              ))}
            </tr>
          </thead>
          {PERMISSION_GROUPS.map((group) => (
            <tbody key={group.id}>
              <tr>
                <th colSpan={COLUMNS.length + 1} scope="colgroup" className="px-4 pt-8 pb-2 text-left font-display text-lg font-bold">
                  {group.label}
                </th>
              </tr>
              {group.items.map((item) => (
                <tr key={item.key} className="[&>*]:transition-colors hover:[&>*]:bg-white/[0.04] [&>*:first-child]:rounded-l-lg [&>*:last-child]:rounded-r-lg">
                  <th scope="row" className="px-4 py-3.5 text-left font-normal">
                    {item.label}
                  </th>
                  {COLUMNS.map((role) => {
                    const c = cell.get(`${role}:${item.key}`);
                    const label = `${ROLE_LABELS[role]}: ${item.label}`;
                    return (
                      <td key={role} className="px-2 py-3.5 text-center align-middle">
                        {c?.editable ? (
                          <PermissionSwitch
                            slug={ctx.slug}
                            role={role}
                            permission={item.key}
                            enabled={c.enabled}
                            isDefault={c.is_default}
                            label={label}
                          />
                        ) : (
                          <LockedCell on={c?.enabled ?? false} label={label} />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>

      <section aria-labelledby="reset" className="panel grid gap-4 p-6">
        <div>
          <h2 id="reset" className="text-xl">
            Volver a los valores por defecto
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Deshace todos los cambios de un rol. Los tutores y jugadores no tienen permisos generales: ven solo sus propios datos y
            los de sus hijos.
          </p>
        </div>
        <div className="flex flex-wrap gap-4">
          {CUSTOMIZABLE_ROLES.map((r) => (
            <ResetRoleButton key={r} slug={ctx.slug} role={r} roleLabel={ROLE_LABELS[r]} />
          ))}
        </div>
      </section>
    </div>
  );
}
