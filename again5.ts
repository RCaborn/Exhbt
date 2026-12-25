import type { Ask, Read } from "./copied";
import { PLAN_LIMITS } from "./plan";
import { PLOT_LIMITS } from "./recipe";

/**
 * The one follow-up message: which numbers aren't in the source or stand beside another name, which name in the
 * title isn't on the graph, and what was left out. At most ninety words, however much is wrong. `null` when nothing is.
 */
export const END = "Read the source again and send the whole object again.";
const words = (s: string): number => s.split(/\s+/).filter(Boolean).length;
const short = (s: string, most = 36): string => (s.length <= most ? s : `${s.slice(0, most - 1).replace(/[\s,;]+\S*$/, "")}…`),
  quoted = (s: string): string => `"${short(s).replace(/"/g, "'")}"`;
const SHAPES: Record<NonNullable<Ask["shape"]>, string> = {
  empty:
    "Your answer had no rows. Give one for each thing that was compared, with its numbers copied from the write-up or a table. If only a long file shows the finding, name a view of it in file instead.",
  one: "You gave one group, and shares needs two or more to compare.",
  across: "Give a name in across for every number in a row.",
  units: 'The two numbers for each thing are in different units. Give one measure for both, or use "cloud".',
  column: "The numbers aren't the ones your measure names.",
  many: `Give at most ${PLAN_LIMITS.rows} rows. When the finding needs more, name a view of the long file in file instead.`,
};

export function again5(read: Read): string | null {
  const a = read.ask;
  if (!a) return null;
  const out: string[] = [],
    fits = (s: string) => words([...out, s, END].join(" ")) <= PLOT_LIMITS.againWords,
    say = (s: string): void => {
      if (fits(s)) out.push(s);
    };
  /** As many of a list as there is room for, and how many more there are. */
  const list = (head: string, items: string[], tail = "") => {
    for (let n = Math.min(items.length, 6); n > 0; n--) {
      const more = items.length - n,
        s = `${head}${items.slice(0, n).join("; ")}${more ? `; and ${more} more` : ""}.${tail && ` ${tail}`}`;
      if (fits(s)) {
        out.push(s);
        return;
      }
    }
  };
  if (a.shape)
    say(a.shape === "column" && a.column ? `The numbers aren't the ones your measure names. Those are under ${quoted(a.column)}.` : SHAPES[a.shape]);
  const at = (n: Ask["numbers"][number]) => `${quoted(n.text)} for ${short(n.row)}${n.at ? `, ${short(n.at, 24)}` : ""}`,
    gone = a.numbers.filter((n) => !n.moved),
    moved = a.numbers.filter((n) => n.moved);
  if (moved.length === 1)
    say(
      `${quoted(moved[0]!.text)}, which you gave ${short(moved[0]!.row)}${moved[0]!.at ? ` for ${short(moved[0]!.at!, 24)}` : ""}, stands beside ${moved[0]!.under ? quoted(moved[0]!.under) : "another name"} in the source.`,
    );
  else if (moved.length)
    list(
      "These stand beside other names in the source: ",
      moved.map((n) => `${at(n)}${n.under ? ` (${short(n.under, 24)})` : ""}`),
    );
  if (gone.length === 1) say(`${at(gone[0]!)} isn't in the source.`);
  else if (gone.length) list("These aren't in the source: ", gone.map(at));
  const lost = a.names.filter((n) => !n.there),
    other = a.names.filter((n) => n.there);
  if (lost.length)
    list(
      lost.length > 1 ? "These names aren't in the source: " : "This name isn't in the source: ",
      lost.map((n) => quoted(n.name)),
    );
  if (other.length === 1) say(`${quoted(other[0]!.name)} isn't the name beside its numbers in the source. ${quoted(other[0]!.there)} is.`);
  else if (other.length)
    list(
      "These aren't the names beside their numbers: ",
      other.map((n) => `${quoted(n.name)} (the source has ${quoted(n.there)})`),
    );
  if (a.measure)
    say(
      `The source never says ${quoted(a.measure.word)}. Name the measure in its own words${a.measure.there ? `: it has ${quoted(a.measure.there)} there` : ""}.`,
    );
  if (a.title.length) list("Your title names something that isn't in rows: ", a.title.map(quoted), "Add it, or change the title.");
  if (a.words) say(a.words);
  if (a.left.length)
    list(
      "You copied fewer than half of what was compared. Left out: ",
      a.left.map((n) => short(n)),
    );
  return [...out, END].join(" ");
}
