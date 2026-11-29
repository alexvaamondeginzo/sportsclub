import type { NextConfig } from "next";

/**
 * Content Security Policy.
 *
 * Nonce-based CSP is incompatible with Partial Prerendering (Cache
 * Components): the static shell is built before any request, so it cannot
 * carry a nonce (see the Next.js CSP guide). We keep PPR and use a fixed
 * policy that is strict everywhere else:
 *  - scripts, styles, fonts and frames only from this site (inline allowed,
 *    as Next.js needs it without nonces); XSS is prevented at the source:
 *    React escapes all output and the only raw HTML is BrandStyleTag, which
 *    only lets #rrggbb colours through;
 *  - network calls only to this site and our Supabase project, so injected
 *    code could not send data anywhere else;
 *  - images only from this site and our Supabase Storage (club logos);
 *  - no plugins, no <base> rewriting, forms post here (and may continue to
 *    Google sign-in or Stripe), never framed.
 */
function contentSecurityPolicy(): string {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;
  const http = supabase ? `${supabase.protocol}//${supabase.host}` : "";
  const ws = supabase ? `${supabase.protocol === "https:" ? "wss:" : "ws:"}//${supabase.host}` : "";
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${http}`.trim(),
    "font-src 'self'",
    `connect-src 'self' ${http} ${ws}`.trim(),
    "frame-src 'none'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    // Forms post here; without JavaScript a server action may then redirect to
    // sign-in with Google (via our Supabase) or to Stripe's payment/onboarding pages.
    `form-action 'self' ${http} https://accounts.google.com https://checkout.stripe.com https://connect.stripe.com`.replace(/\s+/g, " "),
    "frame-ancestors 'none'",
    // Not against a local Supabase over plain HTTP (tests); production is HTTPS.
    ...(!dev && supabase?.protocol === "https:" ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/** Security headers for every response. */
const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

/**
 * Photos uploaded by clubs (covers, news) live in Supabase Storage; next/image
 * serves them resized for each screen in AVIF/WebP, so a phone downloads a
 * fraction of the original. Only the public bucket path of our own project.
 */
function imageConfig(): NextConfig["images"] {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;
  if (!supabase) return { unoptimized: true };
  const local = ["localhost", "127.0.0.1"].includes(supabase.hostname);
  return {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      {
        protocol: supabase.protocol.replace(":", "") as "http" | "https",
        hostname: supabase.hostname,
        port: supabase.port,
        pathname: "/storage/v1/object/public/**",
      },
    ],
    // Only for a local Supabase (tests); never true against a real project.
    dangerouslyAllowLocalIP: local,
  };
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  images: imageConfig(),
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
