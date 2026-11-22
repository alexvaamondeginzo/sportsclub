import { describe, expect, it } from "vitest";
import { PERMISSIONS } from "@/core/auth/roles";
import { describeActivity, type ActivityRow } from "@/modules/members/activity";
import { groupMembers } from "@/modules/members/queries";
import { readMemberRoles } from "@/modules/members/schemas";
import { ADMIN_ONLY_PERMISSIONS, PERMISSION_GROUPS, RETIRED_PERMISSIONS } from "@/modules/permissions/catalog";
import { togglePermissionSchema } from "@/modules/permissions/schemas";

describe("permission catalogue", () => {
  it("lists every permission exactly once", () => {
    const listed = PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => i.key));
    expect([...listed].sort()).toEqual(PERMISSIONS.filter((p) => !(RETIRED_PERMISSIONS as readonly string[]).includes(p)).sort());
    expect(new Set(listed).size).toBe(listed.length);
  });

  it("refuses admin-only permissions and non-customisable roles", () => {
    const base = { slug: "club", enabled: "true" };
    for (const permission of ADMIN_ONLY_PERMISSIONS) {
      expect(togglePermissionSchema.safeParse({ ...base, role: "coach", permission }).success).toBe(false);
    }
    expect(togglePermissionSchema.safeParse({ ...base, role: "admin", permission: "treasury.write" }).success).toBe(false);
    expect(togglePermissionSchema.safeParse({ ...base, role: "guardian", permission: "players.read.all" }).success).toBe(false);
    expect(togglePermissionSchema.parse({ ...base, role: "coach", permission: "treasury.read.all" }).enabled).toBe(true);
  });
});

describe("groupMembers", () => {
  const row = (user: string, role: string, status: "active" | "suspended" = "active", created = "2026-11-03T10:00:00Z") => ({
    member_id: `${user}-${role}`,
    user_id: user,
    full_name: user === "u1" ? "Ana Pérez" : "",
    email: `${user}@club.es`,
    role,
    status,
    created_at: created,
  });

  it("shows one line per person with all their roles, admins first", () => {
    const people = groupMembers([row("u2", "coach"), row("u1", "coach"), row("u1", "admin", "active", "2026-11-01T10:00:00Z")]);
    expect(people.map((p) => p.userId)).toEqual(["u1", "u2"]);
    expect(people[0].roles).toEqual(["admin", "coach"]);
    expect(people[0].joinedAt).toBe("2026-11-01T10:00:00Z");
  });

  it("is suspended only when every role is suspended", () => {
    expect(groupMembers([row("u1", "coach", "suspended"), row("u1", "admin")])[0].status).toBe("active");
    expect(groupMembers([row("u1", "coach", "suspended")])[0].status).toBe("suspended");
  });
});

describe("readMemberRoles", () => {
  it("reads repeated checkboxes and rejects family roles", () => {
    const fd = new FormData();
    fd.set("slug", "club");
    fd.set("userId", "11111111-1111-4111-8111-111111111111");
    fd.append("roles", "admin");
    fd.append("roles", "coach");
    expect(readMemberRoles(fd).data?.roles).toEqual(["admin", "coach"]);
    fd.append("roles", "guardian");
    expect(readMemberRoles(fd).success).toBe(false);
  });
});

describe("describeActivity", () => {
  const base: ActivityRow = {
    id: 1,
    occurred_at: "2026-11-03T10:00:00Z",
    actor_name: "Ana Pérez",
    actor_email: "ana@club.es",
    action: "insert",
    table_name: "club_members",
    changed_fields: null,
    subject_name: "Luis Gil",
    subject_email: "luis@club.es",
    role_key: "coach",
    old_value: null,
    new_value: null,
    permission_key: null,
  };

  it("writes plain sentences", () => {
    expect(describeActivity(base)).toEqual({ actor: "Ana Pérez", text: "dio el rol de entrenador a Luis Gil" });
    expect(describeActivity({ ...base, subject_email: "ana@club.es" }).text).toBe("se unió al club como entrenador");
    expect(describeActivity({ ...base, action: "update", changed_fields: ["status"], new_value: "suspended" }).text).toBe(
      "suspendió el acceso de Luis Gil",
    );
    expect(describeActivity({ ...base, table_name: "club_role_permissions", permission_key: "treasury.read.all" }).text).toBe(
      "permitió a Entrenador: «ver recibos y pagos de todos»",
    );
  });
});
