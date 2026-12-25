import type { Checked } from "@/components/graphs/draw";
import { fill } from "@/components/graphs/draw/text";
import { plainName, squash } from "./num";
import type { Material } from "./read-all";
import type { Col, Table } from "./table";

/**
 * A picture code finds by itself has to hold everything the student's title names. "6 mm fell below 8 mm" says two sizes, and the same readings drawn by place
 * show neither, however true the numbers are. Asked only of pictures nobody chose: a picture the answer names is the answer's own.
 */
const low = (s: string): string => squash(s).toLowerCase(),
  esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  // A word every file has says nothing about which one is meant.
  BARE =
    /^(?:yes|no|y|n|true|false|other|none|all|total|before|after|first|second|high|low|male|female|average|mean|left|right|day|week|month|year|pass|fail|good|bad)$/i;
/** The levels of a column that the title says by name, a bare number only with its unit: "6 mm and 8 mm", "6 and 8 mm". */
function saidOf(c: Col, title: string): string[] {
  const L = [...new Set(c.raw.map(squash).filter(Boolean))];
  // A name only one row has is that row's own mark, wherever it stands. What the title can leave behind is a thing the rows are sorted by.
  if (c.made || c.type === "date" || L.length < 2 || L.length > 24 || L.length > c.raw.filter(Boolean).length / 2) return [];
  const T = low(title),
    unit = c.unit ?? /\(([^)]{1,8})\)\s*$/.exec(c.name)?.[1] ?? /[\s_](mm|cm|m|km|g|kg|ml|l|hz|khz|v|w|a|s|min|h|°c|c|%)$/i.exec(c.name.trim())?.[1];
  return L.filter((l) => {
    const w = low(l);
    if (/^-?\d+(?:\.\d+)?$/.test(w))
      return (
        !!unit &&
        new RegExp(
          `(?<![\\d.,])${esc(w)}(?:\\s*(?:,|and|or|to|than|v|vs|against|-|\u2013)\\s*\\d+(?:\\.\\d+)?)*\\s*-?${esc(low(unit))}(?![a-z])`,
        ).test(T)
      );
    return (
      w.length >= 3 && !BARE.test(w) && /\p{L}{2}|\d\s?\p{L}/u.test(w) && new RegExp(`(?<![\\p{L}\\d])${esc(w)}(?:s|es)?(?![\\p{L}\\d])`, "u").test(T)
    );
  });
}
/** Everything the picture says apart from its title: its names, its levels, its labels and what is written under it. */
function shownOn(g: Checked): { words: string; cols: string[]; nums: Set<number> } {
  const r = g.recipe,
    D = (g.data?.cols ?? []) as { name: string; levels?: string[]; text?: (string | null)[]; v?: (number | null)[]; type?: string }[];
  return {
    words: low(
      JSON.stringify([
        r.names,
        r.facts.map((f) => [f.where, f.text]),
        r.note ?? "",
        ...D.map((c) => [c.name, c.levels ?? [], [...new Set(c.text ?? [])].slice(0, 400)]),
      ]).replace(/[{}[\]"\\]/g, " "),
    ),
    cols: [...D.map((c) => low(plainName(c.name))), ...Object.values(r.names).map((n) => low(plainName(n)))],
    nums: new Set(D.filter((c) => c.type !== "group").flatMap((c) => (c.v ?? []).filter((v): v is number => v !== null))),
  };
}
/** What the title names that the picture holds nowhere. Only from the tables the picture could have been drawn from, and never a word of another column that is there. */
export function leaves(g: Checked, m: Material): string[] {
  const title = fill(g.recipe.title, g.recipe),
    on = shownOn(g),
    out = new Set<string>();
  for (const t of m.tables as Table[]) {
    if (t.from.kind === "doc-table") continue;
    for (const c of t.cols) {
      const said = saidOf(c, title);
      if (!said.length) continue;
      // Sizes tried, and not anything read: drawn as the measurement, they tell a reader what was bought.
      const measured = g.recipe.y.map((y) => low(plainName(g.recipe.names[y] ?? y)));
      if (
        said.length >= 2 &&
        said.every((l) => /^-?[\d.]+$/.test(l)) &&
        g.recipe.y.length === 1 &&
        new Set(c.raw).size <= t.n / 2 &&
        [low(plainName(c.name)), low(plainName(c.name.replace(/\s*\([^)]*\)$/, "")))].includes(measured[0]!)
      ) {
        said.forEach((l) => out.add(l));
        continue;
      }
      // The column itself is on the picture, as an axis or as groups.
      const head = low(plainName(c.name));
      if (
        head.length > 2 &&
        on.cols.some((n) => n === head) &&
        said.some((l) => (/^-?[\d.]+$/.test(l) ? on.nums.has(Number(l)) || on.words.includes(low(l)) : on.words.includes(low(l))))
      )
        continue;
      for (const l of said)
        if (!on.words.includes(low(l)) || (/^-?[\d.]+$/.test(l) && !new RegExp(`(?<![\\d.])${esc(l)}(?![\\d.])`).test(on.words))) out.add(l);
    }
  }
  // One word in two columns, a town and its team, is held once either has it.
  return [...out];
}
