import { SectionTitle } from "@/components/layout/page-header";
import { createClient } from "@/core/db/server";
import type { TenantContext } from "@/core/tenant/context";
import { addDays, dayLabel, localDate, localTime } from "../time";
import { RsvpButton } from "./rsvp-button";

/**
 * Families: the next two weeks of training of each of their players,
 * with "attends unless you say no" and the club's deadline.
 */
export async function FamilyUpcoming({ ctx, playerId }: { ctx: TenantContext; playerId?: string }) {
  const supabase = await createClient();
  const now = new Date();
  const [{ data: players }, { data: memberships }, { data: sessions }, { data: rsvps }, { data: club }] = await Promise.all([
    supabase.from("players").select("id, first_name, last_name, status").eq("club_id", ctx.clubId).neq("status", "left"),
    supabase.from("group_players").select("group_id, player_id").eq("club_id", ctx.clubId),
    supabase.rpc("club_sessions", {
      p_club: ctx.clubId,
      p_from: now.toISOString(),
      p_to: new Date(`${addDays(localDate(now, ctx.timezone), 15)}T00:00:00Z`).toISOString(),
    }),
    supabase.from("session_rsvps").select("session_id, player_id, response").eq("club_id", ctx.clubId),
    supabase.from("clubs").select("rsvp_close_hours").eq("id", ctx.clubId).maybeSingle(),
  ]);
  const closeMs = (club?.rsvp_close_hours ?? 0) * 3_600_000;
  const no = new Set((rsvps ?? []).filter((r) => r.response === "no").map((r) => `${r.session_id}:${r.player_id}`));
  const mine = (players ?? []).filter((p) => !playerId || p.id === playerId);
  const rows = (sessions ?? []).flatMap((s) =>
    mine
      .filter((p) => (memberships ?? []).some((m) => m.group_id === s.group_id && m.player_id === p.id))
      .map((p) => ({ s, p })),
  );
  const several = mine.length > 1;

  return (
    <section aria-labelledby="t-next" className="grid gap-8">
      <SectionTitle id="t-next">Próximos entrenamientos</SectionTitle>
      {rows.length === 0 ? (
        <p className="text-lg text-muted-foreground">No hay entrenamientos en las próximas dos semanas.</p>
      ) : (
        <>
          <p className="max-w-3xl text-muted-foreground">
            Se cuenta con que va. Si no puede ir, avisa
            {club?.rsvp_close_hours ? ` hasta ${club.rsvp_close_hours} h antes de que empiece` : " antes de que empiece"}.
          </p>
          <ul className="border-t border-border">
            {rows.map(({ s, p }) => {
              const cancelled = s.status === "cancelled";
              const open = !cancelled && new Date(s.starts_at).getTime() - closeMs > now.getTime();
              return (
                <li key={`${s.id}:${p.id}`} className="grid gap-3 border-b border-border py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="display text-2xl capitalize">
                      {dayLabel(localDate(s.starts_at, ctx.timezone))} · {localTime(s.starts_at, ctx.timezone)}
                    </p>
                    <p className="text-muted-foreground">
                      {several ? `${p.first_name} · ` : ""}
                      {s.group_name}
                      {s.court_name ? ` · ${s.venue_name ?? ""} ${s.court_name}` : ""}
                    </p>
                  </div>
                  {cancelled ? (
                    <p className="display text-xl text-muted-foreground">Cancelada{s.cancelled_reason ? `: ${s.cancelled_reason}` : ""}</p>
                  ) : (
                    <RsvpButton
                      slug={ctx.slug}
                      sessionId={s.id}
                      playerId={p.id}
                      attending={!no.has(`${s.id}:${p.id}`)}
                      open={open}
                      playerName={p.first_name}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
