import { fitRows } from "@/lib/graphs/forms/kit";
import { personLike } from "@/lib/graphs/person";
import { r1 } from "../marks";
import type { Graph, Layer, Line, Scene } from "../scene";
import { spaced, type At, type Way } from "./line-names";
import { headingUnit } from "@/lib/graphs/num";
import { unit as withUnit } from "../text";
import { darkRows, names, place, said, type One } from "./marks";

/** The names of lines where the lines stand apart: what each says, where it is written and how it is joined to its line. */
export type Tag = { r: number; m: One; p: At; text: Line[]; size: { w: number; h: number } };

/** The name of each line, and its number at the place where it is named. `rows` says which of the names each place in `way` is for. */
export function tagsOf(s: Scene, g: Graph, way: Way, rows: readonly number[], all: readonly One[], bare = false): Tag[] {
  const dark = darkRows(g);
  return rows.map((r, i) => {
    const name = names(g)[r]!,
      p = way.at[i]!,
      m = all.find((q) => q.k === p.i)!,
      b = dark.includes(r),
      value = said(g, m, bare),
      most = s.phone ? Math.min(108, s.w * 0.32) : 190,
      weight = b ? ("b" as const) : ("r" as const),
      one = way.way === "order" ? name : `${name}\u00a0 ${value}`,
      text: Line[] =
        s.m(one, s.tag, weight) <= most
          ? [{ text: one, weight, row: true }]
          : [
              ...fitRows(s, name, most, weight, 2).map((t): Line => ({ text: t, weight, row: true })),
              ...(way.way === "order" ? [] : [{ text: value, weight, ...(b ? {} : { tone: "muted" as const }) }]),
            ];
    return { r, m, p, text, size: s.size(text) };
  });
}
/** The room at the right that the names take. */
export const tagRoom = (tags: readonly Tag[]): number => Math.max(...tags.map((t) => t.size.w)) + 26;

type Plot = { L: number; R: number; top: number; F: number; at: (m: One) => [number, number] };
/** Writes the names in a column at the right, each level with its own mark, or as a key in the order the lines stand in. Says where each is joined. */
export function nameLines(
  s: Scene,
  g: Graph,
  tags: readonly Tag[],
  way: Way,
  o: Plot,
): { name: string; x: number; y: number; by: "mark" | "order" }[] {
  const dark = darkRows(g),
    own = (t: Tag) => names(g)[t.r]!;
  if (way.way === "order") {
    const by = [...tags].sort((a, b) => a.p.y - b.p.y),
      lines = by.flatMap((t) => t.text),
      size = s.size(lines);
    s.write("groups", lines, o.R + 14, Math.max(o.top, Math.min(o.F - size.h, (o.top + o.F) / 2 - size.h / 2)), "start");
    return by.map((t) => ({ name: own(t), x: o.L + t.p.x * (o.R - o.L), y: o.top + t.p.y * (o.F - o.top), by: "order" }));
  }
  const y = spaced(
    tags.map((t) => o.at(t.m)[1]),
    tags.map((t) => t.size.h + 1),
    o.top - 14,
    o.F + 10,
  );
  return tags.map((t, i) => {
    const [x, py] = o.at(t.m),
      layer: Layer = dark.includes(t.r) ? "finding" : "groups";
    // Behind the marks, so that a line it crosses stays whole.
    if (x < o.R - 4) s.room.line([x + 6, py], [o.R + 4, py]);
    if (x < o.R - 4 || Math.abs(y[i]! - py) > 3)
      s.line("marks", `M${r1(x + 6)} ${r1(py)}H${r1(Math.max(o.R + 4, x + 7))}L${r1(o.R + 17)} ${r1(y[i]!)}`, "gx-lead gx-tick");
    s.write(layer, t.text, o.R + 21, y[i]! - t.size.h / 2, "start", { halo: true });
    return { name: own(t), x, y: py, by: "mark" };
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
