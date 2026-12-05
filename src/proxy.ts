import { NextResponse, type NextRequest } from "next/server";
import { refreshSession } from "@/core/db/proxy-session";
import { legacyClubPath } from "@/core/tenant/paths";

export async function proxy(request: NextRequest) {
  // Old addresses (/c/<slug>/… and the removed public club pages): send them to their place in the club's app.
  const moved = legacyClubPath(request.nextUrl.pathname);
  if (moved) {
    const url = request.nextUrl.clone();
    url.pathname = moved;
    return NextResponse.redirect(url, 308);
  }
  return refreshSession(request);
}

export const config = {
  matcher: [
    // Everything except static files, images, the health check and cron jobs.
    "/((?!_next/static|_next/image|api/health|api/cron|status|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2|mp4)$).*)",
  ],
};
