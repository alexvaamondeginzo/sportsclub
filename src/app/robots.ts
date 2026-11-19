import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { publicEnv } from "@/core/env";

/** Only the clubs' public websites are for search engines; the app is private. */
// Read at request time: the site URL comes from the deployment's environment.
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const base = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  return {
    rules: [{ userAgent: "*", allow: ["/club/", "/legal/"], disallow: ["/c/", "/club/*/mi-zona", "/club/*/entrenamientos", "/club/*/avisos", "/club/*/reservas", "/club/*/torneos", "/club/*/pagos", "/club/*/gestion", "/platform", "/account", "/api/", "/invite/", "/auth/"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
