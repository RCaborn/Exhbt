/**
 * Names that words alone can't tell apart, read out of a title by what does: the number in "Trial 3", and the "no" in "No mentor".
 * Null where the names aren't of these kinds, or the title speaks of none of them.
 */
const NO = /^(?:no|not|non|without|un(?=[a-z]{4}))\b[\s-]*/i,
  HAS = /^(?:with|has|had)\s+/i,
  esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** "Trial 3" and "Bed 12" are named by the whole of themselves, number and all. */
function numbered(names: readonly string[], title: string): string[] | null {
  const of = names.map((n) => /^([\p{L}][\p{L}\s]*\p{L})\s+(\d+)$/u.exec(n.trim())),
    kind = of.find(Boolean)?.[1]?.toLowerCase();
  // "Week 4" and "Year 7" are places along a run, and a title gives them as when.
  if (
    !kind ||
    of.filter((m) => m?.[1]!.toLowerCase() === kind).length < 2 ||
    /^(?:day|week|month|year|term|hour|minute|quarter|stage|grade|level|age|visit|round|session|lap)s?$/.test(kind)
  )
    return null;
  const hit = names.filter(
    (_, k) =>
      of[k]?.[1]!.toLowerCase() === kind && new RegExp(`(?<![\\p{L}\\d])${esc(kind)}\\s+${of[k]![2]}(?![\\p{L}\\d]|[.,]\\d)`, "iu").test(title),
  );
  return hit.length ? hit : null;
}
/** "Mulch" and "No mulch": which of the two each mention of it is. */
function lacking(names: readonly string[], title: string): string[] | null {
  if (names.length !== 2) return null;
  const no = names.map((n) => NO.test(n.trim())),
    core = names.map((n) => n.trim().replace(NO, "").replace(HAS, "").toLowerCase().replace(/[-_]/g, " "));
  if (no[0] === no[1] || core[0] !== core[1] || !/^[\p{L}\s]{3,}$/u.test(core[0]!)) return null;
  const out = new Set<string>(),
    [has, hasnt] = no[0] ? [names[1]!, names[0]!] : [names[0]!, names[1]!];
  for (const m of title.matchAll(new RegExp(`(?<![\\p{L}\\d])${esc(core[0]!).replace(/ /g, "[\\s-]")}s?(?![\\p{L}\\d])`, "giu")))
    out.add(/\b(?:no|not|non|without|lacking|never)\b[\s-]*(?:(?:a|an|the|any|given|had|have)\s+)*$/i.test(title.slice(0, m.index)) ? hasnt : has);
  // "Longer than those without one", "than those that had none".
  if (out.size && /\b(?:without (?:one|it|any|them)|(?:had|got|given) none)\b/i.test(title)) out.add(hasnt);
  return out.size ? names.filter((n) => out.has(n)) : null;
}
/** "A - insignia cloth", "B: woven tape", "Clear film (C)": the short code that a name has beside its words. */
const CODE = /^([A-Z]{1,2}\d{0,2})\s*[-:.\u2013]\s+\S|\S\s*\(([A-Z]{1,2}\d{0,2})\)$/u;
/**
 * The names that a title says by their codes: "Tape A still held 92% of patches at 90 days, C none". By words alone "tape" would be the woven one as much. Every name but one has to have
 * a code of its own. An "A" that opens a title is the article, and "I" is whoever wrote it.
 */
export function byCode(names: readonly string[], title: string): string[] {
  const code = names.map((n) => {
      const m = CODE.exec(n.trim());
      return m?.[1] ?? m?.[2];
    }),
    said = title.replace(/^\s*A\s/, " ");
  if (names.length < 2 || new Set(code).size < code.length) return [];
  return names.filter(
    (_, k) => !!code[k] && code[k] !== "I" && new RegExp(`(?<![\\p{L}\\p{N}'\u2019-])${code[k]}(?![\\p{L}\\p{N}-])`, "u").test(said),
  );
}
export const toldApart = (names: readonly string[], title: string): string[] | null => numbered(names, title) ?? lacking(names, title);
