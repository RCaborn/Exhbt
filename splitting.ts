import type { Material, Offer } from "./forms/types";
import { namesIn } from "./forms/kit";

/** Words that set one group against another. */
const AGAINST =
  /\b(?:than|against|versus|vs\.?|compared|while|whereas|but|outlast\w*|outliv\w*|outperform\w*|beat|both|either|neither|differ\w*|gap|apart|more|less|fewer|longer|sooner|better|worse|faster|slower|most|least)\b/i;
/** "Mentor" and "No mentor", or "Yes" and "No": two groups that only a "no" tells apart. What they have or haven't got, or null for any other two. */
const LACKS = /^(?:no|not|non|none|without|un(?=[a-z]{4})|yes|with|had|has|0|1|n|y|false|true)\b[\s-]*/i;
function having(levels: readonly string[], head: string): string[] | null {
  if (levels.length !== 2) return null;
  const core = levels.map((l) => l.replace(/_/g, " ").trim().replace(LACKS, "").toLowerCase());
  if (core[0] !== core[1]) return null;
  const w = (core[0] || head.replace(/_/g, " ").toLowerCase()).match(/[a-z]{4,}/g);
  return w && w.map((q) => q.replace(/s$/, "")).filter((q) => !/^(?:with|whether|have|been|group|given|used|took)$/.test(q));
}
/** Both sides of it are spoken of: "with a mentor ... without one", "mentored learners ... than the rest". */
const SIDES = /\b(?:than|against|versus|vs\.?|compared|without|while|whereas|but|either|both|neither)\b/i;
/**
 * A title that sets one group against another, over the offer that draws everybody as one line: the picture has no line for either of them, and nobody could see
 * what the title says. Where the same table has the same picture split by the very column those groups are in, that one is drawn first. A title about everybody
 * keeps the one line, and so does a title that names a group no column holds.
 */
export function split(list: Offer[], title: string, m: Material): Offer[] {
  const one = list[0];
  if (!one || one.view || one.parts.name) return list;
  const t = m.tables.find((q) => q.id === one.table),
    by = list.find((o) => {
      if (o === one || o.form !== one.form || o.table !== one.table || !o.parts.name) return false;
      const levels = t?.cols.find((c) => c.name === o.parts.name)?.levels ?? [],
        named = namesIn(
          levels.map((l) => l.replace(/_/g, " ")),
          title,
        ).length;
      if (named > 1 || (named === 1 && AGAINST.test(title))) return true;
      const what = SIDES.test(title) ? having(levels, o.parts.name) : null,
        low = title.toLowerCase();
      return !!what?.length && what.some((w) => new RegExp(`\\b${w}`).test(low));
    });
  return by ? [by, ...list.filter((o) => o !== by)] : list;
}
