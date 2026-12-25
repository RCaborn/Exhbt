import { measured } from "./measure";
import { normaliseUnit, squash } from "./num";
import type { Table } from "./table";

/** What the answer calls the scales of a view of a file: its measure, the two names across a cloud, the words for the step. */
export type Called = { measure?: string; across?: string[]; acrossName?: string };
const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ""),
  pieces = (s: string) =>
    s
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .split(/[^A-Za-z\u00c0-\u024f]+/)
      .filter((w) => w.length > 1);
/** A heading typed for a machine, or a code: "cmj_best_cm", "HRmax", "Sprint20", "PC1". */
export const typedHeading = (h: string): boolean => /_|[a-z][A-Z]|[A-Za-z]\d|^[A-Z][A-Z0-9]{1,}$/.test(h.trim());
/** Words any heading may have that a write-up needn't: they say which of several numbers it is. */
const PLAIN =
  /^(?:mean|average|avg|median|total|max|maximum|min|minimum|highest|lowest|largest|smallest|biggest|longest|shortest|fastest|slowest|most|least|best|count|number|time|date|day|days|week|month|year|value|score|rate|percent|pct|per|of|the|in|at|and|by|to|for|no|first|last|start|end|age|name|size|height|width|depth|length|distance|weight|mass|temp|temperature|speed|price|cost|share|index|before|after)$/i;
const heard = (w: string, text: string): boolean => new RegExp(`(?<![A-Za-z])${w.replace(/(?:ies|s)$/i, "")}`, "i").test(text);
/** The parts of a heading that neither the write-up nor anyone's everyday words explain. */
export const strange = (name: string, text: string): string[] =>
  pieces(name).filter((w) => !PLAIN.test(w) && !heard(w, text) && !/^(?:cm|mm|km|kg|mg|ml|ms|hz|khz|db|kn|mpa|bpm|ppm|gbp)$/i.test(w));

/** Only words like "max" and "best" are left once the strange ones go: nobody can tell what was measured. */
const WHICH =
  /^(?:mean|average|avg|median|total|max|maximum|min|minimum|highest|lowest|largest|smallest|biggest|longest|shortest|fastest|slowest|most|least|best|count|number|value|score|per|of|the|in|at|and|by|to|for|no|first|last|start|end|before|after|cm|mm|km|kg|mg|ml|ms|hz|khz|db|kn|mpa|bpm|ppm|gbp)$/i;
/** Letters nobody could read as a word: "hgs", "ssq", "vo". "Wait" is a word, whether or not the write-up uses it. */
const SHORT =
  /^(?:age|air|arm|art|bag|bed|bid|bus|car|cup|day|dog|cat|dry|ear|egg|eye|fat|fee|gap|gas|hit|ice|jam|job|kit|lap|leg|lid|map|net|oil|pay|pop|run|sea|sun|tap|tax|tea|toe|top|van|war|wet|win)$/i;
const code = (w: string): boolean => !/[aeiouy]/i.test(w) || (w.length < 4 && !SHORT.test(w));
const gone = (name: string, text: string): boolean => {
  const odd = strange(name, text).filter(code);
  return odd.length > 0 && pieces(name).every((w) => odd.includes(w) || WHICH.test(w));
};

const NTH = ["first", "second", "third", "fourth"],
  PART = /^(?:pca?|component|comp|dim|dimension)[ _.-]?([1-4])$/i;
/** "The first component holds 52% of the variation and the second 13%": what PC1 and PC2 are, in the write-up's words. */
export function component(heading: string, text: string): string | null {
  const k = PART.exec(heading.trim())?.[1];
  if (!k) return null;
  const w = NTH[Number(k) - 1]!,
    said = new RegExp(`\\bfirst\\s+(?:two\\s+)?(?:principal )?(?:components?|dimensions?)\\b`, "i").test(text);
  if (!said) return null;
  const of = /\d%\s+(of the (?:variation|variance)|of variance|of variation)/i.exec(text)?.[1],
    n = new RegExp(`\\b${w}\\b(?: principal)?(?: component| dimension)?(?: [a-z]+){0,3} (\\d{1,2}(?:\\.\\d+)?)\\s?(?:%|per cent)`, "i").exec(
      text,
    )?.[1];
  return n && of ? `${w[0]!.toUpperCase()}${w.slice(1)} component, ${n}% ${of.toLowerCase()}` : `${w[0]!.toUpperCase()}${w.slice(1)} component`;
}

