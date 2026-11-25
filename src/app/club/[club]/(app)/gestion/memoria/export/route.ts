import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { TOO_MANY, allowAction } from "@/core/security/rate-limit";
import { can, getTenantContext } from "@/core/tenant/context";
import { csvCell } from "@/lib/csv";
import { pickPeriod } from "@/lib/season";
import { seasonReportSchema } from "@/modules/report/season-report";
import { localDate } from "@/modules/training/time";
import { EXPENSE_CATEGORY_LABELS, type ExpenseCategory } from "@/modules/treasury/expenses";
import { FEE_KIND_LABELS, type FeeKind } from "@/modules/treasury/money";

const euros = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

/** The season report as one CSV (sections one after another), for Excel or the subsidy form. */
export async function GET(req: Request, { params }: RouteContext<"/club/[club]/gestion/memoria/export">) {
  const { club } = await params;
  const user = await getSessionUser();
  const ctx = user ? await getTenantContext(club) : null;
  if (!ctx || !can(ctx, "club.manage")) return new Response("No encontrado", { status: 404 });
  if (!(await allowAction("export"))) return new Response(TOO_MANY, { status: 429, headers: { "Retry-After": "600" } });

  const supabase = await createClient();
  const today = localDate(new Date(), ctx.timezone);
  const { data: seasons } = await supabase.from("seasons").select("id, name, starts_on, ends_on, is_current").eq("club_id", ctx.clubId);
  const period = pickPeriod(seasons ?? [], new URL(req.url).searchParams.get("temporada"), today);
  const { data } = await supabase.rpc("season_report", { p_club: ctx.clubId, p_from: period.from, p_to: period.to });
  const parsed = seasonReportSchema.safeParse(data);
  if (!parsed.success) return new Response("No se ha podido preparar la memoria.", { status: 500 });
  const r = parsed.data;

  const rows: (string | number | null)[][] = [];
  const section = (title: string) => rows.push([], [title]);
  rows.push(["Memoria de temporada", ctx.branding.displayName], ["Periodo", period.label, r.from, r.to]);
  section("Deportistas");
  rows.push(["Total", r.players.total], ["Mujeres", r.players.female], ["Hombres", r.players.male], ["Otro", r.players.other], ["Sin indicar", r.players.unknown]);
  rows.push(["Menores de edad", r.players.minors], ["Deporte adaptado", r.players.adapted], ["Altas", r.players.joined], ["Bajas", r.players.left]);
  section("Deportistas por categoría");
  rows.push(["Categoría", "Mujeres", "Hombres", "Otro", "Sin indicar", "Total"]);
  for (const x of r.players.by_category) rows.push([x.category, x.female, x.male, x.other, x.unknown, x.total]);
  section("Deportistas por municipio");
  rows.push(["Municipio", "Deportistas"]);
  for (const x of r.players.by_municipality) rows.push([x.municipality, x.total]);
  section("Actividad");
  rows.push(["Grupos", r.activity.groups], ["Entrenamientos", r.activity.sessions], ["Horas de entrenamiento", String(r.activity.hours).replace(".", ",")]);
  rows.push(["Asistencia (%)", r.activity.attendance_rate], ["Horas de entrenadores", String(r.activity.coach_hours).replace(".", ",")]);
  rows.push(["Partidos jugados", r.competition.games], ["Ganados", r.competition.won], ["Empatados", r.competition.drawn], ["Perdidos", r.competition.lost]);
  rows.push(["Competiciones", r.competition.meets], ["Deportistas que han competido", r.competition.meet_athletes], ["Podios", r.competition.podiums]);
  rows.push(["Torneos", r.competition.tournaments], ["Partidos de torneo", r.competition.matches]);
  section("Protección de menores y datos");
  rows.push(["Delegado de protección", r.protection.has_delegate ? "Sí" : "No"], ["Protocolo publicado", r.protection.has_protocol ? "Sí" : "No"]);
  rows.push(["Equipo técnico", r.staff.people], ["Con certificado negativo en vigor", r.staff.certificates_valid], ["Con formación en protección", r.staff.training]);
  rows.push(["Con consentimiento de datos", r.protection.data_consent], ["Con autorización de imagen", r.protection.image_consent]);
  if (r.economy) {
    section("Cuentas (€)");
    rows.push(["Ingresos", euros(r.economy.income_cents)], ["Gastos", euros(r.economy.expenses_cents)], ["Saldo", euros(r.economy.income_cents - r.economy.expenses_cents)]);
    section("Ingresos por tipo (€)");
    for (const x of r.economy.income) rows.push([FEE_KIND_LABELS[x.kind as FeeKind] ?? x.kind, euros(x.cents)]);
    section("Gastos por categoría (€)");
    for (const x of r.economy.expenses) rows.push([EXPENSE_CATEGORY_LABELS[x.category as ExpenseCategory] ?? x.category, euros(x.cents), x.count]);
    section("Justificación por subvención (€)");
    rows.push(["Subvención", "Gastos", "Importe"]);
    for (const x of r.economy.subsidy_lines) rows.push([x.line, x.count, euros(x.cents)]);
  }
  const body = `﻿${rows.map((l) => l.map(csvCell).join(";")).join("\r\n")}\r\n`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="memoria-${ctx.slug}-${r.from}-${r.to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
