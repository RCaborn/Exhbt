import "server-only";
import { tooManyFailures } from "./ai-failures";
import { GRAPH_CALL_MS, type GraphRefusal, type GraphStep } from "./graph-wire";
import { getStore } from "./store";

/**
 * Whether a person may make one of a graph's three AI calls (POST /api/exhbts/[id]/graph/plan). A graph uses up no draft, so
 * what stops it being a free AI call is that each call belongs to one: a project has to have been drafted, and each
 * draft pays for one plan, one follow-up and one look, whatever came of them.
 */

/** Longer than a row could have to live: the kept count looks back as far as a project does. */
const EVER_HOURS = 24 * 365 * 10;
/** A call that was cut off leaves its row behind for this long. */
const RUNS_HOURS = (GRAPH_CALL_MS / 1000 + 15) / 3600;

export type GraphPlace = { claim: string };

/** The draft a project's graph is for: the newest made into it. Null for a project nobody drafted. */
const draftOf = async (userId: string, exhbtId: string): Promise<string | null> => {
  const drafted = await getStore().latestEventWith("exhbt_drafted", userId, "exhbtId", exhbtId);
  return drafted ? `${exhbtId}:${typeof drafted.props.claim === "string" ? drafted.props.claim : drafted.at}` : null;
};

/**
 * Takes the person's one place and spends this step. Each row is written before it is counted, so of two requests at once
 * both may be told no and never both told yes. Give the place back with `leaveGraphPlace` however the call ends.
 */
export async function takeGraphPlace(userId: string, exhbtId: string, step: GraphStep): Promise<GraphPlace | GraphRefusal> {
  const store = getStore(), draft = await draftOf(userId, exhbtId);
  if (!draft) return "used";
  const count = (s: GraphStep) => store.countRecentEvents("graph_asked", `${draft}:${s}`, EVER_HOURS);
  if (await count(step)) return "used";
  // A follow-up and a look only ever come after a plan.
  if (step !== "plan" && !(await count("plan"))) return "used";
  if (await tooManyFailures("graph", { userId })) return "failures";

  const claim = crypto.randomUUID();
  await store.logEvent("graph_running", userId, { claim });
  try {
    if ((await store.countRecentEventsForUser("graph_running", userId, RUNS_HOURS)) !== 1) {
      await leaveGraphPlace(userId, { claim });
      return "running";
    }
    await store.logEvent("graph_asked", userId, { ipHash: `${draft}:${step}`, exhbtId, step, claim });
    if ((await count(step)) === 1) return { claim };
    await store.returnEvent("graph_asked", userId, claim);
    await leaveGraphPlace(userId, { claim });
    return "used";
  } catch (e) {
    await leaveGraphPlace(userId, { claim }).catch(() => undefined);
    throw e;
  }
}

export const leaveGraphPlace = (userId: string, { claim }: GraphPlace): Promise<void> => getStore().returnEvent("graph_running", userId, claim);

/** Whether the account was deleted while the AI answered: deleting one takes the name off its rows. */
export const placeGone = async (userId: string, { claim }: GraphPlace): Promise<boolean> => (await getStore().latestEventWith("graph_running", userId, "claim", claim)) === null;
