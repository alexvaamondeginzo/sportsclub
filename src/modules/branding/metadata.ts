import type { Metadata } from "next";
import { publicEnv } from "@/core/env";
import type { PublicClub } from "./public";

type BrandForMetadata = Pick<PublicClub, "slug" | "displayName">;

/**
 * Browser tab, installed app and link previews in the club's name:
 * its icon, its manifest and its title instead of ours.
 */
export function clubMetadata(club: BrandForMetadata, opts: { index?: boolean } = {}): Metadata {
  const icon = (size: number) => `/club/${club.slug}/icon?size=${size}`;
  const description = `La app de ${club.displayName}: entrenamientos, avisos y pagos.`;
  return {
    metadataBase: new URL(publicEnv().NEXT_PUBLIC_SITE_URL),
    title: { default: club.displayName, template: `%s · ${club.displayName}` },
    description,
    applicationName: club.displayName,
    manifest: `/club/${club.slug}/manifest.webmanifest`,
    icons: { icon: [{ url: icon(192), type: "image/png", sizes: "192x192" }], apple: [{ url: icon(180), sizes: "180x180" }] },
    appleWebApp: { capable: true, title: club.displayName, statusBarStyle: "black" },
    openGraph: {
      type: "website",
      siteName: club.displayName,
      title: club.displayName,
      description,
      url: `/club/${club.slug}`,
      images: [{ url: icon(512), width: 512, height: 512, alt: club.displayName }],
    },
    twitter: { card: "summary" },
    robots: opts.index ? undefined : { index: false, follow: false },
  };
}
