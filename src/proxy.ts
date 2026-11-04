import type { NextRequest } from "next/server";
import { refreshSession } from "@/core/db/proxy-session";

export async function proxy(request: NextRequest) {
  return refreshSession(request);
}

export const config = {
  matcher: [
    // Everything except static files, images, the health check and cron jobs.
    "/((?!_next/static|_next/image|api/health|api/cron|status|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2)$).*)",
  ],
};
