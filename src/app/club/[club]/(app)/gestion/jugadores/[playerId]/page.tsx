import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { ageOn, CONSENT_AGE, CONSENT_KINDS, PLAYER_STATUS_LABELS, RELATIONSHIP_LABELS, type ConsentKind } from "@/modules/players/catalog";
import { ConsentRow, type ConsentState } from "@/modules/players/components/consents";
import { FamilyInviteForm, GuardianRow, PendingFamilyInvitation } from "@/modules/players/components/family";
import { PlayerForm } from "@/modules/players/components/player-form";
import { PlayerStatusControl } from "@/modules/players/components/player-status";
import { getCatalogs } from "@/modules/players/queries";
import { FamilyUpcoming } from "@/modules/training/components/family-upcoming";
import { PlayerAttendance } from "@/modules/training/components/player-attendance";
import { FamilyPayments } from "@/modules/treasury/components/family-payments";
import { PlayerBalance } from "@/modules/treasury/components/player-balance";

export const metadata: Metadata = { title: "Jugador" };

export default function PlayerPage(props: PageProps<"/club/[club]/gestion/jugadores/[playerId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Player params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Player({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/gestion/jugadores/[playerId]">["params"];
  searchParams: PageProps<"/club/[club]/gestion/jugadores/[playerId]">["searchParams"];
}) {
  const { club, playerId } = await params;
  const { created } = await searchParams;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("players") || !z.uuid().safeParse(playerId).success) notFound();

  const supabase = await createClient();
  // RLS decides: staff in scope, or this player's family.
  const { data: p } = await supabase.from("players").select("*").eq("id", playerId).eq("club_id", ctx.clubId).maybeSingle();
  if (!p) notFound();

  const me = await getSessionUser();
  const [catalogs, { data: family }, { data: consents }, { data: rosters }] = await Promise.all([
    getCatalogs(ctx.clubId),
    supabase.rpc("player_family", { p_club: ctx.clubId, p_player: p.id }),
    supabase
      .from("consents")
      .select("id, kind, method, document_version, granted_at, granted_by, revoked_at")
      .eq("player_id", p.id)
      .is("revoked_at", null),
    supabase.from("group_players").select("group_id").eq("player_id", p.id),
  ]);

  const writer = can(ctx, "players.write");
  const staffView = can(ctx, "players.read.all") || can(ctx, "players.read.assigned");
  const guardians = (family ?? []).filter((f) => f.kind === "guardian");
  const account = (family ?? []).find((f) => f.kind === "account");
  const pending = (family ?? []).filter((f) => f.kind === "invitation");
  const iManage = guardians.some((g) => g.user_id === me?.id && g.can_manage) || p.user_id === me?.id;
  const age = p.birth_date ? ageOn(p.birth_date) : null;
  const category = catalogs.categories.find((c) => c.id === p.category_id);
  const level = catalogs.levels.find((l) => l.id === p.level_id);
  const groupNames = new Map(catalogs.groups.map((g) => [g.id, g.name]));
  const groups = (rosters ?? []).map((r) => ({ id: r.group_id, name: groupNames.get(r.group_id) ?? "Grupo" }));

  // Names of whoever recorded a consent, when this viewer may see them.
  const granters = [...new Set((consents ?? []).map((c) => c.granted_by).filter((x): x is string => !!x))];
  const { data: profiles } = granters.length
    ? await supabase.from("profiles").select("id, full_name").in("id", granters)
    : { data: [] as { id: string; full_name: string }[] };
  const nameOf = new Map((profiles ?? []).map((x) => [x.id, x.full_name]));
  const byKind = new Map<ConsentKind, ConsentState>(
    (consents ?? []).map((c) => [
      c.kind,
      {
        id: c.id,
        method: c.method,
        grantedAt: formatDate(c.granted_at, ctx.timezone),
        grantedBy: c.granted_by ? (nameOf.get(c.granted_by) ?? null) : null,
        version: c.document_version,
      },
    ]),
  );
  const name = `${p.first_name} ${p.last_name}`;
  const back = staffView ? `/club/${ctx.slug}/gestion/jugadores` : `/club/${ctx.slug}/mi-zona`;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-20">
      <div className="grid gap-10">
        <BackLink href={back}>{staffView ? "Jugadores" : "Inicio"}</BackLink>
        {created ? (
          <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_#fff]">
            Ficha creada. Ahora puedes invitar a su familia y registrar los consentimientos.
          </p>
        ) : null}
        <PageHeader title={name}>
          <div className="flex flex-wrap items-center gap-2">
            {p.status !== "active" ? <Badge variant="destructive">{PLAYER_STATUS_LABELS[p.status]}</Badge> : <Badge>Activo</Badge>}
            {category ? <Badge variant="outline">{category.name}</Badge> : null}
            {level ? <Badge variant="outline">{level.name}</Badge> : null}
          </div>
        </PageHeader>
        <dl className="grid grid-cols-2 gap-y-8 lg:grid-cols-4">
          {[
            { l: "Edad", v: age !== null ? `${age}` : "—" },
            { l: "Nacimiento", v: p.birth_date ? formatDate(`${p.birth_date}T12:00:00Z`, ctx.timezone) : "—" },
            { l: "En el club desde", v: formatDate(`${p.joined_on}T12:00:00Z`, ctx.timezone) },
            { l: "Grupos", v: groups.length ? String(groups.length) : "—" },
          ].map((s, i) => (
            <div key={s.l} className={i % 2 === 1 || i === 2 ? "min-w-0 border-l border-white/15 pl-6" : "min-w-0 pr-4"}>
              <dd className="figure text-[clamp(2.5rem,5vw,4rem)]">{s.v}</dd>
              <dt className="mt-2 text-muted-foreground">{s.l}</dt>
            </div>
          ))}
        </dl>
      </div>

      {writer ? (
        <section aria-labelledby="t-datos" className="grid gap-10">
          <SectionTitle id="t-datos">Datos</SectionTitle>
          <PlayerForm
            slug={ctx.slug}
            playerId={p.id}
            initial={{
              firstName: p.first_name,
              lastName: p.last_name,
              birthDate: p.birth_date ?? "",
              contactEmail: p.contact_email ?? "",
              contactPhone: p.contact_phone ?? "",
              categoryId: p.category_id ?? "",
              levelId: p.level_id ?? "",
              joinedOn: p.joined_on,
            }}
            categories={catalogs.categories}
            levels={catalogs.levels}
            submitLabel="Guardar ficha"
          />
        </section>
      ) : (
        <section aria-labelledby="t-datos" className="grid gap-8">
          <SectionTitle id="t-datos">Datos</SectionTitle>
          <dl className="grid max-w-3xl gap-6 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Correo de contacto</dt>
              <dd className="mt-1 text-lg">{p.contact_email ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Teléfono</dt>
              <dd className="mt-1 text-lg">{p.contact_phone ?? "—"}</dd>
            </div>
          </dl>
          {!staffView ? (
            <p className="max-w-2xl text-muted-foreground">Si algún dato no es correcto, pide al club que lo cambie.</p>
          ) : null}
        </section>
      )}

      <section aria-labelledby="t-grupos" className="grid gap-8">
        <SectionTitle id="t-grupos">Grupos</SectionTitle>
        {groups.length === 0 ? (
          <p className="text-muted-foreground">No está en ningún grupo.{staffView ? " Añádelo desde la página del grupo." : ""}</p>
        ) : (
          <ul className="border-t border-white/15">
            {groups.map((g) => (
              <li key={g.id} className="border-b border-white/15 py-5">
                {staffView ? (
                  <Link href={`/club/${ctx.slug}/gestion/grupos/${g.id}`} className="display text-3xl hover:underline">
                    {g.name}
                  </Link>
                ) : (
                  <span className="display text-3xl">{g.name}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {ctx.modules.has("training") && !staffView && groups.length > 0 ? <FamilyUpcoming ctx={ctx} playerId={p.id} /> : null}
      {ctx.modules.has("training") ? <PlayerAttendance ctx={ctx} playerId={p.id} /> : null}
      {ctx.modules.has("treasury") ? (
        can(ctx, "treasury.read.all") ? <PlayerBalance ctx={ctx} playerId={p.id} /> : <FamilyPayments ctx={ctx} playerId={p.id} />
      ) : null}

      <section aria-labelledby="t-familia" className="grid gap-8">
        <SectionTitle id="t-familia">Familia</SectionTitle>
        {guardians.length === 0 && !account ? (
          <p className="text-muted-foreground">Todavía no hay ningún tutor ni cuenta vinculada.</p>
        ) : (
          <ul className="border-t border-white/15">
            {account ? (
              <li className="border-b border-white/15 py-6">
                <p className="display text-3xl">{account.full_name || account.email}</p>
                <p className="mt-1 text-muted-foreground">Cuenta propia del jugador · {account.email}</p>
              </li>
            ) : null}
            {guardians.map((g) => (
              <GuardianRow
                key={g.user_id}
                slug={ctx.slug}
                playerId={p.id}
                userId={g.user_id!}
                name={g.full_name ?? ""}
                email={g.email ?? ""}
                phone={g.phone}
                relationship={g.relationship}
                canManage={!!g.can_manage}
                receivesComms={!!g.receives_comms}
                editable={writer}
              />
            ))}
          </ul>
        )}

        {writer && pending.length > 0 ? (
          <div className="grid gap-3">
            <h3 className="text-2xl">Invitaciones pendientes</h3>
            <ul className="border-t border-white/15">
              {pending.map((i) => (
                <PendingFamilyInvitation
                  key={i.invitation_id}
                  slug={ctx.slug}
                  playerId={p.id}
                  invitationId={i.invitation_id!}
                  email={i.email ?? ""}
                  detail={`${i.role === "player" ? "Cuenta del jugador" : i.relationship ? RELATIONSHIP_LABELS[i.relationship] : "Tutor"}${
                    i.expires_at ? ` · caduca el ${formatDate(i.expires_at, ctx.timezone)}` : ""
                  }`}
                />
              ))}
            </ul>
          </div>
        ) : null}

        {writer ? (
          <div className="panel grid gap-6 p-6 sm:p-10">
            <h3 className="text-3xl">Invitar a la familia</h3>
            <FamilyInviteForm slug={ctx.slug} playerId={p.id} canInvitePlayer={!p.user_id && (age === null || age >= 18)} />
          </div>
        ) : null}
      </section>

      <section aria-labelledby="t-consent" className="grid gap-8">
        <SectionTitle id="t-consent">Consentimientos</SectionTitle>
        <p className="max-w-3xl text-muted-foreground">
          {age !== null && age < CONSENT_AGE
            ? `Tiene ${age} años: los consentimientos los da un tutor que pueda gestionar.`
            : "Los da el propio jugador desde su cuenta o un tutor que pueda gestionar."}{" "}
          {writer ? "Si los firmaron en papel, regístralo aquí y guarda el documento firmado." : ""}
        </p>
        <ul className="border-t border-white/15">
          {CONSENT_KINDS.map((k) => (
            <ConsentRow
              key={k}
              slug={ctx.slug}
              playerId={p.id}
              kind={k}
              current={byKind.get(k) ?? null}
              canAccept={iManage}
              canRecordPaper={writer}
            />
          ))}
        </ul>
      </section>

      {writer ? (
        <section aria-labelledby="t-estado" className="grid gap-8">
          <SectionTitle id="t-estado">Estado</SectionTitle>
          <PlayerStatusControl slug={ctx.slug} playerId={p.id} status={p.status} name={name} />
        </section>
      ) : null}
    </div>
  );
}
