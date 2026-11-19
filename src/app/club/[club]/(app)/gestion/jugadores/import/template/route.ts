import { templateCsv } from "@/modules/players/import";

/** Empty import template with one example row. No club data in it. */
export function GET() {
  return new Response(templateCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="plantilla-jugadores.csv"',
    },
  });
}
