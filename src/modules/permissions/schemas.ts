import { z } from "zod";
import { ADMIN_ONLY_PERMISSIONS, CUSTOMIZABLE_ROLES } from "./catalog";
import { PERMISSIONS } from "@/core/auth/roles";

const assignable = PERMISSIONS.filter((p) => !(ADMIN_ONLY_PERMISSIONS as readonly string[]).includes(p)) as [
  (typeof PERMISSIONS)[number],
  ...(typeof PERMISSIONS)[number][],
];

export const togglePermissionSchema = z.object({
  slug: z.string(),
  role: z.enum(CUSTOMIZABLE_ROLES),
  permission: z.enum(assignable),
  enabled: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export const resetRoleSchema = z.object({
  slug: z.string(),
  role: z.enum(CUSTOMIZABLE_ROLES),
});
