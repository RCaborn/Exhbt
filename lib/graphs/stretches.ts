import type { Checked } from "@/components/graphs/draw";
import type { Material } from "./read-all";
import { written } from "./written";

/**
 * "Fines cut late returns, then it faded" is told by three numbers: before, soon after, and at the end. Where a title says something changed at an event and then went back,
 * the line it is about carries those levels, each over its own steps, in place of its first and last reading, which say nothing of the turn. The write-up's own averages come first,
 * where its stretches of steps give them; else it is the average before, the furthest step after and the last.
 */

const BACK =
    /\b(?:then|but|before|though|until|only (?:for|to))\b.*\b(?:faded|fading|wore off|worn off|wearing off|rebound(?:ed|ing)|bounc(?:ed|ing) back|tail(?:ed|ing) off|peter(?:ed|ing) out|(?:crept|creeping|climbed|climbing|slipped|slipping|slid|sliding|drifted|drifting|came|coming|went|going|fell|falling|rose|rising|swung) (?:back|again)|returned|returning|recovered|recovering|reversed|(?:didn['\u2019]t|did not) (?:last|hold))\b/i,
  NOT = /\b(?:never|without|no sign of|not) (?:\w+ )?(?:fad|w[oe]r|rebound|bounc|creep|crept|climb|slip|slid|return|recover|revers|tail|peter)/i;
/** What a level's `set.levels` holds, three numbers each: the value, the first step it covers and the last. */
export type Level = { v: number; from: number; to: number };
export const levelsIn = (l: readonly number[]): Level[] =>
  Array.from({ length: Math.floor(l.length / 3) }, (_, i) => ({ v: l[i * 3]!, from: l[i * 3 + 1]!, to: l[i * 3 + 2]! }));

const mean = (l: readonly number[]) => l.reduce((a, b) => a + b, 0) / l.length;
type R = { x: number; y: number; row: number };
/** The averages the write-up gives for stretches of steps ("14.0% in weeks 5 to 7") that come out of these rows, as they stand or as one share of all of them together. */
function stated(m: Material, table: string, rows: readonly R[], name: string | null, others: readonly string[]): Level[] {
  const t = m.tables.find((q) => q.id === table),
    nums = (t?.cols ?? []).filter((c) => c.num && !c.made && c.type === "number"),
    /* The two columns the drawn share is worked out from. */
    pair = nums.flatMap((a) =>
      nums
        .filter((b) => b !== a && rows.length > 0 && rows.every((r) => Math.abs((100 * a.num![r.row]!) / b.num![r.row]! - r.y) < 0.06))
        .map((b) => [a, b] as const),
    )[0],
    out: Level[] = [];
  for (const s of m.sentences)
    for (const w of written(s.text)) {
      const h =
        /^[^\d.,;]{0,14}?\b(?:in|over|across|during|for|through|between)\s(?:the\s)?[a-z]+\s(\d{1,4})\s?(?:to|and|-|\u2013|through)\s?(\d{1,4})\b/i.exec(
          s.text.slice(w.end),
        );
      if (!h) continue;
      const [a, b] = [Number(h[1]), Number(h[2])],
        q = rows.filter((r) => r.x >= a && r.x <= b);
      if (b <= a || !q.length) continue;
      if (name) {
        // The name said last before the number is the one it belongs to.
        const by = s.text.slice(0, w.at).toLowerCase(),
          at = by.lastIndexOf(name.toLowerCase());
        if (at < 0 || others.some((o) => by.lastIndexOf(o.toLowerCase()) > at)) continue;
      }
      const near = (v: number) => Math.abs(v - w.v) <= 0.5 * 10 ** -w.dp + 1e-9,
        all = pair ? (100 * q.reduce((n, r) => n + pair[0].num![r.row]!, 0)) / q.reduce((n, r) => n + pair[1].num![r.row]!, 0) : NaN;
      if (near(mean(q.map((r) => r.y))) || near(all)) out.push({ v: w.v, from: a, to: b });
    }
  return out;
}

/** "Fines and texts cut ...": what was done, from the title, where the write-up says it of the step the upright line stands at. */
function doneAt(title: string, step: number, m: Material): string | null {
  const who =
    /^(.{3,40}?)\s(?:cut|cuts|lowered|raised|lifted|reduced|halved|doubled|boosted|slowed|sped up|brought|sent|pushed|drove|made|helped|shrank)\b/i
      .exec(title)?.[1]
      ?.replace(/^(?:the|a|an)\s/i, "");
  if (!who || who.split(/\s+/).length > 5) return null;
  const words = (who.toLowerCase().match(/[a-z]{4,}/g) ?? []).map((w) => w.replace(/s$/, "")),
    there = m.sentences.some((s) => {
      const low = s.text.toLowerCase();
      return (
        new RegExp(`\\b(?:week|day|month|year|term|session|round|in|from|on|after|since)\\s${step}\\b`).test(low) &&
        words.some((w) => low.includes(w))
      );
    });
  return words.length && there ? who.charAt(0).toUpperCase() + who.slice(1) : null;
}

export function withLevels(g: Checked, m: Material): Checked {
  const r = g.recipe,
    title = r.title.replace(/\{[^}]*\}/g, "");
  if (r.form !== "time" || r.small || r.y.length !== 1 || r.window || !g.data || !BACK.test(title) || NOT.test(title)) return g;
  const col = (n?: string) => g.data!.cols.find((c) => c.name === n),
    val = (n: string | undefined, i: number) => {
      const c = col(n),
        v = c?.v?.[i];
      return v === null || v === undefined ? null : c!.type === "group" || c!.levels ? v : v / 10 ** (c!.dp ?? 0);
    },
    by = col(r.by),
    x = col(r.x),
    at = r.guide?.axis === "x" ? [...r.facts, ...r.stated].find((f) => f.id === r.guide!.at) : null,
    event = at && typeof at.value === "number" ? at.value : null;
  if (event === null || !x || x.type === "date") return g;
  // The line the title is about: the one of the two it names.
  const names = by?.levels ?? [],
    k = by ? names.findIndex((n) => new RegExp(`\\b${n.replace(/[^\w ]/g, "\\$&")}\\b`, "i").test(title)) : -1;
  if (by && (names.length !== 2 || k < 0)) return g;
  const t = m.tables.find((q) => q.id === r.table),
    tx = t?.cols.find((c) => c.name === r.x),
    ty = t?.cols.find((c) => c.name === r.y[0]),
    tb = t?.cols.find((c) => c.name === r.by),
    rows: R[] = [];
  for (let i = 0; i < g.data.rows; i++) {
    const [a, b] = [val(r.x, i), val(r.y[0], i)];
    if (a !== null && b !== null && (!by || val(r.by, i) === k)) rows.push({ x: a, y: b, row: -1 });
  }
  const whole: R[] =
    t && tx?.num && ty?.num
      ? Array.from({ length: t.n }, (_, i) => ({ x: tx.num![i]!, y: ty.num![i]!, row: i })).filter(
          (q) => t.keep[q.row] !== 0 && Number.isFinite(q.x) && Number.isFinite(q.y) && (!tb || tb.raw[q.row]!.trim() === names[k]),
        )
      : [];
  const X = [...new Set(rows.map((q) => q.x))].sort((a, b) => a - b),
    pre = X.filter((v) => v < event),
    post = X.filter((v) => v >= event);
  if (pre.length < 2 || post.length < 3) return g;
  const step = (v: number) => mean(rows.filter((q) => q.x === v).map((q) => q.y)),
    before = mean(rows.filter((q) => q.x < event).map((q) => q.y)),
    down = mean(rows.filter((q) => q.x >= event).map((q) => q.y)) < before,
    far = post.reduce((a, b) => (step(b) < step(a) === down ? b : a)),
    end = X.at(-1)!,
    turns = (e: number, l: number) => (l - e) * (before - e) > 0 && Math.abs(l - e) >= Math.abs(before - e) * 0.2;
  const said = stated(m, r.table, whole.length === rows.length ? whole : rows, by ? names[k]! : null, by ? names.filter((_, i) => i !== k) : []),
    first = said.filter((q) => q.to < event).sort((a, b) => b.to - b.from - (a.to - a.from))[0],
    after = said
      .filter((q) => q.from >= event)
      .sort((a, b) => a.to - a.from - (b.to - b.from))
      .reduce<Level[]>((l, q) => (l.some((p) => p.from <= q.to && p.to >= q.from) ? l : [...l, q]), [])
      .sort((a, b) => a.from - b.from);
  const own = first && after.length >= 2 && after.length <= 3 && turns(after[0]!.v, after.at(-1)!.v) ? [first, ...after] : null,
    levels =
      own ??
      (far !== end && turns(step(far), step(end))
        ? [
            { v: before, from: pre[0]!, to: pre.at(-1)! },
            { v: step(far), from: far, to: far },
            { v: step(end), from: end, to: end },
          ]
        : null);
  if (!levels) return g;
  const name = r.guide!.name && !/^\w+ \d+$/.test(r.guide!.name) ? null : doneAt(title, Math.ceil(event), m),
    dp = own
      ? Math.max(
          ...written(m.text)
            .filter((w) => own.some((l) => l.v === w.v))
            .map((w) => w.dp),
        )
      : Math.min(2, (col(r.y[0])?.dp ?? 0) + (Math.abs(before) < 10 ? 1 : 0));
  return {
    ...g,
    recipe: {
      ...r,
      ...(name ? { guide: { ...r.guide!, name } } : {}),
      set: { ...r.set, levels: levels.flatMap((l) => [l.v, l.from, l.to]), levelsOf: by ? names[k]! : "", levelsDp: dp, levelsN: g.data.rows },
    },
  };
}
