import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, type Role } from "@/core/auth/roles";
import { createClient } from "@/core/db/server";
import { requireClubPermission } from "@/core/tenant/context";
import { CUSTOMIZABLE_ROLES, PERMISSION_GROUPS } from "@/modules/permissions/catalog";
import { LockedCell, PermissionSwitch } from "@/modules/permissions/components/permission-switch";
import { ResetRoleButton } from "@/modules/permissions/components/reset-role-button";

export const metadata: Metadata = { title: "Roles y permisos" };

const COLUMNS: Role[] = ["admin", "coach", "assistant"];

export default function RolesPage(props: PageProps<"/club/[club]/gestion/miembros/roles">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Roles params={props.params} />
    </Suspense>
  );
}

async function Roles({ params }: { params: PageProps<"/club/[club]/gestion/miembros/roles">["params"] }) {
  const { club } = await params;
  const ctx = await requireClubPermission(club, "members.manage");
  const supabase = await createClient();
  const { data } = await supabase.rpc("club_permission_matrix", { p_club: ctx.clubId });
  const cell = new Map((data ?? []).map((r) => [`${r.role_key}:${r.permission_key}`, r]));

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <BackLink href={`/club/${ctx.slug}/gestion/miembros`}>Miembros</BackLink>
      <PageHeader
        title="Roles y permisos"
        description="Qué puede hacer cada rol en tu club. Los cambios se guardan al momento y afectan a todas las personas con ese rol. Los administradores siempre pueden hacerlo todo."
      />

      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[640px] text-[15px]">
          <thead>
            <tr>
              <th scope="col" className="display px-4 pb-2 text-left text-base text-muted-foreground">
                Permiso
              </th>
              {COLUMNS.map((r) => (
                <th key={r} scope="col" className="display w-40 px-2 pb-2 text-center text-base text-muted-foreground">
                  {ROLE_LABELS[r]}
                </th>
              ))}
            </tr>
          </thead>
          {PERMISSION_GROUPS.map((group) => (
            <tbody key={group.id}>
              <tr>
                <th colSpan={COLUMNS.length + 1} scope="colgroup" className="display px-4 pt-12 pb-3 text-left text-3xl">
                  {group.label}
                </th>
              </tr>
              {group.items.map((item) => (
                <tr key={item.key} className="border-b border-white/15 transition-colors hover:bg-white/[0.03]">
                  <th scope="row" className="px-4 py-4 text-left font-normal">
                    {item.label}
                  </th>
                  {COLUMNS.map((role) => {
                    const c = cell.get(`${role}:${item.key}`);
                    const label = `${ROLE_LABELS[role]}: ${item.label}`;
                    return (
                      <td key={role} className="px-2 py-4 text-center align-middle">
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
          <h2 id="reset" className="text-[clamp(2rem,4vw,3rem)]">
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
