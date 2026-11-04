import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brandPalette } from "@/core/branding/theme";
import { initials } from "@/lib/text";
import { getPublicClub, logoDataUri } from "@/modules/branding/public";

// The display face, for clubs without a logo (read once per server instance).
const barlow = readFile(join(process.cwd(), "assets/fonts/barlow-condensed-700.woff"));

const SIZES = new Set([180, 192, 512]);

/**
 * The club's app icon: its logo (or initials) on its main colour, square.
 * Used for the browser tab, the home-screen icon of the installed app and
 * link previews. `?size=192|512|180`, `&maskable=1` adds the safe-zone
 * padding Android needs to crop it into a circle.
 */
export async function GET(req: Request, { params }: RouteContext<"/club/[club]/icon">) {
  const { club } = await params;
  const brand = await getPublicClub({ slug: club });
  if (!brand) return new Response("No encontrado", { status: 404 });

  const url = new URL(req.url);
  const requested = Number(url.searchParams.get("size"));
  const size = SIZES.has(requested) ? requested : 192;
  const maskable = url.searchParams.get("maskable") === "1";
  const p = brandPalette({ primary: brand.primaryColor, secondary: brand.secondaryColor });
  const inner = Math.round(size * (maskable ? 0.56 : 0.72));
  // Read the logo ourselves: the image renderer refuses to fetch private or local addresses.
  const logo = await logoDataUri(brand);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: p.fill }}>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" width={inner} height={inner} style={{ objectFit: "contain" }} />
        ) : (
          <span style={{ fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: inner * 0.62, color: p.fillForeground, letterSpacing: -1 }}>
            {initials(brand.displayName)}
          </span>
        )}
      </div>
    ),
    {
      width: size,
      height: size,
      fonts: [{ name: "Barlow Condensed", data: await barlow, weight: 700, style: "normal" }],
      headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
    },
  );
}
