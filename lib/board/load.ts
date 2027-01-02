import "server-only";
import { FAILURE_ROWS, requireAdmin } from "../admin";
import type { AdminAccountsPage, AdminRowMap, AdminTable } from "../admin-types";
import { FAILURE_WORDS } from "../ai/failure";
import { costUsd } from "../ai/model";
import { PLAN_NAMES } from "../entitlements";
import { themeById } from "../every-theme";
import { FORMAT_RULES, formatOf } from "../exhbt/formats";
import { openBuckets, stripeState } from "../health";
import { countingBegan, type Flow } from "../page-flow";
import { getStore, LIVE_SUBSCRIPTION_STATUSES } from "../store";
import { aroundPage, leavingTitle, pageRows, type Around, type PageRow } from "./leaving";
import { emailsUsedUp, failedCalls, inOrder, lookLine, LOOK_BACK_DAYS, missing, openBucket, paidWithoutAccount, payments, payTwice, remindersStopped, twoPlans, unconfirmed, unconfirmedPeople, untold, untoldPeople, unfinished, unfinishedPeople, waiting, waitingPeople, type LookItem } from "./look";
import { londonMidnight, saidAs, sinceOf, daysCovered, dayOfMonth, type BoardRange, type Period } from "./period";
import { aiLines, cameFrom, makingLines, moneyLines, subsOf, type Line } from "./rest";
import { accountsSaid, starters, startsTitle, weeksOf, type Starter } from "./starts";
import { afterEmail, headline, landed, underHeadline, wayOf, type Way } from "./way";
import type { Weeks } from "./weeks";

/**
 * THE BOARD'S READS (decision 0061). Each part is worked out from tables that load on their own, so one that can't be read
 * says so and the rest still shows. The sums and the sentences are the other files here, none of which reads anything.
 */
export type Part<T> = { ok: true; data: T; partial: boolean } | { ok: false };
export type Board = {
  range: BoardRange;
  /** "26 December", when the range holds views from before the counting began. */
  countedSince: string | null;
  way: Part<{ way: Way; title: string; under: string }>;
  leaving: Part<{ title: string; pages: PageRow[]; around: Record<string, Around> }>;
  look: { line: string; items: LookItem[]; unread: string[] };
  starts: Part<{ title: string; starters: Starter[]; accounts: string | null; weeks: Weeks | null }>;
  from: Part<{ sites: Line[]; links: Line[] }>;
  money: Part<Line[]>;
  ai: Part<Line[]>;
  making: Part<Line[]>;
  people: Part<AdminAccountsPage["rows"]>;
};

type Loaded<T extends AdminTable> = { rows: AdminRowMap[T]; truncated: boolean } | null;
async function load<T extends AdminTable>(admin: string, table: T, since: string | null): Promise<Loaded<T>> {
  try {
    const r = await getStore().adminRows(admin, table, since);
    return { rows: r.rows as AdminRowMap[T], truncated: r.truncated };
  } catch (e) {
    console.error(`board: could not read ${table}:`, (e as Error).message);
    return null;
  }
}
/** A part made from tables, once they are all there. */
type Read = { rows: unknown; truncated: boolean } | null;
function part<T, L extends readonly [Read, ...Read[]]>(needs: L, make: (rows: { [K in keyof L]: NonNullable<L[K]>["rows"] }) => T): Part<T> {
  if (needs.some((x) => !x)) return { ok: false };
  return { ok: true, data: make(needs.map((x) => x!.rows) as { [K in keyof L]: NonNullable<L[K]>["rows"] }), partial: needs.some((x) => x!.truncated) };
}

/** The people behind a line of "Needs a look", newest account first. */
export const LISTS = ["waiting", "unfinished", "unconfirmed", "untold"] as const;
export type ListName = (typeof LISTS)[number];
export const isList = (v: unknown): v is ListName => (LISTS as readonly unknown[]).includes(v);
export const LIST_TITLES: Record<ListName, string> = {
  waiting: "A project drafted over two days ago, and nothing published",
  unfinished: "Signed up in the last 30 days, with no project or roadmap",
  unconfirmed: "Paid, and may not have had the email confirming it",
  untold: "May not have had an email about their plan renewing or ending",
};
const lookBack = (now: number) => new Date(londonMidnight(now, LOOK_BACK_DAYS)).toISOString();

