import { csvCell } from "@/lib/csv";
import { TOO_MANY, allowAction } from "@/core/security/rate-limit";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, getTenantContext } from "@/core/tenant/context";
import { PLAYER_STATUS_LABELS } from "@/modules/players/catalog";

const cell = csvCell;

/** CSV of the club's players (players.read.all only). Semicolon-separated with BOM, so Excel opens it in Spanish locales. */
export async function GET(_req: Request, { params }: RouteContext<"/club/[club]/gestion/jugadores/export">) {
  const { club } = await params;
  const user = await getSessionUser();
  const ctx = user ? await getTenantContext(club) : null;
  if (!ctx || !ctx.modules.has("players") || !can(ctx, "players.read.all")) {
    return new Response("No encontrado", { status: 404 });
  }
  if (!(await allowAction("export"))) return new Response(TOO_MANY, { status: 429, headers: { "Retry-After": "600" } });

  const supabase = await createClient();
  const [{ data: players }, { data: cats }, { data: levels }] = await Promise.all([
    supabase
      .from("players")
      .select("first_name, last_name, birth_date, contact_email, contact_phone, category_id, level_id, status, joined_on, left_on")
      .eq("club_id", ctx.clubId)
      .order("last_name")
      .order("first_name"),
    supabase.from("categories").select("id, name").eq("club_id", ctx.clubId),
    supabase.from("levels").select("id, name").eq("club_id", ctx.clubId),
  ]);
  const cat = new Map((cats ?? []).map((c) => [c.id, c.name]));
  const lvl = new Map((levels ?? []).map((l) => [l.id, l.name]));

  const header = ["Nombre", "Apellidos", "Fecha de nacimiento", "Correo", "Teléfono", "Categoría", "Nivel", "Estado", "Fecha de alta", "Fecha de baja"];
  const lines = (players ?? []).map((p) =>
    [
      p.first_name,
      p.last_name,
      p.birth_date,
      p.contact_email,
      p.contact_phone,
      p.category_id ? cat.get(p.category_id) : "",
      p.level_id ? lvl.get(p.level_id) : "",
      PLAYER_STATUS_LABELS[p.status],
      p.joined_on,
      p.left_on,
    ]
      .map(cell)
      .join(";"),
  );
  const body = `﻿${header.join(";")}\r\n${lines.join("\r\n")}\r\n`;
  const date = new Date().toISOString().slice(0, 10);
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jugadores-${ctx.slug}-${date}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
