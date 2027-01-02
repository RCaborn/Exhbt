/**
 * Every email about a paid plan goes out through here, once each, and leaves a record (decision 0066). The law asks for each of
 * them and puts it on us to show that it was sent (s.272(6) of the Digital Markets, Competition and Consumers Act 2024):
 *
 *   started                  the order, to keep, as the plan starts (s.257(9))
 *   early reminder, reminder before each renewal (s.258, s.259)
 *   renewed                  on the day of a renewal, with the days to change their mind (s.266)
 *   ended                    as soon as a plan is ended (s.261)
 *
 * The claim (an event) is taken just before the send, so two deliveries of one Stripe event can't send twice. A send that fails
 * or gives no answer in time gives the claim back, leaves a record of the miss, and says so to whoever asked, who tries again:
 * the webhook answers 500 and Stripe sends its event once more, and the reminders' job runs again within the hour. An email whose
 * answer came too late may have gone all the same, so each carries a key by which Resend knows it again and sends it once.
 *
 * The store and the sender are passed in, so app/dev/plan-confirmation and the tests can run it with a sender that fails.
 */
import type { PlanEmail, PlanEmailLinks } from "./email/templates/plan-email";
import { planEndedEmail, planReminderEmail, planRenewedEmail, type EndedWhy } from "./email/templates/plan-notices";
import { planStartedEmail } from "./email/templates/plan-started";
import { TRIAL_PLAN } from "./entitlements";
import { londonDay, type DetailOptions, type PaidPlanName } from "./plan-facts";
import type { Move } from "./plan-move";
import { trialRunning } from "./trial-rules";
import type { EventName, Store } from "./store";
import { withinTime } from "./time-limit";
import { lastTrialDay } from "./trial";

export type NoticeDeps = {
  store: Pick<Store, "emailFor" | "planFor" | "claimEventOnce" | "returnEvent" | "logEvent" | "latestEventWith"> & Partial<Pick<Store, "trialStanding">>;
  send: (email: { to: string; key: string } & PlanEmail) => Promise<unknown>;
  /** The site's origin, for the links in the email. */
  origin: () => Promise<string>;
  /** The longest a send may take. */
  limitMs: number;
  /** Keeps the work going when whoever asked has hung up. Cut off between its claim and its send, an email would never go. */
  finish?: (work: Promise<unknown>) => void;
};

/** Whose plan, which, and Stripe's id for it. */
export type PlanOf = { userId: string; plan: PaidPlanName; subscription: string };

/** Why a notice wasn't sent, as its record says it. Never the error's own words. */
export type MissedReason = "no address" | "error" | "timeout";
/** "already": it went, or another delivery of the event is sending it now. */
export type NoticeResult = "sent" | "already" | MissedReason;
/** Whether trying again can help. An account with no address has nowhere to send to. */
export const tryAgain = (r: NoticeResult): boolean => r === "error" || r === "timeout";

type Notice = "early reminder" | "reminder" | "renewed" | "ended";
type Kept = { sent: EventName; missed: EventName; props: Record<string, unknown>; per: string };
/** A plan's start has had names of its own since before the others were there. */
const STARTED = { sent: "plan_confirmation_emailed", missed: "plan_confirmation_failed" } as const;
export const NOTICES = { sent: "plan_notice_emailed", missed: "plan_notice_failed" } as const;

/** One of the later notices on the record: which, for which plan, and the day it is about. `once` tells two of a kind apart. */
const kept = (p: PlanOf, notice: Notice, day: string, once: string = day): Kept => ({
  ...NOTICES,
  props: { notice, plan: p.plan, subscription: p.subscription, day, noticeKey: `${p.subscription} ${notice} ${once}` },
  per: "noticeKey",
});

/** The same for the same words about the same thing, and for nothing else. It says nothing of whom or what it is about. */
async function keyOf(...of: string[]): Promise<string> {
  const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(of.join("\n"))));
  return Array.from(sum, (b) => b.toString(16).padStart(2, "0")).join("");
}

function tell(...of: Parameters<typeof told>): Promise<NoticeResult> {
  const work = told(...of);
  of[0].finish?.(work);
  return work;
}

