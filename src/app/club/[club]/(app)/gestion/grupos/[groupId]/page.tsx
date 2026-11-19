import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { removeCoach, removeFromRoster, setGroupActive } from "@/modules/groups/actions";
import { AddCoach, AddPlayers, GroupForm } from "@/modules/groups/components/group-forms";
import { ageOn } from "@/modules/players/catalog";
import { courtOptions, getCatalogs, getPlaces } from "@/modules/players/queries";
import { GroupPlacesForm } from "@/modules/site/components/admin-forms";
import { ScheduleForm } from "@/modules/training/components/schedule-forms";
import { WEEKDAYS, localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Grupo" };

export default function GroupPage(props: PageProps<"/club/[club]/gestion/grupos/[groupId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Group params={props.params} />
    </Suspense>
  );
}

async function Group({ params }: { params: PageProps<"/club/[club]/gestion/grupos/[groupId]">["params"] }) {
  const { club, groupId } = await params;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("players") || !z.uuid().safeParse(groupId).success) notFound();

  const supabase = await createClient();
  const { data: group } = await supabase.from("groups").select("*").eq("id", groupId).eq("club_id", ctx.clubId).maybeSingle();
  if (!group) notFound();

  const me = await getSessionUser();
  const manager = can(ctx, "groups.manage");
  const [catalogs, { data: coaches }, { data: mine }, { data: roster }, { data: players }, staff] = await Promise.all([
    getCatalogs(ctx.clubId),
    supabase.from("group_coaches").select("member_id, is_lead").eq("group_id", group.id),
    supabase.from("club_members").select("id").eq("club_id", ctx.clubId).eq("user_id", me?.id ?? ""),
    supabase.from("group_players").select("player_id, joined_on").eq("group_id", group.id),
    supabase.rpc("club_player_list", { p_club: ctx.clubId }),
    manager ? supabase.rpc("club_staff_members", { p_club: ctx.clubId }) : Promise.resolve({ data: null }),
  ]);
  const myMembers = new Set((mine ?? []).map((m) => m.id));
  const iCoach = (coaches ?? []).some((c) => myMembers.has(c.member_id));
  if (!manager && !can(ctx, "players.read.all") && !iCoach) notFound();
  const canRoster = manager || (can(ctx, "groups.roster.assigned") && iCoach);

  const training = ctx.modules.has("training");
  const canSchedule = training && (can(ctx, "training.manage.all") || (can(ctx, "training.manage.assigned") && iCoach));
  const [{ data: schedules }, places] = training
    ? await Promise.all([
        supabase.from("training_schedules").select("*").eq("group_id", group.id).order("weekday").order("start_time"),
        getPlaces(ctx.clubId),
      ])
    : [{ data: [] as never[] }, { venues: [], courts: [] }];

  // Names of the group's coaches: club_staff for everyone in the club.
  const { data: staffNames } = await supabase.rpc("club_staff", { p_club: ctx.clubId });
  const memberName = new Map((staffNames ?? []).map((s) => [s.member_id, { name: s.full_name, role: s.role }]));
  const cat = new Map(catalogs.categories.map((c) => [c.id, c.name]));
  const byId = new Map((players ?? []).map((p) => [p.id, p]));
  const inGroup = new Set((roster ?? []).map((r) => r.player_id));
  const members = (roster ?? [])
    .map((r) => byId.get(r.player_id))
    .filter((p): p is NonNullable<typeof p> => !!p)
    .sort((a, b) => a.last_name.localeCompare(b.last_name, "es"));
  const candidates = (players ?? [])
    .filter((p) => p.status === "active" && !inGroup.has(p.id))
    .map((p) => ({
      id: p.id,
      name: `${p.last_name}, ${p.first_name}`,
      categoryId: p.category_id,
      categoryName: p.category_id ? (cat.get(p.category_id) ?? null) : null,
    }));
  const coachIds = new Set((coaches ?? []).map((c) => c.member_id));
  const staffOptions = (staff.data ?? [])
    .filter((s) => !coachIds.has(s.member_id))
    .map((s) => ({ memberId: s.member_id, label: `${s.full_name || s.email} · ${isRole(s.role) ? ROLE_LABELS[s.role] : s.role}` }));
  const hidden = { slug: ctx.slug, groupId: group.id };

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-20">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/gestion/grupos`}>Grupos</BackLink>
        <PageHeader title={group.name} description={group.category_id ? cat.get(group.category_id) : "Varias categorías"}>
          {!group.active ? <Badge variant="outline">Archivado</Badge> : null}
        </PageHeader>
      </div>

      {manager ? (
        <section aria-labelledby="t-edit" className="grid gap-8">
          <SectionTitle id="t-edit">Datos del grupo</SectionTitle>
          <GroupForm
            slug={ctx.slug}
            groupId={group.id}
            name={group.name}
            categoryId={group.category_id ?? ""}
            categories={catalogs.categories.filter((c) => c.active || c.id === group.category_id)}
            submitLabel="Guardar"
          />
        </section>
      ) : null}

      {manager ? (
        <section aria-labelledby="t-places" className="grid gap-8">
          <SectionTitle id="t-places">Plazas y web</SectionTitle>
          <p className="max-w-3xl text-muted-foreground">
            Si el grupo sale en la web del club, las familias ven las plazas libres y piden una prueba. Con el grupo completo, la solicitud entra en lista
            de espera.
          </p>
          <GroupPlacesForm
            slug={ctx.slug}
            groupId={group.id}
            capacity={group.capacity}
            showOnSite={group.show_on_site}
            enrolled={members.filter((p) => p.status === "active").length}
          />
        </section>
      ) : null}

      {training ? (
        <section aria-labelledby="t-schedule" className="grid gap-8">
          <SectionTitle
            id="t-schedule"
            action={
              <Link href={`/club/${ctx.slug}/entrenamientos?grupo=${group.id}`} className="display text-xl hover:opacity-70">
                Ver sesiones
              </Link>
            }
          >
            Horario
          </SectionTitle>
          {canSchedule ? (
            <>
              <p className="max-w-3xl text-muted-foreground">
                Al guardar, se crean solas las sesiones de las próximas 8 semanas (saltando los días sin entrenamiento). Cambiar un horario mueve las
                sesiones futuras que no se hayan tocado a mano.
              </p>
              <div className="border-t border-white/15">
                {(schedules ?? []).map((sc) => (
                  <ScheduleForm key={sc.id} slug={ctx.slug} groupId={group.id} schedule={sc} courts={courtOptions(places, sc.court_id)} today={localDate(new Date(), ctx.timezone)} />
                ))}
              </div>
              <div className="panel p-6 sm:p-8">
                <ScheduleForm slug={ctx.slug} groupId={group.id} courts={courtOptions(places)} today={localDate(new Date(), ctx.timezone)} />
              </div>
            </>
          ) : (schedules ?? []).length === 0 ? (
            <p className="text-muted-foreground">Este grupo no tiene horario semanal.</p>
          ) : (
            <ul className="border-t border-white/15">
              {(schedules ?? []).map((sc) => (
                <li key={sc.id} className="display border-b border-white/15 py-4 text-2xl">
                  {WEEKDAYS[sc.weekday - 1]} · {sc.start_time.slice(0, 5)}–{sc.end_time.slice(0, 5)}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <section aria-labelledby="t-coaches" className="grid gap-8">
        <SectionTitle id="t-coaches">Equipo técnico</SectionTitle>
        {(coaches ?? []).length === 0 ? (
          <p className="text-muted-foreground">Nadie entrena todavía este grupo.</p>
        ) : (
          <ul className="border-t border-white/15">
            {(coaches ?? []).map((c) => {
              const info = memberName.get(c.member_id);
              return (
                <li key={c.member_id} className="flex flex-wrap items-center gap-4 border-b border-white/15 py-5">
                  <span className="display min-w-0 flex-1 text-3xl">{info?.name || "Miembro del equipo"}</span>
                  <span className="text-muted-foreground">{info?.role && isRole(info.role) ? ROLE_LABELS[info.role] : ""}</span>
                  {c.is_lead ? <Badge>Responsable</Badge> : null}
                  {manager ? (
                    <form action={removeCoach}>
                      <input type="hidden" name="slug" value={hidden.slug} />
                      <input type="hidden" name="groupId" value={hidden.groupId} />
                      <input type="hidden" name="memberId" value={c.member_id} />
                      <Button type="submit" variant="ghost" size="sm">
                        Quitar
                      </Button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {manager ? <AddCoach slug={ctx.slug} groupId={group.id} staff={staffOptions} /> : null}
      </section>

      <section aria-labelledby="t-roster" className="grid gap-8">
        <SectionTitle id="t-roster">
          Jugadores <span className="ml-3 text-white/40">{members.length}</span>
        </SectionTitle>
        {members.length === 0 ? (
          <p className="text-muted-foreground">Todavía no hay jugadores en este grupo.</p>
        ) : (
          <ul className="border-t border-white/15">
            {members.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-4 border-b border-white/15 py-4">
                <Link href={`/club/${ctx.slug}/gestion/jugadores/${p.id}`} className="display min-w-0 flex-1 text-2xl hover:underline">
                  {p.last_name}, {p.first_name}
                </Link>
                <span className="text-muted-foreground">
                  {p.birth_date ? `${ageOn(p.birth_date)} años` : ""}
                  {p.category_id ? ` · ${cat.get(p.category_id)}` : ""}
                </span>
                {canRoster ? (
                  <form action={removeFromRoster}>
                    <input type="hidden" name="slug" value={hidden.slug} />
                    <input type="hidden" name="groupId" value={hidden.groupId} />
                    <input type="hidden" name="playerId" value={p.id} />
                    <Button type="submit" variant="ghost" size="sm" aria-label={`Quitar a ${p.first_name} ${p.last_name} del grupo`}>
                      Quitar
                    </Button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {canRoster && group.active ? (
          <div className="panel grid gap-6 p-6 sm:p-10">
            <h3 className="text-3xl">Añadir jugadores</h3>
            <AddPlayers slug={ctx.slug} groupId={group.id} candidates={candidates} groupCategoryId={group.category_id} />
          </div>
        ) : null}
      </section>

      {manager ? (
        <section aria-labelledby="t-archive" className="grid gap-6">
          <SectionTitle id="t-archive">{group.active ? "Archivar" : "Recuperar"}</SectionTitle>
          <p className="max-w-2xl text-muted-foreground">
            {group.active
              ? "Un grupo archivado deja de aparecer en la lista, pero conserva sus jugadores y su historial."
              : "Vuelve a aparecer en la lista de grupos."}
          </p>
          <form action={setGroupActive}>
            <input type="hidden" name="slug" value={hidden.slug} />
            <input type="hidden" name="groupId" value={hidden.groupId} />
            <input type="hidden" name="active" value={group.active ? "false" : "true"} />
            <SubmitButton variant="outline">
              {group.active ? "Archivar grupo" : "Recuperar grupo"}
            </SubmitButton>
          </form>
        </section>
      ) : null}
    </div>
  );
}
