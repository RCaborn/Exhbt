import { plainName } from "./num";
import { withRecasts } from "./recast";
import type { Offer } from "./forms/types";
import type { Material } from "./read-all";
import type { Col } from "./table";

/**
 * Whether an answer's name for a scale is another column's. "Figure of merit" is what the file's last column is called, so it can't be written beside the
 * background readings, however the answer pointed at them: named so, the picture would seem to be about the finding, and no check that reads its words could tell.
 */
const HOW =
  /^(?:means?|averages?|avg|medians?|sds?|se|sem|ci|std|dev|deviations?|standard|errors?|min|max|minimum|maximum|least|most|quartiles?|lower|upper|low|high|counts?|numbers?|totals?|values?|readings?|results?|scores?|measures?|measurements?|amounts?|levels?|rates?|percent|percentage|pct|shares?|per|of|the|and|or|for|each|every|by|in|on|at|to|with|from|its|their|a|an|before|after|changes?|differences?|effects?|estimates?|sizes?|time|over|as|is|was|higher|better|worse|more|less)$/;
const wordsOf = (s: string | undefined): string[] =>
    plainName(s ?? "")
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 2 && !HOW.test(w) && !/^\d+$/.test(w)),
  stem = (w: string): string => w.replace(/(?:ies|es|s|ing|ed)$/, "");
const same = (a: string, b: string): boolean => {
  const p = stem(a),
    q = stem(b);
  return p === q || (Math.min(p.length, q.length) > 3 && (p.startsWith(q) || q.startsWith(p)));
};
/** The parts that say whose a number is, or where it stands along the way: no scale is named by them. */
const PLACE = /^(?:x|t|time|name|by|across|group|set|id|lat|lon|where|n|n0|run|leg|lit)$/;
const namesOf = (c: Col): string[] => [c.name, c.say ?? "", c.alias ?? ""].flatMap((s) => wordsOf(s));

export function anothers(measure: string | undefined, o: Offer, m: Material): boolean {
  const told = wordsOf((measure ?? "").replace(/,\s*[^,\s]{1,12}$/, "")),
    all = withRecasts(m),
    t = all.tables.find((q) => q.id === o.table);
  if (!told.length || !t) return false;
  const mine = Object.entries(o.parts)
      .filter(([k]) => !PLACE.test(k))
      .flatMap(([, n]) => t.cols.filter((c) => c.name === n)),
    own = [...mine.flatMap(namesOf), ...wordsOf(o.says), ...wordsOf(t.caption), ...(typeof o.set?.yard === "string" ? wordsOf(o.set.yard) : [])];
  if (!mine.length || told.some((w) => own.some((q) => same(w, q)))) return false;
  // Two words of it, or the whole of a short name, are those of some other column that holds numbers.
  return all.tables.some((q) =>
    q.cols.some((c) => {
      if (!c.num || (q === t && mine.includes(c))) return false;
      return [c.name, c.say, c.alias].some((s) => {
        const w = wordsOf(s),
          n = w.filter((x) => told.some((y) => same(x, y))).length;
        return w.length > 0 && n >= Math.min(2, w.length) && n >= w.length * 0.6;
      });
    }),
  );
}
