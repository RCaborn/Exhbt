import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod/v4";
import { LookSchema, LOOK_RULES } from "@/lib/graphs/look5";
import { PLAN_RULES, PlanSchema } from "@/lib/graphs/plan";
import { GRAPH_CALL_MS, type GraphStep } from "@/lib/graph-wire";
import { structuredCall, type CallLimits } from "./call";
import { graphStandIn } from "./graph-stand-in";
import { AI_MODEL, ANTHROPIC_API_KEYS_ENV, anthropicApiKey, costUsd } from "./model";

/**
 * The three small calls behind a graph (decision 0046): the plan, its one follow-up, and the second look at the words.
 * The engine's rules go word for word, and the browser never sends any: it sends the material (lib/graph-wire.ts) and the
 * step. Every number in an answer is checked against the person's files afterwards (lib/graphs/copied.ts) and again on
 * the server when the graph is kept (lib/graph-check.ts).
 */

export type GraphMessage = { step: GraphStep; /** The paper, or the look. */ material: string; /** The follow-up's: the first answer and what was wrong with it. */ before?: { answer: string; ask: string } };

const LIMITS: CallLimits = { timeout: GRAPH_CALL_MS, maxRetries: 1 };

/** The request the app sends, so a script or a test can read exactly the same. */
export function graphRequest({ step, material, before }: GraphMessage) {
  const user = (content: string) => ({ role: "user" as const, content });
  return {
    model: AI_MODEL,
    // Ceilings, not costs. A plan is 200 to 900 tokens, and 30 rows of 40 numbers would take about 6,000; a look is 200 to 500.
    max_tokens: step === "look" ? 4000 : 10_000,
    output_config: { effort: "low" as const, format: zodOutputFormat(step === "look" ? LookSchema : PlanSchema) },
    system: step === "look" ? LOOK_RULES : PLAN_RULES,
    messages: before ? [user(material), { role: "assistant" as const, content: before.answer }, user(before.ask)] : [user(material)],
  };
}

export type GraphAnswer = { value: unknown; model: string; inputTokens: number; outputTokens: number; costUsd: number };

export async function askForGraph(message: GraphMessage): Promise<GraphAnswer> {
  const apiKey = anthropicApiKey();
  if (!apiKey) {
    // Never hand real people a made-up graph.
    if (process.env.NODE_ENV === "production") throw new Error(`${ANTHROPIC_API_KEYS_ENV} is not set.`);
    return { value: await graphStandIn(message), model: "mock", inputTokens: 0, outputTokens: 0, costUsd: 0 };
  }
  const { value, model, inputTokens, outputTokens } = await structuredCall<unknown>({
    feature: "graph",
    client: new Anthropic({ apiKey }),
    request: graphRequest(message),
    schema: (message.step === "look" ? LookSchema : PlanSchema) as z.ZodType<unknown>,
    limits: LIMITS,
  });
  return { value, model, inputTokens, outputTokens, costUsd: costUsd(inputTokens, outputTokens) };
}
