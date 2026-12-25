import type { Checked } from "@/components/graphs/draw";
import { fill } from "@/components/graphs/draw/text";
import type { Fault } from "./means";
import type { Table } from "./table";

/**
 * What holds for every form, whoever drew it: rows that are all equal are no picture, the point that is marked is the one the title speaks of, the thing the sentence
 * is about is the dark one, and a group's code gives way to the words the write-up has for it.
 */

type Cols = NonNullable<Checked["data"]>["cols"];
const colOf = (cols: Cols, name?: string) => cols.find((c) => c.name === name);
/** The numbers of a column as they are measured: whole counts of its last decimal place are how they are kept. */
const valuesOf = (c: Cols[number]): (number | null)[] => (c.v as (number | null)[]).map((v) => (v === null ? null : v / 10 ** (c.dp ?? 0)));

/** Two rows or more that all have the same number: every mark is as long as every other, and the reader learns nothing by comparing them. */
export function allEqual(g: Checked): Fault | null {
  const r = g.recipe;
  if (!g.data || r.set || r.minis.length || g.data.rows < 2 || !["marks", "time", "shares"].includes(r.form)) return null;
  const rows = r.form === "time" ? colOf(g.data.cols, r.x) : colOf(g.data.cols, r.by ?? r.x);
  // Only a picture of the rows themselves, one mark for each: a crowd of readings has a shape of its own.
  if (!rows?.levels || new Set(rows.v).size !== g.data.rows) return null;
  const ys = r.y.flatMap((y) => {
    const c = colOf(g.data!.cols, y);
    return c && !c.levels ? [valuesOf(c)] : [];
  });
  if (!ys.length) return null;
  // Of a share, the part and its whole are two columns and one length.
  const seen = r.form === "shares" && ys.length > 1 ? [ys[0]!.map((v, i) => (v === null || !ys[1]![i] ? null : v / ys[1]![i]!))] : ys,
    all = seen.flat().filter((v): v is number => v !== null);
  if (all.length < 2 || all.some((v) => Math.abs(v - all[0]!) > 1e-9)) return null;
  return { rule: "M7", what: `all ${all.length} numbers are the same, and marks of one length say nothing` };
}

