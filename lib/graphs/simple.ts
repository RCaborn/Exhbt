import { PLOT_LIMITS } from "./recipe";
import type { Settled } from "./card";
import type { F } from "./facts";
import { statedOf, wordCount, type Graph, type Titled } from "./choose";
import { squash, withUnit } from "./num";
import { type Said } from "./text";
import { sentenceWords } from "./halves";

/** The simple version, from numbers the write-up states, and titles in the person's own words. */
/** "pH" keeps its small p. */
export const cap = (s: string) => (/^[a-z][A-Z]/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1));

const POINTS_BACK = /\b(those|these|such|the same|the other|the former|the latter|above|below)\b/i;
const OPENS =
    /^(it|its|this|that|these|those|they|their|he|she|but|so|and|then|however|also|both|only|looking|here|there|which|even|still|or|if|for|in|on|at|as|with|when)\b/i,
  MINE = /\b(I|we|my|our|me|us)\b/;
/** One of the write-up's own sentences with its numbers turned into slots, when it can stand as a title. */
/** "The phone app was out by 3.4 cm on average and the laser by 0.4 cm": the thing each number is given to, when each has its own. */
function ahead(m: Settled, l: Said[]): string[] | null {
  const w = l[0]?.where.find((q) => !q.wary && q.under !== "table" && l.every((s) => s.where.includes(q)));
  if (!w || l.length < 2) return null;
  const put = l.map((s) => w.text.indexOf(s.text));
  if (put.some((i) => i < 0)) return null;
  const said = l.map((s, k) => {
    const from = Math.max(
      0,
      ...m.said
        .filter((q) => q.where.includes(w))
        .map((q) => w.text.indexOf(q.text) + q.text.length)
        .filter((e) => e <= put[k]!),
    );
    return [
      ...w.text
        .slice(from, put[k]!)
        .matchAll(/\bthe ([a-z]{3,}(?: [a-z]{3,})?) (?:was|were|is|are|by|at|took|gave|had|scored|reached|held|lasted)\b/gi),
    ].at(-1)?.[1];
  });
  return said.every((t) => t && !/^(?:average|mean|median|total|result|figure|number|rest|other|difference|gap)\b/i.test(t)) &&
    new Set(said).size === said.length
    ? said.map((t) => cap(t!))
    : null;
}
/** What the sentence says straight after each number, "without copper" and "with it", when every one has its own few words. */
function after(l: Said[]): string[] | null {
  const said = l.map((s) => {
    const w = s.where.find((q) => q.under !== "table")?.text ?? "",
      i = w.indexOf(s.text);
    if (i < 0) return "";
    const next = w.slice(i + s.text.length).trimStart();
    return squash(
      (s.unit && next.startsWith(s.unit) ? next.slice(s.unit.length) : w.slice(i + s.text.length))
        .replace(/^\s*(?:(?:out )?of (?:the |my |our |all )?\d+|%)/, "")
        .replace(/^\s*\u00b1\s*[\d.]+/, "")
        .replace(/^\s*[^\sa-z]*[^\s]*[/%\u00b5\u00b0][^\s]*/i, "")
        .split(/[,;:.](?=\s|$)|\s(?:and|but|while|against)\s/)[0]!,
    );
  });
  return said.every(
    (t) =>
      /[a-z]{2}/i.test(t) &&
      !/^(?:did|do|does|was|were|had|have|is|are|so|too|also)(?: (?:so|too|it))?$/i.test(t) &&
      !/\d/.test(t) &&
      wordCount(t) <= 6 &&
      t.length <= 40,
  ) &&
    new Set(said).size === said.length &&
    said.length > 1
    ? said.map((t) => t.charAt(0).toUpperCase() + t.slice(1))
    : null;
}

