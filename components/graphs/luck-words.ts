import { amount, dealt, handOf, rare, type Luck } from "@/lib/graphs/luck";
import { saysOf, type Says } from "@/lib/graphs/luck-says";
import type { PlotData } from "@/lib/graphs/recipe";
import type { Checked } from "./draw";

/** The words round the pile of "Could it be luck?" (decision 0057). `each` says what a dot is; a press on one says its value (depths-press.ts). */
export type DealtWords = Omit<Says, "check" | "press"> & { each: string };

/**
 * The engine's words in a reader's. Its "deal" is a card player's, and an employer reads a business deal, so on a page a
 * deal is a try and the rows are shuffled. When lib/graphs/luck-says.ts says it that way itself, nothing here matches.
 */
const plain = (t: string): string =>
  t
    .replace(/\bdeal (the .+?) out again\b/g, "shuffle $1")
    .replace(/\bTo deal again, toss\b/g, "To try it, toss")
    .replace(/\bways to deal them\b/g, "ways to shuffle them")
    .replace(/\bdeals\b/g, "tries")
    .replace(/\bdeal\b/g, "try");

const PEOPLE = /(?:person|child|pupil|student|adult|(?:^|\b)(?:wo)?man|boy|girl|patient|volunteer|participant|respondent|employee|client|customer|claimant|member|athlete|(?:play|runn|swimm|cycl|ow|driv|rid|teach|learn|vot|work)er)$/i;

/** What only the student knows, each a plain statement that is true or isn't. `one` and `many` are the engine's own names for the rows. */
function sureOf({ recipe, data }: { recipe: Checked["recipe"]; data?: PlotData }, l: Luck, one: string, many: string): string[] {
  const name = (s: string) => (l.by ? s : (recipe.names[s] ?? s)).replace(/, .*$/, ""), groups = l.by && l.way !== "signs" ? new Set(data?.cols.find((c) => c.name === l.by)?.levels).size : 0;
  return [
    one === "person" ? "Each one is a different person." : PEOPLE.test(one) ? `The ${many} are all different people.` : `Each ${one} is separate from the rest: no one person, place or batch is behind more than one of the ${many}.`,
    ...(l.way === "labels" || l.way === "shares" ? ["The numbers for both groups were collected in the same way and over the same time."] : []),
    `You chose to compare \u201c${name(l.a)}\u201d with \u201c${name(l.b)}\u201d before you saw the numbers${groups > 2 ? `, and not because they came out furthest apart of the ${groups} groups` : ""}.`,
  ];
}

/** All of them for one graph, with what is asked of the student alone (`sure`), or null where there is nothing to deal. */
export function luckWords(graph: Checked): (DealtWords & { sure: string[] }) | null {
  const says = saysOf(graph), { recipe } = graph, l = recipe.luck, data = graph.data ?? (recipe.data && "in" in recipe.data ? recipe.data.in : undefined), hand = l && data && handOf(l, data);
  if (!says || !hand) return null;
  const d = dealt(hand), n = amount(d.dealt.length, 0), { press: _made, check, ...words } = says;
  void _made;
  const one = /^This takes every (.+?) as separate/.exec(check)?.[1] ?? "row", many = /more than one of the (.+?)[,.]/.exec(check)?.[1] ?? "rows";
  const big = l.way !== "partners" ? "big" : l.as === "slope" || !l.as ? "steep" : "strong";
  const each = `Each dot is one of those ${n} ${d.every ? "ways" : "tries"}, not one ${one}.${d.as ? ` The bold one${d.as > 1 ? "s" : ""} came out as ${big} as the real one.` : ""} Press a dot to read it.`;
  // The answer first, in words that need no number and claim no proof. Where luck could do it, the engine's own sentence says so.
  const answer = !rare(d) ? "" : d.as ? "Luck alone rarely does this. " : "Luck alone hardly ever does this. ";
  return { ...words, ...inStepOf(graph, l, data, d.real, says.scale), ask: plain(says.ask), found: answer + plain(says.found), each, sure: sureOf({ recipe, data }, l, one, many) };
}

/** A slope as the graph says it: "2.5 points" for every 10% more, and not 0.25 for each 1%. */
function inStepOf({ recipe }: Checked, l: Luck, data: PlotData, real: number, scale: string): Partial<DealtWords> {
  if (l.way !== "partners" || (l.as && l.as !== "slope")) return {};
  const [xu, yu] = [l.a, l.b].map((n) => data.cols.find((c) => c.name === n)?.unit ?? "") as [string, string];
  const step = recipe.facts.map((f) => (f.kind === "slope" ? f.step : undefined)).find(Boolean) ?? recipe.set?.per;
  const times = typeof step === "number" && step > 1 ? step : 1, unit = yu === "%" ? "points" : yu, v = real * times, dp = v ? Math.max(0, Math.min(6, 1 - Math.floor(Math.log10(Math.abs(v))))) : 2;
  return { times, unit, dp, real: amount(v, dp, unit), scale: times === 1 ? scale : scale.replace(/\bfor each .*?more of /, `for every ${amount(times, 0, xu)} more of `) };
}
