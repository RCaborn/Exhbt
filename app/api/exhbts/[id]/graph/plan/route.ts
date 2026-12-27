import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { askForGraph, type GraphMessage } from "@/lib/ai/graph-plan";
import { AIFailure, neverAnswered } from "@/lib/ai/failure";
import { recordAIFailure } from "@/lib/ai-failures";
import { getCurrentUser } from "@/lib/auth";
import { runInBackground } from "@/lib/background";
import { dropGraphAnswers, keepGraphQuestion } from "@/lib/draft-tools";
import { heldAnswer, holdAnswer, leaveGraphPlace, logGraphCall, placeGone, takeGraphPlace } from "@/lib/graph-planning";
import { ANSWER_CHARS, fitEye, fitPaper, fitReason, fitTitle, GRAPH_STEPS, isEye, isTitle, PICTURE, pictureFits, tidied, type GraphAnswered, type GraphRefusal } from "@/lib/graph-wire";
import { AskedSchema } from "@/lib/graphs/asked-plan";
import { graphsHere } from "@/lib/pages-here-server";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";

/**
 * Asks Haiku which graph shows a project's finding, then whether the finished picture shows what the project found, and last whether its title says so (decision 0046). It runs after
 * the draft is stored, so a slow or failed graph never holds up the write-up, and it uses up no draft. One address for the
 * six requests (GraphAsked, lib/graph-wire.ts): the plan, its one second try, a look at the pictures of each, and two about the title of the one that was taken. A look is two calls
 * at once, since the pictures are most of what is sent and come up once: `{ look, main }`, or nothing if either fails. The browser holds
 * the files and sends the material; the rules, the answer's shape and how the message is set out are added here and are never
 * read from the request.
 *
 * Signed in, their own drafted project, one request at a time, each once for each draft, and the day's limit on failures.
 * The answer goes back as it came: the browser looks each number up in the files, and the server checks the graph again when
 * it is kept (../route.ts).
 *
 * `hold`: the page may be left while Haiku answers, as the start is. The answer is then kept with the project, and asking again
 * for a step that is spent gives it back. The browser says when it has the graph, or knows that there is none (DELETE). Until then
 * the answers stay, so a page that is left while the graph is being kept costs nothing the second time.
 */

/** Characters of the body: the longest paper there is, an answer and room for the escapes. A look has its pictures too. */
const MOST = 100_000;
const MOST_LOOKED_AT = MOST + PICTURE.most * (Math.ceil(PICTURE.bytes / 3) * 4 + 30_000);
const Words = z.object({ title: z.string(), over: z.array(z.string()), on: z.array(z.string()), under: z.array(z.string()), behind: z.array(z.string()) });
const Body = z.object({
  step: z.enum(GRAPH_STEPS),
  hold: z.boolean().optional(),
  paper: z.string(),
  answer: z.unknown().optional(),
  reason: z.string().optional(),
  finding: z.string().default(""),
  proof: z.string().default(""),
  lacked: z.array(z.string()).default([]),
  pictures: z.array(z.object({ letter: z.string(), png: z.string(), words: Words })).default([]),
});
const Kept = z.object({ question: z.string().trim().min(1).max(300) });

const STATUS: Record<GraphRefusal, number> = { running: 409, used: 409, failures: 429, input: 400, ai: 502, session: 401 };
/** Nobody reads these: the page goes on without a graph. The words are for whoever looks at the request. */
const fail = (why: GraphRefusal) => NextResponse.json({ why }, { status: STATUS[why] });

/** The person whose project this is, or the answer to give. */
async function owner(params: Promise<{ id: string }>): Promise<{ userId: string; id: string } | NextResponse> {
  const none = () => NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isPhase2Enabled()) return none();
  const user = await getCurrentUser();
  if (!user) return fail("session");
  if (!(await graphsHere())) return none();
  const { id } = await params;
  const exhbt = await getStore().getExhbt(id).catch(() => null);
  return exhbt?.userId === user.id ? { userId: user.id, id } : none();
}

async function bodyOf(req: Request, most: number): Promise<{ sent: unknown; chars: number } | null> {
  if (Number(req.headers.get("content-length") ?? 0) > most * 2) return null;
  const text = await req.text();
  try {
    return text.length > most ? null : { sent: JSON.parse(text), chars: text.length };
  } catch {
    return null;
  }
}

