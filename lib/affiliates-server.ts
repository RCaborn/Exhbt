import "server-only";
import { cookies, headers } from "next/headers";
import { affiliatesSwitch } from "./affiliates-switch-server";
import { DAYS_HELD, DAYS_TO_PAY, joinProblem, mayWait, nameFrom, nameProblem, nameShown, nextPayment, notASale, paymentsIn, standing, stateOf, stillOpen, TAKEN, voidReason, type Charge, type State } from "./affiliates";
import { runInBackground } from "./background";
import { AFFILIATE_PENCE } from "./entitlements";
import { countLandingSignup } from "./landing-signups";
import { AFFILIATE_TERMS } from "./legal";
import { allowView, asksNotToBeCounted, isVisit } from "./page-views";
import { sign, verify } from "./signed";
import { getStore, isSupabaseConfigured, type Affiliate, type AffiliatePerson, type EventName, type PaidRow, type Referral, type Sale } from "./store";
import { stripe } from "./stripe";
import { asSender, dropSender, senderIn } from "./with";

/**
 * Affiliates: everything that asks the database, Stripe or the request. The rules, and a line on each of these, are in
 * lib/affiliates.ts. The roads anybody comes by (recordSender, linkOpened, startOpened, recordSale) ask the switch
 * themselves and never what an admin is trying, because public pages reach this file (e2e/try-first-rules.spec.ts).
 */

const DAY = 86_400_000;
type Done = { ok: true } | { ok: false; error: string };
const no = (error: string): { ok: false; error: string } => ({ ok: false, error });

/* ---------------- A database without the new columns ---------------- */

export const NOT_READY = "The database isn’t ready for this yet.";
/** What Postgres and the layer over it say of a column, a table or a function that isn't there. By its code: a database out of reach is told in much the same words, and that is no reason to let a sale go. */
const MISSING = ["42703", "42P01", "PGRST202", "PGRST204", "PGRST205"];
const isMissing = (e: unknown) => MISSING.includes((e as { code?: string })?.code ?? "");

/** What a page reads, or null while the database hasn't had its change: the page then says NOT_READY. */
export async function ifReady<T>(work: Promise<T>): Promise<{ is: T } | null> {
  try {
    return { is: await work };
  } catch (e) {
    if (isMissing(e)) return null;
    throw e;
  }
}
const orNotReady = async <T extends Done>(work: () => Promise<T>): Promise<T | Done> => (await ifReady(work()))?.is ?? no(NOT_READY);

/* ---------------- From the link to the account ---------------- */

/** Who sent the reader of a page they came to by a link: null for a name nobody has, and "unread" when the database didn't say. The name is in the address and nowhere else. */
export async function sentBy(said: unknown): Promise<{ name: string } | "unread" | null> {
  const name = asSender(said);
  try {
    const a = name && (await affiliatesSwitch()) ? await findOpen(name) : null;
    return a && { name: a.name };
  } catch (e) {
    console.error(`[affiliates] sender not read: ${(e as Error).message}`);
    return "unread";
  }
}

async function findOpen(name: string): Promise<Affiliate | null> {
  const a = nameProblem(name) ? null : await getStore().findAffiliate(name);
  return a && stateOf(a) === "open" ? a : null;
}

/** An account is new for this long after its address was first confirmed, which is their first log-in. Not after it was made: that is when a link is first asked for, and they may open one days later. */
const NEW_FOR_MS = DAY;
/** Development has no account's age, so an address is new the first time it signs in. */
const dev = globalThis as unknown as { __exhbtDevSeen?: Set<string> };
type SignedIn = { id: string; created_at?: string; email_confirmed_at?: string };
function firstIn(user: SignedIn): number {
  const at = user.email_confirmed_at ?? user.created_at;
  if (at) return Date.parse(at);
  const seen = (dev.__exhbtDevSeen ??= new Set());
  return seen.has(user.id) ? 0 : (seen.add(user.id), Date.now());
}

