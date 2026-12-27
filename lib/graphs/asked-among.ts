import { isAll, isRest } from "./asked-numbers";
import type { Checked } from "@/components/graphs/draw";
import { fill } from "@/components/graphs/draw/text";
import { darkRows, marksOf, names, said, shapeOf, share } from "@/components/graphs/draw/asked/marks";
import { read } from "./forms/all";
import { namesIn } from "./forms/kit";

/** A title that gives a row its place among the others: "came second", "behind the bus", "among the lowest". */
const PLACED = /\b(?:second|third|fourth|fifth|sixth|\d+(?:st|nd|rd|th)|middle|midway|between|among|median|typical|usual|behind|ahead of)\b/i;
/**
 * One row picked out, with another over it and another under it, and a title that says nothing of them: "23 of 36 staff disagreed they had enough planning time" in dark at 64%,
 * and a pale 68% above. Whoever sees that asks why the other row isn't the finding. Judges had seen twelve pictures with one dark row: the seven whose row was the largest or the
 * smallest were fine, and of the other five they called three wrong. Returns what to tell the next plan, or nothing. A row for all of them together is none of these.
 */
export function among(g: Checked): string | null {
  if (g.recipe.form !== "asked") return null;
  const q = read(g);
  const title = fill(g.recipe.title, g.recipe);
  if (!q || !/^(?:dots|shares)$/.test(shapeOf(q)) || PLACED.test(title)) return null;
  const list = names(q),
    dark = darkRows(q),
    marks = marksOf(q).filter((m) => m.v !== null && !isAll(list[m.row]!, list.length - 1) && !isRest(list[m.row]!)),
    size = (m: (typeof marks)[number]): number => share(q, m) ?? m.v!,
    own = marks.find((m) => m.row === dark[0]);
  if (dark.length !== 1 || !own || marks.length < 3 || new Set(marks.map((m) => m.row)).size < marks.length) return null;
  const over = marks.filter((m) => size(m) > size(own)).sort((a, b) => size(b) - size(a)),
    under = marks.filter((m) => size(m) < size(own)).sort((a, b) => size(a) - size(b));
  if (!over.length || !under.length || namesIn(list, title).some((n) => n !== list[own.row])) return null;
  const high = over.length <= under.length,
    end = (high ? over : under)[0]!,
    told = (m: (typeof marks)[number]): string => `"${list[m.row]}" (${shapeOf(q) === "shares" ? `${Math.round(size(m))}%` : said(q, m)})`;
  return `The picture picks out ${told(own)}, and ${told(end)} stands ${high ? "above" : "below"} it with no word in the title. Whoever sees that asks why ${
    high ? "the larger" : "the smaller"
  } one isn't the finding. Pick out what the project's result is about: the row that is the largest or the smallest, or the two that the title names. If its result isn't about these rows, ask for the picture that shows it.`;
}
