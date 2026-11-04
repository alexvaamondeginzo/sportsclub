import "server-only";
import { hashInvitationToken, isInvitationToken } from "@/core/auth/invitations";
import { isRole, type Role } from "@/core/auth/roles";
import { createAdminClient } from "@/core/db/admin";

export type InvitationPreview =
  | { state: "invalid" }
  | { state: "error" }
  | { state: "expired" | "used" | "revoked"; clubName: string; clubId: string }
  | { state: "valid"; clubName: string; clubId: string; role: Role; email: string; expiresAt: string };

/**
 * What the invitation page may show BEFORE the visitor signs in: the
 * club's display name, the role and the invited email (masked by the
 * caller). Uses the secret-key client because there is no session yet;
 * it reads exactly one invitation, found by the hash of the token in
 * the URL, and returns no other data. (Reviewed use of createAdminClient.)
 */
export async function getInvitationPreview(token: string): Promise<InvitationPreview> {
  if (!isInvitationToken(token)) return { state: "invalid" };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("invitations")
    .select("email, role, expires_at, accepted_at, revoked_at, club_id")
    .eq("token_hash", hashInvitationToken(token))
    .maybeSingle();
  if (error) {
    // Server misconfiguration (e.g. wrong secret key), not a bad link.
    // The token is never logged.
    console.error("invitation lookup failed", { code: error.code, message: error.message });
    return { state: "error" };
  }
  if (!data) return { state: "invalid" };

  const { data: branding } = await admin
    .from("club_branding")
    .select("display_name")
    .eq("club_id", data.club_id)
    .maybeSingle();
  const clubName = branding?.display_name ?? "el club";

  if (data.revoked_at) return { state: "revoked", clubName, clubId: data.club_id };
  if (data.accepted_at) return { state: "used", clubName, clubId: data.club_id };
  if (new Date(data.expires_at).getTime() <= Date.now()) return { state: "expired", clubName, clubId: data.club_id };
  if (!isRole(data.role)) return { state: "invalid" };

  return { state: "valid", clubName, clubId: data.club_id, role: data.role, email: data.email, expiresAt: data.expires_at };
}
