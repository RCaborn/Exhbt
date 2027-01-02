import { APEX, APP_HOST, isPersonsPage, MARKETING_HOST } from "./hosts";
import { GO_PAGES, landingIn } from "./landings";
import { inAppBrowser } from "./start/in-app";
import { trialOn } from "./trial-switch";

/**
 * FINISHED COPIES OF OUR PUBLIC PAGES, kept at Cloudflare's edge (decision 0064). worker.mjs stands in front of the site and does
 * what this file says. The whole rule is here, and e2e/edge-copies.spec.ts runs it as it ships.
 *
 * Why: the live site draws a page again for everyone who asks. Each drawing takes 14 to 31 ms of processor time and fills some
 * megabytes of the Worker's memory, which the engine clears only now and then. Past Cloudflare's limit on either, the page doesn't
 * come: "Error 1102" (the decision says which it most likely was). Handing out a copy costs little of the one and nothing of the other.
 *
 * Who gets a copy: a stranger who asks for a public page. No cookie of ours, and nothing in the address that the page would have
 * to read. Everything else goes to the site as if this file weren't there.
 */

/** A copy older than a minute is still handed out, at once, and a new one is drawn meanwhile. */
export const FRESH_MS = 60_000;
/** A Worker starts one such drawing a second at most, so a crowd, or a robot that walks through every page, doesn't start fifty. */
export const DRAW_EVERY_MS = 1_000;
/** After a day nobody asked, the copy is gone and the page is drawn. */
const KEPT_S = 86_400;
/**
 * After ten minutes, where a page says something that can change without a deploy: Supabase tells the pages on app whether Google
 * logs people in, the database tells a page from somebody's link who sent it, and the affiliates' kit says what to post this month.
 */
const TOLD_S = 600;
/** Everybody who asks for a page that has no copy yet, while it is being drawn for the first of them, looks for that one this often before being drawn for. In all it is under three seconds. */
const LOOKS = 10, LOOK_AFTER_MS = 50;
/** One that began longer ago than this was most likely cut off, and nobody waits for it. */
const CUT_OFF_MS = 5_000;
/** The shelf has this long to say what it holds. Then the visitor is drawn for, so a shelf that hangs holds nobody up. */
const SHELF_MS = 500;
/** What a page carries when it couldn't find something out as it was drawn (components/site/NoCopy.tsx). The next visitor's may have it. */
export const NO_COPY = "data-no-copy";

const PAGES: Record<string, RegExp> = {
  [MARKETING_HOST]: /^\/(?:|start|pricing|universities|what-is-an-exhbt|how-to-read-an-exhbt|demo|(?:demo|legal)\/[a-z0-9-]+|affiliates(?:\/(?:kit|terms))?|robots\.txt|sitemap\.xml|og\/[a-z0-9-]+\.png)$/,
  [APP_HOST]: /^\/(?:login|login\/new|build)$/,
};
/** Whether a public address has a copy, for the two hosts the site itself answers at. A person's own address never has one: what they take down has to be gone at once. */
export const hasCopy = (host: string, path: string): boolean => !!PAGES[host]?.test(path) || (host === MARKETING_HOST && GO_PAGES.some((l) => l.path === path));

/** What may stand behind the "?" on www and has a copy of its own: the look an example is drawn in, and the name in somebody's link. (On app a name is counted as the start is drawn.) */
const ASKED: Record<string, RegExp> = { look: /^[a-z0-9]{1,20}$/, with: /^[a-z0-9-]{1,30}$/ };
/** What other sites hang on a link to follow it. No page reads these on the server, so they get the page's own copy. */
const FOLLOWED = /^(?:utm_[a-z_]{1,20}|fbclid|gclid|gbraid|wbraid|gad_[a-z]{1,20}|msclkid|ttclid|twclid|li_fat_id|igsh|igshid|mc_cid|mc_eid|srsltid)$/;

/** Cloudflare's own cookies, which no page reads. Any other means somebody we may know something about. */
const NOT_OURS = /^(?:__cf_bm|cf_clearance|_cfuvid|__cflb)$/;
const aStranger = (cookies: string | null) => (cookies ?? "").split(";").every((c) => !c.trim() || NOT_OURS.test(c.split("=")[0]!.trim()));

/**
 * Search engines, and what makes the preview of a link in a chat. Next puts a page's title and picture at its top for them and
 * further down for a browser, so they have copies of their own. e2e/edge-copies.spec.ts holds this against Next's own list.
 */
export const ROBOT =
  /bot|crawl|spider|slurp|preview|lighthouse|google|facebookexternalhit|facebookcatalog|whatsapp|tumblr|vkshare|yandex|sogou|yeti|ia_archiver|embedly|outbrain|w3c_validator/i;

/** The ads page is one of two: another for somebody from a person's page (adsPageAt, lib/home-switch.ts). That one is drawn as if they came from here, an address that is nobody's. */
const A_PERSONS_PAGE = `https://somebody.${APEX}/`;

