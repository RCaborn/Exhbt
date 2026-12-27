import "server-only";
import { siteOrigin } from "./auth";
import { runInBackground } from "./background";
import { sendEmail } from "./email/send";
import { openedSwitch } from "./pages-switch-server";
import type { NoticeDeps } from "./plan-notices";
import { getStore } from "./store";
import { themesSwitch } from "./themes-switch-server";

/** The longest an email about a plan may hold up whoever sends it: Stripe waits for the webhook's answer. */
const LIMIT_MS = 4_000;

/** What lib/plan-notices.ts sends with on the live site: the store, our sender and the site's address. */
export const noticeDeps = (): NoticeDeps => ({ store: getStore(), send: sendEmail, origin: siteOrigin, limitMs: LIMIT_MS, finish: runInBackground });

/** What a plan holds for everyone now (planFeatures): what the order page listed, for the email that keeps it. */
export const soldFeatures = async () => ({ newThemes: (await themesSwitch()).on, opened: await openedSwitch() });
