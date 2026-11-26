import { createClient } from "@/core/db/server";
import { TOO_MANY, allowAction } from "@/core/security/rate-limit";
import { csvCell } from "@/lib/csv";
import { getInstitutionContext } from "@/modules/institutions/access";
import { sportLabel } from "@/modules/institutions/catalog";
import { institutionReportSchema, pickInstitutionPeriod, shown } from "@/modules/institutions/report";
import { CANARY_TZ } from "@/modules/institutions/time";
import { localDate } from "@/modules/training/time";

const euros = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

/** The panel as one CSV (sections one after another). Counts of 1–2 stay as «<3». */
export async function GET(req: Request, { params }: RouteContext<"/institucion/[slug]/export">) {
  const { slug } = await params;
  const ctx = await getInstitutionContext(slug);
  if (!ctx) return new Response("No encontrado", { status: 404 });
  if (!(await allowAction("export"))) return new Response(TOO_MANY, { status: 429, headers: { "Retry-After": "600" } });

  const period = pickInstitutionPeriod(localDate(new Date(), CANARY_TZ), new URL(req.url).searchParams.get("periodo"));
  const supabase = await createClient();
  const { data } = await supabase.rpc("institution_report", { p_institution: ctx.id, p_from: period.from, p_to: period.to });
  const parsed = institutionReportSchema.safeParse(data);
  if (!parsed.success) return new Response("No se ha podido preparar el panel.", { status: 500 });
  const r = parsed.data;
  const p = r.players;

  const rows: (string | number | null)[][] = [];
  const section = (title: string) => rows.push([], [title]);
  rows.push(["Panel institucional", ctx.name], ["Periodo", period.label, r.from, r.to], ["Nota", "Sin nombres. «<3» = 1 o 2 personas."]);
  section("Resumen");
  rows.push(["Clubes vinculados", r.clubs_count], ["Deportistas", shown(p.total)], ["Mujeres", shown(p.female)], ["Hombres", shown(p.male)]);
  rows.push(["Otro o sin indicar", shown(p.other_or_unknown)], ["Menores de edad", shown(p.minors)], ["Deporte adaptado", shown(p.adapted)]);
  rows.push(["Altas", shown(p.joined)], ["Bajas", shown(p.left)]);
  rows.push(["Entrenamientos", r.activity.sessions], ["Horas", r.activity.hours], ["Asistencia media (%)", r.activity.attendance_rate ?? ""]);
  rows.push(["Entrenadores", shown(r.staff.coaches)], ["Con certificado en vigor", shown(r.staff.certificates_valid)], ["Clubes con delegado de protección", r.staff.clubs_with_delegate]);
  section("Por edad");
  rows.push(["Edad", "Mujeres", "Hombres", "Total"]);
  for (const x of p.by_age) rows.push([x.band, shown(x.female), shown(x.male), shown(x.total)]);
  section("Por municipio");
  rows.push(["Municipio", "Deportistas", "Mujeres"]);
  for (const x of p.by_municipality) rows.push([x.municipality, shown(x.total), shown(x.female)]);
  section("Por deporte");
  rows.push(["Deporte", "Clubes", "Deportistas", "Mujeres", "Hombres"]);
  for (const x of p.by_sport) rows.push([sportLabel(x.sport), x.clubs, shown(x.total), shown(x.female), shown(x.male)]);
  section("Clubes");
  rows.push(["Club", "Deporte", "Deportistas", "Mujeres", "Entrenamientos", "Entrenadores", "Con certificado", "Delegado"]);
  for (const c of r.clubs) rows.push([c.name, sportLabel(c.sport), shown(c.players), shown(c.female), c.sessions, shown(c.coaches), shown(c.certificates_valid), c.has_delegate ? "Sí" : "No"]);
  if (r.subsidy) {
    section(`Gastos imputados a subvenciones («${ctx.subsidyKeyword}»)`);
    rows.push(["Club", "Gastos", "Importe", "Sin factura"]);
    for (const s of r.subsidy) rows.push([s.name, s.count, euros(s.cents), s.invoices_missing]);
  }
  const body = `﻿${rows.map((l) => l.map(csvCell).join(";")).join("\r\n")}\r\n`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="panel-${ctx.slug}-${r.from}-${r.to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
