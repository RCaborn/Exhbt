import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dropGraphAnswers } from "@/lib/draft-tools";
import { saveGraph } from "@/lib/graph-store";
import { NEW_GRAPH } from "@/lib/graph-question";
import { graphsHere } from "@/lib/pages-here-server";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";

/** Two graphs, each a recipe of at most 12,000 characters and rows of 128 KB, and what the page asks about them. */
const MOST = 320_000;

/**
 * Checks a graph the browser made from the person's own files, and keeps its rows if there are too many to go in the
 * project (decision 0046). Send `{ sectionId, recipe, rows }`, and with a pair `other`, `otherRows` and `ask` too (GraphAsk,
 * lib/graph-recipe.ts); a recipe whose rows this project already keeps in a file needs no rows. The answer is the whole section to put in the project,
 * `{ section }`, which the next autosave stores. Nothing sent is believed: every number is worked out again here, and
 * a graph that doesn't agree with its rows is refused with a reason.
 *
 * Only for a person who gets the new graphs (graphsHere), or for a project that already has one of these graphs.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
  if (!isPhase2Enabled()) return fail("Not found", 404);
  const user = await getCurrentUser();
  if (!user) return fail("Log in first.", 401);
  const { id } = await params;
  const exhbt = await getStore().getExhbt(id).catch(() => null);
  if (!exhbt || exhbt.userId !== user.id) return fail("Project not found.", 404);
  if (!(await graphsHere()) && ![exhbt.doc, exhbt.published].some((d) => d?.sections.some((s) => s.kind === "graph" && s.recipe))) return fail("Not found", 404);

  if (Number(req.headers.get("content-length") ?? 0) > MOST * 2) return fail("The graph has too many rows to keep.", 413);
  const sent = await req.text();
  if (sent.length > MOST) return fail("The graph has too many rows to keep.", 413);
  let body: { sectionId?: unknown; recipe?: unknown; rows?: unknown; other?: unknown; otherRows?: unknown; ask?: unknown } | null = null;
  try {
    body = JSON.parse(sent);
  } catch {}
  const sectionId = body?.sectionId;
  if (!body || typeof body !== "object" || typeof sectionId !== "string" || !/^[\w-]{1,60}$/.test(sectionId) || sectionId === "flow") return fail("Send a graph.", 400);

  const saved = await saveGraph(user.id, id, sectionId, body.recipe, body.rows ?? undefined, { other: body.other, otherRows: body.otherRows, ask: body.ask });
  // What the AI answered on the way to it, if the page it began on might have been left.
  if (saved.ok && sectionId === NEW_GRAPH) await dropGraphAnswers(user.id, id).catch((e) => console.error("graph answers not dropped", (e as Error).message));
  return saved.ok ? NextResponse.json({ section: saved.section }) : fail(saved.reason, saved.status);
}
