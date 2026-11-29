import { PHASES, type Phase } from "./catalog";

export type PlanItem = { id: string; position: number; phase: string; minutes: number; name: string; description: string | null };

export const totalMinutes = (items: Pick<PlanItem, "minutes">[]) => items.reduce((a, i) => a + i.minutes, 0);

/** Items grouped by part of the session, in order. */
export function byPhase<T extends PlanItem>(items: T[]): { phase: Phase; items: T[]; minutes: number }[] {
  return PHASES.map((phase) => {
    const list = items.filter((i) => i.phase === phase).sort((a, b) => a.position - b.position);
    return { phase, items: list, minutes: totalMinutes(list) };
  }).filter((g) => g.items.length > 0);
}

/** New positions after moving one item up or down within the whole plan. */
export function moved(items: Pick<PlanItem, "id" | "position">[], id: string, dir: -1 | 1): { id: string; position: number }[] {
  const ordered = [...items].sort((a, b) => a.position - b.position);
  const i = ordered.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ordered.length) return [];
  [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
  return ordered.map((x, n) => ({ id: x.id, position: n + 1 })).filter((x, n) => n === i || n === j);
}
