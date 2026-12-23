"use server";

import { redirect } from "next/navigation";
import { z } from "zod/v4";
import { callerIpHash, callerPairHashes } from "@/lib/access";
import { safeNext, sendMagicLink } from "@/lib/auth";
import { checkEmailHref, emailLinkHref } from "@/lib/auth-links";
import { addressToFill, emailRefusal, limitsFor, logInRefusal, othersThan, signUpRefusal } from "@/lib/login-limits";
import { createAccount, EXISTS, saveNewPassword, sendConfirmAgain, sendPasswordReset, signInWithIdentifier } from "@/lib/password-auth";
import { loginIdentifierProblem, passwordProblem } from "@/lib/passwords";
import { keepRoadmapFor } from "@/lib/roadmap-keep";
import { getStore, type EventName } from "@/lib/store";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";

/**
 * The log-in and email limits (lib/login-limits.ts). Tests raise the per-connection numbers with EXHBT_LOGINS_PER_HOUR;
 * production ignores that override.
 */
const LIMITS = limitsFor({ NODE_ENV: process.env.NODE_ENV, EXHBT_LOGINS_PER_HOUR: process.env.EXHBT_LOGINS_PER_HOUR });

const LATER = "We could not finish that just now. Please try again in a minute.";

/** Development sign-in is a route, so the cookie is set on a normal response and kept. */
function devLoginUrl(email: string, next: string) {
  return `/auth/dev?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`;
}

/**
 * `emailLink`: "Email me a link" for the address typed, coming back to the same next. With Create account's "already
 * exists", with Log in's "Confirm your email address first", and with the answer on Log in or Create account when one
 * account has had too many tries from this connection.
 */
export type FormState = { error?: string; continueTo?: string; emailLink?: string } | undefined;

/** One count: the event name and the hash in its props.ipHash (a connection's, or a connection's with an address). */
type Count = { name: EventName; ipHash: string };

/**
 * Counts these over the last hour and asks `decide`; if it allows, logs one of each and asks again with this one's own
 * rows taken off (othersThan). Requests sent at the same moment all read the first counts before any is logged, so the
 * second look, which holds them, is what refuses those past the limit; their rows stay counted. A refusal at the first
 * look logs nothing, so refusals never use up the allowance. Gives the refusal, or null once this one is counted.
 */
async function limited<R>(counts: Count[], decide: (counted: number[]) => R | null): Promise<R | null> {
  const store = getStore();
  const look = () => Promise.all(counts.map((c) => store.countRecentEvents(c.name, c.ipHash, 1)));
  const refused = decide(await look());
  if (refused) return refused;
  await Promise.all(counts.map((c) => store.logEvent(c.name, null, { ipHash: c.ipHash })));
  return decide(othersThan(await look()));
}

/**
 * An email to this address: counted from this connection, and from it to the address's inbox (a hash, never the
 * address). A link or a reset is counted as soon as it is allowed, before anything looks the address up.
 */
async function emailLimits(address: string) {
  const { connection, pair } = await callerPairHashes("email", address);
  return limited(
    [{ name: "login_link_sent", ipHash: connection }, { name: "login_link_sent_pair", ipHash: pair }],
    ([fromConnection, toInbox]) => emailRefusal({ connection: fromConnection, pair: toInbox }, LIMITS),
  );
}

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const identifier = String(form.get("identifier") ?? "");
  const shape = loginIdentifierProblem(identifier);
  if (shape) return { error: shape };
  const password = String(form.get("password") ?? "");
  if (!password) return { error: "Enter your password." };
  const next = safeNext(String(form.get("next") ?? ""), landingAfterSignIn("log-in", await portfolioKindForEveryone(), isPhase2Enabled()));
  // Counted per connection, and per connection and the email or username typed, before anything looks the account up:
  // the answer is the same whether or not there is one, and nobody elsewhere can use up this account's tries.
  const { connection, pair } = await callerPairHashes("login", identifier);
  const refused = await limited(
    [{ name: "login_attempt", ipHash: connection }, { name: "login_attempt_pair", ipHash: pair }],
    ([fromConnection, forAccount]) => logInRefusal({ connection: fromConnection, pair: forAccount }, LIMITS),
  );
  if (refused) {
    return { error: refused.error, emailLink: refused.limit === "account" ? emailLinkHref(next, addressToFill(identifier)) : undefined };
  }
  let devLogin: string | undefined;
  try {
    const result = await signInWithIdentifier(identifier, password);
    if (!result.ok) {
      return { error: result.error, emailLink: result.confirming ? emailLinkHref(next, addressToFill(identifier), true) : undefined };
    }
    devLogin = result.devLogin;
  } catch (e) {
    console.error("sign in failed", (e as Error).message);
    return { error: LATER };
  }
  return { continueTo: devLogin ? devLoginUrl(devLogin, next) : next };
}

