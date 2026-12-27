import type { AdminRowMap } from "../admin-types";
import { PLAN_NAMES } from "../entitlements";
import { OFF_FOR_PREMIUM } from "../plan-facts";
import type { View } from "../page-flow";
import { NO_SUCH_PAGE, PERSONS_PAGE, UNKNOWN_PAGE } from "../page-counts";
import { pageOf } from "../page-flow";
import { nameOf, quoted } from "./names";
import { clockTime, dayOfMonth } from "./period";
import { list, many, n } from "./say";
import { siteName } from "./rest";

/**
 * WHAT NEEDS A LOOK (decision 0061): each a sentence with a number, why it matters and one link, worst first, and nothing
 * when all is well. It is read off what is already kept. Nobody is emailed from here.
 */
export type LookItem = { id: string; say: string; why: string; link: string; href: string };
type Say = Omit<LookItem, "id">;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Older than this and it is no longer something to look at today. */
export const LOOK_BACK_DAYS = 30;
const since = (at: string, now: number): number => now - Date.parse(at);

/* ---------------- The checks ---------------- */

type Events = AdminRowMap["events"];
/** One of a failed AI call's features: the events it is logged as (lib/admin.ts has the list). */
export type FailureKind = { label: string; events: readonly string[] };

export function failedCalls(events: Events, kinds: readonly FailureKind[], words: Readonly<Record<string, string>>, now: number): Say | null {
  const failed = events.filter((e) => since(e.at, now) < DAY && since(e.at, now) >= 0 && kinds.some((k) => k.events.includes(e.name)));
  if (!failed.length) return null;
  const why = kinds
    .map((k) => ({ label: k.label, of: failed.filter((e) => k.events.includes(e.name)) }))
    .filter((k) => k.of.length)
    .map(({ label, of }) => `${label}: ${[...new Set(of.map((e) => e.reason ?? ""))].map((r) => `${words[r] ?? "no reason kept"} ${n(of.filter((e) => (e.reason ?? "") === r).length)}`).join(", ")}.`);
  return { say: `${many(failed.length, "AI call", "AI calls")} failed in the last 24 hours`, why: why.join(" "), link: failed.length === 1 ? "See it" : "See them", href: "/admin/numbers?range=7d#ai-failures" };
}

/** People whose newest project was drafted between two and thirty days ago, with nothing of theirs ever published. */
export function waitingPeople(exhbts: AdminRowMap["exhbts"], now: number): string[] {
  const published = new Set(exhbts.filter((e) => e.status === "published" || e.publishedAt).map((e) => e.userId));
  const newest = new Map<string, number>();
  for (const e of exhbts) if (!published.has(e.userId)) newest.set(e.userId, Math.max(newest.get(e.userId) ?? 0, Date.parse(e.createdAt)));
  return [...newest].filter(([, at]) => now - at > 2 * DAY && now - at < LOOK_BACK_DAYS * DAY).map(([id]) => id);
}
export const waiting = (ids: readonly string[]): Say | null =>
  ids.length
    ? {
        say: `${many(ids.length, "person has", "people have")} waited over two days with a project drafted and nothing published`,
        why: "Their pages are private, and on Free they stay private.",
        link: ids.length === 1 ? "Who it is" : "Who they are",
        href: "/admin/accounts?show=waiting",
      }
    : null;

/** Accounts between one and thirty days old with no project and no roadmap. */
export function unfinishedPeople(profiles: AdminRowMap["profiles"], made: ReadonlySet<string>, now: number): string[] {
  return profiles.filter((p) => p.role !== "exhbt_admin" && !made.has(p.id) && since(p.createdAt, now) > DAY && since(p.createdAt, now) < LOOK_BACK_DAYS * DAY).map((p) => p.id);
}
export const unfinished = (ids: readonly string[]): Say | null =>
  ids.length
    ? {
        say: `${many(ids.length, "person", "people")} signed up in the last 30 days and ${ids.length === 1 ? "has" : "have"} no project or roadmap`,
        why: `${ids.length === 1 ? "The account is" : "The accounts are"} over a day old.`,
        link: ids.length === 1 ? "Who it is" : "Who they are",
        href: "/admin/accounts?show=unfinished",
      }
    : null;

