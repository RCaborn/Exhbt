import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { askForGraph, type GraphMessage } from "@/lib/ai/graph-plan";
import { recordAIFailure } from "@/lib/ai-failures";
import { getCurrentUser } from "@/lib/auth";
import { keepGraphQuestion } from "@/lib/draft-tools";
import { leaveGraphPlace, placeGone, takeGraphPlace } from "@/lib/graph-planning";
import { ASK_CHARS, fitLook, fitPaper, GRAPH_STEPS, tidied, type GraphAnswered, type GraphRefusal, type GraphStep } from "@/lib/graph-wire";
import { PlanSchema } from "@/lib/graphs/plan";
import { graphsHere } from "@/lib/pages-here-server";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";

/**
 * Asks Haiku which graph shows a project's finding (decision 0046). It runs after the draft is stored, so a slow or failed
 * graph never holds up the write-up, and it uses up no draft. One address for the three calls (GraphAsked,
 * lib/graph-wire.ts): the plan, its one follow-up, and the second look at the words. The browser holds the files and
 * sends the material; the rules and the answer's shape are added here and are never read from the request.
 *
 * Signed in, their own drafted project, one call at a time, each call once for each draft, and the day's limit on failures.
 * The answer goes back as it came: the browser checks each number against the files, and the server checks the graph
 * again when it is kept (../route.ts).
 */

/** Characters of the body: the longest paper there is, an answer and room for the escapes. */
const MOST = 160_000;
const Body = z.object({ step: z.enum(GRAPH_STEPS), paper: z.string().optional(), look: z.string().optional(), answer: z.unknown().optional(), ask: z.string().max(ASK_CHARS).optional() });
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

async function bodyOf(req: Request): Promise<unknown> {
  if (Number(req.headers.get("content-length") ?? 0) > MOST * 2) return null;
  const sent = await req.text();
  try {
    return sent.length > MOST ? null : JSON.parse(sent);
  } catch {
    return null;
  }
}

/** What the AI is sent, cleaned and cut again here, or null when the request isn't one of ours. */
function messageOf(raw: unknown): GraphMessage | null {
  const body = Body.safeParse(raw);
  if (!body.success) return null;
  const { step, paper, look, answer, ask } = body.data;
  const material = step === "look" ? fitLook(look ?? "") : fitPaper(paper ?? "");
  if (!material) return null;
  if (step !== "again" || (answer === undefined && ask === undefined)) return { step, material };
  const first = PlanSchema.safeParse(answer);
  return first.success && ask?.trim() ? { step, material, before: { answer: tidied(JSON.stringify(first.data)), ask: tidied(ask) } } : null;
}

const LOGGED: Record<GraphStep, "graph_plan" | "graph_again" | "graph_look"> = { plan: "graph_plan", again: "graph_again", look: "graph_look" };

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await owner(params);
  if (me instanceof NextResponse) return me;
  const message = messageOf(await bodyOf(req));
  if (!message) return fail("input");

  const place = await takeGraphPlace(me.userId, me.id, message.step);
  if (typeof place === "string") return fail(place);
  try {
    let result;
    try {
      result = await askForGraph(message);
    } catch (e) {
      await recordAIFailure("graph", { userId: me.userId }, e, { exhbtId: me.id, step: message.step });
      return fail("ai");
    }
    const gone = await placeGone(me.userId, place);
    // A cost that couldn't be written down is no reason to throw away the answer it paid for.
    await getStore()
      .logAICall({ userId: gone ? null : me.userId, step: LOGGED[message.step], model: result.model, inputTokens: result.inputTokens, outputTokens: result.outputTokens, costUsd: result.costUsd })
      .catch((e) => console.error("graph call not logged", message.step, result.inputTokens, result.outputTokens, (e as Error).message));
    return gone ? fail("session") : NextResponse.json({ answer: result.value } satisfies GraphAnswered);
  } finally {
    await leaveGraphPlace(me.userId, place);
  }
}

/** Keeps the one question to ask when nothing could be drawn, with the AI's version of the project: `{ question }`. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await owner(params);
  if (me instanceof NextResponse) return me;
  const body = Kept.safeParse(await bodyOf(req));
  if (!body.success) return fail("input");
  return NextResponse.json({ kept: await keepGraphQuestion(me.userId, me.id, body.data.question) });
}
