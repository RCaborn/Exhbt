import { z } from "zod/v4";

/**
 * What the start counts once somebody is signed in (decision 0045), sent to POST /api/build/event. Every prop is one of a
 * fixed set of words, a yes or no, or a whole number, so nothing a person typed can be in one. Nothing is sent before
 * the account: who saw which screen is read from the page views (lib/page-views.ts).
 */
const count = (max: number) => z.number().int().min(0).max(max);

export const StartEventSchema = z.discriminatedUnion("name", [
  /** The account was there: made or logged in to by Google or the email link, or already signed in. */
  z.strictObject({ name: z.literal("build_account_done"), how: z.enum(["google", "email", "already"]) }),
  /** The build began, with this many files. */
  z.strictObject({ name: z.literal("build_started"), files: count(20) }),
  /** The build ended: whether there is a project, the seconds it took and the numbers flagged. */
  z.strictObject({ name: z.literal("build_done"), project: z.boolean(), seconds: count(3600), flagged: count(500) }),
  /** The step that failed. */
  z.strictObject({ name: z.literal("build_failed"), step: z.enum(["link", "save", "upload", "scan", "draft", "figure", "intro"]) }),
  /** What they pressed on the finished screen. */
  z.strictObject({ name: z.literal("build_next"), to: z.enum(["read", "photo", "online", "exhbt", "project", "ideas", "link"]) }),
]);
export type StartEvent = z.infer<typeof StartEventSchema>;

/** Events one connection may send in a minute. */
export const START_EVENTS_PER_MINUTE = 60;
