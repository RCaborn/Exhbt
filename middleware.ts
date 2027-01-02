import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { graphsOn } from "@/lib/graphs-switch";
import { APEX, appRootRedirectUrl, canonicalRedirectUrl, isPersonsPage, parseHost, toolHostEnabled, toolRedirectUrl } from "@/lib/hosts";
import { adsPageAt, HOME_COOKIE, homeSwitchFor, isNewPath, newPageAt } from "@/lib/home-switch";
import { SPLIT, splitTo } from "@/lib/landings";
import { PLANETS_COOKIE, PLANETS_PAGE, planetsOn } from "@/lib/planets-switch";
import { PORTFOLIO_KIND_COOKIE, portfolioForEveryone } from "@/lib/portfolio-kind";
import { isPhase2Enabled as phase2 } from "@/lib/site";
import { START_COOKIE, startSwitchFor } from "@/lib/start-switch";
import { passCookie, passGood, startPassGood, TRY_HOME_COOKIE, TRY_PLANETS_COOKIE, TRY_START_COOKIE } from "@/lib/try-first";

/**
 * 0. The apex redirects to www (308, path and query kept).
 * 1. Hosts (docs/decisions/0001): alex.exhbt.co.uk is rewritten to the portfolio route group
 *    (/p/alex/...), with no sign-in cookies on that host. Reserved or malformed names 404.
 *    www and the apex send /login, /roadmap and /auth to app.exhbt.co.uk (docs/phase-2.md).
 * 2. The new Home and public pages (decision 0051) are rewritten to at today's addresses while their switch is on, or in
 *    a browser that holds a pass (lib/home-switch.ts). Their own addresses, under /new, 404. Home has a second page that
 *    opens on 12,000 planets, with a switch and a pass of its own (lib/planets-switch.ts, decision 0060).
 *    /go sends each visitor to one of the landing pages by chance, and keeps nothing (lib/landings.ts, decision 0070).
 * 3. Keeps the Supabase session cookie fresh on the routes that read it. A no-op when
 *    Supabase is not configured (local dev).
 */

/** Routes that read the session. Marketing pages don't. */
const SESSION_PATHS = [
  "/admin",
  "/api/admin",
  "/roadmap",
  "/account",
  "/api/account",
  "/api/roadmap",
  "/auth",
  "/login",
  "/exhbts",
  "/api/exhbts",
  "/api/files",
  "/api/username",
  "/job-links",
  "/team",
  "/portfolio",
  "/api/portfolio",
  "/affiliates",
];
/** The start's, while its switch isn't off (lib/start-switch.ts). */
const START_SESSION_PATHS = ["/build", "/api/build"];

const notFound = () => new NextResponse("Not found", { status: 404, headers: { "Content-Type": "text/plain" } });

