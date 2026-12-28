import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { runInBackground } from "@/lib/background";
import { linesFor } from "@/lib/job-lines";
import { isJobLinkId } from "@/lib/job-links";
import type { LinesAnswer, NoLines } from "@/lib/jobs/lines-wire";
import { linesHere } from "@/lib/pages-here-server";
import { getPlan, limitsFor } from "@/lib/plan";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";

/**
 * Writes the lines for one job (decision 0067): the advert's asks answered from the person's own projects, for their CV or a form.
 * A route and not a server action, because Next sends a browser's server actions one after another and the editor's saves would
 * wait behind this for a minute.
 *
 * Signed in, their own link, a plan with job links and the switch on for them. It stores nothing: the editor puts the answer in
 * with the person's own changes and saves them together. `{ first: true }` is the ask the editor makes by itself on a new link:
 * a link that has its lines by now, from another window, is answered with those, and so is one that got them while these were written.
 */
const STATUS: Record<NoLines, number> = { "no advert": 422, goes: 429, failures: 429, ai: 502, plan: 403, session: 401 };
const say = (a: LinesAnswer) => NextResponse.json(a, { status: a.ok ? 200 : STATUS[a.reason], headers: { "Cache-Control": "no-store" } });
const none = () => NextResponse.json({ error: "Not found" }, { status: 404 });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isPhase2Enabled()) return none();
  // The editor asks from its own address. A browser says so, and another site's page can't say it.
  if ((req.headers.get("sec-fetch-site") ?? "same-origin") !== "same-origin") return none();
  const user = await getCurrentUser();
  if (!user) return say({ ok: false, reason: "session" });
  if (!(await linesHere())) return none();
  const { id } = await params;
  const link = isJobLinkId(id) ? await getStore().getJobLink(id) : null;
  if (!link || link.userId !== user.id) return none();
  if (!limitsFor(await getPlan(user.id)).jobLinks) return say({ ok: false, reason: "plan" });
  const { first } = ((await req.json().catch(() => null)) ?? {}) as { first?: unknown };
  if (first === true && link.lines) return say({ ok: true, cards: link.lines, kept: true });

  const work = linesFor(link, first === true);
  // Somebody who leaves the page has paid for this one, so it goes on without them. Cloudflare gives it 30 seconds more: one that
  // takes longer is cut off there, with its go used and what it cost uncounted.
  runInBackground(work);
  return say(await work);
}
