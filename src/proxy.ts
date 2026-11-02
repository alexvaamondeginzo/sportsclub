import type { NextRequest } from "next/server";
import { refreshSession } from "@/core/db/proxy-session";

export async function proxy(request: NextRequest) {
  return refreshSession(request);
}

export const config = {
  matcher: [
    // Everything except static files, images and the health check.
    "/((?!_next/static|_next/image|api/health|status|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2)$).*)",
  ],
};