async function told(deps: NoticeDeps, userId: string, { sent, missed, props, per }: Kept, email: (links: PlanEmailLinks) => PlanEmail | Promise<PlanEmail>): Promise<NoticeResult> {
  const { store } = deps;
  const miss = async (reason: MissedReason, detail: string): Promise<MissedReason> => {
    console.error(`[plans] ${String(props.notice ?? "started")} email not sent: ${detail}`);
    try {
      const said: Record<string, unknown> = { ...props, reason };
      delete said.noticeKey;
      await store.logEvent(missed, userId, said);
    } catch {
      // logEvent reports its own failures and never throws; this is only so that nothing here can.
    }
    return reason;
  };
  try {
    // Everything that can fail before the send comes before the claim, so a failure there leaves it unclaimed.
    const to = await store.emailFor(userId);
    if (!to) return await miss("no address", "the account has no email address");
    const origin = await deps.origin();
    const content = await email({
      billingUrl: `${origin}/account/billing`,
      termsUrl: `${origin}/legal/terms#cancelling`,
      privacyUrl: `${origin}/legal/privacy`,
      logoUrl: `${origin}/brand/exhbt-mark.png`,
    });
    const key = await keyOf(sent, String(props[per]), to, content.subject, content.html, content.text);
    const claim = await store.claimEventOnce(sent, userId, props, per);
    // No claim is another's, or the database didn't answer. Only the first of those is a notice that went.
    if (!claim) return (await store.latestEventWith(sent, userId, per, String(props[per]))) ? "already" : await miss("error", "the claim couldn't be taken");
    const went = await withinTime(() => deps.send({ to, key, ...content }), deps.limitMs);
    if (went.ok) return "sent";
    // Not sent, or not known to have gone: give the claim back, so nothing says it was emailed and the next try sends it.
    await store.returnEvent(sent, userId, claim);
    if (went.reason === "timeout") return await miss("timeout", "no answer in time");
    return await miss("error", went.error instanceof Error ? went.error.message : "unknown error");
  } catch (e) {
    return await miss("error", e instanceof Error ? e.message : "unknown error");
  }
}

/** `move`: it takes the place of Premium (decision 0068). The record says which plan that was, and what came off for it. */
export const tellStarted = (deps: NoticeDeps, p: PlanOf & { startedAt: string; renewsAt: string | null; pence?: number | null; features?: DetailOptions["features"]; move?: Move & { pending?: boolean } }) =>
  tell(deps, p.userId, { ...STARTED, props: { plan: p.plan, subscription: p.subscription, ...(p.move && { replaces: p.move.replaces, left: p.move.left }) }, per: "subscription" }, (links) => planStartedEmail({ ...p, told: londonDay(Date.now()), links }));

export const tellReminder = (deps: NoticeDeps, p: PlanOf & { early: boolean; renewsAt: string; began?: string; pence: number; last: { pence: number; at: string } | null }) =>
  tell(deps, p.userId, kept(p, p.early ? "early reminder" : "reminder", londonDay(p.renewsAt)), (links) => planReminderEmail({ ...p, links }));

export const tellRenewed = (deps: NoticeDeps, p: PlanOf & { renewedAt: string; pence: number; credit?: number; failed: boolean }) =>
  tell(deps, p.userId, kept(p, "renewed", londonDay(p.renewedAt)), (links) => planRenewedEmail({ ...p, told: londonDay(Date.now()), links }));

/** `once`: which ending this is, so that somebody who undoes one and ends the plan again is told again. */
export const tellEnded = (deps: NoticeDeps, p: PlanOf & { endsAt: string; stopped: boolean; why: EndedWhy; paidAt: string | null; cameOff?: number; owed?: { until: string | null }; once: string }) =>
  tell(deps, p.userId, kept(p, "ended", londonDay(p.endsAt), p.once), async (links) => {
    const next = await deps.store.planFor(p.userId, { subscription: p.subscription, at: p.endsAt });
    // A plan bought during a free trial and ended before the trial is over gives the trial back (decision 0069), which is no other plan of theirs.
    const trial = next === TRIAL_PLAN ? (await deps.store.trialStanding?.(p.userId))?.trial : null;
    return planEndedEmail({ ...p, next, ...(trial?.plan === next && trialRunning(trial, Date.parse(p.endsAt)) && { trial: lastTrialDay(trial.endsAt) }), links });
  });

/** Whether a reminder for this renewal has gone. */
export const reminded = async (store: Pick<Store, "latestEventWith">, p: Omit<PlanOf, "plan"> & { early: boolean; renewsAt: string }): Promise<boolean> =>
  Boolean(await store.latestEventWith(NOTICES.sent, p.userId, "noticeKey", `${p.subscription} ${p.early ? "early reminder" : "reminder"} ${londonDay(p.renewsAt)}`));

/** Whether they've been told that this plan stops on this day. */
export const toldItEnds = async (store: Pick<Store, "eventsNamed">, p: Omit<PlanOf, "plan"> & { endsAt: string }): Promise<boolean> =>
  (await store.eventsNamed([NOTICES.sent], p.userId)).some((e) => e.props.notice === "ended" && e.props.subscription === p.subscription && e.props.day === londonDay(p.endsAt));