/** `next` is where sign-in goes, with the sender in it when there is one, or the landing page they came by (decision 0070). Nothing here may stop anybody signing in. */
export async function recordSender(user: SignedIn, next: string): Promise<string> {
  // Asked once: in development only the first answer says that somebody is new.
  const newFor = Date.now() - firstIn(user);
  await countLandingSignup(next, newFor);
  try {
    if ((await affiliatesSwitch()) && newFor < NEW_FOR_MS) {
      const name = senderIn(next);
      const sender = name && (await findOpen(name));
      const store = getStore();
      if (sender && sender.userId !== user.id && !(await store.getReferral(user.id)) && (await store.setReferrer(user.id, sender.userId))) await store.logEvent("referral_recorded", user.id);
    }
  } catch (e) {
    console.error(`[affiliates] sender not saved: ${(e as Error).message}`);
  }
  return dropSender(next);
}

/** The most openings counted from one connection in a minute. A lecture room on one Wi-Fi is one connection. */
const A_MINUTE = 120;
/** Kept by the hour, under the affiliate, with nothing of the visitor. */
async function count(event: EventName, name: string): Promise<Affiliate | null> {
  try {
    const a = (await affiliatesSwitch()) ? await findOpen(name) : null;
    const h = await headers();
    const from = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    if (a && isVisit(h) && !asksNotToBeCounted(h) && allowView(`${event} ${from}`, A_MINUTE)) runInBackground(getStore().logEvent(event, a.userId));
    return a;
  } catch (e) {
    console.error(`[affiliates] link not read: ${(e as Error).message}`);
    return null;
  }
}
/** Whose link it is, or null for one nobody has, or one that is closed. */
export const linkOpened = (name: string) => count("affiliate_opened", name);
export const startOpened = (name: string) => count("affiliate_started", name);

/* ---------------- Billing: who sent me ---------------- */

/** Ids from Stripe that stand for a plan somebody paid for: not one we gave (comp_), and not one that never went through. */
async function paidBefore(userId: string, but?: string): Promise<boolean> {
  const subs = await getStore().listSubscriptions(userId);
  return subs.some((s) => s.subscriptionId !== but && !s.subscriptionId.startsWith("comp_") && !s.status.startsWith("incomplete"));
}
const accountMade = async (userId: string) => new Date((await getStore().getOwnPortfolioProfile(userId)).createdAt ?? 0);
const isPast = async (userId: string) => Date.now() - (await accountMade(userId)).getTime() > DAYS_TO_PAY * DAY;

/** `left`: their link is closed, so a sale earns them nothing (notASale). `came`: nobody is saved, and this is whose link they came by with an account they had already. */
export type WhoSent = { name: string | null; left: boolean; canChange: boolean; came: string | null };
/** `said` is the name in the address. */
export async function senderOf(userId: string, said?: unknown): Promise<WhoSent> {
  const store = getStore();
  const row = await store.getReferral(userId);
  const sender = row?.referrerId ? await store.getAffiliate(row.referrerId) : null;
  const canChange = (!row || row.status === "pending") && !(await paidBefore(userId)) && !(await isPast(userId));
  const came = !sender && canChange ? await findOpen(asSender(said) ?? "") : null;
  return { name: sender?.name ?? null, left: !!sender && stateOf(sender) === "left", canChange, came: came && came.userId !== userId ? came.name : null };
}

/** Typed on Billing, or a pasted link. Nothing typed takes the sender out. */
export const saySender = (userId: string, typed: unknown): Promise<Done> =>
  orNotReady(async () => {
    const name = nameFrom(typed);
    const sender = name && !nameProblem(name) ? await getStore().findAffiliate(name) : null;
    if (name && !sender) return no("Nobody has that name. Check it with whoever sent you.");
    if (sender && stateOf(sender) !== "open") return no("That link isn’t open at the moment. Check with whoever sent you.");
    if (sender?.userId === userId) return no("That’s you. Your link is for sending somebody else.");
    if (await paidBefore(userId)) return no("You’ve paid for a plan already, so this can’t change now.");
    if (await isPast(userId)) return no(`You can say who sent you for ${DAYS_TO_PAY} days after you make your account. That’s passed.`);
    return (await getStore().setReferrer(userId, sender?.userId ?? null)) ? { ok: true } : no("You’ve paid for a plan already, so this can’t change now.");
  });

