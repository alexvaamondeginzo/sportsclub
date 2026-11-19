import { SectionTitle } from "@/components/layout/page-header";
import { createClient } from "@/core/db/server";
import type { TenantContext } from "@/core/tenant/context";
import { cn } from "@/lib/utils";
import { ATTENDANCE_LABELS, attendanceRate, type AttendanceStatus } from "../catalog";
import { dayLabel, localDate, localTime } from "../time";

/** Last recorded sessions of one player, with the attendance rate. RLS limits it to who can see the player. */
export async function PlayerAttendance({ ctx, playerId }: { ctx: TenantContext; playerId: string }) {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("attendance")
    .select("session_id, status, recorded_at")
    .eq("club_id", ctx.clubId)
    .eq("player_id", playerId)
    .order("recorded_at", { ascending: false })
    .limit(60);
  const ids = (rows ?? []).map((r) => r.session_id);
  const { data: sessions } = ids.length
    ? await supabase.from("training_sessions").select("id, starts_at, group_id").in("id", ids)
    : { data: [] };
  const { data: groups } = ids.length ? await supabase.from("groups").select("id, name").eq("club_id", ctx.clubId) : { data: [] };
  const groupName = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const byId = new Map((sessions ?? []).map((s) => [s.id, s]));
  const list = (rows ?? [])
    .map((r) => {
      const s = byId.get(r.session_id);
      const at = s?.starts_at ?? r.recorded_at;
      return { ...r, at, group: s ? groupName.get(s.group_id) : undefined };
    })
    .sort((a, b) => b.at.localeCompare(a.at));
  const rate = attendanceRate(list);

  return (
    <section aria-labelledby="t-asistencia" className="grid gap-8">
      <SectionTitle id="t-asistencia" action={rate !== null ? <span className="figure text-3xl">{rate}%</span> : undefined}>
        Asistencia
      </SectionTitle>
      {list.length === 0 ? (
        <p className="text-muted-foreground">Todavía no se ha pasado lista en ningún entrenamiento suyo.</p>
      ) : (
        <>
          <p className="text-muted-foreground">
            Vino a {list.filter((r) => r.status === "present" || r.status === "late").length} de los últimos {list.length} entrenamientos con lista.
          </p>
          <ul className="border-t border-border">
            {list.slice(0, 12).map((r) => (
              <li key={r.session_id} className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-border py-4">
                <span className="display w-48 text-xl capitalize">{dayLabel(localDate(r.at, ctx.timezone))}</span>
                <span className="min-w-0 flex-1 text-muted-foreground">
                  {[localTime(r.at, ctx.timezone), r.group].filter(Boolean).join(" · ")}
                </span>
                <span className={cn("display text-xl", r.status === "absent" ? "text-muted-foreground" : "text-foreground")}>
                  {ATTENDANCE_LABELS[r.status as AttendanceStatus] ?? r.status}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