/** People whose newest event of these two, in the last thirty days, is the one that failed. */
function missedIt(events: Events, now: number, sent: string, missed: string): string[] {
  const newest = new Map<string, Events[number]>();
  for (const e of events) {
    if (!e.userId || (e.name !== missed && e.name !== sent)) continue;
    const old = newest.get(e.userId);
    if (!old || Date.parse(e.at) > Date.parse(old.at)) newest.set(e.userId, e);
  }
  return [...newest].filter(([, e]) => e.name === missed && since(e.at, now) < LOOK_BACK_DAYS * DAY).map(([id]) => id);
}
/** People whose confirmation of a new plan failed and hasn't been sent since. */
export const unconfirmedPeople = (events: Events, now: number) => missedIt(events, now, "plan_confirmation_emailed", "plan_confirmation_failed");
export const unconfirmed = (ids: readonly string[]): Say | null =>
  ids.length
    ? {
        say: `${many(ids.length, "person", "people")} paid and may not have had the email confirming it`,
        why: "The law asks for one before a plan starts. Sending Stripe’s event again tries once more.",
        link: ids.length === 1 ? "Who it is" : "Who they are",
        href: "/admin/accounts?show=unconfirmed",
      }
    : null;

/** The same for the emails after the first: before a renewal, on the day of one, and when a plan ends (decision 0066). */
export const untoldPeople = (events: Events, now: number) => missedIt(events, now, "plan_notice_emailed", "plan_notice_failed");
export const untold = (ids: readonly string[]): Say | null =>
  ids.length
    ? {
        say: `${many(ids.length, "person", "people")} may not have had an email about their plan renewing or ending`,
        why: "The law asks for each of them. The reminders try again every hour, and Stripe’s event for the others can be sent again.",
        link: ids.length === 1 ? "Who it is" : "Who they are",
        href: "/admin/accounts?show=untold",
      }
    : null;

/** Everybody Stripe could charge for more than one plan, by Stripe's numbers for them. Two orders can give one person two numbers. */
export function twoPlans(subs: AdminRowMap["subscriptions"], live: readonly string[]): string[][] {
  const paid = new Map<string, { plans: Set<string>; numbers: Set<string> }>();
  for (const s of subs) {
    // A plan we gave, or one set in development, is nobody's bill.
    if (!live.includes(s.status) || !s.subscriptionId?.startsWith("sub_")) continue;
    const p = paid.get(s.userId) ?? { plans: new Set(), numbers: new Set() };
    p.plans.add(s.subscriptionId);
    p.numbers.add(s.customerId ?? s.subscriptionId);
    paid.set(s.userId, p);
  }
  return [...paid.values()].filter((p) => p.plans.size > 1).map((p) => [...p.numbers]);
}
export const payTwice = (people: readonly (readonly string[])[]): Say | null =>
  people.length
    ? {
        say: `${many(people.length, "person pays", "people pay")} for more than one plan`,
        why: `Look in Stripe for ${people.map(list).join("; ")}. If they moved to ${PLAN_NAMES.max}, its first invoice takes off “${OFF_FOR_PREMIUM}”: once that invoice is paid, end ${PLAN_NAMES.premium} at once and refund nothing. If they didn’t, ask which plan to keep, end the other at once and refund it.`,
        link: "Open Stripe",
        href: "https://dashboard.stripe.com",
      }
    : null;

/** Plans paid for once their account had been deleted, by Stripe's number for each. The webhook has ended them already. */
export function paidWithoutAccount(events: Events, now: number): Say | null {
  const plans = [...new Set(events.flatMap((e) => (e.name === "paid_without_account" && e.subscription && since(e.at, now) < LOOK_BACK_DAYS * DAY ? [e.subscription] : [])))];
  if (!plans.length) return null;
  return {
    say: `${many(plans.length, "plan was", "plans were")} paid for after the account had been deleted`,
    why: `${plans.length === 1 ? "It has" : "They have"} been ended. Refund the payment in Stripe: ${list(plans)}. This stays here for ${LOOK_BACK_DAYS} days.`,
    link: "Open Stripe",
    href: "https://dashboard.stripe.com",
  };
}

/** The job that sends the reminders runs every hour, so with real payments on, three hours without a run is a fault. */
export function remindersStopped(events: Events, mode: StripeState["mode"], now: number): Say | null {
  if (mode !== "live" || events.some((e) => e.name === "plan_reminders_ran" && since(e.at, now) < 3 * HOUR)) return null;
  return { say: "The reminders before a renewal have stopped", why: "The job that sends them runs every hour, and it hasn’t for three. The law asks for two before each renewal.", link: "Open Cloudflare", href: "https://dash.cloudflare.com" };
}

/** Emails turned away because the day's or the month's are used up (lib/email/send.ts): how many in the last 24 hours, and when last. */
export function emailsUsedUp(events: Events, now: number): Say | null {
  const away = events.filter((e) => e.name === "emails_used_up" && since(e.at, now) < DAY).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const [last] = away;
  if (!last) return null;
  return {
    say: `${away.length === 1 ? "1 email wasn’t sent," : `${n(away.length)} emails weren’t sent, the last`} at ${clockTime(last.at)} on ${dayOfMonth(last.at)}`,
    why: `We had used up the ${last.reason === "monthly" ? "month" : "day"}’s emails at Resend. Until we can send again, nobody gets a log-in link or an invite.`,
    link: "Open Resend",
    href: "https://resend.com/emails",
  };
}

