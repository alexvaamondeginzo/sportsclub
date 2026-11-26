import "server-only";
import { createHash } from "node:crypto";
import { publicEnv } from "@/core/env";

const TOKEN = /^[0-9a-f]{64}$/;

export function isInvitationToken(token: unknown): token is string {
  return typeof token === "string" && TOKEN.test(token);
}

/** Same hash the database stores (sha256, hex). The token itself is never stored. */
export function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function invitationUrl(token: string): string {
  return new URL(`/invite/${token}`, publicEnv().NEXT_PUBLIC_SITE_URL).toString();
}

/** Invitation to an institution's team or a school's account (fase 2). */
export function institutionInvitationUrl(token: string): string {
  return new URL(`/invite/i/${token}`, publicEnv().NEXT_PUBLIC_SITE_URL).toString();
}
