import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { publicEnv } from "@/core/env";

/** Only MAGMA's own public pages: clubs have no public website (their app is private). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  return [{ url: base }, { url: `${base}/alta` }, { url: `${base}/web-a-medida` }, { url: `${base}/legal/privacidad` }, { url: `${base}/legal/terminos` }];
}
