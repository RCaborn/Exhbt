"use server";

import { redirect } from "next/navigation";
import { z } from "zod/v4";
import { callerIpHash, callerPairHashes } from "@/lib/access";
import { safeNext, sendMagicLink } from "@/lib/auth";
import { checkEmailHref, emailLinkHref } from "@/lib/auth-links";
import { addressToFill, emailRefusal, limitsFor, logInRefusal } from "@/lib/login-limits";
import { createAccount, EXISTS, saveNewPassword, sendPasswordReset, signInWithIdentifier } from "@/lib/password-auth";
import { loginIdentifierProblem, passwordProblem } from "@/lib/passwords";
import { keepRoadmapFor } from "@/lib/roadmap-keep";
import { getStore } from "@/lib/store";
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
 * exists", and with Log in's answer when one account has had too many tries from this connection.
 */
export type FormState = { error?: string; continueTo?: string; emailLink?: string } | undefined;

/**
 * This connection's log-in tries, for a sign-up or a new password: they count here and in no per-account count.
 * `refusal` is what the page says when it is full. `record` counts one try; call it once nothing else refuses.
 */
async function triesFromConnection() {
  const ipHash = await callerIpHash();
  const store = getStore();
  const tries = await store.countRecentEvents("login_attempt", ipHash, 1);
  return {
    refusal: logInRefusal({ connection: tries, pair: 0 }, LIMITS)?.error ?? null,
    record: () => store.logEvent("login_attempt", null, { ipHash }),
  };
}

/**
 * The two counts an email to this address goes in: this connection's, and this connection's with the address (a hash,
 * never the address). `refusal` is what the page says when one is full. `record` counts one email in both: a link or a
 * reset as soon as it is allowed, before anything looks the address up; a sign-up's confirmation once it has gone.
 */
async function emailCounts(address: string) {
  const { connection, pair } = await callerPairHashes("email", address);
  const store = getStore();
  const [fromConnection, toAddress] = await Promise.all([
    store.countRecentEvents("login_link_sent", connection, 1),
    store.countRecentEvents("login_link_sent_pair", pair, 1),
  ]);
  return {
    refusal: emailRefusal({ connection: fromConnection, pair: toAddress }, LIMITS)?.error ?? null,
    record: async () => {
      await Promise.all([store.logEvent("login_link_sent", null, { ipHash: connection }), store.logEvent("login_link_sent_pair", null, { ipHash: pair })]);
    },
  };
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
  const store = getStore();
  const [fromConnection, forAccount] = await Promise.all([
    store.countRecentEvents("login_attempt", connection, 1),
    store.countRecentEvents("login_attempt_pair", pair, 1),
  ]);
  const refused = logInRefusal({ connection: fromConnection, pair: forAccount }, LIMITS);
  if (refused) {
    return { error: refused.error, emailLink: refused.limit === "account" ? emailLinkHref(next, addressToFill(identifier)) : undefined };
  }
  await Promise.all([store.logEvent("login_attempt", null, { ipHash: connection }), store.logEvent("login_attempt_pair", null, { ipHash: pair })]);
  let devLogin: string | undefined;
  try {
    const result = await signInWithIdentifier(identifier, password);
    if (!result.ok) return { error: result.error };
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
  const tries = await triesFromConnection();
  if (tries.refusal) return { error: tries.refusal };
  // The confirmation email's limits, asked before the address is looked up, so the answer is the same whether or not it
  // is an account's. An email is counted only when one is sent (pending): a sign-up that logs in, or is told the address
  // is already an account, sends nothing.
  const emails = await emailCounts(email.data);
  if (emails.refusal) return { error: emails.refusal };
  await tries.record();
  const next = safeNext(String(form.get("next") ?? ""), landingAfterSignIn("sign-up", await portfolioKindForEveryone(), isPhase2Enabled()));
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
    await emails.record();
    // "Check your email" carries next, so its links back to this form keep it (the email's own link already does).
    redirect(checkEmailHref(email.data, "confirm", next));
  }
  return { continueTo: devLogin ? devLoginUrl(devLogin, next) : next };
}

/** Counted like an email link: the same reply, and the same limits, whether or not the address has an account. */
export async function requestReset(_prev: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { error: "Enter a valid email address." };
  const emails = await emailCounts(email.data);
  if (emails.refusal) return { error: emails.refusal };
  await emails.record();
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
  const tries = await triesFromConnection();
  if (tries.refusal) return { error: tries.refusal };
  await tries.record();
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
 * (keepRoadmapFor).
 */
export async function requestLink(_prev: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { error: "Enter a valid email address." };
  const emails = await emailCounts(email.data);
  if (emails.refusal) return { error: emails.refusal };
  await emails.record();
  const next = safeNext(String(form.get("next") ?? ""), landingAfterSignIn("log-in", await portfolioKindForEveryone(), isPhase2Enabled()));
  let devLink: string | undefined;
  try {
    ({ devLink } = await sendMagicLink(email.data, next));
  } catch (e) {
    console.error("sign-in email failed", (e as Error).message);
    return { error: "We could not send the email just now. Please try again in a minute." };
  }
  await keepRoadmapFor(email.data, next);
  redirect(checkEmailHref(email.data, "link", next, devLink));
}