export function ownWords(m: Settled, vis: F[], mark: F, ok: (s: string, facts: F[], saids: Said[]) => boolean): Titled | undefined {
  const about = [mark, ...(mark.parts ?? [])],
    want = new Set(about.flatMap((f) => f.meets.map((h) => h.s)));
  let best: { t: Titled; w: number } | undefined;
  for (const s of want)
    for (const q of s.where) {
      if (
        q.wary ||
        q.under === "table" ||
        q.under.includes("limit") ||
        OPENS.test(q.text) ||
        POINTS_BACK.test(q.text) ||
        MINE.test(q.text) ||
        /[:;?()[\]"“]|\be\.g/.test(q.text)
      )
        continue;
      let text = q.text.replace(/[.!]$/, "");
      const uses: F[] = [],
        saids: Said[] = [];
      if (wordCount(text) > PLOT_LIMITS.titleWords || wordCount(text) < 4) continue;
      for (const z of m.said.filter((k) => k.where.includes(q)).sort((a, b) => b.text.length - a.text.length)) {
        const at = new RegExp(
          `(?<![\\w.{])${z.text.replace(/^−/, "[-−]").replace(/[.*+?^${}()|\\]/g, "\\$&")}(?![\\w}]|\\.\\d)(?:\\s?(?:ms|mm|cm|kg|N/mm²|m|s|g)\\b)?`,
        );
        if (!at.test(text)) continue;
        const f = vis.find((k) => k.meets.some((h) => h.s === z && h.q > 0.3) && (!k.unit || k.unit === z.unit) && !k.of);
        text = text.replace(
          at,
          f ? `{${f.id}}` : `{${m.ids(z)}} ${z.unit && !z.text.includes(z.unit) && !["points"].includes(z.unit) ? z.unit : ""}`.trim(),
        );
        if (f) uses.push(f);
        else saids.push(z);
      }
      text = squash(text);
      if (!uses.length || !ok(text, uses, saids) || wordCount(text) > PLOT_LIMITS.titleWords) continue;
      const w = s.weight + uses.length * 0.5;
      if (!best || w > best.w) best = { t: { title: cap(text), uses }, w };
    }
  return best?.t;
}

/** Two to twelve stated numbers on one scale: the ones named, or the column of the write-up's own table it leans on most, or a pair in one sentence. */
export function few(m: Settled, given?: Said[], markId?: string): Graph | null {
  let set = given ?? [];
  const alike = (a: Said, b: Said) => (a.unit ?? "") === (b.unit ?? "") && !a.of === !b.of;
  if (given && (given.length < 1 || given.some((s) => !alike(s, given[0]!)))) set = given.filter((s) => alike(s, given[0]!));
  if (!given) {
    const groups: Said[][] = [],
      cols = new Map<string, Said[]>();
    for (const s of m.said)
      if (s.role === "value" && s.name) {
        const k = s.cell ? `${s.cell[0]}|${s.cell[2]}` : `${s.name.split(", ").slice(1).join(", ")}|${s.unit ?? ""}|${!!s.of}`;
        (cols.get(k) ?? cols.set(k, []).get(k)!).push(s);
      }
    groups.push(...cols.values());
    const at = new Map<unknown, Said[]>();
    for (const s of m.said)
      if (s.role === "value" && (s.of || (s.unit && s.figs > 0)))
        for (const w of s.where) if (!w.wary && w.under !== "table") (at.get(w) ?? at.set(w, []).get(w)!).push(s);
    for (const g of at.values())
      groups.push(...[...new Set(g.map((s) => `${s.unit ?? ""}|${!!s.of}`))].map((k) => g.filter((s) => `${s.unit ?? ""}|${!!s.of}` === k)));
    // "Before, 9 of 20 finished. After it 16 of 20 did": one comparison over two sentences.
    const counts = m.said.filter((s) => s.of && s.role === "value" && s.where.some((w) => !w.wary && w.under !== "table"));
    for (const s of counts)
      for (const w of s.where) {
        const next = m.sentences[m.sentences.indexOf(w) + 1],
          b = next && counts.find((q) => q !== s && q.of === s.of && q.where.includes(next));
        if (b) groups.push([s, b]);
      }
    const good = groups.filter(
      (g) =>
        g.length >= 2 &&
        g.length <= 12 &&
        Math.max(...g.map((s) => Math.abs(s.value))) < 200 * Math.max(1e-9, Math.min(...g.map((s) => Math.abs(s.value) || 1))) &&
        g.some((s) => s.figs > 1 || s.of) &&
        !!namesOf(m, g),
    );
    set = good.sort((a, b) => weigh(b) - weigh(a) || (b[0]!.cell?.[2] ?? 0) - (a[0]!.cell?.[2] ?? 0))[0] ?? [];
  }
  set = [...new Set(set)].slice(0, 12);
  if (!set.length || (!given && set.length < 2)) return null;
  // In the order the write-up gives them, or before first.
  const seq = m.said.length && !given ? [...set].sort((a, b) => place(m, a) - place(m, b)) : set,
    called = namesOf(m, seq) ?? after(seq) ?? ahead(m, seq) ?? seq.map((s) => nameFor(s) ?? sentenceWords(s));
  if (called[0] === "After" && called[1] === "Before") {
    seq.reverse();
    called.reverse();
  }
  const ids = seq.map(m.ids),
    names: Record<string, string> = {};
  seq.forEach((_, i) => (names[ids[i]!] = called[i]!));
  const mark = markId && ids.includes(markId) ? markId : called[1] === "After" ? ids[1]! : m.ids([...seq].sort((a, b) => b.weight - a.weight)[0]!),
    unit = seq[0]!.unit,
    sl = (i: number) =>
      `{${ids[i]}}${unit && !seq[i]!.text.includes(unit) && unit !== "points" ? ` ${unit}` : ""}${seq[i]!.of ? ` of ${seq[i]!.of}` : ""}`;
  const own = seq[0]!.where.find(
    (w) =>
      !w.wary &&
      w.under !== "table" &&
      wordCount(w.text) <= PLOT_LIMITS.titleWords &&
      !OPENS.test(w.text) &&
      !POINTS_BACK.test(w.text) &&
      !MINE.test(w.text) &&
      !/[:;?()]/.test(w.text) &&
      seq.slice(0, 2).every((s) => s.where.includes(w)),
  );
  let title = own
    ? own.text.replace(/[.!]$/, "")
    : seq.length === 1
      ? `${names[ids[0]!]} ${sl(0)}`
      : `${names[ids[0]!]} ${sl(0)}, ${names[ids[seq.length - 1]!]!.replace(/^[A-Z](?=[a-z]+\b)/, (c) => c.toLowerCase())} ${sl(seq.length - 1)}`;
  if (own) for (const [i, s] of seq.entries()) title = title.replace(s.text, `{${ids[i]}}`);
  if (wordCount(title) > PLOT_LIMITS.titleWords) title = `{${ids[0]}} and {${ids[seq.length - 1]}}`;
  const recipe = {
    v: 1 as const,
    form: "few" as const,
    table: "S",
    y: ids,
    names,
    title: squash(title),
    mark,
    minis: [],
    facts: [],
    stated: seq.map((s, i) => statedOf(ids[i]!, s)),
    from: { kind: "typed" as const, file: "" },
    origin: "asked" as const,
    misses: [],
  };
  return { recipe };
}
/** A column with a nought in it is seldom the result: a nought has no size to compare with. */
const weigh = (g: Said[]) =>
  Math.round(
    100 * g.reduce((a, s, i) => a + s.weight * 0.8 ** i, 0) * (g[0]!.name ? 1.2 : 1) * (g.some((s) => s.value === 0) && !g[0]!.of ? 0.7 : 1),
  ) / 100;
const place = (m: Settled, s: Said) => {
  if (s.cell) return 1e7 + s.cell[1];
  const w = s.where[0]!,
    i = m.sentences.indexOf(w);
  return i < 0 ? 1e6 + m.said.indexOf(s) : i * 1000 + w.text.indexOf(s.text.replace(/^−/, ""));
};
const own = (s: Said) => s.where.find((w) => !w.wary && w.under !== "table") ?? s.where[0]!;
const seat = (s: Said, t: string) => {
  const m = new RegExp(`(?<![\\d.,£$€])${s.text.replace(/^−/, "").replace(/[.*+?^${}()|\\]/g, "\\$&")}(?![\\d]|[.,]\\d)`).exec(t);
  return m ? m.index : -1;
};
/** What one number is, in the write-up's own words, or nothing. A label pieced together from whatever stood near is worse than a question. */
function nameFor(s: Said): string | undefined {
  const fit = (t: string) => {
    const q = cap(squash(t));
    return q.length <= PLOT_LIMITS.nameChars &&
      !/^(?:on average|in (?:all|total|the end|fact)|with that|after that|before that)$/i.test(q) &&
      q.split(" ").length <= 6 &&
      /[a-z]{2}/i.test(q) &&
      !/[|:]|\d,\d/.test(q)
      ? q
      : undefined;
  };
  if (s.name) {
    const n = s.name.split(", ")[0]!,
      u = /\(([^)]+)\) ([\d.]+)$/.exec(n);
    return u ? withUnit(u[2]!, u[1]) : n.length <= PLOT_LIMITS.nameChars && /[a-z\d]/i.test(n) ? cap(n) : undefined;
  }
  const t = own(s).text,
    i = seat(s, t);
  if (i < 0) return undefined;
  const rest = t
    .slice(i + s.text.length)
    .replace(/^\s?of \d+(?:\s\w+)?/, "")
    .replace(/^\s?(?:%|per cent|points|seconds|minutes|hours|days|[a-zµ°²³/]{1,5}(?=\s))?\s*/i, "");
  const m = /^(?:for\s+)?((?:before|after|with|without|on|in)\s[^,.;:()]{2,34}?)(?=[,.;:]|\sand\b|\sto\b|\sbut\b|\sagainst\b|$)/i.exec(rest);
  if (m) return fit(m[1]!);
  const lead = t
      .slice(0, i)
      .replace(/,\s*$/, " ")
      .split(/[,.;:(]\s/)
      .pop()!
      .replace(/\s+(?:it|there|they)\s+(?:was|were|is|had)\s*$/i, " "),
    b =
      /^\s*(?:and\s|but\s)?((?:(?:an?|one|two|three|four|five|six|\d+)\s(?:hour|day|week|month|year)s?\s)?(?:before|after|with|without)\s\S+(?:\s\S+){0,2})\s*$/i.exec(
        lead,
      );
  return b ? fit(b[1]!) : undefined;
}
/** Names for all of them, each certain and each different, or nothing. */
function namesOf(m: Settled, g: Said[]): string[] | undefined {
  if (g.length === 2) {
    const w = g[0]!.where.find((q) => !q.wary && q.under !== "table" && g[1]!.where.includes(q));
    if (w) {
      // "Fell from 34 to 12", "91%, up from 64%", "3 of 28, against 16 of 30 before"
      const [a, b] = [...g].sort((p, q) => seat(p, w.text) - seat(q, w.text)) as [Said, Said],
        i = seat(a, w.text),
        j = seat(b, w.text),
        gap = w.text.slice(i + a.text.length, j),
        tail = w.text.slice(j + b.text.length, j + b.text.length + 24);
      if (i >= 0 && j > i && gap.length < 90) {
        const first =
          /\bfrom\s+(?:about |around |a median of )?$/i.test(w.text.slice(0, i)) && /\bto\s+(?:about |around |just )?$/i.test(gap)
            ? a
            : /\b(?:up|down)\s+from\s+(?:about )?$/i.test(gap) ||
                (/\b(?:against|compared with)\s+$/i.test(gap) && /^(?:\s\w+){0,3}\s(?:before|the year before|previously)\b/i.test(tail))
              ? b
              : undefined;
        if (first) return g.map((s) => (s === first ? "Before" : "After"));
      }
    }
  }
  const n = g.map(nameFor);
  return n.every((q) => q) && new Set(n).size === n.length ? (n as string[]) : undefined;
}
