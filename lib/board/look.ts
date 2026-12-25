import type { AdminRowMap } from "../admin-types";
import type { View } from "../page-flow";
import { PERSONS_PAGE, UNKNOWN_PAGE } from "../page-counts";
import { nameOf, quoted } from "./names";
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
        say: `${many(ids.length, "person", "people")} signed up in the last 30 days and made nothing`,
        why: `${ids.length === 1 ? "The account is" : "The accounts are"} over a day old, with no project and no roadmap.`,
        link: ids.length === 1 ? "Who it is" : "Who they are",
        href: "/admin/accounts?show=unfinished",
      }
    : null;

/** People whose confirmation of a new plan failed in the last thirty days and hasn't been sent since. */
export function unconfirmedPeople(events: Events, now: number): string[] {
  const newest = new Map<string, Events[number]>();
  for (const e of events) {
    if (!e.userId || (e.name !== "plan_confirmation_failed" && e.name !== "plan_confirmation_emailed")) continue;
    const old = newest.get(e.userId);
    if (!old || Date.parse(e.at) > Date.parse(old.at)) newest.set(e.userId, e);
  }
  return [...newest].filter(([, e]) => e.name === "plan_confirmation_failed" && since(e.at, now) < LOOK_BACK_DAYS * DAY).map(([id]) => id);
}
export const unconfirmed = (ids: readonly string[]): Say | null =>
  ids.length
    ? {
        say: `${many(ids.length, "person", "people")} paid and may not have had the email confirming it`,
        why: "The law asks for one before a plan starts. Sending Stripe’s event again tries once more.",
        link: ids.length === 1 ? "Who it is" : "Who they are",
        href: "/admin/accounts?show=unconfirmed",
      }
    : null;

/** Fewer than this many is somebody's typing. */
export const MISSING_FROM = 3;
export function missing(views: readonly View[], when: string, range: string): Say | null {
  const gone = views.filter((v) => v.missing);
  if (gone.length < MISSING_FROM) return null;
  const from = new Map<string, number>();
  const ours = (v: View) => Boolean(v.from) && v.from !== UNKNOWN_PAGE && v.from !== PERSONS_PAGE;
  for (const v of gone) {
    const where = v.from === UNKNOWN_PAGE || v.from === null ? "a page of ours we can’t name" : v.from ? (v.from === PERSONS_PAGE ? nameOf(v.from).toLowerCase() : quoted(v.from)) : v.via ? `our link “${v.via}”` : v.referrer ? siteName(v.referrer) : "an address typed or kept";
    from.set(where, (from.get(where) ?? 0) + 1);
  }
  const all = [...from].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const top = all.length > 4 ? all.slice(0, 3) : all;
  const rest = gone.length - top.reduce((sum, [, c]) => sum + c, 0);
  const broken = gone.filter(ours).length;
  return {
    say: `Somebody got “not found” ${n(gone.length)} times ${when}`,
    why: `${broken ? "One of our own links is wrong. " : ""}${list([...top.map(([w, c]) => `${n(c)} from ${w}`), ...(rest ? [`${n(rest)} from elsewhere`] : [])])}. The address isn’t kept.`,
    link: "See what led there",
    href: `/admin?range=${range}&page=${encodeURIComponent("/:other")}#pages`,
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

/** Worst first: people's files, then taking money, what the law asks for, what is broken, and who is waiting. */
export const WORST_FIRST = ["bucket", "payments", "unconfirmed", "ai", "missing", "test-mode", "waiting", "unfinished"] as const;
export function inOrder(found: Partial<Record<(typeof WORST_FIRST)[number], Say | null>>): LookItem[] {
  return WORST_FIRST.flatMap((id) => {
    const s = found[id];
    return s ? [{ id, say: s.say, why: s.why, link: s.link, href: s.href }] : [];
  });
}