export async function middleware(req: NextRequest) {
  const rawHost = req.headers.get("host");
  // The apex goes to www first, so there is one host (and one host-only session cookie).
  // 308 keeps the method and body, which POSTs to /api/pv need. Register the Stripe webhook
  // on www.exhbt.co.uk: a redirect on the apex would be followed by Stripe only rarely.
  const canonical = canonicalRedirectUrl(rawHost, req.nextUrl.pathname, req.nextUrl.search);
  if (canonical) return NextResponse.redirect(canonical, 308);
  const host = parseHost(rawHost);
  const { pathname } = req.nextUrl;

  if (host.kind === "unknown") return notFound();
  if (host.kind === "portfolio") {
    if (!phase2()) return notFound();
    // Only portfolio pages live on a person's host: no app, no API, no sign-in.
    if (pathname.startsWith("/api/") || pathname.startsWith("/p/")) return notFound();
    const url = req.nextUrl.clone();
    url.pathname = `/p/${host.username}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url);
  }
  // On our real domains, portfolios are only reachable on their own host, never as /p/<name>.
  if (pathname.startsWith("/p/") && (rawHost ?? "").replace(/:\d+$/, "").endsWith(APEX)) return notFound();
  if (pathname.startsWith("/p/") && !phase2()) return notFound();

  // An admin's pass to try the start (decision 0054): their cookie, or the one in the link they emailed themselves, which may open in another browser.
  const linkPass = pathname === "/build" ? req.nextUrl.searchParams.get("pass") : null;
  const passInLink = await startPassGood(linkPass);
  const startFacts = {
    variable: process.env.EXHBT_START,
    production: process.env.NODE_ENV === "production",
    phase2: phase2(),
    devCookie: req.cookies.get(START_COOKIE)?.value,
  };
  const startOpen =
    startSwitchFor({
      ...startFacts,
      pass: passInLink || (await startPassGood(req.cookies.get(TRY_START_COOKIE)?.value)),
    }) !== "off";
  const tool = toolRedirectUrl(rawHost, pathname, req.nextUrl.search, toolHostEnabled(), startOpen);
  if (tool) return NextResponse.redirect(tool, 307);
  if (passInLink && startOpen) {
    const to = req.nextUrl.clone();
    to.searchParams.delete("pass");
    const res = NextResponse.redirect(to, 303);
    res.cookies.set(passCookie(linkPass!));
    return res;
  }
  // The mark in the header links to `/`. On the app host that front door is www.
  const home = appRootRedirectUrl(rawHost, pathname, req.nextUrl.search);
  if (home) return NextResponse.redirect(home, 307);

  // What an address that isn't there answers: Next's own page for one, from an address no file has.
  if (isNewPath(pathname)) return NextResponse.rewrite(new URL("/not-here", req.url));
  const newPage = newPageAt(pathname), split = pathname === SPLIT;
  if (newPage || split) {
    // A pass in the address goes into its own cookie. The planets' is for Home alone (decision 0060).
    const given = req.nextUrl.searchParams.get("pass");
    const part = (await passGood("home", given)) ? "home" : pathname === "/" && (await passGood("planets", given)) ? "planets" : undefined;
    if (part) {
      const to = req.nextUrl.clone();
      to.searchParams.delete("pass");
      const res = NextResponse.redirect(to, 303);
      res.cookies.set(passCookie(given!, undefined, part));
      res.headers.set("Cache-Control", "private, no-store");
      return res;
    }
    const facts = {
      variable: process.env.EXHBT_HOME,
      production: process.env.NODE_ENV === "production",
      phase2: phase2(),
      devCookie: req.cookies.get(HOME_COOKIE)?.value,
    };
    let everyone = homeSwitchFor(facts) === "on", page: string | undefined;
    if (everyone || homeSwitchFor({ ...facts, pass: await passGood("home", req.cookies.get(TRY_HOME_COOKIE)?.value) }) === "on") {
      if (split) {
        const res = NextResponse.redirect(new URL(splitTo(Math.random(), req.nextUrl.search), req.nextUrl), 307);
        res.headers.set("Cache-Control", "private, no-store");
        res.headers.set("X-Robots-Tag", "noindex");
        return res;
      }
      // startWaysIn (lib/start-everyone-server.ts), which reads the request in a way this file can't.
      const portfolio = portfolioForEveryone({ variable: process.env.EXHBT_PORTFOLIO, production: startFacts.production, devCookie: req.cookies.get(PORTFOLIO_KIND_COOKIE)?.value });
      page = newPage && adsPageAt(newPage, startSwitchFor(startFacts) === "on" && portfolio === "page", isPersonsPage(req.headers.get("referer")));
    }
    if (pathname === "/") {
      const planets = { ...facts, variable: process.env.EXHBT_PLANETS, home: everyone, graphs: graphsOn(), devCookie: req.cookies.get(PLANETS_COOKIE)?.value };
      const all = planetsOn(planets);
      if (all || planetsOn({ ...planets, pass: await passGood("planets", req.cookies.get(TRY_PLANETS_COOKIE)?.value) })) [page, everyone] = [PLANETS_PAGE, all];
    }
    if (page) {
      const to = req.nextUrl.clone();
      to.pathname = page;
      const res = NextResponse.rewrite(to);
      // One person's, so nothing between them and us may keep it for the next.
      if (!everyone) res.headers.set("Cache-Control", "private, no-store");
      return res;
    }
  }

  const sessionPaths = startOpen ? [...SESSION_PATHS, ...START_SESSION_PATHS] : SESSION_PATHS;
  if (!sessionPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let res = NextResponse.next({ request: req });
  if (!url || !key) return res;

  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  await sb.auth.getUser();
  return res;
}

export const config = {
  // Every page and route except static files, so hosts can be routed. robots.txt is included: a portfolio
  // host has its own (app/(portfolio)/p/[username]/robots.txt), and the apex redirects to www.
  matcher: ["/((?!_next/|favicon.ico|icon.svg|apple-icon.png|brand/).*)"],
};
