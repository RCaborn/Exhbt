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

/**
 * What keeps the Worker's program small. Next builds the server's code three times over: for pages, for the actions a button
 * calls, and for the browser's own components, which the server draws once. A file all three need is in the program three times,
 * and the Worker holds the whole text of its program in the 128 MB it has.
 *
 * - The graph engine is by far the largest of those. It is plain TypeScript with nothing of React in it, so one copy serves all
 *   three. "shared" is Next's own name for that: its request storage is built the same way.
 * - The readers of a person's files, and the half of the engine that makes a graph from them, run in a browser alone, after a
 *   press. Next would build them for the server too, so they are left out there. A server file that asked for one would get an
 *   empty module; e2e/graphs-switch.spec.ts holds that none does.
 *
 * Without the two the program of 26 December 2026 came to 12.2 MB zipped, with them to 8.2.
 */
const ENGINE = /[\\/](?:lib|components)[\\/]graphs[\\/](?!form-code\.ts$).+\.ts$/;
const BROWSER_ONLY = ["unpdf", "mammoth", "jszip"];
const BROWSER_ONLY_FILES = ["lib/graph-maker/steps.ts", "lib/graph-maker/redraw.ts", "components/exhbt-editor/figures/graph/from-files.ts"];
type Webpack = NonNullable<NextConfig["webpack"]>;
type Rule = { oneOf?: Rule[]; issuerLayer?: unknown; use?: unknown; exclude?: unknown };
function lighter(config: Parameters<Webpack>[0]) {
  // Next picks a file's loader by who asks for it, and the same file through another loader is a second copy. Every rule that
  // asks who it is for passes the engine by, so all of it goes through the one that doesn't.
  const pass = (rules: Rule[]) => {
    for (const r of rules) {
      if (r?.oneOf) pass(r.oneOf);
      if (r?.issuerLayer && r.use) r.exclude = [r.exclude ?? [], ENGINE].flat();
    }
  };
  pass(config.module.rules);
  config.module.rules.push({ test: ENGINE, layer: "shared" });
  config.plugins.push({ apply: onlyOnce });
  for (const name of BROWSER_ONLY) config.resolve.alias[name] = false;
  for (const file of BROWSER_ONLY_FILES) config.resolve.alias[join(process.cwd(), file)] = false;
}
/** Two copies are worse than heavy: the engine's code for a kind of graph is loaded into one of them and asked for in the other. So the build stops. */
function onlyOnce(compiler: { hooks: { compilation: { tap(name: string, fn: (c: Compiled) => void): void } } }) {
  compiler.hooks.compilation.tap("OneEngine", (c) =>
    c.hooks.finishModules.tap("OneEngine", (modules) => {
      const seen = new Set<string>();
      for (const { resource } of modules)
        if (resource && ENGINE.test(resource)) {
          if (seen.has(resource)) c.errors.push(new Error(`${resource} is in the server's build twice. See "lighter" in next.config.ts.`));
          seen.add(resource);
        }
    }),
  );
}
type Compiled = { errors: Error[]; hooks: { finishModules: { tap(name: string, fn: (modules: Iterable<{ resource?: string }>) => void): void } } };

const nextConfig: NextConfig = {
  ...(forTests ? testBuild : {}),
  webpack: (config, options) => {
    if (options.isServer && options.nextRuntime === "nodejs") lighter(config);
    return forTests ? testBuild.webpack!(config, options) : config;
  },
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
