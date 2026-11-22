import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { GroupForm } from "@/modules/groups/components/group-forms";
import { getCatalogs } from "@/modules/players/queries";

export const metadata: Metadata = { title: "Grupos" };

export default function GroupsPage(props: PageProps<"/club/[club]/gestion/grupos">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Groups params={props.params} />
    </Suspense>
  );
}

async function Groups({ params }: { params: PageProps<"/club/[club]/gestion/grupos">["params"] }) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  const staff = ["groups.manage", "groups.roster.assigned", "players.read.all", "players.read.assigned"] as const;
  if (!ctx.modules.has("players") || !staff.some((p) => can(ctx, p))) notFound();

  const me = await getSessionUser();
  const supabase = await createClient();
  const [catalogs, { data: rosters }, { data: coaches }, { data: mine }] = await Promise.all([
    getCatalogs(ctx.clubId),
    supabase.from("group_players").select("group_id").eq("club_id", ctx.clubId),
    supabase.from("group_coaches").select("group_id, member_id").eq("club_id", ctx.clubId),
    supabase.from("club_members").select("id").eq("club_id", ctx.clubId).eq("user_id", me?.id ?? ""),
  ]);
  const manager = can(ctx, "groups.manage");
  const myMemberIds = new Set((mine ?? []).map((m) => m.id));
  const counts = new Map<string, number>();
  for (const r of rosters ?? []) counts.set(r.group_id, (counts.get(r.group_id) ?? 0) + 1);
  const coachCount = new Map<string, number>();
  const myGroups = new Set<string>();
  for (const c of coaches ?? []) {
    coachCount.set(c.group_id, (coachCount.get(c.group_id) ?? 0) + 1);
    if (myMemberIds.has(c.member_id)) myGroups.add(c.group_id);
  }
  const visible = catalogs.groups.filter((g) => manager || can(ctx, "players.read.all") || myGroups.has(g.id));
  const cat = new Map(catalogs.categories.map((c) => [c.id, c.name]));
  const active = visible.filter((g) => g.active);
  const archived = visible.filter((g) => !g.active);

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <PageHeader
        title={ctx.terms.groups}
        description={
          manager
            ? `Dónde y con quién entrena cada jugador. Los entrenadores ven a los jugadores de sus ${ctx.terms.groups.toLowerCase()}.`
            : `Los ${ctx.terms.groups.toLowerCase()} que entrenas.`
        }
      />

      {manager ? (
        <section aria-labelledby="t-new" className="grid gap-8">
          <SectionTitle id="t-new">Nuevo grupo</SectionTitle>
          <GroupForm slug={ctx.slug} name="" categoryId="" categories={catalogs.categories.filter((c) => c.active)} submitLabel="Crear grupo" />
        </section>
      ) : null}

      <section aria-labelledby="t-groups" className="grid gap-8">
        <SectionTitle id="t-groups">
          {manager ? "Grupos del club" : "Tus grupos"} <span className="ml-3 text-muted-foreground">{active.length}</span>
        </SectionTitle>
        {active.length === 0 ? (
          <p className="text-lg text-muted-foreground">{manager ? "Todavía no hay grupos. Crea el primero arriba." : "Todavía no tienes grupos asignados."}</p>
        ) : (
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {active.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/club/${ctx.slug}/gestion/grupos/${g.id}`}
                  className="group flex min-h-56 flex-col justify-between rounded-2xl p-7 ring-1 ring-border transition-shadow hover:ring-foreground"
                >
                  <span className="text-muted-foreground">{g.category_id ? cat.get(g.category_id) : "Varias categorías"}</span>
                  <span>
                    <span className="display block text-4xl break-words">{g.name}</span>
                    <span className="mt-4 flex items-center justify-between gap-3 text-foreground/80">
                      <span>
                        <span className="figure text-3xl">{counts.get(g.id) ?? 0}</span> jugadores ·{" "}
                        <span className="figure text-3xl">{coachCount.get(g.id) ?? 0}</span> técnicos
                      </span>
                      <ArrowRight className="size-6 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden strokeWidth={1.5} />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {archived.length > 0 ? (
        <section aria-labelledby="t-archived" className="grid gap-6">
          <h2 id="t-archived" className="text-3xl text-muted-foreground">
            Archivados
          </h2>
          <ul className="border-t border-border">
            {archived.map((g) => (
              <li key={g.id} className="border-b border-border py-4">
                <Link href={`/club/${ctx.slug}/gestion/grupos/${g.id}`} className="display text-2xl text-muted-foreground hover:text-foreground">
                  {g.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
