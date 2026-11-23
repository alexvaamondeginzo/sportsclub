import "server-only";
import { createAdminClient } from "@/core/db/admin";
import { readRsvpLink, type RsvpLink } from "@/core/security/signed-link";

export type RsvpLinkView =
  | { state: "invalid" }
  | { state: "error" }
  | {
      state: "ok";
      link: RsvpLink;
      clubName: string;
      slug: string;
      timezone: string;
      groupName: string;
      startsAt: string;
      playerName: string;
      response: "yes" | "no" | null;
      isOpen: boolean;
    };

/**
 * What a "¿Vienes?" link points at. The signature proves the club sent it
 * to that person for that player and session; the database then checks
 * that the person still answers for the player (rsvp_link_info).
 */
export async function getRsvpLinkView(token: unknown): Promise<RsvpLinkView> {
  const link = readRsvpLink(token);
  if (!link) return { state: "invalid" };
  const { data, error } = await createAdminClient().rpc("rsvp_link_info", { p_session: link.s, p_player: link.p, p_user: link.u });
  if (error) return { state: "error" };
  const row = data?.[0];
  if (!row || !row.allowed) return { state: "invalid" };
  return {
    state: "ok",
    link,
    clubName: row.club_name,
    slug: row.slug,
    timezone: row.timezone,
    groupName: row.group_name,
    startsAt: row.starts_at,
    playerName: row.player_name,
    response: row.response ?? null,
    isOpen: row.is_open,
  };
}