/* ---------------- A sale ---------------- */

/**
 * From Stripe's Checkout, once the plan is saved and `paid` says whether the money has come. `plan` is the one they bought,
 * which may not be the one they have by now. An error here makes Stripe send the event again, which is safe:
 * a row earns once. A database without the columns can't have a sender in it, so that is no error.
 */
export async function recordSale(p: { userId: string; livemode: boolean; paid: boolean; pence: number; currency: string | null; plan: Sale["plan"]; customerId: string | null; subscriptionId: string; at: Date }): Promise<void> {
  if (!(await affiliatesSwitch())) return;
  const told = await ifReady(
    (async () => {
      const store = getStore();
      const row = await store.getReferral(p.userId);
      const sender = row?.status === "pending" && row.referrerId ? await store.getAffiliate(row.referrerId) : null;
      if (!sender || !p.customerId) return null;
      const buyer = { userId: p.userId, madeAt: await accountMade(p.userId), paidBefore: await paidBefore(p.userId, p.subscriptionId) };
      const why = notASale({ ...p, real: p.livemode || process.env.NODE_ENV !== "production", buyer, sender });
      if (!why) await store.earnReferral(p.userId, { at: p.at.toISOString(), customerId: p.customerId, pence: p.pence, reward: AFFILIATE_PENCE, plan: p.plan });
      return why;
    })(),
  );
  if (!told) console.error(`[affiliates] sale not read: ${NOT_READY}`);
  else if (told.is) console.info(`[affiliates] a payment that isn’t a sale: ${told.is}`);
}

/* ---------------- An affiliate's own side ---------------- */

/** Today. In development it can be the day /dev/affiliates?day= was given, so that the list of a 1st can be looked at on any day. */
export async function today(): Promise<Date> {
  const day = process.env.NODE_ENV === "production" ? NaN : Date.parse((await cookies()).get("exhbt-dev-day")?.value ?? "");
  return Number.isNaN(day) ? new Date() : new Date(day);
}

const PAUSED = "Your link is paused. Email us and we’ll look at it with you.";

export const join = (userId: string, said: { name: unknown; adult: boolean; ad: boolean; visa: boolean }): Promise<Done> =>
  orNotReady(async () => {
    const name = String(said.name ?? "").trim().toLowerCase();
    const problem = joinProblem({ ...said, name });
    if (problem) return no(problem);
    const did = await getStore().joinAffiliates(userId, name, AFFILIATE_TERMS);
    return did === "ok" ? { ok: true } : no(did === "taken" ? TAKEN : "You have a link already.");
  });

/** Whether a name is free, for the line under the field. Null when it is. */
export const nameTaken = async (name: string): Promise<string | null> => nameProblem(name) ?? ((await getStore().findAffiliate(name)) ? TAKEN : null);

/** They stop: no new sale counts, and what is there is paid however small it is. Not out of a pause, or leaving would end one. */
export const leave = (userId: string) => close(userId, "open", "left");
export const comeBack = (userId: string) => close(userId, "left", null);
const close = (userId: string, from: "open" | "left", to: "left" | null): Promise<Done> =>
  orNotReady(async () => {
    const store = getStore();
    const a = await store.getAffiliate(userId);
    if (a && stateOf(a) === "paused") return no(PAUSED);
    if (a && stateOf(a) === from) await store.closeAffiliate(userId, to);
    return a ? { ok: true } : no("You haven’t joined yet.");
  });

const EVER = 24 * 365 * 100;

