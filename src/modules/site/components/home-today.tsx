import { setupSteps } from "@/modules/billing/setup";
import { placeWithArticle } from "@/core/sports";
import { KeepForOffline } from "@/modules/offline/components/keep-for-offline";
import Link from "next/link";
import { Check } from "lucide-react";
import { SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { createClient } from "@/core/db/server";
import { can, type TenantContext } from "@/core/tenant/context";
import { cn } from "@/lib/utils";
import { RsvpButton } from "@/modules/training/components/rsvp-button";
import { addDays, dayLabel, localDate, localTime } from "@/modules/training/time";
import { formatEuros, isOpen, monthRange } from "@/modules/treasury/money";

type Tile = {
  label: string;
  value: string;
  detail: string;
  href: string;
  alert?: boolean;
};

/**
 * «Hoy»: the first thing on the club home, different for each person.
 * - Families and players: their next training (with «va / no va»), what
 *   they have to pay and unread notices.
 * - Staff: what needs attention (late payments, notices, invitations) and today's sessions with «Pasar lista».
 * Everything is read with the person's own session, so RLS decides what
 * they see; each tile only appears when they have the permission.
 */
export async function HomeToday({ ctx }: { ctx: TenantContext }) {
  const supabase = await createClient();
  const base = `/club/${ctx.slug}`;
  const now = new Date();
  const today = localDate(now, ctx.timezone);
  const family = ctx.roles.includes("guardian") || ctx.roles.includes("player");
  const trainingStaff = ["training.manage.all", "training.manage.assigned", "attendance.record.all", "attendance.record.assigned"].some((p) =>
    can(ctx, p as Parameters<typeof can>[1]),
  );
  const treasuryStaff = ctx.modules.has("treasury") && can(ctx, "treasury.read.all");
  const training = ctx.modules.has("training");

  const [sessions, unread, summary, invitations, players, familyData, alerts, photoRequests, setup] = await Promise.all([
    training
      ? supabase
          .rpc("club_sessions", {
            p_club: ctx.clubId,
            p_from: new Date(`${addDays(today, -1)}T00:00:00Z`).toISOString(),
            p_to: new Date(`${addDays(today, family ? 15 : 2)}T00:00:00Z`).toISOString(),
          })
          .then((r) => r.data ?? [])
      : Promise.resolve([]),
    ctx.modules.has("comms") ? supabase.rpc("my_unread_announcements", { p_club: ctx.clubId }).then((r) => Number(r.data ?? 0)) : Promise.resolve(0),
    treasuryStaff
      ? supabase
          .rpc("treasury_summary", {
            p_club: ctx.clubId,
            ...prefix(monthRange(today.slice(0, 7))),
          })
          .maybeSingle()
          .then((r) => r.data)
      : Promise.resolve(null),
    can(ctx, "members.manage")
      ? supabase
          .from("invitations")
          .select("id", { count: "exact", head: true })
          .eq("club_id", ctx.clubId)
          .is("accepted_at", null)
          .is("revoked_at", null)
          .gt("expires_at", now.toISOString())
          .then((r) => r.count ?? 0)
      : Promise.resolve(null),
    ctx.modules.has("players") && can(ctx, "players.read.all")
      ? supabase
          .from("players")
          .select("id", { count: "exact", head: true })
          .eq("club_id", ctx.clubId)
          .eq("status", "active")
          .then((r) => r.count ?? 0)
      : Promise.resolve(null),
    family ? familyFacts(ctx) : Promise.resolve(null),
    can(ctx, "club.manage") ? supabase.rpc("club_alerts", { p_club: ctx.clubId }).then((r) => r.data ?? []) : Promise.resolve(null),
    ctx.modules.has("photos") && can(ctx, "photos.manage")
      ? supabase.rpc("photo_removal_queue", { p_club: ctx.clubId }).then((r) => (r.data ?? []).length)
      : Promise.resolve(0),
    // A club that signed up by itself: its getting-started guide while on trial.
    can(ctx, "club.manage") && ctx.billing?.mode === "self" && ctx.billing.status === "trialing" ? setupSteps(ctx) : Promise.resolve(null),
  ]);

  const todays = sessions.filter((s) => localDate(s.starts_at, ctx.timezone) === today && (s.can_record || s.can_manage));
  const nextToRecord = todays.find((s) => s.status !== "cancelled" && s.recorded === 0)?.id;

  // ------------------------------------------------------------------
  // Families and players
  // ------------------------------------------------------------------
  if (family && !trainingStaff && familyData) {
    const next = training ? nextTrainingFor(familyData, sessions, now) : null;
    return (
      <section id="hoy" aria-labelledby="t-hoy" className="grid scroll-mt-28 gap-6">
        <SectionTitle id="t-hoy">Hoy</SectionTitle>
        <div className="grid gap-4 md:grid-cols-3">
          {training ? (
            <div className="grid content-between gap-5 border-t border-border pt-6 md:col-span-2">
              <div>
                <p className="text-sm text-muted-foreground">Próximo entrenamiento</p>
                {next ? (
                  <>
                    <p className="display mt-2 text-4xl capitalize">
                      {dayLabel(localDate(next.s.starts_at, ctx.timezone))} <span className="whitespace-nowrap"> {localTime(next.s.starts_at, ctx.timezone)}</span>
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      {familyData.players.length > 1 ? `${next.p.first_name}, ` : ""}
                      {next.s.group_name}
                      {next.s.court_name ? `, ${next.s.venue_name ?? ""} ${next.s.court_name}` : ""}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-lg text-muted-foreground">No hay entrenamientos en las próximas dos semanas.</p>
                )}
              </div>
              {next ? (
                next.s.status === "cancelled" ? (
                  <p className="display text-xl text-destructive">
                    Cancelado
                    {next.s.cancelled_reason ? `: ${next.s.cancelled_reason}` : ""}
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Se cuenta con que va. Si no puede, avísalo aquí.</span>
                    <RsvpButton
                      slug={ctx.slug}
                      sessionId={next.s.id}
                      playerId={next.p.id}
                      attending={!familyData.no.has(`${next.s.id}:${next.p.id}`)}
                      open={new Date(next.s.starts_at).getTime() - familyData.closeMs > now.getTime()}
                      playerName={next.p.first_name}
                    />
                  </div>
                )
              ) : null}
            </div>
          ) : null}
          <div className="grid gap-4">
            {ctx.modules.has("treasury") && !treasuryStaff ? (
              <TileLink
                tile={{
                  label: "Pagos",
                  value: familyData.pending > 0 ? formatEuros(familyData.pending) : "Al día",
                  detail:
                    familyData.pending > 0 && familyData.nextDue
                      ? `${familyData.nextDue < today ? "Venció" : "Vence"} el ${dayLabel(familyData.nextDue)}`
                      : "Nada pendiente",
                  href: `${base}/pagos`,
                  alert: familyData.pending > 0 && !!familyData.nextDue && familyData.nextDue < today,
                }}
              />
            ) : null}
            {ctx.modules.has("comms") ? (
              <TileLink
                tile={{
                  label: "Avisos",
                  value: unread > 0 ? String(unread) : "0",
                  detail: unread === 1 ? "Sin leer" : unread > 0 ? "Sin leer" : "Todo leído",
                  href: `${base}/avisos`,
                }}
              />
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  // ------------------------------------------------------------------
  // Staff (admins, coaches, treasurers…)
  // ------------------------------------------------------------------
  const tiles: Tile[] = [];
  if (setup && setup.some((st) => !st.done)) {
    const done = setup.filter((st) => st.done).length;
    tiles.push({ label: "Primeros pasos", value: `${done}/${setup.length}`, detail: setup.find((st) => !st.done)?.title ?? "", href: `${base}/gestion/empezar` });
  }
  if (alerts !== null) {
    const people = alerts.filter((a) => a.kind !== "registration").length + alerts.filter((a) => a.kind === "registration").reduce((n, a) => n + (a.amount ?? 0), 0);
    tiles.push({
      label: "Alertas",
      value: String(people),
      detail: people === 0 ? "Todo en orden" : "Ver el panel",
      href: `${base}/gestion/panel`,
      alert: people > 0,
    });
  }
  if (training && trainingStaff) {
    tiles.push({
      label: "Entrenamientos hoy",
      value: String(todays.filter((s) => s.status !== "cancelled").length),
      detail:
        todays.length === 0 ? "Ninguno hoy" : todays.every((s) => s.recorded > 0 || s.status === "cancelled") ? "Lista pasada" : "Falta pasar lista",
      href: `${base}/entrenamientos`,
    });
  }
  if (summary) {
    const late = Number(summary.overdue_players ?? 0);
    tiles.push({
      label: "Recibos atrasados",
      value: formatEuros(summary.overdue_cents),
      detail: late === 0 ? "Todo al día" : `${late} ${late === 1 ? "jugador" : "jugadores"}`,
      href: `${base}/pagos/charges?estado=abiertos`,
      alert: late > 0,
    });
  }
  // Staff: notices only when there is something to read (the list below shows them).
  if (ctx.modules.has("comms") && unread > 0) {
    tiles.push({
      label: "Avisos sin leer",
      value: String(unread),
      detail: unread > 0 ? "Para ti" : "Todo leído",
      href: `${base}/avisos`,
    });
  }
  if (photoRequests > 0) {
    tiles.push({
      label: "Fotos por revisar",
      value: String(photoRequests),
      detail: photoRequests === 1 ? "Una familia pide retirar una foto" : "Familias piden retirar fotos",
      href: `${base}/fotos`,
      alert: true,
    });
  }
  if (invitations !== null && invitations > 0) {
    tiles.push({
      label: "Invitaciones",
      value: String(invitations),
      detail: invitations === 1 ? "Pendiente de aceptar" : "Pendientes de aceptar",
      href: `${base}/gestion/miembros`,
    });
  }
  if (players !== null) {
    tiles.push({
      label: "Jugadores",
      value: String(players),
      detail: players === 1 ? "Activo" : "Activos",
      href: `${base}/gestion/jugadores`,
    });
  }

  if (tiles.length === 0 && todays.length === 0) return null;

  return (
    <section id="hoy" aria-labelledby="t-hoy" className="grid scroll-mt-28 gap-6">
      <SectionTitle id="t-hoy">Hoy</SectionTitle>
      {/* Today's sessions open without signal too (the phone keeps them). */}
      <KeepForOffline urls={todays.filter((s) => s.status !== "cancelled" && s.can_record).map((s) => `${base}/entrenamientos/${s.id}`)} />
      {tiles.length > 0 ? (
        <ul className="grid grid-cols-2 gap-y-10 border-t border-border pt-6 lg:grid-cols-4">
          {tiles.slice(0, 8).map((t) => (
            <li
              key={t.label}
              className="min-w-0 border-l border-border pl-5 odd:border-l-0 odd:pl-0 lg:odd:border-l lg:odd:pl-5 lg:[&:nth-child(4n+1)]:border-l-0 lg:[&:nth-child(4n+1)]:pl-0"
            >
              <TileLink tile={t} />
            </li>
          ))}
        </ul>
      ) : null}
      {todays.length > 0 ? (
        <div className="grid gap-3">
          <h3 className="display text-2xl text-muted-foreground">En {placeWithArticle(ctx.terms.place)} hoy</h3>
          <ul className="border-t border-border">
            {todays.map((s) => {
              const done = s.recorded > 0;
              const cancelled = s.status === "cancelled";
              // Only the next list to take is the filled button; the rest wait their turn as boxes.
              const next = s.id === nextToRecord;
              return (
                <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-4">
                  <div className="min-w-0">
                    <p className={cn("display text-2xl", cancelled && "text-muted-foreground line-through")}>
                      {localTime(s.starts_at, ctx.timezone)}, {s.group_name}
                    </p>
                    <p className="text-muted-foreground">
                      {cancelled
                        ? `Cancelado${s.cancelled_reason ? `: ${s.cancelled_reason}` : ""}`
                        : `${s.roster} ${s.roster === 1 ? "jugador" : "jugadores"}${s.not_coming > 0 ? `, ${s.not_coming} no ${s.not_coming === 1 ? "viene" : "vienen"}` : ""}${s.court_name ? `, ${s.venue_name ?? ""} ${s.court_name}` : ""}`}
                    </p>
                  </div>
                  {cancelled ? null : (
                    <Button asChild variant={next ? "default" : "outline"} size="sm">
                      <Link href={`${base}/entrenamientos/${s.id}`}>
                        {done ? (
                          <>
                            <Check className="size-4" aria-hidden /> Lista pasada
                          </>
                        ) : (
                          "Pasar lista"
                        )}
                      </Link>
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function TileLink({ tile }: { tile: Tile }) {
  return (
    <Link href={tile.href} className="site-lift grid h-full content-start gap-2 pr-3">
      <span className="text-muted-foreground">{tile.label}</span>
      <span>
        <span className={cn("figure block text-[clamp(2.25rem,7vw,5.25rem)] leading-none", tile.alert && "text-destructive")}>{tile.value}</span>
        <span className="mt-2 flex items-center justify-between gap-2 text-sm text-muted-foreground">
          {tile.detail}
        </span>
      </span>
    </Link>
  );
}

const prefix = (r: { from: string; to: string }) => ({
  p_from: r.from,
  p_to: r.to,
});

type Session = {
  id: string;
  group_id: string;
  group_name: string;
  starts_at: string;
  status: string;
  cancelled_reason: string | null;
  venue_name: string | null;
  court_name: string | null;
};
type FamilyFacts = Awaited<ReturnType<typeof familyFacts>>;

/** What a family needs for «Hoy»: their players, groups, «no va» answers and money. */
async function familyFacts(ctx: TenantContext) {
  const supabase = await createClient();
  const [{ data: players }, { data: memberships }, { data: rsvps }, { data: club }, { data: charges }] = await Promise.all([
    supabase.from("players").select("id, first_name").eq("club_id", ctx.clubId).neq("status", "left").order("first_name"),
    supabase.from("group_players").select("group_id, player_id").eq("club_id", ctx.clubId),
    supabase.from("session_rsvps").select("session_id, player_id, response").eq("club_id", ctx.clubId).eq("response", "no"),
    supabase.from("clubs").select("rsvp_close_hours").eq("id", ctx.clubId).maybeSingle(),
    ctx.modules.has("treasury")
      ? supabase.rpc("club_charges", {
          p_club: ctx.clubId,
          p_from: "2000-01-01",
          p_to: "2100-12-31",
        })
      : Promise.resolve({
          data: [] as {
            status: string;
            amount_cents: number;
            paid_cents: number;
            due_on: string;
          }[],
        }),
  ]);
  const open = (charges ?? []).filter((c) => isOpen(c.status));
  return {
    players: players ?? [],
    memberships: memberships ?? [],
    no: new Set((rsvps ?? []).map((r) => `${r.session_id}:${r.player_id}`)),
    closeMs: (club?.rsvp_close_hours ?? 0) * 3_600_000,
    pending: open.reduce((n, c) => n + c.amount_cents - Number(c.paid_cents), 0),
    nextDue: open.map((c) => c.due_on).sort()[0] ?? null,
  };
}

function nextTrainingFor(f: FamilyFacts, sessions: Session[], now: Date) {
  for (const s of [...sessions].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
    if (new Date(s.starts_at).getTime() < now.getTime()) continue;
    const p = f.players.find((pl) => f.memberships.some((m) => m.group_id === s.group_id && m.player_id === pl.id));
    if (p) return { s, p };
  }
  return null;
}
