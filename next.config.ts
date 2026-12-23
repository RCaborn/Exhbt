import { join } from "node:path";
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

/**
 * The end-to-end tests' own build (E2E_BUILT=1 in playwright.config.ts): `next build`, made as the live site is, but for two things.
 * The app's own files read NODE_ENV as "test", so the /dev routes, the stand-in store and the stand-in AI answer as they do in
 * development. And names are kept: the browser's files are named after what is in them, so a test can hold one back (holdBack,
 * e2e/helpers.ts), and `--no-mangling` keeps the components' own names, which e2e/portfolio-smooth.spec.ts counts by.
 *
 * It must never go live: its /auth/dev signs in as anybody. So it is written to .next-e2e, never to .next, which is the folder a
 * deploy uploads, and it refuses to be made with the live site's settings.
 */
const forTests = process.env.EXHBT_TEST_BUILD === "1";
if (forTests && (process.env.NEXT_DIST_DIR !== ".next-e2e" || isPublicLaunch || process.env.NEXT_PUBLIC_SUPABASE_URL))
  throw new Error("EXHBT_TEST_BUILD is for the end-to-end tests alone: no public launch, no Supabase, and only into .next-e2e.");

const testBuild: NextConfig = {
  // CI's check job does both on every push, and the live build does them too.
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  webpack: (config, { isServer }) => {
    const here = process.cwd();
    config.module.rules.unshift({
      test: /\.tsx?$/,
      include: (file: string) => file.startsWith(here) && !file.includes("node_modules"),
      enforce: "pre",
      use: [{ loader: join(here, "scripts/test-build-loader.cjs") }],
    });
    if (!isServer) config.optimization.chunkIds = "named";
    return config;
  },
};

const nextConfig: NextConfig = {
  ...(forTests ? testBuild : {}),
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
