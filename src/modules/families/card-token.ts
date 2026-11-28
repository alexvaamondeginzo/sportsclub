import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/core/env.server";

/**
 * The QR of a player card: «<player id without dashes>.<version>.<signature>».
 * The signature (HMAC-SHA256, first 16 bytes) stops anyone from making a
 * card for another player; the version lets the family cancel old codes by
 * renewing the card. It carries no name or date.
 */
const key = (secret?: string) => createHmac("sha256", secret ?? serverEnv().SUPABASE_SECRET_KEY).update("magma:player-card:v1").digest();
const sign = (body: string, k: Buffer) => createHmac("sha256", k).update(body).digest().subarray(0, 16).toString("base64url");

export function cardToken(playerId: string, version: number, secret?: string): string {
  const body = `${playerId.replace(/-/g, "").toLowerCase()}.${version}`;
  return `${body}.${sign(body, key(secret))}`;
}

export function readCardToken(token: unknown, secret?: string): { playerId: string; version: number } | null {
  if (typeof token !== "string" || token.length > 80) return null;
  const m = /^([0-9a-f]{32})\.([1-9][0-9]{0,5})\.([A-Za-z0-9_-]{22})$/.exec(token);
  if (!m) return null;
  const want = Buffer.from(sign(`${m[1]}.${m[2]}`, key(secret)));
  const got = Buffer.from(m[3]);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const h = m[1];
  return { playerId: `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`, version: Number(m[2]) };
}
