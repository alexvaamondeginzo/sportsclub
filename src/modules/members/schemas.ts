import { z } from "zod";
import { STAFF_ROLES } from "@/core/auth/roles";
import { emailSchema } from "@/modules/auth/schemas";

/**
 * Phase 4 invites staff only. Guardians and adult players are invited
 * from the player record (players module, phase 6), because their
 * invitation must name the players they are linked to.
 */
export const inviteMemberSchema = z.object({
  slug: z.string(),
  email: emailSchema,
  role: z.enum(STAFF_ROLES, { error: "Elige un rol." }),
});

export const revokeInvitationSchema = z.object({
  slug: z.string(),
  invitationId: z.uuid(),
});
