import type { Checked } from "@/components/graphs/draw";
import { count as countOf } from "./claims";

/**
 * "Median readings at three depths" was true of the three numbers copied out of the write-up. Under the whole file, with its nine depths on the foot, it is false.
 * A line under a picture that counts the steps along its foot has to give the number that is drawn; the part of it that doesn't is left out and the rest stays.
 * "Two depths were lost" counts some of them and stays, and so does a count of anything the foot doesn't hold.
 */
export function stepsSaid(g: Checked): Checked {
  const r = g.recipe,
    x = r.x ? g.data?.cols.find((c) => c.name === r.x) : undefined;
  if (!r.tested || !x) return g;
  const values = x.levels ?? [...new Set((x.v ?? []).filter((q) => q !== null).map(String))],
    n = values.length,
    /* "Distance from window, m" counts distances, and "Soil depth" depths. */
    head = (r.names[r.x!] ?? r.x!)
      .split(/[,(]|\s(?:from|of|to|in|on|at|per|for|by|since|with|below|above)\s/)[0]!
      .trim()
      .split(/\s+/)
      .at(-1)!
      .toLowerCase()
      .replace(/s$/, "");
  if (!/^[a-z]{3,}$/.test(head) || n < 2) return g;
  // Twelve weeks and the start are thirteen places along the foot, and a February nobody measured leaves eleven months: each of those counts is true of what is drawn.
  const y = (r.y ?? []).flatMap((k) => g.data!.cols.find((c) => c.name === k) ?? []),
    at = (i: number): string | null => (x.v?.[i] === null || x.v?.[i] === undefined ? null : x.levels ? x.levels[x.v[i]!]! : String(x.v[i])),
    measured = new Set((x.v ?? []).flatMap((_, i) => (at(i) !== null && y.some((c) => (c.v?.[i] ?? null) !== null) ? [at(i)!] : []))),
    start = (v: string): boolean => /^(?:start|baseline|before|opening|launch|beginning)\b/i.test(v.trim()),
    right = new Set([
      n,
      values.filter((v) => !start(v)).length,
      ...(measured.size ? [measured.size, [...measured].filter((v) => !start(v)).length] : []),
    ]);
  const said = new RegExp(
      `(?:^|\\b(?:at|over|across|from|of|for|in|on|through|along)\\s+(?:the\\s+)?)([a-z]+|\\d+)\\s+(?:[a-z]+\\s+)?${head}(?:s|es)\\b(?!\\s+(?:had|has|were|was|are|failed|showed|gave|did|could|missed|lost|only|did))`,
      "i",
    ),
    wrong = (s: string) => {
      const m = said.exec(s.trim()),
        k = m ? countOf(m[1]!) : undefined;
      return k !== undefined && k > 1 && !right.has(k);
    };
  if (!wrong(r.tested) && !r.tested.split(/[,;]\s+/).some(wrong)) return g;
  const kept = r.tested
      .split(/(?<=[,;])\s+/)
      .filter((s) => !wrong(s))
      .join(" ")
      .replace(/^(?:and|with|on)\s+/i, "")
      .replace(/[,;]\s*$/, ""),
    { tested: _t, ...rest } = r;
  return { ...g, recipe: kept.split(/\s+/).length >= 3 ? { ...rest, tested: kept.charAt(0).toUpperCase() + kept.slice(1) } : rest };
}
