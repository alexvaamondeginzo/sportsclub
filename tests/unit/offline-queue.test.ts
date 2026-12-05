import { describe, expect, it } from "vitest";
import { parseJobs, pendingScore, withJob, type OfflineJob } from "@/core/offline/queue";

const base = { userId: "u1", createdAt: "2026-12-05T10:00:00Z", label: "x" };
const list = (id: string, sessionId: string, userId = "u1"): OfflineJob => ({
  ...base,
  id,
  userId,
  kind: "attendance",
  payload: { slug: "c", sessionId, entries: [{ playerId: "p", status: "present" }], markedAt: base.createdAt },
});
const goal = (id: string, evt: string, gameId = "g"): OfflineJob => ({
  ...base,
  id,
  kind: "live-event",
  payload: { slug: "c", gameId, eventId: `e-${id}`, minute: 10, evt },
});

describe("offline queue", () => {
  it("keeps only the last version of a list", () => {
    const jobs = withJob(withJob([], list("a", "s1")), list("b", "s1"));
    expect(jobs.map((j) => j.id)).toEqual(["b"]);
    expect(withJob(jobs, list("c", "s2")).map((j) => j.id)).toEqual(["b", "c"]);
  });

  it("never merges another person's list", () => {
    expect(withJob([list("a", "s1", "u2")], list("b", "s1")).map((j) => j.id)).toEqual(["a", "b"]);
  });

  it("deleting a live event that never left the phone just drops it", () => {
    const jobs = [goal("1", "score|for|1")];
    const del: OfflineJob = { ...base, id: "d", kind: "live-delete", payload: { slug: "c", gameId: "g", eventId: "e-1", side: "for", points: 1 } };
    expect(withJob(jobs, del)).toEqual([]);
  });

  it("counts the goals still on the phone, and the ones being deleted", () => {
    const del: OfflineJob = { ...base, id: "d", kind: "live-delete", payload: { slug: "c", gameId: "g", eventId: "server", side: "against", points: 1 } };
    const jobs = [goal("1", "score|for|3"), goal("2", "score|against|1"), goal("3", "yellow"), goal("4", "score|for|2", "other"), del];
    expect(pendingScore(jobs, "g")).toEqual({ for: 3, against: 0 });
  });

  it("ignores anything stored that is not a job", () => {
    expect(parseJobs("nope")).toEqual([]);
    expect(parseJobs(JSON.stringify([{ id: 1 }, list("a", "s1")]))).toHaveLength(1);
    expect(parseJobs(null)).toEqual([]);
  });
});
