import type { EventKind } from "./events";

/** A qualifying standard set by the club («mínima»). */
export type Standard = {
  id: string;
  label: string;
  event: string;
  sex: "female" | "male" | null;
  category_id: string | null;
  pool_length: number | null;
  time_ms: number | null;
  distance_cm: number | null;
  score_milli: number | null;
  valid_until: string | null;
};

export type ResultForStandard = {
  event: string;
  kind: EventKind;
  value: number;
  poolLength: number | null;
  heldOn: string;
  sex: string | null;
  categoryId: string | null;
};

export function standardValue(s: Standard): number {
  return s.time_ms ?? s.distance_cm ?? s.score_milli ?? 0;
}

/** Does the standard apply to this result, and is the mark good enough? */
export function meetsStandard(r: ResultForStandard, s: Standard): boolean {
  if (s.event !== r.event) return false;
  if (s.pool_length !== null && s.pool_length !== r.poolLength) return false;
  if (s.sex !== null && s.sex !== r.sex) return false;
  if (s.category_id !== null && s.category_id !== r.categoryId) return false;
  if (s.valid_until !== null && s.valid_until < r.heldOn) return false;
  const target = standardValue(s);
  return r.kind === "time" ? r.value <= target : r.value >= target;
}

/** The labels of the standards a result reaches. */
export function standardsMet(r: ResultForStandard, standards: Standard[]): string[] {
  return [...new Set(standards.filter((s) => meetsStandard(r, s)).map((s) => s.label))];
}
