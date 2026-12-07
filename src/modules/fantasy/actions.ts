"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isPlatformAdmin } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { friendlyDbError } from "@/core/errors/db";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { authorizeClubAction } from "@/core/tenant/context";
import { parseForm } from "@/lib/forms";
import { ALIAS_RE } from "./catalog";

const schema = z.object({
  slug: z.string(),
  playerId: z.uuid(),
  alias: z
    .string({ error: "Escribe un alias." })
    .trim()
    .regex(ALIAS_RE, { error: "Entre 3 y 20 letras o números, sin espacios." }),
  dorsal: z
    .string()
    .optional()
    .transform((v, c) => {
      if (!v) return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0 || n > 99) {
        c.addIssue({ code: "custom", message: "Un número entre 0 y 99." });
        return z.NEVER;
      }
      return n;
    }),
  position: z.enum(["gk", "def", "mid", "fwd"], { error: "Elige tu posición." }),
});

/** Sign up for the fantasy league, or change alias, dorsal or position. */
export async function saveFantasyProfile(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(schema, formData);
  if (parsed.error) return parsed.error;
  const d = parsed.data;
  const ctx = await authorizeClubAction(d.slug, { module: "fantasy" });
  if (!ctx) return fail("El fantasy no está activo en este club.");
  if (!(await isPlatformAdmin())) return fail("El fantasy estará disponible próximamente.");
  const supabase = await createClient();

  const { data: existing } = await supabase.from("fantasy_profiles").select("player_id").eq("player_id", d.playerId).maybeSingle();
  const { error } = existing
    ? await supabase.from("fantasy_profiles").update({ alias: d.alias, dorsal: d.dorsal }).eq("player_id", d.playerId)
    : await supabase.from("fantasy_profiles").insert({ player_id: d.playerId, club_id: ctx.clubId, alias: d.alias, dorsal: d.dorsal });
  if (error) {
    if (error.code === "23505") return fail("Revisa los campos marcados.", { alias: ["Ese alias ya lo tiene otro jugador."] });
    return fail(friendlyDbError(error));
  }

  const { data: last } = await supabase
    .from("fantasy_positions")
    .select("position")
    .eq("player_id", d.playerId)
    .order("valid_from", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last?.position !== d.position) {
    const { error: e } = await supabase.from("fantasy_positions").insert({ club_id: ctx.clubId, player_id: d.playerId, position: d.position });
    if (e) {
      revalidatePath(`/club/${ctx.slug}/fantasy`);
      if (e.code === "P0001") return fail("Alias guardado, pero la posición solo se puede cambiar una vez cada 30 días.", { position: ["Podrás cambiarla más adelante."] });
      return fail(friendlyDbError(e));
    }
  }
  revalidatePath(`/club/${ctx.slug}/fantasy`);
  return ok(existing ? "Perfil de juego guardado." : "¡Ya estás en la liga! Sumarás puntos desde el próximo partido.");
}
