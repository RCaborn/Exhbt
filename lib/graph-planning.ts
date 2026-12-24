import "server-only";
import { tooManyFailures } from "./ai-failures";
import { GRAPH_CALL_MS, type GraphRefusal, type GraphStep } from "./graph-wire";
import { getStore } from "./store";

/**
 * Whether a person may make one of a graph's three AI calls (POST /api/exhbts/[id]/graph/plan). A graph uses up no draft, so
 * what stops it being a free AI call is that each call belongs to one: a project has to have been drafted, and each
 * draft pays for one plan, one follow-up and one look, whatever came of them.
 */

/** A call that was cut off leaves its row behind for this long. */
const RUNS_HOURS = (GRAPH_CALL_MS / 1000 + 15) / 3600;

export type GraphPlace = { claim: string };

/** The draft a project's graph is for: the newest made into it. Null for a project nobody drafted. */
const draftOf = async (userId: string, exhbtId: string): Promise<string | null> => {
  const drafted = await getStore().latestEventWith("exhbt_drafted", userId, "exhbtId", exhbtId);
  return drafted ? `${exhbtId}:${typeof drafted.props.claim === "string" ? drafted.props.claim : drafted.at}` : null;
};

/**
 * Takes the person's one place and spends this step: one of the calls, or keeping the question that is left when nothing
 * could be drawn. Only the holder of the place looks at what is spent and spends it, and a place is written before it is
 * counted, so of two requests at once both may be told no and never both told yes. What is spent stays spent for as long as
 * the project lives: it is kept in `turn`, which nothing clears but deleting the account. Give the place back with
 * `leaveGraphPlace` however the call ends.
 */
export async function takeGraphPlace(userId: string, exhbtId: string, step: GraphStep | "question"): Promise<GraphPlace | GraphRefusal> {
  const store = getStore(), draft = await draftOf(userId, exhbtId);
  if (!draft) return "used";
  const spent = async (s: string) => (await store.latestEventWith("graph_asked", userId, "turn", `${draft}:${s}`)) !== null;
  /** Everything but the plan only ever comes after it. */
  const free = async () => !(await spent(step)) && (step === "plan" || (await spent("plan")));
  if (!(await free())) return "used";
  if (step !== "question" && (await tooManyFailures("graph", { userId }))) return "failures";

  const claim = crypto.randomUUID();
  await store.logEvent("graph_running", userId, { claim });
  try {
    if ((await store.countRecentEventsForUser("graph_running", userId, RUNS_HOURS)) !== 1) {
      await leaveGraphPlace(userId, { claim });
      return "running";
    }
    if (!(await free())) {
      await leaveGraphPlace(userId, { claim });
      return "used";
    }
    await store.logEvent("graph_asked", userId, { turn: `${draft}:${step}`, exhbtId, step, claim });
    return { claim };
  } catch (e) {
    await leaveGraphPlace(userId, { claim }).catch(() => undefined);
    throw e;
  }
}

export const leaveGraphPlace = (userId: string, { claim }: GraphPlace): Promise<void> => getStore().returnEvent("graph_running", userId, claim);

/** Whether the account was deleted while the AI answered: deleting one takes the name off its rows. */
export const placeGone = async (userId: string, { claim }: GraphPlace): Promise<boolean> => (await getStore().latestEventWith("graph_running", userId, "claim", claim)) === null;

const LOGGED: Record<GraphStep, "graph_plan" | "graph_again" | "graph_look"> = { plan: "graph_plan", again: "graph_again", look: "graph_look" };

/** What a call cost. A row that couldn't be written is no reason to throw away the answer it paid for, so it is said in the server's log and the person gets their graph. */
export async function logGraphCall(userId: string | null, step: GraphStep, { model, inputTokens, outputTokens, costUsd }: { model: string; inputTokens: number; outputTokens: number; costUsd: number }): Promise<void> {
  await getStore()
    .logAICall({ userId, step: LOGGED[step], model, inputTokens, outputTokens, costUsd })
    .catch((e) => console.error("graph call not logged", step, inputTokens, outputTokens, (e as Error).message));
}