/** Next's own headers for a part of a page, which it asks for when a link on our site is pressed. */
const PARTS = ["rsc", "next-router-prefetch", "next-router-segment-prefetch", "next-router-state-tree", "next-url"];

export type Copy = {
  /** Where the copy stands: an address for each release, page and part. */
  at: string;
  /** What it is drawn from. Nothing of the visitor's is in it, so nobody can put anything into what the next one gets. */
  ask: Request;
  /** How long it may stand there, in seconds. */
  keptFor: number;
};

/** The copy a request may have, or null where it goes to the site. `release` tells one deploy from the next: an old page names files that have gone. */
export async function copyOf(request: Request, release: string | undefined): Promise<Copy | null> {
  const url = new URL(request.url), h = request.headers, browser = h.get("user-agent");
  if (!release || request.method !== "GET" || !hasCopy(url.host, url.pathname)) return null;
  if (!aStranger(h.get("cookie")) || ["authorization", "range", "x-prerender-revalidate"].some((name) => h.has(name))) return null;
  if (!browser) return null;
  // The start opens another way inside Instagram, TikTok and the like (app/(start)/build/page.tsx).
  if (url.pathname === "/build" && inAppBrowser(browser)) return null;

  const part = h.has("rsc"), robot = !part && ROBOT.test(browser), asked = new URLSearchParams();
  for (const [name, value] of url.searchParams) {
    const known = Object.hasOwn(ASKED, name) ? url.host === MARKETING_HOST && ASKED[name]!.test(value) : part && name === "_rsc";
    if (known && !asked.has(name)) asked.append(name, value);
    // The start draws the same page whichever landing page somebody came by: its script reads the name (decision 0070).
    else if (url.pathname === "/build" && !part && name === "with" && landingIn(`?with=${value}`)) continue;
    // A part's address says where the visitor stands, so what else is in it matters.
    else if (known || part || !FOLLOWED.test(name)) return null;
  }
  asked.sort();
  const words = asked.size ? `?${asked}` : "";

  // Next knows a robot by its name.
  const headers = new Headers({ host: url.host, "x-forwarded-proto": "https", "user-agent": robot ? "exhbt-copy (like Twitterbot)" : "exhbt-copy", accept: part ? "*/*" : "text/html" });
  for (const name of PARTS) if (part && h.has(name)) headers.set(name, h.get(name)!);
  const persons = url.pathname === "/start" && isPersonsPage(h.get("referer"));
  if (persons) headers.set("referer", A_PERSONS_PAGE);
  const kind = part ? await short(PARTS.map((name) => h.get(name) ?? "").join("\n")) : robot ? "robot" : "page";
  return {
    at: `https://${url.host}/.copies/${release}/${kind}${persons ? "-from-a-person" : ""}${url.pathname}${words}`,
    ask: new Request(`https://${url.host}${url.pathname}${words}`, { headers }),
    keptFor: url.host === APP_HOST || asked.has("with") || url.pathname === "/affiliates/kit" ? TOLD_S : KEPT_S,
  };
}

