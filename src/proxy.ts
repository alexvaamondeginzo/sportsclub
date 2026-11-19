import { NextResponse, type NextRequest } from "next/server";
import { refreshSession } from "@/core/db/proxy-session";
import { legacyClubPath } from "@/core/tenant/paths";

export async function proxy(request: NextRequest) {
  // The club app used to live at /c/<slug>/…: send old links and bookmarks to its place in the club's website.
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
    "/((?!_next/static|_next/image|api/health|api/cron|status|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2)$).*)",
  ],
};
