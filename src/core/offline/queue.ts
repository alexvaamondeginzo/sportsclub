/**
 * Changes made without signal (a list taken in a sports hall, a goal noted
 * on a pitch with no coverage) wait here, on the phone, until they can be
 * sent. Browser-only; kept in localStorage so they survive closing the tab.
 *
 * Every job carries the user who made it: on a shared phone, another
 * person's pending changes are never sent with your session.
 */

export type AttendanceStatusKey = "present" | "late" | "excused" | "absent";

export type AttendanceJob = {
  kind: "attendance";
  payload: { slug: string; sessionId: string; entries: { playerId: string; status: AttendanceStatusKey }[]; markedAt: string };
};
export type LiveEventJob = {
  kind: "live-event";
  payload: {
    slug: string;
    gameId: string;
    eventId: string;
    minute: number;
    evt: string;
    playerId?: string;
    playerOutId?: string;
    note?: string;
  };
};
export type LiveDeleteJob = {
  kind: "live-delete";
  payload: { slug: string; gameId: string; eventId: string; side?: "for" | "against" | null; points?: number | null };
};

export type OfflineJob = (AttendanceJob | LiveEventJob | LiveDeleteJob) & {
  id: string;
  userId: string;
  createdAt: string;
  /** What the person will recognise in the notice: «Lista del martes 18:00», «Gol · min 12». */
  label: string;
};

export const QUEUE_KEY = "magma-offline-queue-v1";
const EVENT = "magma-offline-queue";

/** Parses whatever is stored, dropping anything that is not a job (an old format, a manual edit). */
export function parseJobs(raw: string | null): OfflineJob[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (j): j is OfflineJob =>
        !!j &&
        typeof j === "object" &&
        typeof (j as OfflineJob).id === "string" &&
        typeof (j as OfflineJob).userId === "string" &&
        ["attendance", "live-event", "live-delete"].includes((j as OfflineJob).kind) &&
        typeof (j as OfflineJob).payload === "object",
    );
  } catch {
    return [];
  }
}

/**
 * Adds a job to a list. A newer list of the same session replaces the
 * pending one (only the last version of a list matters); a deletion of a
 * live event that never left the phone just removes that event.
 */
export function withJob(jobs: OfflineJob[], job: OfflineJob): OfflineJob[] {
  if (job.kind === "attendance") {
    return [...jobs.filter((j) => !(j.kind === "attendance" && j.userId === job.userId && j.payload.sessionId === job.payload.sessionId)), job];
  }
  if (job.kind === "live-delete") {
    const local = jobs.find((j) => j.kind === "live-event" && j.payload.eventId === job.payload.eventId);
    if (local) return jobs.filter((j) => j !== local);
  }
  return [...jobs, job];
}

let cache: { raw: string | null; jobs: OfflineJob[] } = { raw: null, jobs: [] };

export function readJobs(): OfflineJob[] {
  if (typeof window === "undefined") return [];
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(QUEUE_KEY);
  } catch {
    return cache.jobs;
  }
  if (raw !== cache.raw) cache = { raw, jobs: parseJobs(raw) };
  return cache.jobs;
}

function write(jobs: OfflineJob[]) {
  try {
    if (jobs.length === 0) window.localStorage.removeItem(QUEUE_KEY);
    else window.localStorage.setItem(QUEUE_KEY, JSON.stringify(jobs));
  } catch {
    // Storage full or blocked (private mode): keep them in memory for this tab.
    cache = { raw: cache.raw, jobs };
  }
  window.dispatchEvent(new Event(EVENT));
}

export function addJob(job: Omit<OfflineJob, "id" | "createdAt"> & { id?: string }): OfflineJob {
  const full = { ...job, id: job.id ?? crypto.randomUUID(), createdAt: new Date().toISOString() } as OfflineJob;
  write(withJob(readJobs(), full));
  return full;
}

export function removeJob(id: string) {
  write(readJobs().filter((j) => j.id !== id));
}

/** For useSyncExternalStore: changes in this tab and in other tabs. */
export function subscribeJobs(listener: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === QUEUE_KEY) listener();
  };
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

const EMPTY: OfflineJob[] = [];
export const serverJobs = () => EMPTY;

/** The score a live page should show: what the server has, plus the goals still on the phone, minus the ones being deleted. */
export function pendingScore(jobs: OfflineJob[], gameId: string): { for: number; against: number } {
  let f = 0;
  let a = 0;
  for (const j of jobs) {
    if (j.kind === "live-event" && j.payload.gameId === gameId) {
      const [kind, side, points] = j.payload.evt.split("|");
      if (kind === "score" && side === "for") f += Number(points);
      else if (kind === "score") a += Number(points);
    }
    if (j.kind === "live-delete" && j.payload.gameId === gameId && j.payload.points) {
      if (j.payload.side === "for") f -= j.payload.points;
      else a -= j.payload.points;
    }
  }
  return { for: f, against: a };
}

/** A thrown error (not a refusal from the server) means the request did not get through. */
export function isNetworkFailure(e: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return e instanceof TypeError || (e instanceof Error && /fetch|network|load failed/i.test(e.message));
}
