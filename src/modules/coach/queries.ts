import "server-only";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";

/** «Lesionado · vuelta prevista el 12/12» for each injured player, for staff screens. */
export async function injuredLabels(clubId: string, timezone: string): Promise<Record<string, string>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("unavailable_players", { p_club: clubId });
  if (error || !data) return {};
  return Object.fromEntries(
    data.map((r) => [r.player_id, r.until ? `Lesionado · vuelta prevista el ${formatDate(`${r.until}T12:00:00Z`, timezone)}` : "Lesionado"]),
  );
}
