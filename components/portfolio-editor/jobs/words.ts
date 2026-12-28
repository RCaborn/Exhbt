import { EXHBTS_PER_JOB_LINK, PLAN_NAMES } from "@/lib/entitlements";
import { JOB_LINK_CLOSED } from "@/lib/link-rules";

/*
 * Every word the job links' pages draw in the editor, in one place: the rail and its picker, the link across
 * the top of a job's page, a pick's toolbar and the parts only the owner sees there. Plain British English,
 * "exhbt" in lower case, and no plan figure typed in: counts come from lib/entitlements.ts and the loader.
 *
 * Undo's labels are past tense and lower case, the verb first ("took out Library seats"): the bar's button reads
 * "Undo: took out Library seats", cut short at the end when it is long. Starting an exhbt is "Add an exhbt" everywhere (decision 0033), so putting one of them on
 * a job link is "Pick", the word the link's own page uses for what it shows.
 */

export const J = {
  /* ---------- The rail, and its picker under the rail's width ---------- */
  rail: "Your exhbt and job links",
  portfolio: "Your exhbt",
  portfolioWhat: "What every visitor sees",
  /** On a plan with no public page. */
  portfolioWhatPrivate: "Only you can see it",
  heading: "Job links",
  what: "A version of your exhbt for one job, at a link of its own.",
  live: "Live",
  off: "Off",
  views: (n: number) => (n === 1 ? "1 view" : `${n.toLocaleString("en-GB")} views`),
  newLink: "New job link",
  left: (left: number, limit: number) => `${left} of ${limit} live links left`,
  publishFirst: "Publish a project first: a job link shows your live projects.",
  pick: "Choose a page",
  showing: (name: string) => `This is the page for ${name}, as the employer would see it.`,
  back: "Back to your exhbt.",

  /* ---------- The link across the top of a job's page ---------- */
  bar: (name: string) => `The link for ${name}`,
  copy: "Copy link",
  copied: "Link copied",
  copiedOn: "Link on and copied",
  notOn: "The link couldn’t be turned on. Check your connection and try again.",
  settings: "Link settings",
  settingsTip: "Its address, on or off, and delete",
  noAddress: "Claim your address to get this link",
  claim: "Claim your address",
  offWhy: {
    off: "Turned off: employers get “not found”.",
    plan: JOB_LINK_CLOSED,
    empty: "Employers get “not found” until one of its projects is live.",
    unsent: "Copy link turns it on.",
  },
  readOnly: `Changing job links comes with ${PLAN_NAMES.max}. You can still turn this one off or delete it in its settings.`,
  linkGone: "This job link has gone.",
  linkGoneSaid: "This job link has gone, so its last change was not saved.",

  /* ---------- The matches with the advert, for the student alone (MatchList.tsx) ---------- */
  matches: (n: number, missing?: string) => `${n === 0 ? (missing ? "" : "No matches found. ") : `Check ${n} ${n === 1 ? "match" : "matches"}. `}${missing ? `No project shows ${missing}. ` : ""}Only you see this.`,
  tick: "Tick only what your work shows.",
  aSkill: (t: string) => `A skill on “${t}”`,
  ticked: (asks: string) => `ticked ${asks}`,
  cleared: (asks: string) => `cleared ${asks}`,
  advertsOrder: "Advert’s order",
  advertsOrderTip: "Put back the order and sizes the advert gave",
  putBack: "put back the advert’s order",
  saidPutBack: "Back to the advert’s order and sizes. Your ticks stay.",

  /* ---------- The lines for the job, for the student alone (JobLines.tsx) ---------- */
  lines: {
    heading: "Lines for this job",
    what: "From your projects, for your CV or their form. Check them before you send them.",
    asks: "They ask for",
    more: "More for your CV",
    noProject: "No project shows this yet.",
    noLine: "No line for this yet.",
    addOwn: "Add your own line",
    addOwnFor: (ask: string) => `Add your own line for ${ask}`,
    placeholder: "Your line",
    line: (about: string, n: number, of: number) => (of > 1 ? `Line ${n} of ${of}, ${about}` : `Line, ${about}`),
    forAsk: (ask: string) => `for ${ask}`,
    fromProject: (t: string) => `from ${t}`,
    ofYours: "from one of your projects",
    /** A line at LINE_CHARS. */
    full: (n: number) => `A line stops at ${n} characters, so this one is full.`,
    notOnPage: (t: string) => `${t}${/[.?!…]$/.test(t) ? "" : "."} It isn’t on this page.`,
    notLive: "From a project that isn’t live now.",
    copy: "Copy",
    copyOf: (n: number, about: string) => `Copy ${n === 1 ? "the line" : "the lines"} ${about}`,
    copied: (n: number) => (n === 1 ? "Line copied" : "Lines copied"),
    copyAll: "Copy all",
    copyAllLinked: "Copy all, with your link",
    copiedAll: "Lines and link copied",
    byHand: "Copy your lines",
    byHandWhy: "Your browser stopped the button from copying. The words are selected here for you to copy.",
    write: "Write my lines",
    again: "Write them again",
    againTip: "Write them again. The ones you changed stay.",
    tryAgain: "Try again",
    writing: "Writing your lines…",
    here: "Your lines are here.",
    nothingHere: "There are no lines here now.",
    /** Why there are none (NoLines, lib/jobs/lines-wire.ts). */
    none: {
      empty: "Your projects gave no lines for this advert.",
      ai: "Your lines didn’t come through.",
      goes: "That’s ten goes in 24 hours. Try again later.",
      failures: "Your lines haven’t come through. You can ask again in a day.",
      "no advert": "This link has no advert with it, so there’s nothing to write lines for.",
      plan: `Lines for a job come with ${PLAN_NAMES.max}.`,
      session: "You’re logged out. Log in again to have your lines written.",
      gone: "This link or its lines have changed since you opened the page. Reload it.",
    },
    wrote: "wrote your lines",
    wroteAgain: "wrote your lines again",
    typed: "changed a line",
    added: "added a line",
    removed: "took out a line",
  },

  /* ---------- A pick's toolbar ---------- */
  pickTools: (t: string) => `${t}: arrange`,
  grip: (t: string) => `Drag ${t}`,
  gripTip: (t: string) => `Drag ${t}, or press Space and use the arrow keys`,
  up: (t: string) => `Move ${t} up`,
  down: (t: string) => `Move ${t} down`,
  first: "Already first",
  last: "Already last",
  remove: (t: string) => `Take out ${t}`,
  removeTip: "Take it off this job link. It stays on your exhbt.",
  more: (t: string) => `More for ${t}`,
  picksHelp: "To pick up a project, press Space on its grip. Use the arrow keys to move it, then press Space to drop it. Press Escape to cancel.",

  /* ---------- Undo, and what is read out ---------- */
  moved: (t: string) => `moved ${t}`,
  removed: (t: string) => `took out ${t}`,
  added: (t: string) => `picked ${t}`,
  saidMoved: (t: string, at: number, of: number) => `${t} moved to position ${at} of ${of}.`,
  saidRemoved: (t: string) => `${t} taken out of this job link. Undo puts it back.`,
  saidAdded: (t: string, at: number) => `${t} picked for this job link, at position ${at}.`,

  /* ---------- What only the owner sees on the page ---------- */
  addHeading: "Pick another project",
  addWhat: "Put one more of your live projects on this job link.",
  addButton: "Pick a project",
  count: (n: number) => `${n} of ${EXHBTS_PER_JOB_LINK} picked`,
  full: `This job link shows ${EXHBTS_PER_JOB_LINK} projects at most. Take one out to pick another.`,
  allPicked: "Every live project is on this job link. Publish another to pick it here.",
  ownerOnly: "Only you can see this",
  notLive: "Not live",
  notLiveWhy: "It isn't live, so employers don't see it here.",
  gone: "A project that is no longer live",
  takeOut: "Take it out",
} as const;
