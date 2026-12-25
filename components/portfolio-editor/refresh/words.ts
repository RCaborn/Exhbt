import { dayInWords, type Reach } from "@/lib/updates";

/*
 * Every word "Refresh your page" draws (decision 0055), in one place. Plain British English: an exhbt is the whole page,
 * and a project is one piece of work on it.
 *
 * What is true of one person and not of another is passed in, never assumed: how many looks their plan has (`looksFor`),
 * who can see their page (`reachOf`, both in lib/updates.ts), and how their window's bar draws Look (bar/EditorBar.tsx).
 */

/** Look as the bar draws it: by its name, as a palette with no name, or behind the three dots. */
export type LookIs = "named" | "palette" | "dots";
const WHERE: Record<LookIs, string> = { named: "under Look", palette: "behind the palette button", dots: "behind the three dots" };

const JOBS_TOO = " Your job pages change too.";
const JOBS_ONLY = "Your page isn’t online, but your job pages will change.";

export const R = {
  /* ---------- The offer, under the bar ---------- */
  /** Its name for a screen reader. */
  offerName: "Something new",
  /** What there is, then what they can do about it: two sentences, drawn apart. */
  offer: (looks: number): readonly [string, string] => (looks === 1 ? ["A new look is in.", "See it on your page."] : ["New looks are in.", "Try one on your page."]),
  show: "Show me",
  later: "Not now",
  saidLater: (looks: number, look: LookIs) => (looks === 1 ? `The new look is ${WHERE[look]} when you want it.` : `The new looks are ${WHERE[look]} when you want them.`),

  /* ---------- Trying a look on ---------- */
  /** The view's name, its page's and its looks', for a screen reader. */
  trying: "Try a new look on your page",
  tryingSays: "Your page stays as it is until you press Use.",
  bothWays: "Your page, both ways",
  newLooks: "New looks",
  onlyYou: ({ live, jobs }: Reach) => (live || jobs ? "Only you can see this yet" : "Only you see it until you go online."),
  /** The cross, which does what "Keep mine" does. */
  close: "Close and keep mine",
  /** Their page as it is, beside the name of the look they are trying. */
  now: "Now",
  /** The line's name, and where it stands: `now` is how much of the window shows their page as it is, 0 to 100. */
  line: (look: string) => `Compare your page now with ${look}`,
  lineAt: (now: number, look: string) => (now === 100 ? "All now" : now === 0 ? `All ${look}` : `${now}% now, ${100 - now}% ${look}`),
  notLoaded: "The new looks didn’t load. Check your connection and try again.",
  keep: "Keep mine",
  putOn: (look: string) => `Use ${look}`,
  /** Said over the two buttons, before they press. Empty when nobody else can see the page. */
  whoSees: ({ live, jobs }: Reach) => (live ? `Anyone with your link will see it.${jobs ? JOBS_TOO : ""}` : jobs ? JOBS_ONLY : ""),
  /** Said of Use to a screen reader, which can come to the button before any of that. */
  putOnSays: ({ live, jobs }: Reach) => (live ? `Visitors see it straight away.${jobs ? JOBS_TOO : ""}` : jobs ? JOBS_ONLY : "Only you see it until you go online."),

  /* ---------- Once they have ---------- */
  /** Each is said once the server has the page like that, and never before. */
  used: ({ live }: Pick<Reach, "live">) => (live ? "Your new look is live." : "Your page has its new look."),
  undone: "Your old look is back.",
  /** The server has said that it hasn't taken it. The bar says why. */
  notChanged: "Your page hasn’t changed.",
  /** Its answer never came, so the page may have changed or not. `updated`: the site was updated under this window, whose bar then has Reload and no Retry. */
  notKnown: (updated: boolean) => `We couldn’t check that your page was saved. Press ${updated ? "Reload" : "Retry"}.`,
  undo: "Undo",
  /** What the bar's Undo calls going back to it. */
  wentBack: (look: string) => `went back to ${look}`,

  /* ---------- In the Look menu ---------- */
  /** `on` is the note's day (`dayBefore`). */
  before: (on: string, now?: Date) => `Your page before ${dayInWords(on, now)}`,
  goBack: "Go back to it",
  looks: (looks: number) => (looks === 1 ? "A new look" : "New looks"),
  see: (looks: number) => (looks === 1 ? "See it on your page" : "See them on your page"),
};
