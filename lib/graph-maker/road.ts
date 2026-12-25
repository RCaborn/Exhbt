import type { EyeStep, GraphAsked, GraphRefusal } from "../graph-wire";
import type { Choice, Pictures, ToKeep } from "./steps";

/**
 * The road from a paper to one graph (decision 0046): Haiku plans, code draws exactly that, Haiku looks at the finished pictures
 * and takes one or none, and a plan that comes to nothing is tried once more. At most four calls and never a third plan. Nothing here
 * touches a page or the network, so what happens when a step fails is tried without either (e2e/graphs-planning.spec.ts).
 */

type Shown = Extract<Pictures, { shown: unknown }>;
export type Asked = { answer?: unknown; refused?: GraphRefusal };
export type Way = {
  paper: string;
  ask(body: GraphAsked): Promise<Asked>;
  pictures(answer: unknown): Promise<Pictures>;
  /** The pictures as PNGs in base64, in the same order. It throws where the browser can't make one that can be trusted. */
  photos(made: Shown["shown"]): Promise<string[]>;
  choose(answer: unknown): Choice | Promise<Choice>;
};
/**
 * `graph`: the one to keep. `none`: nothing could be drawn that shows a finding, so the person is asked for one. `stopped`: something broke or
 * was refused, so nothing is said. In both of the last two the project keeps the chart its draft gave it.
 */
export type Came = { graph: ToKeep } | "none" | "stopped";

export async function graphRoad(way: Way): Promise<Came> {
  const { paper } = way;
  const first = await way.ask({ step: "plan", paper });
  // The service failing is worth a second try. A refusal isn't: the answer would be the same.
  if (first.refused && first.refused !== "ai") return "stopped";

  /** The first answer and the one reason it came to nothing. Neither is there when no answer came. */
  let before: { answer: unknown; reason: string } | undefined;
  let eye: EyeStep = "eye";
  if (!first.refused) {
    const made = await way.pictures(first.answer);
    if ("none" in made) return "none";
    const took = "shown" in made ? await look(way, eye, made) : made;
    if (took === "stopped" || "graph" in took) return took;
    if ("shown" in made) eye = "eye-again";
    before = { answer: first.answer, reason: took.cant };
  }

  const second = await way.ask({ step: "again", paper, ...before });
  if (second.refused) return second.refused === "ai" ? "none" : "stopped";
  const made = await way.pictures(second.answer);
  if (!("shown" in made)) return "none";
  const took = await look(way, eye, made);
  return took === "stopped" || "graph" in took ? took : "none";
}

/** Shows Haiku the finished pictures. When nobody has looked at them, none of them is used. */
async function look(way: Way, step: EyeStep, { shown, question }: Shown): Promise<Choice | "stopped"> {
  const pngs = await way.photos(shown);
  const { answer, refused } = await way.ask({ step, ...question, pictures: question.pictures.map((p, i) => ({ ...p, png: pngs[i]! })) });
  return refused ? "stopped" : way.choose(answer);
}