/** Null for somebody who hasn't joined. */
export async function myAffiliate(userId: string, now = new Date()) {
  const store = getStore();
  const a = await store.getAffiliate(userId);
  if (!a) return null;
  const [rows, opened, started] = await Promise.all([store.listReferrals(userId), ...(["affiliate_opened", "affiliate_started"] as const).map((e) => store.countRecentEventsForUser(e, userId, EVER))] as const);
  const { pence, off, ready, waiting } = standing(rows, stateOf(a), now);
  const next = nextPayment(rows, a, now), wait = mayWait(rows, a, now);
  const sales = rows.filter((r) => r.earnedAt && !r.voidedAt);
  return {
    name: a.name,
    state: stateOf(a),
    joinedAt: a.joinedAt,
    counts: { opened: opened!, started: started!, accounts: rows.length, paid: sales.length },
    pence,
    /** Students whose money came back after we had paid for them. It comes out of the next payment. */
    off: off.length,
    /** The payment they get next. `owed` is what it comes to, and `due` is nothing while that is too little, or held. `wait` is the part a founder may leave for the 1st after. */
    payment: { day: next.day, late: next.late, students: next.ready.length, off: { students: next.off.length, pence: next.pence.off }, owed: next.pence.ready, due: next.pence.due, wait: wait && { students: wait.rows.length, pence: wait.pence, until: wait.after } },
    // Not which founder pressed Paid.
    payments: paymentsIn(rows).map(({ ref, at, students, off, pence }) => ({ ref, at, students, off, pence })),
    /** One for each student who paid, for the dots: the day, and how far their money has come. Never who. */
    sales: sales.map((r) => ({ at: r.earnedAt!, is: ready.includes(r) ? ("ready" as const) : waiting.includes(r) ? ("waiting" as const) : ("paid" as const) })),
  };
}

/** In pence: 0 for anybody who isn't owed anything, and while the database isn't ready. */
export async function owedTo(userId: string): Promise<number> {
  const mine = await ifReady(myAffiliate(userId));
  return Math.max(0, mine?.is ? mine.is.pence.ready + mine.is.pence.waiting : 0);
}

/* ---------------- The founders' side ---------------- */

async function onlyFounders(by: string): Promise<void> {
  if (!(await getStore().isAdmin(by))) throw new Error("forbidden");
}

/** A customer's first charge that went through. Throws when Stripe has none, or doesn't answer. */
async function firstCharge(customer: string): Promise<Charge> {
  if (process.env.NODE_ENV !== "production" && !isSupabaseConfigured()) return standInCharge(customer);
  const { data } = await stripe().charges.list({ customer, limit: 100 }, { timeout: 15_000 });
  const first = data.filter((c) => c.status === "succeeded").sort((a, b) => a.created - b.created)[0];
  if (!first) throw new Error("no charge");
  return { pence: first.amount, refunded: first.amount_refunded, disputed: first.disputed, card: first.payment_method_details?.card?.fingerprint ?? null };
}
/** Development asks nothing of Stripe: a customer's id says how its charge stands. */
function standInCharge(customer: string): Charge {
  if (customer.includes("unanswered")) throw new Error("The stand-in for Stripe doesn’t answer.");
  return { pence: 900, refunded: customer.includes("refunded") ? 900 : 0, disputed: customer.includes("disputed"), card: customer.includes("samecard") ? "one card" : customer };
}

/** A bank can dispute a payment for about 120 days, so what was paid out is looked at again for that long. */
const DISPUTED_FOR = 130 * DAY;
const AT_ONCE = 10;

export type ToPay = AffiliatePerson & {
  state: State;
  /** The rows this payment is made of, and those it comes out of. */
  ready: Referral[];
  off: Referral[];
  pence: number;
  /** The 1st it is for. It can be paid from that day (`isDue`), and is `late` once the day is over. */
  day: Date;
  isDue: boolean;
  late: boolean;
  /** For the bank transfer. The same rows always have the same one. */
  reference: string;
  /** Why to look first: students who paid with a card another student of theirs used, and their sales in one month, when many. 0 for neither. */
  look: { sameCard: number; inAMonth: number };
  /** What there is to look at: the sales in this payment, and any on a card that was used twice, which has a letter. `student` is null once they've gone. */
  sales: { id: string; student: string | null; at: string; plan: Referral["plan"]; card: string | null }[];
  /** What is in this payment for students who can still change their mind, once the payment is due. `stays`: it can't be left, for without it there would be too little to pay. */
  open: { students: number; pence: number; until: Date; stays: boolean } | null;
};
/** A payment that has been marked, for a founder who has to take that back. */
export type Marked = { ref: string; at: string; to: string; toName: string; pence: number; by: string | null };
/** How long one stands on the founders' page. */
const LATELY = 40 * DAY;

