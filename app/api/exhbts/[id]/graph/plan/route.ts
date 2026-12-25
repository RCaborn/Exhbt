import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { askForGraph, type GraphMessage } from "@/lib/ai/graph-plan";
import { recordAIFailure } from "@/lib/ai-failures";
import { getCurrentUser } from "@/lib/auth";
import { runInBackground } from "@/lib/background";
import { dropGraphAnswers, keepGraphQuestion } from "@/lib/draft-tools";
import { heldAnswer, holdAnswer, leaveGraphPlace, logGraphCall, placeGone, takeGraphPlace } from "@/lib/graph-planning";
import { ANSWER_CHARS, fitEye, fitPaper, fitReason, GRAPH_STEPS, isEye, PICTURE, pictureFits, tidied, type GraphAnswered, type GraphRefusal } from "@/lib/graph-wire";
import { AskedSchema } from "@/lib/graphs/asked-plan";
import { graphsHere } from "@/lib/pages-here-server";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";

/**
 * Asks Haiku which graph shows a project's finding, and then whether the finished picture does (decision 0046). It runs after
 * the draft is stored, so a slow or failed graph never holds up the write-up, and it uses up no draft. One address for the
 * four calls (GraphAsked, lib/graph-wire.ts): the plan, its one second try, and a look at the pictures of each. The browser holds
 * the files and sends the material; the rules, the answer's shape and how the message is set out are added here and are never
 * read from the request.
 *
 * Signed in, their own drafted project, one call at a time, each call once for each draft, and the day's limit on failures.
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

/** What the AI is sent, cleaned and cut again here, or null when the request isn't one of ours. */
function messageOf(body: z.infer<typeof Body>, chars: number): GraphMessage | null {
  const { step, paper, answer, reason, finding, proof, pictures } = body;
  if (isEye(step)) {
    const question = fitEye({ finding, proof, pictures, paper });
    return question && pictures.every((p) => pictureFits(p.png)) ? { step, question, pngs: Object.fromEntries(pictures.map((p) => [p.letter, p.png])) } : null;
  }
  const material = chars > MOST ? null : fitPaper(paper);
  if (!material) return null;
  if (step === "plan" || (answer === undefined && reason === undefined)) return { step, material };
  const first = AskedSchema.safeParse(answer), why = fitReason(reason ?? "");
  if (!first.success || !why) return null;
  const answered = tidied(JSON.stringify(first.data));
  // A runaway answer is worth nothing to learn from, so the second try is made from the paper alone.
  return answered.length > ANSWER_CHARS ? { step, material } : { step, material, before: { answer: answered, reason: why } };
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await owner(params);
  if (me instanceof NextResponse) return me;
  const read = await bodyOf(req, MOST_LOOKED_AT), body = Body.safeParse(read?.sent);
  const message = read && body.success ? messageOf(body.data, read.chars) : null;
  if (!message) return fail("input");
  const hold = body.data?.hold === true;

  const place = await takeGraphPlace(me.userId, me.id, message.step);
  if (typeof place === "string") {
    const held = place === "used" && hold ? await heldAnswer(me.userId, me.id, message.step) : null;
    return held && held !== "running" ? NextResponse.json(held satisfies GraphAnswered) : fail(held ?? place);
  }
  const work = (async (): Promise<GraphAnswered | GraphRefusal> => {
    try {
      let result;
      try {
        result = await askForGraph(message);
      } catch (e) {
        await recordAIFailure("graph", { userId: me.userId }, e, { exhbtId: me.id, step: message.step });
        return "ai";
      }
      const gone = await placeGone(me.userId, place);
      await logGraphCall(gone ? null : me.userId, message.step, result);
      if (gone) return "session";
      if (hold) await holdAnswer(me.userId, me.id, message.step, result.value);
      return { answer: result.value };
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
