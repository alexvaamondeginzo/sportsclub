/**
 * Cache tags for what a club shows to the public (its brand, website,
 * school groups, news, sponsors, events). The public pages keep these
 * reads in the server cache for a few minutes, so a visitor gets the page
 * at once instead of waiting for the database; every action that changes
 * one of them calls `updateTag(clubTag(clubId))`, so the club sees its own
 * change on the next load. No React or Next imports: shared by server code only.
 */
export const clubTag = (clubId: string) => `club:${clubId}`;
export const clubSlugTag = (slug: string) => `club-slug:${slug}`;

/** How long a public read may be served before it is refreshed in the background. */
export const PUBLIC_CACHE = { stale: 60, revalidate: 300, expire: 3600 } as const;
