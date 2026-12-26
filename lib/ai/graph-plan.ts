import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod/v4";
import { ASKED_RULES, askedAgain, AskedSchema } from "@/lib/graphs/asked";
import { EYE_RULES, eyeMessage, EyeSchema, type EyeQuestion } from "@/lib/graphs/eye-ask";
import { GRAPH_CALL_MS, isEye, type EyeStep, type GraphStep } from "@/lib/graph-wire";
import { structuredCall, type CallLimits } from "./call";
import { graphStandIn } from "./graph-stand-in";
import { AI_MODEL, ANTHROPIC_API_KEYS_ENV, anthropicApiKey, costUsd } from "./model";

/**
 * The four small calls behind a graph (decision 0046): the plan, its one second try, and a look at the finished pictures of
 * each. The engine's rules go word for word, and the browser never sends any: it sends the material (lib/graph-wire.ts) and
 * the step. Code looks each number of a plan up in the person's files and draws it as it stands, or says why it can't. A graph
 * is kept only once Haiku has seen its picture and found the finding in it, and the server works every number out again then
 * (lib/graph-check.ts).
 */

export type GraphMessage =
  | { step: "plan" | "again"; /** The paper. */ material: string; /** The second try's: the first answer, and the one reason it came to nothing. */ before?: { answer: string; reason: string } }
  | { step: EyeStep; question: EyeQuestion; /** The PNGs in base64, by letter. */ pngs: Readonly<Record<string, string>> };

const LIMITS: CallLimits = { timeout: GRAPH_CALL_MS, maxRetries: 1 };
const schemaFor = (step: GraphStep) => (isEye(step) ? EyeSchema : AskedSchema);

type Content = Exclude<Anthropic.MessageParam["content"], string>;
function messagesOf(message: GraphMessage): Anthropic.MessageParam[] {
  if ("question" in message) {
    const content: Content = eyeMessage(message.question).map((p) =>
      "text" in p ? { type: "text", text: p.text } : { type: "image", source: { type: "base64", media_type: "image/png", data: message.pngs[p.picture] ?? "" } },
    );
    return [{ role: "user", content }];
  }
  const { material, before } = message;
  return [
    { role: "user", content: material },
    ...(before ? [{ role: "assistant" as const, content: before.answer }, { role: "user" as const, content: askedAgain(before.reason) }] : []),
  ];
}

/** The request the app sends, so a script or a test can read exactly the same. */
export function graphRequest(message: GraphMessage) {
  const look = isEye(message.step);
  return {
    model: AI_MODEL,
    // Ceilings, not costs. The longest measured on 26 December 2026 were 3,624 tokens for a plan, 1,925 for a second try and 1,012 for a look; decision 0029 asks for three times that.
    max_tokens: look ? 8_000 : 12_000,
    // What both were tried and measured at.
    output_config: { effort: "medium" as const, format: zodOutputFormat(schemaFor(message.step)) },
    system: look ? EYE_RULES : ASKED_RULES,
    messages: messagesOf(message),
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
    schema: schemaFor(message.step) as z.ZodType<unknown>,
    limits: LIMITS,
  });
  return { value, model, inputTokens, outputTokens, costUsd: costUsd(inputTokens, outputTokens) };
}
