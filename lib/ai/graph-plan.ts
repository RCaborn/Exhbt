import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod/v4";
import { ASKED_RULES, askedAgain, AskedSchema } from "@/lib/graphs/asked";
import { EYE_RULES, eyeMessage, EyeSchema, type EyeQuestion } from "@/lib/graphs/eye-ask";
import { MAIN_RULES, mainMessage, MainSchema } from "@/lib/graphs/main-ask";
import { PICK_RULES, pickMessage, PickSchema, TITLE_RULES, titleMessage, TitleSchema } from "@/lib/graphs/title-ask";
import { GRAPH_CALL_MS, isTitle, TITLE_CALL_MS, writeUpOf, type EyeStep, type TitleAsk, type TitleStep } from "@/lib/graph-wire";
import { structuredCall, type CallLimits } from "./call";
import { graphStandIn } from "./graph-stand-in";
import { AI_MODEL, ANTHROPIC_API_KEYS_ENV, anthropicApiKey, costUsd } from "./model";

/**
 * The eight small calls behind a graph (decision 0046): the plan, its one second try, two about the finished pictures of
 * each, and two about the title of the one that was taken. The look is told what the plan chose to show, and says whether each picture shows it and what on it is
 * untrue. The check is sent the write-up alone and never hears of the plan: it finds the project's result itself, and says which picture holds it. On a second try it also gets
 * what the first plan's picture lacked, since each reading makes a list of its own and a gap would be forgotten. A third reader holds
 * the title against the picture under it, and where they would print another, a fourth picks one of the two and isn't told which is the newer. The engine's rules go word
 * for word, and the browser never sends any: it sends the material (lib/graph-wire.ts) and
 * the step. Code looks each number of a plan up in the person's files and draws it as it stands, or says why it can't. A graph
 * is kept only once Haiku has seen its picture and found the project's result in it, and the server works every number out again then
 * (lib/graph-check.ts).
 */

export type GraphMessage =
  | { step: "plan" | "again"; /** The paper. */ material: string; /** The second try's: the first answer, and the one reason it came to nothing. */ before?: { answer: string; reason: string } }
  | { step: EyeStep; /** The look, or the check. */ asks: "look" | "main"; question: EyeQuestion; /** The PNGs in base64, by letter. */ pngs: Readonly<Record<string, string>> }
  | { step: TitleStep; question: TitleAsk; pngs: Readonly<Record<string, string>> };

/** How long a call may take, every try together. A graph is right before its title is read, so nobody waits long for a better one. */
export const limitsOf = ({ step }: GraphMessage): CallLimits => ({ timeout: isTitle(step) ? TITLE_CALL_MS : GRAPH_CALL_MS, maxRetries: 1 });
/** The rules a call is made by, the shape of its answer and the most tokens it may take. */
function kindOf(message: GraphMessage) {
  // Ceilings, not costs. The longest measured on 26 December 2026 were 3,624 tokens for a plan, 1,925 for a second try and 1,012 for a look; decision 0029
  // asks for three times that. The check and the two about a title haven't been measured yet: scripts/measure-ai-room.ts has them.
  if (!("question" in message)) return { rules: ASKED_RULES, schema: AskedSchema, most: 12_000 };
  if (!("asks" in message)) return message.step === "title" ? { rules: TITLE_RULES, schema: TitleSchema, most: 8_000 } : { rules: PICK_RULES, schema: PickSchema, most: 8_000 };
  return message.asks === "main" ? { rules: MAIN_RULES, schema: MainSchema, most: 8_000 } : { rules: EYE_RULES, schema: EyeSchema, most: 8_000 };
}

/** The parts of a message with pictures. Only the look gets the tables: everybody else reads the write-up and what is on the pictures. */
function partsOf(message: Extract<GraphMessage, { question: unknown }>) {
  const text = writeUpOf(message.question.paper), { pictures } = message.question;
  if (!("asks" in message)) return message.step === "title" ? titleMessage({ text, words: pictures[0]!.words }) : pickMessage({ text, titles: { A: pictures[0]!.words.title, B: pictures[1]!.words.title } });
  return message.asks === "main" ? mainMessage({ text, pictures, lacked: message.question.lacked }) : eyeMessage(message.question);
}

type Content = Exclude<Anthropic.MessageParam["content"], string>;
function messagesOf(message: GraphMessage): Anthropic.MessageParam[] {
  if ("question" in message) {
    const parts = partsOf(message);
    const content: Content = parts.map((p) =>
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
  const { rules, schema, most } = kindOf(message);
  return {
    model: AI_MODEL,
    max_tokens: most,
    // What all of them were tried at.
    output_config: { effort: "medium" as const, format: zodOutputFormat(schema) },
    system: rules,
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
    schema: kindOf(message).schema as z.ZodType<unknown>,
    limits: limitsOf(message),
  });
  return { value, model, inputTokens, outputTokens, costUsd: costUsd(inputTokens, outputTokens) };
}
