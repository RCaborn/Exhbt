import type { NextConfig } from "next";

const isPublicLaunch = process.env.EXHBT_PUBLIC === "1";

/**
 * Sent with every response (audit L24 and P25): no guessing a file's type, only the origin as the referrer when a link
 * leaves the site, HTTPS for a year on this host (no includeSubDomains, no preload), and no framing by another site.
 * Nothing frames one of the app's own pages from another host: the only frame is the dev email preview, a srcdoc.
 * No Content-Security-Policy yet.
 */
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
];

const nextConfig: NextConfig = {
  // The e2e test server builds into its own folder, so tests can run while `npm run dev` is up.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Fixed at build time so static pages and server code agree (see lib/site.ts).
  env: { EXHBT_PUBLIC: isPublicLaunch ? "1" : "" },
  // No X-Powered-By: Next.js. It tells nobody anything they need.
  poweredByHeader: false,
  async redirects() {
    return [{ source: "/how-to-read-a-pack", destination: "/how-to-read-an-exhbt", permanent: true }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // Private preview: tell search engines not to index anything, including files and APIs.
      ...(isPublicLaunch ? [] : [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }]),
    ];
  },
};

export default nextConfig;