/**
 * Asks Stripe about each sale that could be in somebody's next payment, voids the refunded and the disputed, and says who is to
 * be paid, for which 1st. A sale Stripe can't be asked about isn't paid this time, though it still counts as a student who paid:
 * `unchecked` is how many. `open` is what is due for students who can still change their mind, and `leaves` what of it can wait for
 * the 1st after (mayWait). With `leaveOpen` that is left off the list.
 */
export async function foundersList(by: string, now = new Date(), ask = firstCharge, leaveOpen = false) {
  await onlyFounders(by);
  const store = getStore();
  const [people, all] = await Promise.all([store.listAffiliates(), store.listReferrals()]);
  const next1st = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  const toAsk = all.filter((r) => r.referrerId && r.earnedAt && !r.voidedAt && (r.status === "earned" ? next1st - Date.parse(r.earnedAt) >= DAYS_HELD * DAY : now.getTime() - Date.parse(r.earnedAt) < DISPUTED_FOR));
  const cards = new Map<string, string>();
  const unchecked = new Set<string>();
  for (let i = 0; i < toAsk.length; i += AT_ONCE)
    await Promise.all(
      toAsk.slice(i, i + AT_ONCE).map(async (r) => {
        try {
          const charge = await ask(r.customerId!);
          if (charge.card) cards.set(r.id, charge.card);
          const why = voidReason(charge, r.plan);
          if (!why) return;
          await store.voidReferral(r.id, why);
          Object.assign(r, { voidedAt: now.toISOString(), voidWhy: why });
        } catch (e) {
          console.error(`[affiliates] sale not checked: ${(e as Error).message}`);
          if (r.status === "earned") unchecked.add(r.id);
        }
      }),
    );
  const list = await Promise.all(
    people.map(async (p) => {
      const sent = all.filter((r) => r.referrerId === p.userId);
      const theirs = sent.filter((r) => !unchecked.has(r.id));
      const { waiting, paid } = standing(theirs, stateOf(p), now).pence;
      const next = nextPayment(theirs, p, now), open = next.isDue ? stillOpen(next.ready, now) : null;
      const wait = open && mayWait(theirs, p, now);
      const { ready, off, pence, manyInAMonth, day, isDue, late } = wait && leaveOpen ? wait.rest : next;
      const used = theirs.flatMap((r) => cards.get(r.id) ?? []);
      const twice = [...new Set(used.filter((c) => used.indexOf(c) !== used.lastIndexOf(c)))];
      const letter = (r: Referral) => (twice.includes(cards.get(r.id) ?? "") ? String.fromCharCode(65 + twice.indexOf(cards.get(r.id)!)) : null);
      /** How many of their students paid, and still count. */
      const students = sent.filter((r) => r.earnedAt && !r.voidedAt).length;
      return {
        ...p, state: stateOf(p), students, ready, off, waitingPence: waiting, paidPence: paid, pence: pence.due, day, isDue, late, reference: await referenceFor(ready),
        look: { sameCard: used.filter((c) => twice.includes(c)).length, inAMonth: manyInAMonth },
        // Money to come off can make the payment less than the sales in it that are open.
        open: open && { students: open.rows.length, pence: Math.min(open.pence, next.pence.due), until: open.until, stays: !wait },
        sales: theirs.filter((r) => ready.includes(r) || letter(r)).map((r) => ({ id: r.id, student: r.referredId, at: r.earnedAt!, plan: r.plan, card: letter(r) })),
      };
    }),
  );
  const marked: Marked[] = people
    .flatMap((p) => paymentsIn(all.filter((r) => r.referrerId === p.userId)).map(({ ref, at, pence, by }) => ({ ref, at, to: p.userId, toName: p.person || nameShown(p.name), pence, by })))
    .filter((m) => now.getTime() - Date.parse(m.at) < LATELY)
    .sort((a, b) => b.at.localeCompare(a.at));
  const names = new Map(await Promise.all([...new Set(marked.map((m) => m.by))].map(async (id) => [id, id && (await store.getOwnPortfolioProfile(id)).name] as const)));
  const open = list.flatMap((p) => p.open ?? []), leaves = open.filter((o) => !o.stays);
  const both = (of: typeof open) => ({ students: of.reduce((n, o) => n + o.students, 0), pence: of.reduce((n, o) => n + o.pence, 0) });
  return {
    next: new Date(next1st),
    open: open.length ? { ...both(open), until: new Date(Math.max(...open.map((o) => o.until.getTime()))) } : null,
    leaves: leaves.length ? both(leaves) : null,
    toPay: list.filter((p) => p.pence > 0).sort((a, b) => b.pence - a.pence),
    marked: marked.map((m) => ({ ...m, by: names.get(m.by) ?? null })),
    everyone: list,
    unchecked: unchecked.size,
  };
}

