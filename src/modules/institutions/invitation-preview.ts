import "server-only";
import { hashInvitationToken, isInvitationToken } from "@/core/auth/invitations";
import { createAdminClient } from "@/core/db/admin";

export type InstitutionInvitationPreview =
  | { state: "invalid" | "error" }
  | { state: "expired" | "used" | "revoked"; placeName: string }
  | { state: "valid"; placeName: string; role: "admin" | "staff" | "school"; email: string };

/**
 * What the invitation page may show before signing in: the place's name,
 * the role and the invited email (masked by the caller). Reads exactly one
 * invitation by the hash of the token in the URL. (Reviewed use of
 * createAdminClient, like the club invitations.)
 */
export async function getInstitutionInvitationPreview(token: string): Promise<InstitutionInvitationPreview> {
  if (!isInvitationToken(token)) return { state: "invalid" };
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("institution_invitations")
    .select("email, role, expires_at, accepted_at, revoked_at, institutions(name, status), schools(name)")
    .eq("token_hash", hashInvitationToken(token))
    .maybeSingle();
  if (error) {
    console.error("institution invitation lookup failed", { code: error.code });
    return { state: "error" };
  }
  if (!data) return { state: "invalid" };
  const inst = data.institutions as { name: string; status: string } | null;
  const school = data.schools as { name: string } | null;
  if (!inst || inst.status !== "active") return { state: "invalid" };
  const placeName = school ? `${school.name} (${inst.name})` : inst.name;
  if (data.revoked_at) return { state: "revoked", placeName };
  if (data.accepted_at) return { state: "used", placeName };
  if (new Date(data.expires_at).getTime() <= Date.now()) return { state: "expired", placeName };
  const role = data.role === "admin" || data.role === "staff" || data.role === "school" ? data.role : null;
  if (!role) return { state: "invalid" };
  return { state: "valid", placeName, role, email: data.email };
}
