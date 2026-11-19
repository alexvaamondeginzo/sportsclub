import { csvCell } from "@/lib/csv";
import { TOO_MANY, allowAction } from "@/core/security/rate-limit";
import { getSessionUser } from "@/core/auth/session";
import { can, getTenantContext } from "@/core/tenant/context";
import { ATTENDANCE_LABELS, ATTENDANCE_STATUSES } from "@/modules/training/catalog";
import { attendanceRange, loadAttendance } from "@/modules/training/stats";
import { localDate } from "@/modules/training/time";

const cell = csvCell;

/** CSV of attendance per player in a date range, for the staff who can see it. */
export async function GET(req: Request, { params }: RouteContext<"/club/[club]/entrenamientos/attendance/export">) {
  const { club } = await params;
  const user = await getSessionUser();
  const ctx = user ? await getTenantContext(club) : null;
  const staff =
    ctx &&
    ["training.manage.all", "training.manage.assigned", "attendance.record.all", "attendance.record.assigned"].some((p) =>
      can(ctx, p as Parameters<typeof can>[1]),
    );
  if (!ctx || !ctx.modules.has("training") || !staff) return new Response("No encontrado", { status: 404 });
  if (!(await allowAction("export"))) return new Response(TOO_MANY, { status: 429, headers: { "Retry-After": "600" } });

  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const range = attendanceRange(sp, localDate(new Date(), ctx.timezone));
  const stats = await loadAttendance(ctx, range);

  const header = ["Jugador", "Grupos", ...ATTENDANCE_STATUSES.map((s) => ATTENDANCE_LABELS[s]), "Sesiones con lista", "Asistencia (%)"];
  const lines = stats.players.map((p) =>
    [p.name, p.groups.join(", "), ...ATTENDANCE_STATUSES.map((s) => p.counts[s] ?? 0), p.total, p.rate ?? ""].map(cell).join(";"),
  );
  const body = `﻿${header.join(";")}\r\n${lines.join("\r\n")}\r\n`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="asistencia-${ctx.slug}-${range.from}-${range.to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
