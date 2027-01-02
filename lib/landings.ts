import { asSender, carry, LANDING_NAME, senderIn } from "./with";

/**
 * OUR LANDING PAGES (decision 0070): each has an angle of its own, so a link can go to one group of students and the board says
 * which page brought starts and new accounts. This list is their one owner. What goes by it: the middleware
 * (lib/home-switch.ts), the pages a view can be kept under (lib/our-pages.ts), the edge's copies (lib/edge-copies.ts), and the
 * board's names and sums (lib/board/).
 *
 * To add one: a line here, and its page in app/(front)/new/go/<name>. To take one out of the split, `split: false`.
 *
 *   name    what a count says ("cv"). In an address it is "go-cv" (landingSender), which no affiliate can have
 *   called  what the board calls it
 *   split   whether /go sends people to it. Four do: with fewer pages in it a split reaches an answer sooner
 *
 * It reads no request, so a browser, the middleware and the tests run it as it ships.
 */
export const LANDINGS = [
  { name: "roadmap", path: "/go/roadmap", called: "Landing: roadmap", split: true },
  { name: "cv", path: "/go/cv", called: "Landing: CV", split: false },
  { name: "video", path: "/go/video", called: "Landing: video", split: true },
  { name: "final", path: "/go/final", called: "Landing: final_FINAL", split: true },
  { name: "zoom", path: "/go/zoom", called: "Landing: zoom", split: false },
  { name: "gallery", path: "/go/gallery", called: "Landing: gallery", split: false },
  // Only while the free trial is on (lib/trial-switch.ts). Otherwise it sends people to the ads page (adsPageFor).
  { name: "trial", path: "/go/trial", called: "Landing: free trial", split: false },
  // The ads page as it was, to hold the others against.
  { name: "start", path: "/start", called: "The ads page", split: true },
] as const;
export type Landing = (typeof LANDINGS)[number];
export type GoPage = Extract<Landing, { path: `/go/${string}` }>;

/** Those that are pages of their own, at /go/<name>. */
export const GO_PAGES = LANDINGS.filter((l): l is GoPage => l.path.startsWith("/go/"));
/** The address that sends each visitor to one page of the split. */
export const SPLIT = "/go";

/** The page a visitor to /go gets, for a number from 0 up to 1: each of the split's has the same chance. */
export function pickLanding(at: number, of: readonly Landing[] = LANDINGS.filter((l) => l.split)): Landing {
  return of[Math.min(of.length - 1, Math.max(0, Math.floor(at * of.length)))]!;
}

/**
 * Where /go sends somebody, with the words of its address kept. A page under /go puts its own name on its links. The ads page
 * doesn't, so a visitor the split sent there has it in the address.
 */
export function splitTo(at: number, search: string): string {
  const to = pickLanding(at);
  return to.path.startsWith(`${SPLIT}/`) ? to.path + search : carry(to.path + search, LANDING_NAME + to.name);
}

/** The name a landing page's links carry: the affiliate's who sent this visitor, if one did, else the page's own. */
export function landingSender(name: GoPage["name"], said: unknown): string {
  const sender = asSender(said);
  return sender && !sender.startsWith(LANDING_NAME) ? sender : LANDING_NAME + name;
}

/** The ads page, for somebody whose landing page isn't here now: the words of the address are kept, and the name its links would have carried. */
export function adsPageFor(name: GoPage["name"], asked: Record<string, string | string[] | undefined>): string {
  const words = new URLSearchParams(Object.entries(asked).flatMap(([k, v]) => (k === "with" ? [] : [v ?? []].flat().map((one) => [k, one]))));
  words.set("with", landingSender(name, asked.with));
  return `/start?${words}`;
}

/** The landing page an address names, or null for an affiliate's name, a name that isn't on the list, and none. */
export function landingIn(address: string): Landing["name"] | null {
  const said = senderIn(address);
  return LANDINGS.find((l) => LANDING_NAME + l.name === said)?.name ?? null;
}
