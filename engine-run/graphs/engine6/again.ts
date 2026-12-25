import { TITLE_ASK, repairPick, UNSAID, type Outcome } from "./check";
import { creditOf } from "./facts";
import type { Settled } from "./card";
import { visible } from "./choose";
import { PLOT_LIMITS, type Pick } from "./recipe";
import { wordCount } from "./choose";

/** Whether the model's title, or the measure or the scale it asked for, was lost on the way to `outcome`. */
export function lost(raw: Pick | unknown, o: Outcome, m: Settled): { title: boolean; view: boolean } {
  const { pick } = repairPick(raw),
    r = o.graph?.recipe,
    ready = m.ready.find((_, i) => pick.view === `V${i + 1}`);
  const title = !r || o.questions.includes(TITLE_ASK) || !!o.lostTitle,
    bent = o.misses.some(
      (q) =>
        ["shape", "table", "column", "fit", "small", "none", "mark", "centre", "claim"].includes(q.id) && !/^(title|note|tested|line): /.test(q.what),
    );
  const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, ""),
    asked = ready ? [...ready.y, ready.x ?? ""] : [...pick.y, pick.x],
    got = new Set(r ? [...r.y, r.x ?? "", r.by ?? ""].map((n) => flat(n)) : []);
  const wide = m.tables.some((t) => t.id.toLowerCase() === pick.table.toLowerCase() && t.turnedInto);
  return { title, view: !r || (bent && !wide && asked.some((n) => n && !/^none$/i.test(n) && !got.has(flat(n)))) };
}

const PLAIN: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^is (\d+) words, over (\d+)$/, (q) => `It has ${q[1]} words and can have ${q[2]}.`],
  [/^says "(.+)", which nobody/, (q) => `Nobody says "${q[1]}" aloud. Say what happened, in everyday words.`],
  [
    /^says it didn't change, and it (went up|went down|moved)/,
    (q) => `It says the result didn't change. The rows show it ${q[1]}. Only the gap between the groups is unclear, so say that.`,
  ],
  [/^is a question or a label$/, () => "It is a label. Say what happened: subject, verb, result."],
  [/^shares no word with the write-up$/, () => "It shares no word with the write-up."],
  [/^no title$/, () => "There was no title."],
  [/^(.+) isn't in the card$/, (q) => `The card has no ${q[1]!.slice(0, 40)}.`],
  [/^(.+) isn't in the material$/, (q) => `The write-up doesn't say ${q[1]!.slice(0, 60)}.`],
  [/^holds a link or markup$/, () => "It held a link or markup."],
  [/^a number from another table$/, () => "Its number comes from another table than the graph."],
];
/**
 * One more try, sent once and only when the title or the view was lost: what was wrong in plain words, and
 * what can be used instead, in at most ninety words. `null` when nothing worth asking about was lost.
 */
export function again(m: Settled, raw: Pick | unknown, o: Outcome): string | null {
  const gone = lost(raw, o, m);
  if (!gone.title && !gone.view) return null;
  const out: string[] = [],
    room = (s: string) => wordCount([...out, s, END].join(" ")) <= PLOT_LIMITS.againWords,
    say = (s: string) => {
      if (s && room(s)) {
        out.push(s);
        return true;
      }
      return false;
    };
  const END = "Send the whole answer again.",
    r = o.graph?.recipe;
  if (gone.view) {
    const q = o.misses.find((x) => !/^(title|note|tested|line): /.test(x.what)),
      why = !q || q.id === "none" ? "" : q.what.replace(/^(\d+ rows are too few).*/, "$1 for that form").replace(/, so the graph.*$/, "");
    say(r ? `That graph couldn't be drawn${why ? `: ${why}` : ""}.` : why ? `No graph could be drawn: ${why}.` : "No graph was chosen.");
    m.ready.forEach((v, i) => {
      const p = v.mark!;
      say(`V${i + 1} is ready: "${v.form}", ${v.y.map((n) => `"${n}"`).join(" and ")}${v.x || v.by ? ` by "${v.x ?? v.by}"` : ""}, mark ${p.id}.`);
    });
    if (!m.ready.length && r)
      say(`This was drawn instead: "${r.form}" of ${r.y.map((n) => `"${n}"`).join(" and ")}${r.by || r.x ? ` by "${r.x ?? r.by}"` : ""}.`);
  }
  const t = o.misses.find((q) => q.what.startsWith("title: "));
  if (gone.title && t) {
    const what = t.what.slice(7),
      hit = PLAIN.map(([re, f]) => {
        const q = re.exec(what);
        return q && f(q);
      }).find(Boolean);
    say(`The title was refused. ${hit ?? `It ${/^(says|claims|is|isn't|has|holds)\b/.test(what) ? what : `isn't right: ${what}`}.`}`);
  }
  // The numbers of what is drawn, so the new title can hold one.
  const view = m.views.find((v) => r && v.table === r.table && v.y.join() === r.y.join() && (v.by ?? v.x) === (r.by ?? r.x)) ?? m.ready[0];
  if (view) {
    const f = [
      ...new Set([
        view.mark!,
        ...visible(m, view)
          .filter((q) => q.meets.length)
          .sort((a, b) => creditOf(b) - creditOf(a)),
      ]),
    ].filter((q) => !UNSAID.test(q.kind === "link" || q.kind === "fit" ? "correlation" : ""));
    for (const n of [4, 3, 2, 1])
      if (
        say(
          `Numbers you can use: ${f
            .slice(0, n)
            .map((q) => `${q.id} (${q.text}, ${q.words})`)
            .join("; ")}.`,
        )
      )
        break;
  }
  if (gone.title) say(`Give a title of at most ${PLOT_LIMITS.titleWords} words, with numbers only as ids in braces.`);
  return [...out, END].join(" ");
}
