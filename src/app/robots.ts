import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { publicEnv } from "@/core/env";

/** Only MAGMA's home and legal pages are for search engines; every club's app is private. */
// Read at request time: the site URL comes from the deployment's environment.
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const base = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  return {
    rules: [{ userAgent: "*", allow: ["/$", "/legal/"], disallow: ["/c/", "/club/", "/clubs", "/platform", "/account", "/api/", "/invite/", "/auth/"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