/** "EXHBT 7KQ2MX": short enough for a bank, and no letter that reads as another. */
async function referenceFor(rows: Referral[]): Promise<string> {
  const letters = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rows.map((r) => r.id).sort().join())));
  return `EXHBT ${Array.from(hash.slice(0, 6), (b) => letters[b % letters.length]).join("")}`;
}

/** Signed, so what is pressed under is what was shown: the rows, their references and nothing that came later. */
export const shownToPay = (people: Pick<ToPay, "ready" | "off" | "reference">[]): Promise<string> =>
  sign(`pay|${JSON.stringify(people.flatMap((p) => [...p.ready.map((r) => ({ id: r.id, ref: p.reference, off: false })), ...p.off.map((r) => ({ id: r.id, ref: p.reference, off: true }))]))}`);

/** All that was shown is marked paid, once, with who pressed and when. Anybody who presses second is told who was first. `now` is the page's own day (today). */
export const markPaid = async (by: string, shown: string, now = new Date()): Promise<Done> => {
  await onlyFounders(by);
  return orNotReady(async () => {
    const said = await verify(shown);
    if (!said?.startsWith("pay|")) return no("We couldn’t read that list. Open the page again.");
    const rows = JSON.parse(said.slice(4)) as PaidRow[];
    const store = getStore();
    if (await store.payAffiliates(by, rows, now)) return { ok: true };
    const was = (await store.listReferrals()).find((r) => r.status === "credited" && rows.some((x) => x.id === r.id && !x.off));
    const who = was?.paidBy === by ? "You" : ((was?.paidBy && (await store.getOwnPortfolioProfile(was.paidBy)).name) || "Somebody");
    return no(was ? `${who} marked these paid at ${at(was.creditedAt!)}. Nothing has changed.` : "This list has changed since you opened it. Open the page again.");
  });
};
/** Takes back what was marked paid under one reference: a button pressed by mistake, or a transfer that never went. */
export const unmarkPaid = async (by: string, ref: string): Promise<Done> => {
  await onlyFounders(by);
  return orNotReady(async () => {
    if (!(await getStore().unpayAffiliate(ref))) return no("Somebody has undone it already, or a later payment had money taken off for it. Nothing has changed.");
    console.info(`[affiliates] ${ref} is no longer marked paid, by ${by}`);
    return { ok: true };
  });
};
const at = (when: string) => {
  const uk = (o: Intl.DateTimeFormatOptions) => new Date(when).toLocaleString("en-GB", { timeZone: "Europe/London", ...o });
  return `${uk({ hour: "2-digit", minute: "2-digit" })} on ${uk({ day: "numeric", month: "long" })}`;
};

/** Paused: their link sends nobody, and nothing of theirs is paid until it is open again. Neither does anything to somebody who has left: it would open the link they closed. */
export const pause = (by: string, userId: string) => turn(by, userId, "open", "paused");
export const unpause = (by: string, userId: string) => turn(by, userId, "paused", null);
async function turn(by: string, userId: string, from: State, to: "paused" | null): Promise<void> {
  await onlyFounders(by);
  const a = await getStore().getAffiliate(userId);
  if (a && stateOf(a) === from) await getStore().closeAffiliate(userId, to);
}