/** Fewer than this many is somebody's typing. */
export const MISSING_FROM = 3;
/**
 * Pages that weren't there. Our own that led to one come first, since a wrong link is what we can mend. Left out: the same
 * page loaded again, and a student's address with no page, which is every link that is only reserved.
 */
export function missing(views: readonly View[], when: string, range: string): Say | null {
  const gone = views.filter((v) => v.missing && !v.isPortfolio && v.from !== pageOf(v) && v.from !== NO_SUCH_PAGE);
  if (gone.length < MISSING_FROM) return null;
  const count = (of: readonly string[]) => {
    const by = new Map<string, number>();
    for (const x of of) by.set(x, (by.get(x) ?? 0) + 1);
    return [...by].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  };
  const ours = (v: View) => Boolean(v.from) && v.from !== UNKNOWN_PAGE && v.from !== PERSONS_PAGE;
  const wrong = count(gone.filter(ours).map((v) => quoted(v.from!)));
  const all = [
    ...wrong,
    ...count(gone.filter((v) => !ours(v)).map((v) => (v.from === UNKNOWN_PAGE || v.from === null ? "a page of ours we can’t name" : v.from ? nameOf(v.from).toLowerCase() : v.via ? `our link “${v.via}”` : v.referrer ? siteName(v.referrer) : "an address typed or kept"))),
  ];
  // Every page of ours is named, however many others there are.
  const top = all.length > 4 ? all.slice(0, Math.max(3, wrong.length)) : all;
  const rest = gone.length - top.reduce((sum, [, c]) => sum + c, 0);
  const page = count(gone.map(pageOf))[0]![0];
  return {
    say: `People got “not found” ${n(gone.length)} times ${when}`,
    why: `${wrong.length ? `A link on ${list(wrong.map(([w]) => w))} is wrong. ` : ""}${list([...top.map(([w, c]) => `${n(c)} from ${w}`), ...(rest ? [`${n(rest)} from elsewhere`] : [])])}. The address isn’t kept.`,
    link: "See what led there",
    href: `/admin?range=${range}&page=${encodeURIComponent(page)}#picture`,
  };
}

/** What the server found out about Stripe (lib/health.ts). Never a key. */
export type StripeState = { ok: boolean; detail?: string; mode: "test" | "live" | null; wrong: readonly string[] };
export function payments(s: StripeState): (Say & { bad: boolean }) | null {
  const open = { link: "Open Stripe", href: "https://dashboard.stripe.com" };
  if (s.mode === null) return { say: "Nobody can pay", why: "This server has no Stripe keys.", link: "See the check", href: "/api/health", bad: true };
  if (!s.ok) return { say: "Paying may not work", why: `Asked just now, the check said: ${s.detail ?? "no reason given"}.`, link: "See the check", href: "/api/health", bad: true };
  if (s.wrong.length) return { say: `Stripe’s price for ${list(s.wrong)} isn’t the one on our Pricing page`, why: "The amount, the currency or how often it is charged is different.", ...open, bad: true };
  if (s.mode === "test") return { say: "Stripe is in test mode", why: "Anybody who chooses a paid plan can’t really pay.", ...open, bad: false };
  return null;
}
export const openBucket = (names: readonly string[]): Say | null =>
  names.length ? { say: `Anybody can open the files in ${list(names.map((b) => `“${b}”`))}`, why: "Students’ own files are in there. It has to be private.", link: "Open Supabase", href: "https://supabase.com/dashboard" } : null;

/** Worst first: people's files, then taking money, emails that don't go, money to send back, what the law asks for, what is broken, and who is waiting. */
export const WORST_FIRST = ["bucket", "payments", "emails", "without-account", "two-plans", "reminders", "unconfirmed", "untold", "ai", "missing", "test-mode", "waiting", "unfinished"] as const;
export function inOrder(found: Partial<Record<(typeof WORST_FIRST)[number], Say | null>>): LookItem[] {
  return WORST_FIRST.flatMap((id) => {
    const s = found[id];
    return s ? [{ id, say: s.say, why: s.why, link: s.link, href: s.href }] : [];
  });
}

/** The line at the top of the board, where the list itself is far down. Files anybody can open and paying that doesn't work are said there in words. */
export function lookLine(items: readonly LookItem[]): string {
  const [first] = items;
  if (!first) return "";
  if (first.id !== "bucket" && first.id !== "payments") return `${many(items.length, "thing needs", "things need")} a look`;
  return `${first.say}${items.length > 1 ? `, and ${many(items.length - 1, "more thing needs", "more things need")} a look` : ""}`;
}
