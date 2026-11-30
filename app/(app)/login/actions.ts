"use server";

import { redirect } from "next/navigation";
import { z } from "zod/v4";
import { callerIpHash } from "@/lib/access";
import { safeNext, sendMagicLink } from "@/lib/auth";
import { checkEmailHref, emailLinkHref } from "@/lib/auth-links";
import { createAccount, EXISTS, saveNewPassword, sendPasswordReset, signInWithIdentifier } from "@/lib/password-auth";
import { loginIdentifierProblem, passwordProblem } from "@/lib/passwords";
import { keepRoadmapFor } from "@/lib/roadmap-keep";
import { getStore, type EventName } from "@/lib/store";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";

/**
 * Attempts per connection per hour. Real people mistype; this slows guessing.
 * Tests raise EXHBT_LOGINS_PER_HOUR. Production ignores that override.
 */
const ATTEMPTS_PER_HOUR = (process.env.NODE_ENV !== "production" && Number(process.env.EXHBT_LOGINS_PER_HOUR)) || 20;
/** Confirmation and password-reset emails. Lower, because each one lands in an inbox. */
const EMAILS_PER_HOUR = (process.env.NODE_ENV !== "production" && Number(process.env.EXHBT_LOGINS_PER_HOUR)) || 5;

const LATER = "We could not finish that just now. Please try again in a minute.";

/** Development sign-in is a route, so the cookie is set on a normal response and kept. */
function devLoginUrl(email: string, next: string) {
  return `/auth/dev?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`;
}

/** `emailLink`: with Create account's "already exists", "Email me a link" for that address, coming back to the same next. */
export type FormState = { error?: string; continueTo?: string; emailLink?: string } | undefined;

async function tooMany(name: EventName, cap: number, message: string): Promise<string | null> {
  const ipHash = await callerIpHash();
  const store = getStore();
  if ((await store.countRecentEvents(name, ipHash, 1)) >= cap) return message;
  await store.logEvent(name, null, { ipHash });
  return null;
}

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const identifier = String(form.get("identifier") ?? "");
  const shape = loginIdentifierProblem(identifier);
  if (shape) return { error: shape };
  const password = String(form.get("password") ?? "");
  if (!password) return { error: "Enter your password." };
  const blocked = await tooMany("login_attempt", ATTEMPTS_PER_HOUR, "Too many attempts from this connection. Please try again in an hour.");
  if (blocked) return { error: blocked };
  const next = safeNext(String(form.get("next") ?? ""), landingAfterSignIn("log-in", await portfolioKindForEveryone(), isPhase2Enabled()));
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
  const blocked = await tooMany("login_attempt", ATTEMPTS_PER_HOUR, "Too many attempts from this connection. Please try again in an hour.");
  if (blocked) return { error: blocked };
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
  // "Check your email" carries next, so its links back to this form keep it (the email's own link already does).
  if (pending) redirect(checkEmailHref(email.data, "confirm", next));
  return { continueTo: devLogin ? devLoginUrl(devLogin, next) : next };
}

export async function requestReset(_prev: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { error: "Enter a valid email address." };
  const blocked = await tooMany("login_link_sent", EMAILS_PER_HOUR, "Too many emails from this connection. Please try again in an hour.");
  if (blocked) return { error: blocked };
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
  const blocked = await tooMany("login_attempt", ATTEMPTS_PER_HOUR, "Too many attempts from this connection. Please try again in an hour.");
  if (blocked) return { error: blocked };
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
 * one if not). It works on any device, so a roadmap `next` goes back to, made signed out here, goes with the address
 * once the email is sent (keepRoadmapFor).
 */
export async function requestLink(_prev: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { error: "Enter a valid email address." };
  const blocked = await tooMany("login_link_sent", EMAILS_PER_HOUR, "Too many emails from this connection. Please try again in an hour.");
  if (blocked) return { error: blocked };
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
