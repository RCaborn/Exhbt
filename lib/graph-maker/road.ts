import { TITLE_CALL_MS, type EyeStep, type GraphAsked, type GraphRefusal, type TitleStep } from "../graph-wire";
import { AskedSchema } from "../graphs/asked-plan";
import type { Choice, Pictures, Reading, ToKeep } from "./steps";

/**
 * The road from a paper to one graph (decision 0046): Haiku plans, code draws exactly that, Haiku looks at the finished pictures
 * and takes one or none, and a plan that comes to nothing is tried once more. Never a third plan. When both plans have
 * come to nothing, code goes over what was seen of their pictures once more (`last`, ./steps.ts). Then the title of the picture that was taken is read by
 * somebody who sees it, and where they would print another, somebody else picks one of the two. So there are six requests at most. Nothing here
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
  /** The graph that was left of the pictures looked at so far, now that no better plan is to come, or null. */
  last(): ToKeep | null | Promise<ToKeep | null>;
  /** The picture that was taken, then the same under the title it has and a better one, or null where nothing is to be asked; and the graph under the title that was picked, or null where that is the one it has. */
  title(): Reading | null | Promise<Reading | null>;
  retitle(answer: unknown): Promise<Reading | null>;
  pick(answer: unknown): ToKeep | null | Promise<ToKeep | null>;
};
/**
 * `graph`: the one to keep. `none`: nothing could be drawn that shows a finding, so the person is asked for one. `stopped`: something broke or
 * was refused, so nothing is said. In both of the last two the project keeps the chart its draft gave it.
 */
export type Came = { graph: ToKeep } | "none" | "stopped";

export async function graphRoad(way: Way): Promise<Came> {
  const came = await drawn(way);
  return typeof came === "string" ? came : { graph: await titled(way, came.graph) };
}

/** How long a graph that is ready waits for its title: both calls at their longest, and a moment for the pictures. The server ends its own calls by then, but a lost connection says nothing for minutes. */
const TITLED_MS = 2 * TITLE_CALL_MS + 5_000;
/** The plan's title was written before there was a picture. The graph is right as it stands, so whatever goes wrong here, or takes too long, it keeps the title it has. */
async function titled(way: Way, graph: ToKeep): Promise<ToKeep> {
  let late = false, clock: ReturnType<typeof setTimeout> | undefined;
  const over = new Promise<null>((done) => (clock = setTimeout(() => ((late = true), done(null)), TITLED_MS)));
  const better = async () => {
    const read = await readBy(way, "title", await way.title()), both = read && (await way.retitle(read.answer));
    const picked = late ? null : await readBy(way, "pick", both);
    return picked && way.pick(picked.answer);
  };
  try {
    return (await Promise.race([better(), over])) || graph;
  } catch (e) {
    console.error("the title wasn't read", (e as Error)?.message);
    return graph;
  } finally {
    clearTimeout(clock);
  }
}
async function readBy(way: Way, step: TitleStep, asks: Reading | null): Promise<Asked | null> {
  if (!asks) return null;
  const came = await way.ask({ step, ...(await withPictures(way, asks)) });
  return came.refused ? null : came;
}
/** A question about some pictures, with the pictures. */
async function withPictures<Q extends Reading["question"]>(way: Way, { shown, question }: { shown: Shown["shown"]; question: Q }) {
  const pngs = await way.photos(shown);
  return { ...question, pictures: question.pictures.map((p, i) => ({ ...p, png: pngs[i]! })) };
}

async function drawn(way: Way): Promise<Came> {
  const { paper } = way;
  const first = await way.ask({ step: "plan", paper });
  // The service failing is worth a second try. A refusal isn't: the answer would be the same.
  if (first.refused && first.refused !== "ai") return "stopped";

  /** The first answer and the one reason it came to nothing. Neither is there when no answer came, or one that is no whole plan, as one kept from before the plan's shape changed: the server takes none like that. */
  let before: { answer: unknown; reason: string } | undefined;
  let eye: EyeStep = "eye", stands = false;
  if (!first.refused) {
    const made = await way.pictures(first.answer);
    if ("none" in made) return "none";
    const took = "shown" in made ? await look(way, eye, made) : made;
    if (took === "stopped" || "graph" in took) return took;
    if ("shown" in made) eye = "eye-again";
    stands = "stands" in took && !!took.stands;
    if (AskedSchema.safeParse(first.answer).success) before = { answer: first.answer, reason: took.cant };
  }

  if (!stands) return secondTry(way, eye, before);
  // The first picture was right and went back for a better one alone. So whatever stops the second try, the person has that graph.
  const came = await secondTry(way, eye, before).catch((e) => (console.error("the second try stopped", (e as Error)?.message), "stopped" as const));
  const graph = came === "stopped" ? await way.last() : null;
  return graph ? { graph } : came;
}

async function secondTry(way: Way, eye: EyeStep, before: { answer: unknown; reason: string } | undefined): Promise<Came> {
  const second = await way.ask({ step: "again", paper: way.paper, ...before });
  if (second.refused && second.refused !== "ai") return "stopped";
  const made = second.refused ? null : await way.pictures(second.answer);
  if (made && "shown" in made) {
    const took = await look(way, eye, made);
    if (took === "stopped" || "graph" in took) return took;
  }
  const graph = await way.last();
  return graph ? { graph } : "none";
}

/** Shows Haiku the finished pictures. When nobody has looked at them, none of them is used. */
async function look(way: Way, step: EyeStep, made: Shown): Promise<Choice | "stopped"> {
  const { answer, refused } = await way.ask({ step, ...(await withPictures(way, made)) });
  return refused ? "stopped" : way.choose(answer);
}