async function short(words: string): Promise<string> {
  const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(words)));
  return Array.from(sum, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Whether an answer may be kept for the next visitor. It has to be the whole page, with nothing set in the browser, no part that failed while it was drawn, and nothing it had to leave out. */
export function keepable(status: number, headers: Headers, words: string): boolean {
  if (status !== 200 || headers.has("set-cookie") || words.includes(NO_COPY)) return false;
  const type = headers.get("content-type") ?? "";
  if (type.includes("text/html")) return /<\/html>\s*$/.test(words) && !/data-dgst=|id="__next_error__"|:E\{\\?"digest/.test(words);
  if (type.includes("text/x-component")) return words.length > 0 && !/(?:^|\n)[0-9a-f]+:E\{/.test(words);
  return /^(?:image\/png|text\/plain|application\/xml)/.test(type) && words.length > 0;
}

/** Addresses that only a robot looking for a way in asks for, a few hundred in a row. Our "not found" page is a page to draw like any other, so they get two words. */
export const nobodysPage = (path: string): boolean => /\.(?:php\d?|aspx?|jsp|cgi|env|ini|bak|sql|ya?ml|log|zip|rar|7z|tar|t?gz)$|\/\.(?!well-known\/)|^\/(?:wp-(?:admin|content|includes|json)|cgi-bin)(?:\/|$)/i.test(path);

type Site = { fetch(request: Request, env: unknown, ctx: { waitUntil(work: Promise<unknown>): void }): Promise<Response> };
type Shelf = { match(at: string): Promise<Response | undefined>; put(at: string, copy: Response): Promise<void>; delete(at: string): Promise<boolean> };
type Settings = { CF_VERSION_METADATA?: { id?: string }; EXHBT_COPIES?: string; EXHBT_TRIAL?: string };

/**
 * The free trial's landing page while the trial is off (decision 0070). It sends people on, with the words of their address, which a
 * copy is drawn without. So everybody goes to the site, and a copy from when it was on is handed to nobody.
 */
const sentOn = (request: Request, env: Settings): boolean => new URL(request.url).pathname === "/go/trial" && !trialOn(env.EXHBT_TRIAL ?? "");

/** When the copy was drawn, and the page's own headers that the shelf would act on. A visitor gets the page's own back. */
const MADE = "x-copy-made";
const ASIDE = [
  ["cache-control", "x-copy-cache-control"],
  ["vary", "x-copy-vary"],
] as const;
/** On what was handed out from the shelf: how old it is, in seconds. scripts/check-pages.mjs looks for it. */
export const COPY_HEADER = "x-exhbt-copy";

const pause = (ms: number) => new Promise<undefined>((done) => setTimeout(done, ms, undefined));

/** The front door. `shelf` is Cloudflare's cache on the live site. With EXHBT_COPIES set to off in the Worker's dashboard everything goes to the site. */
export function door(site: Site, shelf: () => Shelf, now: () => number = Date.now) {
  let lastDrawn = -Infinity;
  /** What is being drawn now for an address that had no copy, and since when. */
  const drawing = new Map<string, { since: number }>();

  /** What the shelf holds. One that fails or hangs holds nothing. */
  const look = (at: string) => Promise.race([shelf().match(at), pause(SHELF_MS)]).catch(() => undefined);

  async function keep({ at, keptFor }: Copy, drawn: Response) {
    const body = await drawn.arrayBuffer();
    if (keepable(drawn.status, drawn.headers, new TextDecoder().decode(body))) {
      const headers = new Headers(drawn.headers);
      for (const [name, aside] of ASIDE) {
        const own = headers.get(name);
        headers.delete(name);
        if (own !== null) headers.set(aside, own);
      }
      headers.set("cache-control", `public, max-age=${keptFor}`);
      headers.set(MADE, String(now()));
      await shelf().put(at, new Response(body, { headers }));
      // The page has gone, or leads somewhere else now.
    } else if (drawn.status < 500 && drawn.status !== 200) await shelf().delete(at);
    // Drawing it failed, in part or whole. The last good copy, if there is one, is better than none.
    else throw new Error(`the answer (${drawn.status}) isn't one to keep`);
  }
  /** Strangers may go on getting the last good copy, so the log has to say that there is no new one. */
  const tell = (at: string) => (e: unknown) => console.error(`[copies] none kept of ${new URL(at).pathname}: ${(e as Error)?.message ?? e}`);

  function handOut(copy: Response, age: number): Response {
    const headers = new Headers(copy.headers);
    for (const [name, aside] of ASIDE) {
      const own = headers.get(aside);
      headers.delete(aside);
      if (own === null) headers.delete(name);
      else headers.set(name, own);
    }
    for (const name of [MADE, "age"]) headers.delete(name);
    headers.set(COPY_HEADER, String(Math.max(0, Math.round(age / 1000))));
    return new Response(copy.body, { headers });
  }

  return async function answer(request: Request, env: Settings, ctx: { waitUntil(work: Promise<unknown>): void }): Promise<Response> {
    if (nobodysPage(new URL(request.url).pathname)) return new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } });
    const copy = env.EXHBT_COPIES === "off" || sentOn(request, env) ? null : await copyOf(request, env.CF_VERSION_METADATA?.id);
    if (!copy) return site.fetch(request, env, ctx);

    let kept = await look(copy.at);
    // A crowd at a page with no copy, as just after a deploy. At Cloudflare nobody can wait on what another visitor's request
    // started, so each looks at the shelf until the first one's page is there, or nobody is drawing it any more.
    const theirs = kept ? undefined : drawing.get(copy.at);
    for (let n = 1; theirs && !kept && n <= LOOKS && drawing.get(copy.at) === theirs && now() - theirs.since < CUT_OFF_MS; n++) {
      await pause(n * LOOK_AFTER_MS);
      kept = await look(copy.at);
    }
    if (kept) {
      const time = now(), age = time - Number(kept.headers.get(MADE));
      if (!(age <= FRESH_MS) && time - lastDrawn >= DRAW_EVERY_MS) {
        lastDrawn = time;
        ctx.waitUntil(site.fetch(copy.ask, env, ctx).then((drawn) => keep(copy, drawn)).catch(tell(copy.at)));
      }
      return handOut(kept, age);
    }
    const mine = { since: now() }, drawn = site.fetch(copy.ask, env, ctx);
    drawing.set(copy.at, mine);
    // Kept even when the visitor who asked has gone by then, for the others who wait for it.
    ctx.waitUntil(
      drawn
        .then((page) => keep(copy, page.clone()))
        .catch(tell(copy.at))
        .then(() => void (drawing.get(copy.at) === mine && drawing.delete(copy.at))),
    );
    return await drawn;
  };
}
