import { AFFILIATE_PENCE, PRICE_PENCE } from "./entitlements";
import { APEX, usernameClaimProblem } from "./hosts";
import { CHANGE_OF_MIND_DAYS } from "./legal";
import type { Affiliate, Referral } from "./store";
import { LANDING_NAME, NAME_MAX } from "./with";

/**
 * AFFILIATES: somebody shares their link, a new student pays for a first year, and the sender gets AFFILIATE_PENCE in their
 * bank, once (decision 0062). A founder pays by bank transfer on the 1st and presses Paid.
 *
 * This file is the rules. It reads no request and no database, so the tests run it as it ships and a page may import it.
 *   nameProblem     why a name can't be in a link, or null
 *   nameFrom        the name in what somebody typed or pasted
 *   nameShown       a link's name as a person's: "Maya", "Leeds Physics"
 *   affiliateLink   the address to share
 *   joinProblem     why somebody can't join, or null
 *   stateOf         open, paused by a founder, or left
 *   notASale        why a payment earns nobody anything, or null when it is a sale
 *   voidReason      why a sale no longer counts, from its first charge at Stripe, or null
 *   standing        what one person's sales come to on a day: waiting, ready, paid, and what could be paid then
 *   nextPayment     the payment that goes to one person next, and the 1st it belongs to
 *   stillOpen       the sales in a payment whose students can still change their mind
 *   mayWait         those of them a founder may leave for the 1st after
 *   paymentsIn      each payment made to one person, newest first
 *
 * What asks the database, Stripe or the request is lib/affiliates-server.ts. A page asks affiliatesHere() first
 * (lib/pages-here-server.ts), and wraps what it reads in ifReady, for a database that hasn't had the change yet.
 *   recordSender    sign-in's three roads: saves who sent a new account, and gives back where to go next
 *   sentBy          the line on the page they land on: "Maya sent you"
 *   linkOpened      somebody opened /with/<name>; startOpened, the start from one
 *   senderOf        Billing: who sent this person, and whether it can still change
 *   saySender       Billing: they typed a name, or took it out
 *   recordSale      the Stripe webhook: a first year has been paid for
 *   join, leave, comeBack    their own doing
 *   myAffiliate     their dashboard: counts and money, never who
 *   owedTo          what they would lose by deleting their account now
 *   foundersList    who is to be paid, once Stripe has been asked about refunds. pause and unpause are a founder's too
 *   shownToPay      what a Paid button carries: exactly the rows on the page
 *   markPaid        the Paid button, and unmarkPaid its Undo
 */

const DAY = 86_400_000;
/** A student pays within this of making their account. */
export const DAYS_TO_PAY = 90;
/**
 * A sale takes this long to process (Rory, 27 Dec 2026). A student has longer to change their mind (CHANGE_OF_MIND_DAYS), so a sale
 * can be voided after it was paid: that comes off the next payment, and a founder is shown which ones it could happen to (stillOpen).
 */
export const DAYS_HELD = 7;
/** Nothing smaller goes out, but for somebody who has left. */
export const LEAST_PENCE = 2500;
/** The most a code may have taken off a plan's price: a pound. */
const MOST_OFF = 100;
/** More sales than this in a month, and a founder looks first. */
const MANY_IN_A_MONTH = 5;

/* ---------------- The name, and joining ---------------- */

export { NAME_MAX };
/** Ours, on top of the names an exhbt's address keeps back (lib/hosts.ts). So is every name that starts as a landing page's does (decision 0069). */
const OURS = ["alex", "rory", "founder", "founders", "affiliate", "affiliates"];
export const TAKEN = "Somebody has that one";
/** Home prints the name over our own page: "Leeds Uni sent you" would be the university's word, unless the rest says it's a society. */
const A_UNIVERSITY = /(^|-)(uni|college)(-|$)|university|[a-z]{4}uni$/;
const A_SOCIETY = /(^|-)(soc|society|club)(-|$)/;
/** The worst, and no whole list: a founder can pause a link. A word that is part of somebody's name or a place counts only by itself. */
const RUDE = /fuck|nigg(er|a)|faggot|bitch|hitler|(^|-)(shit|cunt|wank|wanker|twat|slut|whore|rape|rapist|nazi|porn|paedo)(-|$)/;