const PAST =
    /\b(?:past|over|above|beyond|exceed\w*|passe[ds]|pass|reach\w*|cross\w*|broke(?: through)?|breach\w*|topped|hit|met|cleared|went (?:over|above)|below|under|beneath|short of)\b/i,
  /** "Reached 80 dB on the second night", "in week 4", "by noon": the title says when, so the first step to get there is the one it means. */ WHEN =
    /\b(?:on|by|in|at|from|after|within|before)\s+(?:the\s+|only\s+|just\s+|its\s+)?(?:(?:first|second|third|fourth|fifth|sixth|seventh|last|\d+(?:st|nd|rd|th)?|one|two|three|four|five|six|seven|eight|nine|ten)\s+)?(?:seconds?|minutes?|hours?|days?|nights?|mornings?|weeks?|weekends?|months?|quarters?|terms?|years?|laps?|rounds?|sessions?|noon|midnight|january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
  STAYS = /\b(?:never|not|nor|no|without|still|stayed|stays|kept|remained|remains|held|almost|nearly|just (?:under|below|short))\b|n['\u2019]t\b/i;
/** "Over the year" and "over twelve weeks" are how long it took, and pass nothing. */
const LENGTH =
  /\bover (?:(?:the|a|an|its|their|this|that|all|last|first|next|past|whole|course|of|\d+|two|three|four|five|six|seven|eight|nine|ten|twelve) ){0,4}(?:time|seconds?|minutes?|hours?|days?|nights?|weeks?|weekends?|months?|quarters?|terms?|seasons?|years?|decades?|century|centuries|springs?|summers?|autumns?|winters?|period|study|tests?|runs?|experiment)\b/gi;
/** Whether a title says that something went past its level, and not that it never did. */
export const wentPast = (title: string): boolean => PAST.test(title.replace(LENGTH, " ")) && !STAYS.test(title);
/**
 * A line and a level it went past: the point marked is the furthest one beyond the level, or, where the title says when, the first one to get there. A point the
 * title names or that is already beyond the level stays, and so does everything under a title that says the level was never reached.
 */
export function atLevel(g: Checked): Checked {
  const r = g.recipe,
    title = fill(r.title, r);
  if (!g.data || r.form !== "time" || r.guide?.kind !== "level" || r.guide.axis !== "y" || r.y.length !== 1 || !r.x || !wentPast(title)) return g;
  const x = colOf(g.data.cols, r.x),
    y = colOf(g.data.cols, r.y[0]),
    by = r.by ? colOf(g.data.cols, r.by) : undefined,
    level = [...r.facts, ...r.stated].find((f) => f.id === r.guide!.at)?.value,
    mark = r.facts.find((f) => f.id === r.mark);
  if (!x?.levels || !y || level === undefined || !mark || mark.kind !== "value" || r.title.includes(`{${mark.id}}`)) return g;
  const lines = by?.levels ?? [""],
    k = lines.length === 1 ? 0 : lines.indexOf(r.strong ?? "");
  if (k < 0) return g;
  const V = valuesOf(y),
    at = V.flatMap((v, i) => (v !== null && x.v?.[i] != null && (!by || by.v?.[i] === k) ? [{ v, i, x: x.v[i]! }] : [])).sort((a, b) => a.x - b.x);
  if (at.length < 3 || at.some((q, j) => j > 0 && q.x === at[j - 1]!.x)) return g;
  const down = /\b(?:below|under|beneath|short of)\b/i.test(title) || at[0]!.v > level,
    there = at.filter((q) => (down ? q.v <= level : q.v >= level));
  // A line that starts beyond its level never crosses it in the picture, and one that never gets there has another story.
  if (!there.length || there[0] === at[0] || there.some((q) => Math.abs(q.v - mark.value) < 1e-9)) return g;
  const far = there.reduce((a, b) => ((down ? b.v < a.v : b.v > a.v) ? b : a)),
    to = WHEN.test(title) ? there[0]! : far,
    step = x.levels[to.x]!,
    text = (y.say?.[to.i] || `${to.v.toFixed(y.dp ?? 0).replace(/^-/, "\u2212")}`) as string,
    unit = /^[-\u2212]?[\d.,]+(.*)$/.exec(mark.text)?.[1] ?? "",
    where = `${by && r.by ? `${r.by} = ${lines[k]} and ` : ""}${r.x} = ${step}`;
  const own = { ...mark, where, value: to.v, text: text.endsWith(unit) ? text : text + unit };
  delete own.say;
  delete own.pm;
  return { ...g, recipe: { ...r, facts: r.facts.map((f) => (f.id === mark.id ? own : f)) } };
}

const THAN =
  /\b(?:than|beats?|beat|overtook|overtakes|outsold|outsells|outperform\w*|outpaced?|outlast\w*|outscored|outnumber\w*|outweigh\w*|ahead of|behind|against|versus|vs\.?|over|as (?:\w+ )?as|twice|double|half|trailed|led|like|unlike|above|below|from|exceed\w*|passed|matched|won)\b/i;
const escaped = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/**
 * Of two things the title names, the one the sentence is about: its subject. "Clay held more water than sand" is about clay, and so is "Unlike sand, clay stayed wet".
 * Nothing where the two aren't set against each other, or where the title is about both.
 */
export function subjectOf(title: string, names: readonly string[]): number | null {
  if (names.length !== 2) return null;
  const at = names.map((n) => title.search(new RegExp(`(?<![\\p{L}\\p{N}])${escaped(n.trim())}(?![\\p{L}\\p{N}])`, "iu")));
  if (at.some((i) => i < 0) || at[0] === at[1]) return null;
  const first = at[0]! < at[1]! ? 0 : 1,
    lead = title.slice(0, at[first]!),
    middle = title.slice(at[first]! + names[first]!.trim().length, at[1 - first]!),
    /* What stands in a clause before the sentence is what it is set against. */ aside =
      /^\s*(?:unlike|compared (?:with|to)|next to|beside|against|while|whereas|although|though|where)\b[^,]*$/i.test(lead) && /,/.test(middle);
  if (aside) return 1 - first;
  // "Both clay and sand", "clay and sand": the sentence is about the two of them.
  if (/^\s*(?:and|or|&|,|to|nor)\s*(?:the\s+)?$/i.test(middle) || /\bboth\b/i.test(lead)) return null;
  // "More people chose tea than coffee" has its subject before both.
  return THAN.test(middle) ? first : null;
}

const CODE = /^(?:(?:cond(?:ition)?|group|grp|arm|treatment|type|set|class|level|version|cell)[\s._-]*)?(?:\d{1,2}|[a-z])$/i,
  /** Words for whoever was counted, which are no group's name. */ ANYBODY =
    /^(?:people|persons?|students?|pupils?|children|adults?|participants?|patients?|respondents?|responses?|answers?|cases?|rows?|records?|items?|readings?|samples?|women|men|of|were|was|and|in|from|had|who|were|years?|days?|hours?|minutes?|weeks?|months?|per)\b/i;
/** What somebody did or how it went is an outcome that happens to be as many: "24 slept badly and 36 slept well". */
const DID =
  /^(?:\p{L}{3,}ed|slept|had|has|have|said|felt|gave|took|got|went|came|made|did|chose|knew|told|saw|heard|won|lost|broke|fell|rose|grew|kept|left|ate|drank|ran|wrote|read|met|got|never|always|often|not|no|more|less|fewer|over|under|above|below|at)\b/iu;
/**
 * "That left 127 (59 plain page, 68 scarcity page)": a group that is only a number in the file is the one the write-up counts just as many of. It holds only where
 * every group is found so, no two are of one size, and one sentence has them all. It doesn't hold where the write-up calls the groups by their numbers itself, or where
 * another column of the file has the same counts, since the words may be that one's.
 */
export function namedByCount(tables: readonly Table[], sentences: readonly { text: string }[]): void {
  for (const t of tables)
    for (const c of t.cols) {
      if (c.made || !c.levels || !c.lv || c.levels.length < 2 || c.levels.length > 5 || !c.levels.every((l) => CODE.test(l.trim()))) continue;
      const n = c.levels.map((_, k) => c.lv!.reduce((a, v, i) => a + (v === k && t.keep[i] !== 0 ? 1 : 0), 0));
      if (n.some((q) => q < 5) || new Set(n).size < n.length) continue;
      const all = sentences.map((s) => s.text).join(" "),
        bare = (l: string) => l.trim().replace(/^[a-z]+[\s._-]*(?=\d|[a-z]$)/i, ""),
        size = (d: (typeof t.cols)[number]) =>
          d
            .levels!.map((_, k) => d.lv!.reduce((a, v, i) => a + (v === k && t.keep[i] !== 0 ? 1 : 0), 0))
            .sort((a, b) => a - b)
            .join();
      if (
        c.levels.every((l) =>
          new RegExp(`\\b(?:group|condition|arm|cell|set|type|class|version)s? (?:\\w+ and )?${escaped(bare(l))}\\b`, "i").test(all),
        )
      )
        continue;
      if (t.cols.some((d) => d !== c && !d.made && d.levels && d.lv && d.levels.length === c.levels!.length && size(d) === size(c))) continue;
      const found = new Set<string>();
      let to: string[] | null = null;
      for (const { text } of sentences) {
        const got = n.map((q) => {
          const m = [
            ...text.matchAll(
              new RegExp(
                `(?<![\\d.,])${q} (?:in the |on the |saw the |got the |with the )?(\\p{L}[\\p{L}\\d'\u2019-]*(?: [\\p{L}\\d'\u2019-]+){0,3})(?=\\s*(?:[,;.)]|$| and \\d))`,
                "giu",
              ),
            ),
          ];
          return m.length === 1 && !ANYBODY.test(m[0]![1]!) && !DID.test(m[0]![1]!) ? m[0]![1]! : "";
        });
        if (got.every(Boolean) && new Set(got.map((w) => w.toLowerCase())).size === got.length) {
          found.add(got.join("|").toLowerCase());
          to = got;
        }
      }
      if (!to || found.size !== 1) continue;
      c.levels = to.map((w) => w[0]!.toUpperCase() + w.slice(1));
      c.type = "group";
      // "Cond" and "Grp" are said as what they are.
      if (/^(?:cond|grp|gp)$/i.test(c.name.trim())) c.say = "Group";
      delete c.num;
      delete c.ordered;
      c.raw = c.raw.map((w, i) => (c.lv![i]! < 0 ? w : c.levels![c.lv![i]!]!));
    }
}

const FOLD: [RegExp, number][] = [
  [/\b(?:(?:twice|double|two times) (?:as|the|that|more)|half as|doubl(?:ed|es|ing)|halv(?:ed|es|ing)|twofold)\b/i, 2],
  [/\b(?:three times (?:as|the|that|more)|a third as|(?:tripl|trebl)(?:ed|es|ing)|threefold)\b/i, 3],
  [/\b(?:four times (?:as|the|that|more)|a quarter as|quadrupl(?:ed|es|ing)|fourfold)\b/i, 4],
  [/\b(?:five times (?:as|the|that|more)|fivefold)\b/i, 5],
  [/\b(?:ten times (?:as|the|that|more)|tenfold)\b/i, 10],
];
/**
 * "The day shift packed three times as many boxes": how many times one number is another has to come out against at least one of the others, or against all of
 * them together. Null where the title says no such thing, or where it holds.
 */
export function timesOff(title: string, lead: number, others: readonly number[]): string | null {
  const [re, want] = FOLD.find(([re]) => re.test(title)) ?? [null, 0],
    at = re?.exec(title);
  if (!at || !(lead > 0)) return null;
  const by = title.slice(0, at.index),
    R = others.filter((o) => o > 0).map((o) => Math.max(o / lead, lead / o)),
    past = /\b(?:over|more than|at least|above|under|less than)\s*$/i.test(by),
    short = /\b(?:nearly|almost|not quite)\s*$/i.test(by),
    loose = /\b(?:about|around|roughly|close to)\s*$/i.test(by),
    fits = (r: number) =>
      past ? r > want * 0.995 && r <= want * 1.7 : short ? r >= want * 0.8 && r < want * 1.005 : Math.abs(r - want) <= want * (loose ? 0.25 : 0.12);
  return !R.length || R.some(fits) ? null : `"${at[0]}" doesn't match the numbers`;
}
