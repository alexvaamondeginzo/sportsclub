import { getPublicClub } from "@/modules/branding/public";

/**
 * Web app manifest per club: "Add to home screen" installs the club's own
 * app (its name and icon), opening straight into the club, full screen.
 */
export async function GET(_req: Request, { params }: RouteContext<"/club/[club]/manifest.webmanifest">) {
  const { club } = await params;
  const brand = await getPublicClub({ slug: club });
  if (!brand) return new Response("No encontrado", { status: 404 });
  const icon = (size: number, maskable = false) => ({
    src: `/club/${brand.slug}/icon?size=${size}${maskable ? "&maskable=1" : ""}`,
    sizes: `${size}x${size}`,
    type: "image/png",
    purpose: maskable ? "maskable" : "any",
  });
  const manifest = {
    id: `/club/${brand.slug}/mi-zona`,
    name: brand.displayName,
    short_name: brand.displayName.length <= 14 ? brand.displayName : brand.displayName.slice(0, 13).trimEnd() + "…",
    description: `La app de ${brand.displayName}: entrenamientos, avisos y pagos.`,
    lang: "es",
    start_url: `/club/${brand.slug}/mi-zona`,
    scope: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [icon(192), icon(512), icon(512, true)],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