export async function signup(_prev: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { error: "Enter a valid email address." };
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password !== confirm) return { error: "Those passwords don't match." };
  const problem = passwordProblem(password, email.data);
  if (problem) return { error: problem };
  const next = safeNext(String(form.get("next") ?? ""), landingAfterSignIn("sign-up", await portfolioKindForEveryone(), isPhase2Enabled()));
  // Create account is a log-in try for the address's account (on the live site, when the address is already an
  // account, the password typed is tried) and an email to its inbox (the confirmation). All four are counted before
  // anything looks the address up or sends, so the answer is the same whatever the account state; a sign-up that logs
  // in, or is told the address is already an account, has used a try and an email too.
  const tries = await callerPairHashes("login", email.data);
  const emails = await callerPairHashes("email", email.data);
  const refused = await limited(
    [
      { name: "login_attempt", ipHash: tries.connection },
      { name: "login_attempt_pair", ipHash: tries.pair },
      { name: "login_link_sent", ipHash: emails.connection },
      { name: "login_link_sent_pair", ipHash: emails.pair },
    ],
    ([fromConnection, forAccount, sentFromConnection, toInbox]) =>
      signUpRefusal({ connection: fromConnection, pair: forAccount }, { connection: sentFromConnection, pair: toInbox }, LIMITS),
  );
  if (refused) return { error: refused.error, emailLink: refused.limit === "account" ? emailLinkHref(next, email.data) : undefined };
  let pending = false;
  let devLogin: string | undefined;
  try {
    const result = await createAccount(email.data, password, next);
    if (!result.ok) return { error: result.error, emailLink: result.error === EXISTS ? emailLinkHref(next, email.data) : undefined };
    pending = result.pending;
    devLogin = result.devLogin;
  } catch (e) {
    console.error("create account failed", (e as Error).message);
    return { error: LATER };
  }
  if (pending) {
    // "Check your email" carries next, so its links back to this form keep it (the email's own link already does).
    redirect(checkEmailHref(email.data, "confirm", next));
  }
  return { continueTo: devLogin ? devLoginUrl(devLogin, next) : next };
}

/** Counted like an email link: the same reply, and the same limits, whether or not the address has an account. */
export async function requestReset(_prev: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { error: "Enter a valid email address." };
  const refused = await emailLimits(email.data);
  if (refused) return { error: refused.error };
  let devLink: string | undefined;
  try {
    const result = await sendPasswordReset(email.data);
    if (!result.ok) return { error: result.error };
    devLink = result.devLink;
  } catch (e) {
    console.error("password reset failed", (e as Error).message);
    return { error: LATER };
  }
  const q = new URLSearchParams({ sent: "1" });
  if (devLink) q.set("dev", devLink);
  redirect(`/login/reset?${q}`);
}

export async function savePassword(_prev: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password !== confirm) return { error: "Those passwords don't match." };
  // Counted per connection only: a new password is for the account the link or the session is for, not one typed.
  const refused = await limited([{ name: "login_attempt", ipHash: await callerIpHash() }], ([fromConnection]) =>
    logInRefusal({ connection: fromConnection, pair: 0 }, LIMITS),
  );
  if (refused) return { error: refused.error };
  const token = String(form.get("token") ?? "") || null;
  let devLogin: string | undefined;
  try {
    const result = await saveNewPassword(password, token);
    if (!result.ok) return { error: result.error };
    devLogin = result.devLogin;
  } catch (e) {
    console.error("save password failed", (e as Error).message);
    return { error: LATER };
  }
  const next = landingAfterSignIn("password", await portfolioKindForEveryone(), isPhase2Enabled());
  if (devLogin) return { continueTo: devLoginUrl(devLogin, next) };
  return { continueTo: next };
}

/**
 * The fallback: a one-time sign-in link by email. Same reply whether or not the address has an account (the link makes
 * one if not), and the same limits: every request is counted before anything looks the address up. It works on any
 * device, so a roadmap `next` goes back to, made signed out here, goes with the address once the email is sent
 * (keepRoadmapFor). `confirm`: asked for by somebody whose new account is waiting to be confirmed, who gets the email
 * that does it again (emailLinkHref, lib/auth-links.ts).
 */
export async function requestLink(_prev: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { error: "Enter a valid email address." };
  const refused = await emailLimits(email.data);
  if (refused) return { error: refused.error };
  const next = safeNext(String(form.get("next") ?? ""), landingAfterSignIn("log-in", await portfolioKindForEveryone(), isPhase2Enabled()));
  const confirming = form.get("confirm") === "1";
  let devLink: string | undefined;
  try {
    ({ devLink } = await (confirming ? sendConfirmAgain : sendMagicLink)(email.data, next));
  } catch (e) {
    console.error("sign-in email failed", (e as Error).message);
    return { error: "We could not send the email just now. Please try again in a minute." };
  }
  await keepRoadmapFor(email.data, next);
  redirect(checkEmailHref(email.data, confirming ? "again" : "link", next, devLink));
}