/** What the AI is sent, a call each, cleaned and cut again here, or null when the request isn't one of ours. */
function messagesOf(body: z.infer<typeof Body>, chars: number): GraphMessage[] | null {
  const { step, paper, answer, reason, finding, proof, pictures, lacked } = body;
  const pngs = Object.fromEntries(pictures.map((p) => [p.letter, p.png])), seen = () => pictures.every((p) => pictureFits(p.png));
  if (isEye(step)) {
    // Only a second try has a first one behind it.
    const question = fitEye({ finding, proof, pictures, paper, ...(step === "eye-again" && { lacked }) });
    return question && seen() ? (["look", "main"] as const).map((asks) => ({ step, asks, question, pngs })) : null;
  }
  if (isTitle(step)) {
    const question = fitTitle(step, { pictures, paper });
    return question && seen() ? [{ step, question, pngs }] : null;
  }
  const material = chars > MOST ? null : fitPaper(paper);
  if (!material) return null;
  if (step === "plan" || (answer === undefined && reason === undefined)) return [{ step, material }];
  const first = AskedSchema.safeParse(answer), why = fitReason(reason ?? "");
  if (!first.success || !why) return null;
  const answered = tidied(JSON.stringify(first.data));
  // A runaway answer is worth nothing to learn from, so the second try is made from the paper alone.
  return [answered.length > ANSWER_CHARS ? { step, material } : { step, material, before: { answer: answered, reason: why } }];
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await owner(params);
  if (me instanceof NextResponse) return me;
  const read = await bodyOf(req, MOST_LOOKED_AT), body = Body.safeParse(read?.sent);
  const messages = read && body.success ? messagesOf(body.data, read.chars) : null;
  if (!body.success || !messages) return fail("input");
  const { step, hold } = body.data;

  const place = await takeGraphPlace(me.userId, me.id, step);
  if (typeof place === "string") {
    const held = place === "used" && hold ? await heldAnswer(me.userId, me.id, step) : null;
    return held && held !== "running" ? NextResponse.json(held satisfies GraphAnswered) : fail(held ?? place);
  }
  const work = (async (): Promise<GraphAnswered | GraphRefusal> => {
    try {
      const calls = messages.map((m) => ("asks" in m ? m.asks : m.step)), came = await Promise.allSettled(messages.map(askForGraph));
      const gone = await placeGone(me.userId, place);
      for (const [i, c] of came.entries()) if (c.status === "fulfilled") await logGraphCall(gone ? null : me.userId, calls[i]!, c.value);
      const broke = came.flatMap((c, i) => (c.status === "rejected" ? [{ call: calls[i], why: c.reason as unknown }] : []));
      // One request is one failure, however many of its calls failed. The one that cost something is the one the day's limit counts, and it carries what they all used.
      const worst = broke.find((b) => !neverAnswered(b.why)) ?? broke[0];
      if (worst) {
        const used = (kind: "inputTokens" | "outputTokens") => broke.reduce((n, { why }) => n + (why instanceof AIFailure ? why[kind] : 0), 0);
        // A title that couldn't be read costs the person nothing, and each draft has two of them at most. So it is written down and takes nothing from the day's limit.
        await recordAIFailure("graph", { userId: gone ? null : me.userId, ...(isTitle(step) && { key: "" }) }, worst.why, { ...(!gone && { exhbtId: me.id }), step, call: worst.call, inputTokens: used("inputTokens"), outputTokens: used("outputTokens") });
      }
      if (gone) return "session";
      if (worst) return "ai";
      const [first, second] = came.map((c) => (c.status === "fulfilled" ? c.value.value : null));
      const answer = isEye(step) ? { look: first, main: second } : first;
      if (hold) await holdAnswer(me.userId, me.id, step, answer);
      return { answer };
    } finally {
      await leaveGraphPlace(me.userId, place);
    }
  })();
  // Somebody who leaves the page has paid for this one, so it ends properly without them.
  runInBackground(work);
  const said = await work;
  return typeof said === "string" ? fail(said) : NextResponse.json(said);
}

/** Keeps the one question to ask when no graph could be made, with the AI's version of the project: `{ question }`. Once for each draft, after its plan. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await owner(params);
  if (me instanceof NextResponse) return me;
  const body = Kept.safeParse((await bodyOf(req, MOST))?.sent);
  if (!body.success) return fail("input");
  const place = await takeGraphPlace(me.userId, me.id, "question");
  if (typeof place === "string") return fail(place);
  try {
    return NextResponse.json({ kept: await keepGraphQuestion(me.userId, me.id, body.data.question) });
  } finally {
    await leaveGraphPlace(me.userId, place);
  }
}

/** The browser has the graph, or there is none to be had: the answers that were kept for it go. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await owner(params);
  if (me instanceof NextResponse) return me;
  await dropGraphAnswers(me.userId, me.id);
  return new NextResponse(null, { status: 204 });
}
