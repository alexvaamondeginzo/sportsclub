/**
 * Vuelta al juego tras una conmoción (World Rugby, rugby no profesional):
 * al menos 21 días contando el del golpe como día 0, siempre con alta
 * médica; menores de 19, además 14 días sin síntomas. Sin fecha de
 * nacimiento se aplican las reglas de menores. La misma regla está en la
 * base de datos (private.concussion_return_on), que impide convocar.
 */
export type Concussion = {
  happened_on: string;
  symptoms_cleared_on: string | null;
  medical_clearance_on: string | null;
};

export const MIN_DAYS_OUT = 21;
export const MINOR_SYMPTOM_FREE_DAYS = 14;
export const ADULT_AGE = 19;

const toDate = (d: string) => new Date(`${d}T00:00:00Z`);
const fmt = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => {
  const x = toDate(d);
  x.setUTCDate(x.getUTCDate() + n);
  return fmt(x);
};

export function isMinorOn(birthDate: string | null, day: string): boolean {
  if (!birthDate) return true;
  const b = toDate(birthDate);
  const adult = new Date(Date.UTC(b.getUTCFullYear() + ADULT_AGE, b.getUTCMonth(), b.getUTCDate()));
  return toDate(day) < adult;
}

/** First day they may play, or null while it is not known yet. */
export function returnOn(c: Concussion, birthDate: string | null): string | null {
  if (!c.medical_clearance_on) return null;
  const minor = isMinorOn(birthDate, c.happened_on);
  if (minor && !c.symptoms_cleared_on) return null;
  const candidates = [addDays(c.happened_on, MIN_DAYS_OUT), c.medical_clearance_on];
  if (minor && c.symptoms_cleared_on) candidates.push(addDays(c.symptoms_cleared_on, MINOR_SYMPTOM_FREE_DAYS));
  return candidates.sort().at(-1)!;
}

export type ConcussionStatus = {
  canPlay: boolean;
  returnOn: string | null;
  /** The earliest it could be, whatever is missing. */
  earliest: string;
  /** What is still missing, in plain words. */
  missing: string[];
};

export function concussionStatus(c: Concussion, birthDate: string | null, today: string): ConcussionStatus {
  const minor = isMinorOn(birthDate, c.happened_on);
  const ret = returnOn(c, birthDate);
  const missing: string[] = [];
  if (minor && !c.symptoms_cleared_on) missing.push("el día en que dejó de tener síntomas");
  if (!c.medical_clearance_on) missing.push("el alta médica");
  const earliest = [addDays(c.happened_on, MIN_DAYS_OUT), ...(minor && c.symptoms_cleared_on ? [addDays(c.symptoms_cleared_on, MINOR_SYMPTOM_FREE_DAYS)] : [])]
    .sort()
    .at(-1)!;
  return { canPlay: ret !== null && ret <= today, returnOn: ret, earliest, missing };
}
