import "server-only";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";

export type MyPlayer = { id: string; first_name: string; last_name: string; category_id: string | null; status: string; self: boolean; canManage: boolean };

/**
 * The players this person follows in a club: their own record (adult
 * player) and the children they are a guardian of. Not every player a coach
 * or the board can see.
 */
export async function myPlayers(clubId: string): Promise<MyPlayer[]> {
  const user = await getSessionUser();
  if (!user) return [];
  const supabase = await createClient();
  const [{ data: links }, { data: own }] = await Promise.all([
    supabase.from("player_guardians").select("player_id, can_manage").eq("club_id", clubId).eq("user_id", user.id),
    supabase.from("players").select("id").eq("club_id", clubId).eq("user_id", user.id),
  ]);
  const manage = new Map((links ?? []).map((l) => [l.player_id, l.can_manage]));
  const ownIds = new Set((own ?? []).map((p) => p.id));
  const ids = [...new Set([...manage.keys(), ...ownIds])];
  if (ids.length === 0) return [];
  const { data } = await supabase.from("players").select("id, first_name, last_name, category_id, status").in("id", ids).neq("status", "left").order("first_name");
  return (data ?? []).map((p) => ({ ...p, self: ownIds.has(p.id), canManage: ownIds.has(p.id) || manage.get(p.id) === true }));
}