export async function peopleIn(name: ListName, now = Date.now()): Promise<string[] | null> {
  const { id: admin } = await requireAdmin();
  const [profiles, exhbts, roadmaps, events] = await Promise.all([load(admin, "profiles", null), load(admin, "exhbts", null), load(admin, "roadmaps", null), load(admin, "events", lookBack(now))]);
  if (!profiles || !exhbts || !roadmaps || !events) return null;
  const ids = new Set(name === "waiting" ? waitingPeople(exhbts.rows, now) : name === "unconfirmed" ? unconfirmedPeople(events.rows, now) : name === "untold" ? untoldPeople(events.rows, now) : unfinishedPeople(profiles.rows, madeSomething(exhbts.rows, roadmaps.rows), now));
  return profiles.rows.filter((p) => ids.has(p.id)).map((p) => p.id);
}
const madeSomething = (exhbts: AdminRowMap["exhbts"], roadmaps: AdminRowMap["roadmaps"]): Set<string> => new Set([...exhbts.map((e) => e.userId), ...roadmaps.flatMap((r) => r.userId ?? [])]);

export async function loadBoard(range: BoardRange, now = Date.now()): Promise<Board> {
  const { id: admin } = await requireAdmin();
  const since = sinceOf(range, now);
  const back = lookBack(now);
  const longer = since && since < back ? since : since && back;
  const [views, presses, signups, events, profiles, subs, exhbts, roadmaps, calls, jobLinks, looks, people, stripe, open] = await Promise.all([
    load(admin, "pageViews", since), load(admin, "pagePresses", since), load(admin, "landingSignups", since), load(admin, "events", longer), load(admin, "profiles", null), load(admin, "subscriptions", null),
    load(admin, "exhbts", null), load(admin, "roadmaps", null), load(admin, "aiCalls", since), load(admin, "jobLinks", null), load(admin, "looks", null),
    getStore().adminAccounts(admin, { q: "", page: 1, pageSize: 12 }).then((p) => p.rows, () => null),
    stripeState().catch(() => null), openBuckets().catch(() => null),
  ]);

  // Views from before the counting began can't say where people went, so a range that holds some is counted from that day.
  const began = views?.rows.some((v) => v.from === null) ? (countingBegan(views.rows) ?? new Date(now).toISOString()) : null;
  // A range too long to read whole is counted from its oldest view that was. Older presses would lead from pages it knows nothing of.
  const read = views?.truncated ? views.rows.reduce((min, v) => (Date.parse(v.at) < Date.parse(min) ? v.at : min), new Date(now).toISOString()) : null;
  const from = [began, read].flatMap((x) => x ?? []).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? since;
  const period: Period = { range, since, began: from === since ? null : from };
  const inIt = (at: string | null) => !from || Boolean(at && Date.parse(at) >= Date.parse(from));
  const inRange = (at: string) => !since || Date.parse(at) >= Date.parse(since);
  const when = saidAs({ range, began: null });
  const flowOf = (v: Flow["views"], p: Flow["presses"]): Flow => ({ views: v.filter((x) => x.from !== null), presses: read ? p.filter((x) => Date.parse(x.at) >= Date.parse(read)) : p });

  const money = subs && subsOf(subs.rows, LIVE_SUBSCRIPTION_STATUSES);
  const way = part([views, presses, events, exhbts, subs, profiles], ([v, p, ev, ex, , pr]) => {
    // An admin's views aren't counted, so nor is their trying the start.
    const team = new Set(pr.filter((x) => x.role === "exhbt_admin").map((x) => x.id));
    const finished = ev.flatMap((e) => (e.name === "build_done" && e.userId && !team.has(e.userId) && inIt(e.at) ? [e.userId] : []));
    const has = { paying: money!.paying, projects: new Set(ex.map((e) => e.userId)), published: new Set(ex.filter((e) => e.publishedAt).map((e) => e.userId)) };
    const made = wayOf(flowOf(v, p), afterEmail(finished, has));
    return { way: made, title: headline(made, period), under: underHeadline(made, period) };
  });
  const leaving = part([views, presses], ([v, p]) => {
    const flow = flowOf(v, p);
    const pages = pageRows(flow);
    return { title: leavingTitle(pages), pages, around: Object.fromEntries(pages.map((x) => [x.page, aroundPage(flow, x.page, x)])) };
  });
  const starts = part([views, presses, signups], ([v, p, s]) => {
    const flow = flowOf(v, p);
    const of = starters(flow, s.filter((x) => !read || Date.parse(x.at) >= Date.parse(read)));
    return { title: startsTitle(of), starters: of, accounts: accountsSaid(of), weeks: weeksOf(landed(flow), daysCovered(period, countingBegan(flow.views), now)) };
  });

  const paying = stripe && payments(stripe);
  const unread = [!events && "failed AI calls, emails that weren’t sent, the emails about plans and payments for deleted accounts", !subs && "who pays for two plans", !exhbts && "who is waiting", (!profiles || !roadmaps) && "who never finished", !views && "pages that aren’t there", !stripe && "Stripe", !open && "whether files are private"].filter((x): x is string => Boolean(x));
  const items = inOrder({
    bucket: open && openBucket(open),
    payments: paying?.bad ? paying : null,
    emails: events && emailsUsedUp(events.rows, now),
    "test-mode": paying && !paying.bad ? paying : null,
    "without-account": events && paidWithoutAccount(events.rows, now),
    "two-plans": subs && payTwice(twoPlans(subs.rows, LIVE_SUBSCRIPTION_STATUSES)),
    unconfirmed: events && unconfirmed(unconfirmedPeople(events.rows, now)),
    reminders: events && stripe && remindersStopped(events.rows, stripe.mode, now),
    untold: events && untold(untoldPeople(events.rows, now)),
    ai: events && failedCalls(events.rows, FAILURE_ROWS, FAILURE_WORDS, now),
    missing: views && missing(views.rows, saidAs(period), range),
    waiting: exhbts && waiting(waitingPeople(exhbts.rows, now)),
    unfinished: profiles && exhbts && roadmaps && unfinished(unfinishedPeople(profiles.rows, madeSomething(exhbts.rows, roadmaps.rows), now)),
  });

  return {
    range,
    countedSince: began && dayOfMonth(began),
    way,
    leaving,
    look: { line: lookLine(items), items, unread },
    starts,
    from: part([views], ([v]) => cameFrom(v.filter((x) => x.from !== null))),
    money: part([subs], () => moneyLines(money!, PLAN_NAMES)),
    ai: part([calls, events, exhbts], ([c, ev, ex]) => {
      // The call log holds the calls that worked. A failed one spent tokens too, and says how many.
      const failed = ev.filter((e) => inRange(e.at) && FAILURE_ROWS.some((k) => k.events.includes(e.name))).reduce((sum, e) => sum + costUsd(e.inputTokens ?? 0, e.outputTokens ?? 0), 0);
      return aiLines(c.reduce((sum, x) => sum + x.costUsd, failed), ex.filter((e) => inRange(e.createdAt)).length, when);
    }),
    making: part([looks, exhbts, jobLinks], ([l, ex, j]) =>
      makingLines({
        looks: l.flatMap((x) => themeById(x.themeId)?.name ?? []),
        layouts: ex.map((e) => FORMAT_RULES[formatOf({ format: e.format })].name),
        jobLinks: j,
        refreshes: { used: l.filter((x) => x.refresh === "used").length, later: l.filter((x) => x.refresh === "later").length },
      }),
    ),
    people: people ? { ok: true, data: people, partial: false } : { ok: false },
  };
}
