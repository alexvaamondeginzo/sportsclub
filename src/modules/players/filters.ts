import { PLAYER_STATUSES, type PlayerStatus } from "./catalog";

/** "current" (the default): active players and those on trial. */
export type PlayerFilters = { q: string; category: string; level: string; group: string; status: PlayerStatus | "all" | "current" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function readFilters(sp: Record<string, string | string[] | undefined>): PlayerFilters {
  const status = one(sp.estado);
  return {
    q: one(sp.q).slice(0, 80),
    category: one(sp.categoria),
    level: one(sp.nivel),
    group: one(sp.grupo),
    status: status === "all" || (PLAYER_STATUSES as readonly string[]).includes(status) ? (status as PlayerStatus | "all") : "current",
  };
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function applyFilters<
  T extends { first_name: string; last_name: string; status: string; category_id: string | null; level_id: string | null; group_ids: string[] | null },
>(rows: ReadonlyArray<T>, f: PlayerFilters): T[] {
  const words = norm(f.q).split(/\s+/).filter(Boolean);
  return rows.filter((p) => {
    if (f.status === "current" ? p.status !== "active" && p.status !== "trial" : f.status !== "all" && p.status !== f.status) return false;
    if (f.category && (f.category === "none" ? p.category_id !== null : p.category_id !== f.category)) return false;
    if (f.level && p.level_id !== f.level) return false;
    if (f.group && !(p.group_ids ?? []).includes(f.group)) return false;
    if (words.length > 0) {
      const name = norm(`${p.first_name} ${p.last_name}`);
      if (!words.every((w) => name.includes(w))) return false;
    }
    return true;
  });
}