export function nameProblem(name: string): string | null {
  if (name.length < 3) return "At least 3 letters";
  if (name.length > NAME_MAX) return `At most ${NAME_MAX} letters`;
  const no = OURS.includes(name) || name.startsWith(LANDING_NAME) ? TAKEN : usernameClaimProblem(name);
  if (!no) return RUDE.test(name) || (A_UNIVERSITY.test(name) && !A_SOCIETY.test(name)) ? "Use your own name, or your society’s" : null;
  return /^[a-z0-9]([a-z0-9]|-(?!-))*[a-z0-9]$/.test(name) ? TAKEN : "Letters, numbers and single hyphens only";
}

/** Letters that aren't one with a mark on it, and what an address has for them. */
const ELSEWHERE: Record<string, string> = { ł: "l", ø: "o", đ: "d", ð: "d", ı: "i", ß: "ss", æ: "ae", œ: "oe", þ: "th" };
/** A link has no accents, so Siân's is /with/sian and Łukasz's /with/lukasz, however it is typed. For small letters. */
export const plainLetters = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[łøđðıßæœþ]/g, (c) => ELSEWHERE[c]!);

/** Also from the address a link leaves in the browser (?with=), and from the name as nameShown shows it. */
export function nameFrom(typed: unknown): string {
  const said = plainLetters(String(typed ?? "").trim().toLowerCase());
  const name = /(?:\/with\/|[?&]with=)([^/?#&]*)/.exec(said)?.[1] ?? said.replace(/^@|[/?#].*$/g, "");
  return name.trim().replace(/[\s-]+/g, "-");
}

export const nameShown = (name: string): string => name.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

export const affiliateLink = (name: string): string => `https://${APEX}/with/${name}`;

export const ON_A_STUDENT_VISA = "Your visa bars being self-employed, so we can’t pay you for this. Your university’s visa team can tell you more.";

export function joinProblem(said: { name: string; adult: boolean; ad: boolean; visa: boolean }): string | null {
  if (said.visa) return ON_A_STUDENT_VISA;
  if (!said.adult) return "Tick that you’re 18 or over.";
  if (!said.ad) return "Tick that you’ll say it’s an ad.";
  return nameProblem(said.name);
}

export type State = "open" | "paused" | "left";
export const stateOf = (a: Pick<Affiliate, "closedAt" | "paused">): State => (!a.closedAt ? "open" : a.paused ? "paused" : "left");

/* ---------------- What counts ---------------- */

export type Payment = {
  /** Real money, or a test's in development. */
  real: boolean;
  /** Checkout finished for a subscription, and the money has gone through. */
  paid: boolean;
  currency: string | null;
  pence: number;
  plan: "premium" | "max";
  at: Date;
  buyer: { userId: string; madeAt: Date; paidBefore: boolean };
  sender: Pick<Affiliate, "userId" | "closedAt" | "paused">;
};

const leastFor = (plan: Payment["plan"]) => PRICE_PENCE[plan] - MOST_OFF;

export function notASale(p: Payment): string | null {
  if (!p.real) return "not real money";
  if (!p.paid) return "nothing paid";
  if (p.currency !== "gbp" || p.pence < leastFor(p.plan)) return "more than a pound off";
  if (p.buyer.paidBefore) return "not their first year";
  if (p.at.getTime() - p.buyer.madeAt.getTime() > DAYS_TO_PAY * DAY) return "the account is too old";
  if (p.sender.userId === p.buyer.userId) return "their own link";
  // A paused sender's sales are kept, and held: a founder may find that nothing was wrong.
  if (stateOf(p.sender) === "left" && Date.parse(p.sender.closedAt!) <= p.at.getTime()) return "the sender has left";
  return null;
}

/** A sale's first charge. `card` is Stripe's mark for a card, the same wherever it is used. */
export type Charge = { pence: number; refunded: number; disputed: boolean; card: string | null };

export function voidReason(charge: Charge, plan: Referral["plan"]): "refunded" | "disputed" | null {
  if (charge.disputed) return "disputed";
  return charge.refunded > 0 && charge.pence - charge.refunded < leastFor(plan ?? "premium") ? "refunded" : null;
}

/* ---------------- What it comes to ---------------- */

const groups = <T>(rows: T[], by: (r: T) => string): Map<string, T[]> => {
  const all = new Map<string, T[]>();
  for (const r of rows) all.set(by(r), [...(all.get(by(r)) ?? []), r]);
  return all;
};
const total = (rows: Referral[]) => rows.reduce((sum, r) => sum + (r.reward ?? AFFILIATE_PENCE), 0);

/** `rows` are one person's (Store.listReferrals). */
export function standing(rows: Referral[], state: State, now = new Date()) {
  const unpaid = rows.filter((r) => r.status === "earned" && !r.voidedAt);
  const isReady = (r: Referral) => now.getTime() - Date.parse(r.earnedAt!) >= DAYS_HELD * DAY;
  const ready = unpaid.filter(isReady);
  const waiting = unpaid.filter((r) => !isReady(r));
  /** Paid for, and refunded since: it comes out of the next payment. */
  const off = rows.filter((r) => r.status === "credited" && r.voidedAt && !r.takenOff);
  const paid = total(rows.filter((r) => r.status === "credited")) - total(rows.filter((r) => r.takenOff));
  const owed = total(ready) - total(off);
  const pays = state === "open" ? owed >= LEAST_PENCE : state === "left" && owed > 0;
  const months = [...groups(rows.filter((r) => r.earnedAt && !r.voidedAt), (r) => r.earnedAt!.slice(0, 7)).values()];
  const most = Math.max(0, ...months.filter((m) => m.some((r) => ready.includes(r))).map((m) => m.length));
  return {
    ready,
    waiting,
    off,
    /** In pence. `ready` has had `off` taken out of it, `earned` is all of it, and `due` is what can be paid. */
    pence: { waiting: total(waiting), ready: owed, off: total(off), paid, earned: total(waiting) + owed + paid, due: pays ? owed : 0 },
    /** Their busiest month among what is ready, when it is more than a founder should pay without looking. */
    manyInAMonth: most > MANY_IN_A_MONTH ? most : 0,
  };
}

/**
 * A payment is made of what was ready on the 1st it belongs to: the last 1st until that has been paid, and then the next. So a
 * list opened again days later is the same list, and money that is late still says which day it was for. `late`: that day is over.
 * Once any of a 1st's money has been paid, on the day or late, what remains is the next 1st's: a founder left it. `later` are sales
 * a founder would leave.
 */
export function nextPayment(rows: Referral[], a: Pick<Affiliate, "closedAt" | "paused">, now = new Date(), later: Referral[] = []) {
  const the1st = (on: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + on, 1));
  const [last, next] = [the1st(0), the1st(1)];
  const state = stateOf(a);
  const partPaid = rows.some((r) => r.creditedAt && Date.parse(r.creditedAt) >= last.getTime());
  // The little that somebody has when they leave goes out on the 1st after that.
  const was = standing(rows.filter((r) => !later.includes(r)), state === "left" && Date.parse(a.closedAt!) > last.getTime() ? "open" : state, last);
  const isDue = !partPaid && was.pence.due > 0;
  return { ...(isDue ? was : standing(rows, state, next)), day: isDue ? last : next, isDue, late: isDue && now.getTime() - last.getTime() >= DAY };
}

/** Of the sales in a payment, those whose student can still change their mind, to the end of the last day they have. Null when none can. */
export function stillOpen(rows: Referral[], now = new Date()) {
  const last = (r: Referral) => new Date(Date.parse(r.earnedAt!) + CHANGE_OF_MIND_DAYS * DAY).setUTCHours(23, 59, 59, 999);
  const open = rows.filter((r) => last(r) >= now.getTime());
  return open.length ? { rows: open, pence: total(open), until: new Date(Math.max(...open.map(last))) } : null;
}

/**
 * What of somebody's next payment a founder may leave for the 1st `after` it: the sales that can still be cancelled on the day it is
 * due, or now that it is. Null when there are none, and when without them there would be too little to pay: then the payment stays whole.
 * `rest` is the payment without them. The founders' list and the affiliate's dashboard both ask here, so they say the same.
 */
export function mayWait(rows: Referral[], a: Pick<Affiliate, "closedAt" | "paused">, now = new Date()) {
  const { day, isDue, ready, pence } = nextPayment(rows, a, now), on = isDue ? now : day;
  const open = pence.due > 0 ? stillOpen(ready, on) : null;
  const rest = open && nextPayment(rows, a, on, open.rows);
  return rest?.isDue ? { ...open!, rest, after: new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 1)) } : null;
}

export function paymentsIn(rows: Referral[]) {
  return [...groups(rows.filter((r) => r.status === "credited"), (r) => r.creditRef ?? "")]
    .map(([ref, made]) => {
      const off = rows.filter((r) => r.takenOff === ref);
      return { ref, at: made[0]!.creditedAt!, by: made[0]!.paidBy, students: made.length, off: { students: off.length, pence: total(off) }, pence: total(made) - total(off) };
    })
    .sort((a, b) => b.at.localeCompare(a.at));
}
