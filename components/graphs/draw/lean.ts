import type { Recipe } from "@/lib/graphs/recipe";

/** The scale's title without what the page has already: "by hour of shift", where the axis below is the hour of shift, and a last part after a comma that is no unit and no way to read it. */
function lessOf(r: Recipe, t: string): string {
  const along = (r.x ? (r.names[r.x] ?? r.x) : "")
      .replace(/\([^)]*\)/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase(),
    by = along ? t.toLowerCase().indexOf(` by ${along}`) : -1;
  if (by > 0) return t.slice(0, by) + t.slice(by + 4 + along.length);
  const m = /^(.+), ([^,]+)$/.exec(t);
  return m &&
    m[1]!.split(" ").length > 2 &&
    m[2]!.split(" ").length > 1 &&
    !/\b(?:higher|lower|more|less|better|worse|averages?|means?|medians?|per|out of|in|thousands?|millions?|billions?|hundreds?|tens|number|share|adjusted|log|not)\b|[%\u00b0/]/i.test(
      m[2]!,
    )
    ? m[1]!
    : t;
}
/** Which of the scale's titles have something to give up: what each is under, what it was and what is left. */
export const leaner = (r: Recipe): [string, string, string][] =>
  [...r.y, "scale"].flatMap((k): [string, string, string][] => {
    const had = r.names[k] ?? (k === "scale" ? "" : k),
      now = had && lessOf(r, had);
    return now === had ? [] : [[k, had, now]];
  });
export const lean = (r: Recipe): Recipe => {
  const L = leaner(r);
  return L.length ? { ...r, names: { ...r.names, ...Object.fromEntries(L.map(([k, , now]) => [k, now])) } } : r;
};
