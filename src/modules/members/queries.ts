import type { Role } from "@/core/auth/roles";
import { isRole } from "@/core/auth/roles";

export type MemberRow = {
  member_id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
  role: string;
  status: "active" | "suspended";
  created_at: string;
};

export type Person = {
  userId: string;
  fullName: string;
  email: string;
  roles: Role[];
  status: "active" | "suspended";
  joinedAt: string;
};

const ORDER: Record<string, number> = { admin: 0, coach: 1, assistant: 2, guardian: 3, player: 4 };

/** club_member_list returns one row per role; the screens show one line per person. */
export function groupMembers(rows: ReadonlyArray<MemberRow>): Person[] {
  const byUser = new Map<string, Person>();
  for (const r of rows) {
    const p = byUser.get(r.user_id) ?? {
      userId: r.user_id,
      fullName: r.full_name ?? "",
      email: r.email ?? "",
      roles: [],
      status: "suspended" as const,
      joinedAt: r.created_at,
    };
    if (isRole(r.role) && !p.roles.includes(r.role)) p.roles.push(r.role);
    if (r.status === "active") p.status = "active";
    if (r.created_at < p.joinedAt) p.joinedAt = r.created_at;
    byUser.set(r.user_id, p);
  }
  for (const p of byUser.values()) p.roles.sort((a, b) => ORDER[a] - ORDER[b]);
  return [...byUser.values()].sort(
    (a, b) => ORDER[a.roles[0] ?? "player"] - ORDER[b.roles[0] ?? "player"] || (a.fullName || a.email).localeCompare(b.fullName || b.email, "es"),
  );
}
