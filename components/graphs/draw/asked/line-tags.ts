import { fitRows } from "@/lib/graphs/forms/kit";
import { personLike } from "@/lib/graphs/person";
import { r1 } from "../marks";
import { LEAD, type Graph, type Layer, type Line, type Scene } from "../scene";
import { spaced, type At, type Way } from "./line-names";
import { headingUnit } from "@/lib/graphs/num";
import { unit as withUnit } from "../text";
import { darkRows, midsOf, names, place, said, type One } from "./marks";
import { stamped, stroked, type LineLook } from "./line-looks";

/** The names of lines where the lines stand apart: what each says, where it is written and how it is joined to its line. */
export type Tag = {
  r: number;
  m: One;
  p: At;
  text: Line[];
  size: { w: number; h: number };
  /** How its line is painted, shown before the name where the lines differ by more than their shade. `bare` is a line without signs at its marks. */ look?: LineLook & {
    bare?: boolean;
  };
};
/** The width of a sample of a line, with the space after it. */
const SAMPLE = 27;

/** The name of each line, and its number at the place where it is named. `rows` says which of the names each place in `way` is for. */
export function tagsOf(
  s: Scene,
  g: Graph,
  way: Way,
  rows: readonly number[],
  all: readonly One[],
  bare = false,
  looks?: ReadonlyMap<number, LineLook>,
): Tag[] {
  const dark = darkRows(g),
    // Among averages the number of a single reading is a detail, and only the name stands there.
    alone = way.way === "order" || midsOf(g).length > 0;
  return rows.map((r, i) => {
    const name = names(g)[r]!,
      p = way.at[i]!,
      m = all.find((q) => q.k === p.i)!,
      b = dark.includes(r),
      value = said(g, m, bare),
      most = s.phone ? Math.min(108, s.w * 0.32) : 190,
      weight = b ? ("b" as const) : ("r" as const),
      one = alone ? name : `${name}\u00a0 ${value}`,
      text: Line[] =
        s.m(one, s.tag, weight) <= most
          ? [{ text: one, weight, row: true }]
          : [
              // A name cut short may lose the very words that tell it from the next.
              ...fitRows(s, name, most, weight, s.phone ? 5 : 3).map((t): Line => ({ text: t, weight, row: true })),
              ...(alone ? [] : [{ text: value, weight, ...(b ? {} : { tone: "muted" as const }) }]),
            ];
    return { r, m, p, text, size: s.size(text), ...(looks?.get(r) ? { look: looks.get(r)! } : {}) };
  });
}
/** The room at the right that the names take. */
export const tagRoom = (tags: readonly Tag[]): number => Math.max(...tags.map((t) => t.size.w)) + 26 + (tags.some((t) => t.look) ? SAMPLE : 0);

/** A short piece of the line as it is painted, before its name. */
function sample(s: Scene, layer: Layer, q: LineLook & { bare?: boolean }, x: number, y: number): void {
  s.add(layer, stroked(q, 2, `M${r1(x)} ${r1(y)}h${SAMPLE - 5}`));
  if (!q.bare) stamped(s, layer, q.tone, q.sign, [[x + (SAMPLE - 5) / 2, y]], 3.6);
}

type Plot = { L: number; R: number; top: number; F: number; at: (m: One) => [number, number] };
/** Writes the names in a column at the right, each level with its own mark, or as a key in the order the lines stand in. */
export function nameLines(s: Scene, g: Graph, tags: readonly Tag[], way: Way, o: Plot): void {
  const dark = darkRows(g),
    layerOf = (t: Tag): Layer => (dark.includes(t.r) ? "finding" : "groups"),
    first = (t: Tag) => ((t.text[0]?.size ?? s.tag) * LEAD) / 2,
    push = tags.some((t) => t.look) ? SAMPLE : 0;
  if (way.way === "order") {
    const by = [...tags].sort((a, b) => a.p.y - b.p.y),
      GAP = 4,
      tall = by.reduce((a, t) => a + t.size.h + GAP, -GAP);
    let y = Math.max(o.top, Math.min(o.F - tall, (o.top + o.F) / 2 - tall / 2));
    for (const t of by) {
      if (t.look) sample(s, layerOf(t), t.look, o.R + 14, y + first(t));
      s.write(layerOf(t), t.text, o.R + 14 + push, y, "start");
      y += t.size.h + GAP;
    }
    return;
  }
  // Where the column is too short for all of them the numbers go and the names stay.
  const room1 = o.F + 10 - (o.top - 14),
    tall = (l: readonly Tag[]) => l.reduce((a, t) => a + t.size.h + 1, 0);
  if (tall(tags) > room1)
    tags = tags.map((t) => {
      const text = t.text.filter((q) => q.row);
      return text.length === t.text.length ? t : { ...t, text, size: s.size(text) };
    });
  const y = spaced(
    tags.map((t) => o.at(t.m)[1]),
    tags.map((t) => t.size.h + 1),
    o.top - 14,
    o.F + 10,
  );
  tags.forEach((t, i) => {
    const [x, py] = o.at(t.m),
      layer = layerOf(t);
    // Behind the marks, so that a line it crosses stays whole.
    if (x < o.R - 4) s.room.line([x + 6, py], [o.R + 4, py]);
    if (x < o.R - 4 || Math.abs(y[i]! - py) > 3)
      s.line("marks", `M${r1(x + 6)} ${r1(py)}H${r1(Math.max(o.R + 4, x + 7))}L${r1(o.R + 17)} ${r1(y[i]!)}`, "gx-lead gx-tick");
    if (t.look) sample(s, layer, t.look, o.R + 20, y[i]!);
    s.write(layer, t.text, o.R + 21 + push, y[i]! - t.size.h / 2, "start", { halo: true });
  });
}

/** What the line under the title says of where the names stand. Nothing where they stand at the ends. `at` is the step in words, "3 h". */
export function waySaid(g: Graph, w: Way | null, at: string): string {
  if (!w || w.way === "ends") return "";
  const one = g.name("row") || "line",
    their = personLike(one) ? "their" : "its";
  if (w.way === "peak") return `Each ${one} is named at ${their} peak`;
  if (w.way === "low") return `Each ${one} is named at ${their} lowest`;
  if (w.way === "start") return `Each ${one} is named with ${their} first reading`;
  if (w.way === "step") return `Each ${one} is named at ${at}`;
  return `The names go from the top, as the lines stand at ${at || "the end"}`;
}

/** A place along the bottom as it is said in a sentence: "3 h", "14 March", "20 °C". */
export function stepSaid(g: Graph, at: number): string {
  const { unit } = headingUnit(g.name("at")),
    said = place(g, at);
  return g.col("at")?.levels || g.col("at")?.type === "date" || !g.name("at")
    ? said
    : withUnit(said.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, ""), unit);
}
