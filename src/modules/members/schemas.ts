import { z } from "zod";
import { STAFF_ROLES } from "@/core/auth/roles";
import { emailSchema } from "@/modules/auth/schemas";

/**
 * Staff are invited from the members screen. Guardians and adult players
 * are invited from the player record (players module, phase 6), because
 * their invitation must name the players they are linked to.
 */
export const inviteMemberSchema = z.object({
  slug: z.string(),
  email: emailSchema,
  role: z.enum(STAFF_ROLES, { error: "Elige un rol." }),
});

export const invitationRefSchema = z.object({
  slug: z.string(),
  invitationId: z.uuid(),
});
/** @deprecated kept for the phase 4 form name */
export const revokeInvitationSchema = invitationRefSchema;

export const memberRefSchema = z.object({
  slug: z.string(),
  userId: z.uuid(),
});

export const memberStatusSchema = memberRefSchema.extend({
  status: z.enum(["active", "suspended"]),
});

/** Roles come from several checkboxes with the same name, so they are read with getAll. */
export const memberRolesSchema = memberRefSchema.extend({
  roles: z.array(z.enum(STAFF_ROLES)),
});

export function readMemberRoles(formData: FormData) {
  return memberRolesSchema.safeParse({
    slug: formData.get("slug"),
    userId: formData.get("userId"),
    roles: formData.getAll("roles"),
  });
}