/**
 * The names for a file's own headings, in the order the view asks for its columns. A heading in plain words keeps its own; one typed for a machine takes the
 * answer's word for it where the units agree, and otherwise the write-up's. A heading nobody has a word for is given as it is, so the others keep their places.
 */
export function scaleNames(
  t: Table,
  file: { form: string; x: string; y: string[]; by: string },
  a: Called,
  text: string,
  /** How a heading is spelled out where nobody has a word for it. */ spelled: (name: string) => string,
): string[] {
  const col = (n: string) => t.cols.find((c) => flat(c.name) === flat(n)),
    across = (a.across ?? []).map((n) => measured(n)),
    unit = (u?: string) => (u ? normaliseUnit(u) : ""),
    agrees = (m: { unit?: string } | undefined, h: string) => {
      const c = col(h);
      return !!m && !!c && (!m.unit || !c.unit || unit(m.unit) === unit(c.unit));
    };
  /** "Jump height, cm, and sprint time, s": both measures in one line of words, each known by its unit. */
  const halves = (all: string, [h0, h1]: string[]) => {
    for (const q of all.matchAll(/,?\s+(?:and|against|versus|vs\.?|with|by)\s+(?:the |their )?/gi)) {
      const [l, r] = [all.slice(0, q.index), all.slice(q.index + q[0].length)].map((n) => measured(n));
      for (const [m, n] of [
        [l, r],
        [r, l],
      ] as const)
        if (m?.name && n?.name && (m.unit || n.unit) && agrees(m, h0!) && agrees(n, h1!)) return [m, n];
    }
    return null;
  };
  const asked = [file.x, ...file.y].filter((n) => n && !/^none$/i.test(n)),
    two =
      across.length === asked.length && across.length > 1
        ? asked.every((h, i) => agrees(across[i], h))
          ? across
          : asked.length === 2 && asked.every((h, i) => agrees(across[1 - i], h))
            ? [across[1]!, across[0]!]
            : null
        : asked.length === 2 && !across.length
          ? halves(a.measure ?? "", asked)
          : null;
  const one = file.y.length === 1 && file.form !== "cloud" && a.measure ? measured(a.measure) : null,
    along = file.form === "time" && a.acrossName ? measured(a.acrossName) : null,
    fair = (n: string) => (n.length <= 40 && !/_/.test(n) && !gone(n, text) ? n : "");
  return asked.map((h, i) => {
    const c = col(h),
      as = c ? spelled(c.name) : h;
    if (!typedHeading(h)) return as;
    return (
      fair(
        (two ? two[i]!.name : h === file.y[0] && one && c && agrees(one, h) ? one.name : h === file.x && along ? along.name : "").replace(
          /\s*\([^)]*\)$/,
          "",
        ),
      ) || as
    );
  });
}

/** The scale of a view that nobody has a word for: a code in the heading that neither the answer nor the write-up explains. */
export function unnamed(t: Table, cols: readonly string[], names: Record<string, string>, text: string): string | null {
  for (const n of cols) {
    const c = t.cols.find((q) => q.name === n);
    if (!c || c.type === "date" || !c.num || !typedHeading(n)) continue;
    const name = names[n] ?? n;
    if (/^(?:first|second|third|fourth) component\b/i.test(name)) continue;
    if (PART.test(n) || gone(name, text)) return n;
  }
  return null;
}
/** "Audio measures set folk apart from house and drum and bass": of three groups or more, the one the title sets against the rest. */
export function setApart(title: string, levels: readonly string[]): string | null {
  const [head, tail] = squash(title).split(
      /\b(?:apart from|away from|(?:higher|lower|more|less|better|worse|faster|slower|further|larger|smaller) than|than|unlike|from the)\b/i,
    ),
    has = (s: string, l: string) => new RegExp(`(?<![A-Za-z])${l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`, "i").test(s);
  if (!head || !tail || levels.length < 3) return null;
  const first = levels.filter((l) => has(head, l)),
    rest = levels.filter((l) => has(tail, l));
  return first.length === 1 && rest.length > 0 && !rest.includes(first[0]!) ? first[0]! : null;
}
