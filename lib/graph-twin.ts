import { rowsCalled } from "@/components/graphs/called";
import { Graph } from "@/components/graphs/draw/scene";
import { plural } from "@/components/graphs/draw";
import { isSided } from "@/components/graphs/draw/sided";
import { conditions, dayOf, match, type Condition } from "@/components/graphs/draw/slice";
import { cell, cutAt, number, unit } from "@/components/graphs/draw/text";
import { CHART_LIMITS, type Chart } from "./exhbt/charts";
import { PLOT_LIMITS } from "./graphs/limits";
import { stats } from "./graphs/num";
import { formOf } from "./graphs/forms";
import type { Form } from "./graphs/forms/types";
import { clock } from "./graphs/recheck";
import type { Fact, PlotData, Recipe, Stated } from "./graphs/recipe";
import { hashOf } from "./graph-recipe";

/**
 * The plain twin of a graph drawn from rows (decision 0046): one of the app's own kinds of graph, built by code
 * from the numbers the recipe already holds, so that everything which reads `chart` goes on reading. The word
 * count, the number check, the classic editor, search and link pictures all use it, and it is what a page draws
 * when the recipe can't be. Each value is one of the recipe's, as printed, or a number
 * the graph itself is drawn from: a row's own, a part of its whole, or the average of the rows at one step.
 *
 *   a table of a few rows     ->  its rows, as bars or a line (rowsAsTheyAre)
 *   a part and its whole      ->  a share for each group, or the two counts side by side where the whole is small
 *   shares either side of a line  ->  the same, for the side the graph is about
 *   a few dated events        ->  a table of them
 *   from A to B in the title  ->  a before and after
 *   groups along a scale      ->  a line for each, through the averages of its rows
 *   two or more groups        ->  bars
 *   a form that is a module of its own  ->  the table it sets, or its first rows (ofItsOwn)
 *   anything else             ->  two to four big numbers
 *
 * Pure, and it always passes chartIssues. The server builds it when a project is saved (lib/graph-check.ts).
 */
export function twinOf(recipe: Recipe, rows?: PlotData): Chart {
  const data = rows ?? (recipe.data && "in" in recipe.data ? recipe.data.in : { rows: 0, cols: [] });
  const g = new Graph(recipe, data);
  const title = titleOf(g), own = formOf(recipe.form);
  if (own) return ofItsOwn(own, g, title);
  const few = rowsAsTheyAre(g, title);
  if (few) return few;
  const counted = sharesOf(g, title) ?? splitOf(g, title) ?? datesOf(g, title);
  if (counted) return counted;
  const all = numbersOf(g);
  const groups = groupsOf(g, all);
  const lines = recipe.small ? null : alongScale(g, title, all);
  if (lines) return lines;
  const [a, b] = fromTo(recipe, groups);
  if (a && b)
    return {
      kind: "beforeAfter",
      title,
      beforeLabel: a.where,
      afterLabel: b.where,
      lowerIsBetter: false,
      ...(a.unit ? { unit: a.unit } : {}),
      rows: [{ label: fits([a.what, a.plain]) ?? "", before: a.value, after: b.value }],
    };
  if (groups.length > 1) {
    const at = groups.findIndex((q) => q.ids.includes(recipe.mark ?? ""));
    const what = fits([groups[0]!.what, groups[0]!.plain]);
    return {
      kind: "bar",
      title,
      ...(groups[0]!.over ? { xTitle: groups[0]!.over } : {}),
      ...(what ? { yTitle: what } : {}),
      ...(groups[0]!.unit ? { unit: groups[0]!.unit } : {}),
      ...(at >= 0 ? { highlight: at } : {}),
      rows: groups.map((q) => ({ label: q.where, value: q.value })),
    };
  }
  return { kind: "numbers", title, tiles: tilesOf(g, all) };
}

/**
 * A table of a few rows, or a wide one turned round (Recipe.small): its rows are its numbers, so the plain chart shows them.
 *
 *   names    ->  a bar for each name
 *   pair     ->  two bars for each name
 *   run      ->  the points in order, as a line, or as one for each of up to four things. More things than that are
 *                shown where they started and where they ended
 *   points   ->  a bar for each name in the order of what runs across, or a line where the points have no names
 *
 * Every one of these can have its numbers protected. Null when the rows don't fit a plain chart, or one has no name or value.
 */
function rowsAsTheyAre(g: Graph, title: string): Chart | null {
  const r = g.r, by = g.col(r.by), x = g.col(r.x), y = g.col(r.y[0]);
  if (!r.small || !y || !isMeasure(y)) return null;
  const V = valuesOf(g, y.name), rows = V.flatMap((v, i) => (v === null ? [] : [i])), marked = rowsMarked(g);
  const name = (i: number) => (by?.levels ? g.called(by.levels[by.v![i]!] ?? "", by.name) : g.label(i));
  const axis = (key: "xTitle" | "yTitle", tries: string[]) => { const t = fits(tries); return t && !/^(?:value|name)$/i.test(t) ? { [key]: t } : {}; };
  // The steps print without their unit, so the axis has it: "Pendulum length, cm".
  const across = x ? [...(x.unit && !unitPrinted(x) && !x.levels!.some((l) => l.includes(x.unit!)) ? [`${short(g, x.name)}, ${x.unit}`] : []), short(g, x.name)] : [];
  // "£578m" isn't a unit a plain chart can print, so a scale in millions says so in its name.
  const large = LARGE.test(y.unit ?? ""), scale = { ...axis("yTitle", large ? [`${short(g, y.name)}, ${y.unit}`, y.unit!] : [short(g, y.name)]), ...(y.unit && !large ? { unit: y.unit } : isClock(y) ? { unit: "min" } : {}) };
  const named = (labels: string[]) => labels.every((t) => t.trim() && t.length <= L.labelChars) && new Set(labels).size === labels.length;
  const bars = (at: number[], label: (i: number) => string, over: string[]): Chart | null => {
    const hit = at.findIndex((i) => marked.length === 1 && marked[0] === i), lim = L.bar.rows;
    if (at.length < lim.min || at.length > lim.max || !named(at.map(label))) return null;
    return { kind: "bar", title, ...axis("xTitle", over), ...scale, ...(hit >= 0 ? { highlight: hit } : {}), rows: at.map((i) => ({ label: label(i), value: V[i]! })) };
  };
  const line = (at: number[]): Chart | null => {
    if (!x) return null;
    const ys = r.y.slice(0, 2).map((n) => g.col(n)!).filter((c, k) => !k || (isMeasure(c) && c.unit === y.unit)), vs = ys.map((c) => valuesOf(g, c.name)), all = at.filter((i) => vs.every((v) => v[i] !== null));
    const series = ys.map((c) => cap(short(g, c.name))), labels = all.map((i) => cell(x, i)), lim = L.line.rows;
    if (all.length < lim.min || all.length > lim.max || !named(series) || !named(labels)) return null;
    return { kind: "line", title, ...axis("xTitle", across), ...(ys.length > 1 ? { ...(scale.unit ? { unit: scale.unit } : {}) } : scale), series, rows: all.map((i, j) => ({ label: labels[j]!, values: vs.map((v) => v[i]!) })) };
  };

  if (r.small === "names") return bars(rows, name, [short(g, r.by)]);
  if (r.small === "pair") {
    const other = g.col(r.y[1]);
    if (!other || !isMeasure(other)) return null;
    const W = valuesOf(g, other.name), both = rows.filter((i) => W[i] !== null), series = [y, other].map((c) => cap(short(g, c.name))), lim = L.groupedBar.rows;
    if (both.length < lim.min || both.length > lim.max || !named(series) || !named(both.map(name))) return null;
    return { kind: "groupedBar", title, ...axis("xTitle", [short(g, r.by)]), ...(scale.unit ? { unit: scale.unit } : {}), ...(large ? { yTitle: y.unit! } : {}), highlight: 1, series, rows: both.map((i) => ({ label: name(i), values: [V[i]!, W[i]!] })) };
  }
  if (!x) return null;
  const X = g.val(x.name), along = rows.filter((i) => X[i] !== null).sort((a, b) => X[a]! - X[b]!);
  if (r.small === "points") return (by && bars(along, (i) => `${name(i)}, ${cell(x, i)}`, [`${short(g, r.by)}, ${low(short(g, x.name))}`, short(g, r.by)])) || line(along);
  if (!by?.levels) return line(along);

  // One line for each thing, where every one of them has every step.
  const steps = along.filter((i, j) => !j || X[i] !== X[along[j - 1]!]), of = (k: number, i: number) => V[along.find((q) => by.v![q] === k && X[q] === X[i]) ?? -1];
  const things = by.levels.map((l, k) => ({ k, name: g.called(l, by.name) })).filter(({ k }) => along.some((i) => by.v![i] === k)), on = things.findIndex(({ k }) => marked.length && marked.every((i) => by.v![i] === k));
  const whole = (at: number[]) => things.every(({ k }) => at.every((i) => of(k, i) !== undefined));
  if (!named(things.map((t) => t.name)) || !named(steps.map((i) => cell(x, i)))) return null;
  if (things.length <= L.line.series.max && steps.length >= L.line.rows.min && steps.length <= L.line.rows.max && whole(steps))
    return { kind: "line", title, ...axis("xTitle", across), ...scale, ...(on >= 0 ? { highlight: on } : {}), series: things.map((t) => t.name), rows: steps.map((i) => ({ label: cell(x, i), values: things.map(({ k }) => of(k, i)!) })) };
  // More things than a plain chart has lines for, and the graph is about one of them: that one's line, under its own name.
  if (on >= 0 && things.length > L.groupedBar.rows.max && steps.length >= L.line.rows.min && steps.length <= L.line.rows.max && steps.every((i) => of(things[on]!.k, i) !== undefined))
    return { kind: "line", title, ...axis("xTitle", across), ...scale, highlight: 0, series: [things[on]!.name], rows: steps.map((i) => ({ label: cell(x, i), values: [of(things[on]!.k, i)!] })) };
  const ends = [steps[0]!, steps[steps.length - 1]!];
  if (steps.length > 1 && things.length <= L.groupedBar.rows.max && whole(ends))
    return { kind: "groupedBar", title, ...axis("xTitle", [short(g, by.name)]), ...scale, highlight: 1, series: stepNames(g, x, ends.map((i) => cell(x, i))), rows: things.map((t) => ({ label: t.name, values: ends.map((i) => of(t.k, i)!) })) };
  return null;
}
const LARGE = /^£(?:m|k|bn)$/;

/** The most words a form's plain table takes: they count towards the page's 200 (decision 0009). */
const TWIN_WORDS = 40;
/**
 * A form that is a module of its own (lib/graphs/forms), as a plain chart: the table it sets behind its picture. That is
 * bars where it holds one number for each name. Otherwise it is a table that has to bear the title out by itself, since
 * it stands where the graph can't be drawn: the rows the title names come first, then the columns with its numbers, and
 * then as much of the rest, in the table's own order, as the words allow. The last line says how many more rows there are.
 */
function ofItsOwn(f: Form, g: Graph, title: string): Chart {
  const sheet = f.table(g), rows = sheet.rows.filter((q) => q[0]?.trim()), heads = headsOf(f, sheet.heads).map((h, i) => cap(h || (i ? "" : (g.r.names.row ?? "Row"))));
  const cut = (t: string, most: number) => (t.length <= most || (most < L.labelChars && /\d/.test(t)) ? t : `${t.slice(0, most - 1).replace(/\s+\S*$/, "")}\u2026`), short = (t: string) => cut(t, L.labelChars), names = rows.map((q) => short(cap(q[0]!.trim())));
  const lit = rows.flatMap((q, i) => (g.r.strongs?.includes(q[0]!) ? [i] : []));
  const nums = rows.map((q) => read(q[1] ?? "")), one = nums[0];
  if (!sheet.more && heads.length === 2 && one && rows.length >= L.bar.rows.min && rows.length <= L.bar.rows.max && new Set(names).size === names.length && heads.every((h) => h && h.length <= L.labelChars) && nums.every((v) => v && !v.large && v.unit === one.unit))
    return { kind: "bar", title, xTitle: heads[0]!, yTitle: heads[1]!, ...(one.unit ? { unit: one.unit } : {}), ...(lit.length === 1 ? { highlight: lit[0] } : {}), rows: names.map((label, i) => ({ label, value: nums[i]!.value })) };
  const worth = worthOf(f, g, title, rows, heads), more = rows.length > L.table.rows.max || !!sheet.more;
  const best = (n: number, by: number[]) => by.map((v, i) => [v, i] as const).sort((p, q) => q[0] - p[0] || p[1] - q[1]).slice(0, n).map(([, i]) => i);
  const on = more ? best(L.table.rows.max - 1, worth.rows).sort((p, q) => p - q) : rows.map((_, i) => i), shown = on.map((i) => rows[i]!), at = lit.length === 1 ? on.indexOf(lit[0]!) : -1, rest = rows.length - shown.length + (sheet.more ?? 0);
  const words = (t: string[]) => t.reduce((n, q) => n + (q.match(/\S+/g)?.length ?? 0), 0), cols: number[] = [], cellIn = (q: string[], k: number) => cut((q[k] ?? "").trim(), CELL);
  let taken = words([heads[0]!, ...on.map((i) => names[i]!)]);
  for (const k of best(heads.length, worth.cols)) {
    if (!k || cols.length >= L.table.columns.max - 1) continue;
    const cells = [heads[k]!, ...shown.map((q) => cellIn(q, k))], w = words(cells);
    // A number is never cut short, so a column of long ones is left out.
    if (!heads[k] || heads[k]!.length > L.labelChars || shown.some((q) => (q[k] ?? "").trim().length > L.labelChars && /\d/.test(q[k]!)) || !cells.slice(1).some(Boolean) || (cols.length && taken + w > TWIN_WORDS)) continue;
    cols.push(k);
    taken += w;
  }
  cols.sort((p, q) => p - q);
  if (!cols.length || !shown.length) return { kind: "numbers", title, tiles: [{ value: g.n, label: "Rows measured" }, { value: g.data.cols.length, label: "Columns measured" }] };
  return {
    kind: "table",
    title,
    ...(at >= 0 ? { highlight: at } : {}),
    columns: [short(heads[0]!), ...cols.map((k) => heads[k]!)],
    rows: [...shown.map((q, i) => [names[on[i]!]!, ...cols.map((k) => cellIn(q, k))]), ...(rest ? [[`And ${number(rest)} more ${rest === 1 ? "row" : "rows"}`, ...cols.map(() => "")]] : [])],
  };
}
/** The most letters of words in a cell that isn't the row's name. */
const CELL = 28;
/** The headings of a form's table in the room a plain chart has: a long one as far as its first comma, and two alike told apart by the column each follows. */
function headsOf(f: Form, heads: string[]): string[] {
  const own = heads.map((h) => h.trim()).map((h) => (h.length > L.labelChars && h.includes(", ") ? h.slice(0, h.indexOf(", ")) : h)).map((h) => (f.id === "stay" && h === "Left" ? "Still there" : h));
  return own.map((h, i) => (i > 1 && h && own.filter((q) => q === h).length > 1 && own[i - 1] ? `${own[i - 1]}, ${low(h)}` : h)).map((h, i) => (i === 1 && own.filter((q) => q === h).length > 1 ? `${own[0]}, ${low(h)}` : h));
}
/** Words a title and a table can share, by their first letters: "slid" and "power", "sites" and "site". */
const STOP = new Set("with from that this than then more most less least were have between after before under over into only what each when their every them some much many".split(" "));
const stems = (t: string) => new Set((t.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? []).filter((w) => !STOP.has(w)).map((w) => w.slice(0, 5)));
/** How much each row and each column of a form's table has to do with the title. */
function worthOf(f: Form, g: Graph, title: string, rows: string[][], heads: string[]): { rows: number[]; cols: number[] } {
  const T = stems(title), share = (t: string) => { const w = [...stems(t)]; return w.length ? w.filter((q) => T.has(q)).length / w.length : 0; };
  const strongs = (g.r.strongs ?? []).map((t) => t.toLowerCase()), facts = f.facts(g), used = new Set(g.r.facts.filter((q) => g.r.title.includes(`{${q.id}}`)).map((q) => q.key));
  // "13.7" and "46%" print 13.683 and 45.5, each to its own places.
  const prints = (t: string, v: number) => [...t.matchAll(/\d[\d,]*(?:\.(\d+))?/g)].some((m) => Math.abs(Number(m[0].replace(/,/g, "")) - Math.abs(v)) <= 0.501 * 10 ** -(m[1]?.length ?? 0));
  const told = facts.filter((v) => used.has(v.key)), at = g.r.set?.at, times = new Map<string, number>();
  for (const q of rows) times.set(q[0]!, (times.get(q[0]!) ?? 0) + 1);
  // A small whole number turns up anywhere, so it speaks only for the row it is of.
  const of = (v: { key: string }, name: string) => v.key.toLowerCase().split(/[:|/]/).slice(1).some((t) => t.length > 1 && name.toLowerCase().startsWith(t)), own = (v: { key: string; value: number }, name: string) => of(v, name) || (!rows.some((q) => of(v, q[0]!)) && !(v.value < 13 && Number.isInteger(v.value)));
  const last = new Map(rows.map((q, i) => [q[0]!, i])), byStep = Math.max(...times.values()) > 2;
  const W = rows.map((q, i) => {
    const name = q[0]!.toLowerCase(), dark = strongs.some((s) => name === s || q.slice(1).some((t) => t.toLowerCase() === s)) ? 4 : strongs.some((s) => name.includes(s)) ? 5 : 0;
    const sums = /^(?:average|mean|middle|median|all|total|together)\b|\b(?:together|in all)$/i.test(q[0]!) ? 0.5 : 0;
    const n = dark + (dark ? 3 : 1) * sums + 3 * told.filter((v) => own(v, q[0]!) && q.some((t) => prints(t, v.value))).length + (facts.slice(0, 3).some((v) => of(v, q[0]!)) ? 1.5 : 0) + 2 * share(q[0]!) + ([...stems(q[0]!)].slice(0, 1).some((t) => T.has(t)) ? 0.6 : 0) + Math.max(0, ...q.slice(1).filter((t) => !/\d/.test(t)).map(share));
    // A thing followed step by step has a row for each: the one step the graph is read at speaks for it, or else its last.
    if (!byStep || times.get(q[0]!)! < 3) return n;
    const step = typeof at === "number" && rows.some((p) => p[0] === q[0] && p[1] === String(at)) ? q[1] === String(at) : last.get(q[0]!) === i;
    return step ? n + 6 : n / 10;
  });
  const top = [...W.keys()].sort((p, q) => W[q]! - W[p]! || p - q).slice(0, 5), about = facts.filter((v) => top.some((i) => W[i]! > 0 && v.key.toLowerCase().includes(rows[i]![0]!.toLowerCase())) || strongs.some((s) => v.key.toLowerCase().includes(s))).slice(0, 6);
  const lead = about.length ? about : facts.slice(0, 4);
  const cols = heads.map((h, k) => {
    if (!k) return 0;
    const says = (v: { key: string; value: number }) => top.some((i) => own(v, rows[i]![0]!) && prints(rows[i]![k] ?? "", v.value)), n = lead.findIndex(says);
    return 3 * told.filter(says).length + (n >= 0 ? 2.5 - n * 0.2 : 0) + 2 * share(h) + (rows.some((q) => strongs.includes((q[k] ?? "").toLowerCase())) ? 2.6 : 0) + (byStep && k === 1 ? 4 : 0);
  });
  return { rows: W, cols };
}

type Col = PlotData["cols"][number];
/** Whether the steps already print the column's unit: "1.2 m". */
const unitPrinted = (c: Col) => !c.levels;
/** A column of times kept as minutes and printed as "7:20.4". A plain chart has no clock, so it shows 7.34 min. */
const isClock = (c: Col) => !!c.say?.some((t) => clock(t));
const valuesOf = (g: Graph, name: string) => { const c = g.col(name)!, dp = isClock(c) ? 2 : Math.min(c.dp ?? 0, 8); return g.val(name).map((v) => (v === null ? v : Number(v.toFixed(dp)))); };

/** Each group's part of its whole: a share where every whole is large enough for one, and otherwise the two counts beside each other ("5 of 6"). */
function sharesOf(g: Graph, title: string): Chart | null {
  const r = g.r, x = g.col(r.x), part = g.col(r.y[0]), whole = g.col(r.y[1]);
  if (r.form !== "shares" || r.y.length !== 2 || r.by || !x?.levels || !part || !whole || !isMeasure(part) || !isMeasure(whole)) return null;
  const P = g.val(part.name), W = g.val(whole.name), rows = x.levels.map((l, k) => {
    const on = P.flatMap((p, i) => (x.v![i] === k && p !== null && W[i] !== null ? [i] : []));
    return { label: cap(g.called(l, x.name)), a: on.reduce((n, i) => n + P[i]!, 0), b: on.reduce((n, i) => n + W[i]!, 0) };
  }).filter((q) => q.b > 0);
  const names = rows.map((q) => q.label), xTitle = fits([short(g, x.name)]), over = xTitle && !/^(?:value|name)$/i.test(xTitle) ? { xTitle } : {};
  if (names.some((t) => !t.trim() || t.length > L.labelChars) || new Set(names).size < names.length || rows.some((q) => q.a < 0 || q.a > q.b)) return null;
  const used = [...r.title.matchAll(/\{(F\d+)\}/g)].map((m) => g.fact(m[1])).filter((f): f is Fact => !!f), counted = used.length > 0 && used.every((f) => f.kind === "value" || f.kind === "count");
  const series = [part, whole].map((c) => cap(short(g, c.name)));
  if ((counted || rows.some((q) => q.b < PLOT_LIMITS.shareRows)) && rows.length <= L.groupedBar.rows.max && series.every((t) => t && t.length <= L.labelChars) && series[0] !== series[1])
    return { kind: "groupedBar", title, ...over, highlight: 0, series, rows: rows.map((q) => ({ label: q.label, values: [q.a, q.b] })) };
  if (rows.length < L.bar.rows.min || rows.length > L.bar.rows.max) return null;
  const what = fits([`${short(g, part.name)}, share of ${low(short(g, whole.name))}`, `Share ${low(short(g, part.name))}`, short(g, part.name)]), shares = rows.map((q) => (100 * q.a) / q.b), dp = Math.max(...shares) < 10 ? 1 : 0;
  // A share the recipe prints is shown to the same places.
  const said = (k: number) => r.facts.find((f) => f.kind === "share" && Math.abs(f.value - shares[k]!) < 1e-6 && /%/.test(f.text));
  const at = marksAt(g, x.name, rows.map((_, k) => k));
  return { kind: "bar", title, ...over, ...(what ? { yTitle: what } : {}), unit: "%", ...(at >= 0 ? { highlight: at } : {}), rows: rows.map((q, k) => ({ label: q.label, value: read(said(k)?.text ?? "")?.value ?? Number(shares[k]!.toFixed(dp)) })) };
}
/** Fewer readings than this, and a share is two counts: "3 of 8" (components/graphs/draw/sided.ts). */
const FEW = 10;
/** Shares taken at a line along a scale, "64% before midnight": a bar for each group's. One share alone is itself and what it is of. */
function splitOf(g: Graph, title: string): Chart | null {
  const r = g.r;
  if (!isSided(r)) return null;
  const names = g.data.cols.map((c) => c.name), side = cap(r.names.share!), whole = cap(plural(r.names.row ?? "reading", 2)), over = fits([r.by ? short(g, r.by) : ""]);
  const rows = r.facts.filter((f) => f.kind === "share" && f.of).map((f) => {
    const own = conditions(f.where, names)?.find((c) => c.col === r.by && c.op === "=");
    return { id: f.id, label: own ? cap(g.called(own.value, r.by)) : "", value: read(f.text)?.value ?? Math.round(f.value), part: Math.round((f.value * f.of!) / 100), of: f.of! };
  });
  const few = rows.some((q) => q.of < FEW), series = [side, `${whole} in all`], at = rows.findIndex((q) => q.id === r.mark);
  if (!rows.length || [side, ...(few || rows.length === 1 ? series : [])].some((t) => t.length > L.labelChars)) return null;
  if (rows.length === 1) return { kind: "numbers", title, tiles: [{ value: few ? rows[0]!.part : rows[0]!.value, label: side, ...(few ? {} : { unit: "%" }) }, { value: rows[0]!.of, label: series[1]! }] };
  if (rows.some((q) => !q.label || q.label.length > L.labelChars) || new Set(rows.map((q) => q.label)).size < rows.length) return null;
  if (few) return rows.length > L.groupedBar.rows.max ? null : { kind: "groupedBar", title, ...(over ? { xTitle: over } : {}), highlight: 0, series, rows: rows.map((q) => ({ label: q.label, values: [q.part, q.of] })) };
  return rows.length > L.bar.rows.max ? null : { kind: "bar", title, ...(over ? { xTitle: over } : {}), yTitle: side, unit: "%", ...(at >= 0 ? { highlight: at } : {}), rows: rows.map((q) => ({ label: q.label, value: q.value })) };
}
/** The one group the marked number is of, or -1. */
const marksAt = (g: Graph, name: string, order: number[]): number => {
  const v = g.col(name)?.v, on = new Set(rowsMarked(g).map((i) => v?.[i]));
  return on.size === 1 ? order.indexOf([...on][0]!) : -1;
};

/** A few dated events with names of their own, as a table. A year is the write-up's own words, and never a big number. */
function datesOf(g: Graph, title: string): Chart | null {
  const r = g.r, x = g.col(r.x), names = g.data.cols.find((c) => c.type === "label" && c.text);
  if (r.form !== "dated" || x?.type !== "date" || !names || g.n > L.table.rows.max) return null;
  const rows = Array.from({ length: g.n }, (_, i) => [names.text![i] ?? "", x.say?.[i] || cell(x, i)]), columns = [cap(short(g, names.name)), "Date"];
  return rows.flat().every((t) => t.trim() && t.length <= L.labelChars) && columns.every((t) => t && t.length <= L.labelChars) ? { kind: "table", title, columns, rows } : null;
}

/** Averages at each step of a scale, for each group where there are groups: a line for each. The recipe has some of them; the rows give the rest the same way. */
function alongScale(g: Graph, title: string, all: Num[]): Chart | null {
  const r = g.r, x = g.col(r.x), y = g.col(r.y[0]), by = r.by ? g.col(r.by) : undefined;
  if (!x?.v || !y || !isMeasure(y) || (r.by && !by?.levels)) return null;
  const own = all.filter((q) => ["mean", "median"].includes(q.kind) && q.col === y.name && q.conds.some((c) => (c.col || r.x) === x.name && c.op === "=") && q.conds.every((c) => c.op === "="));
  if (own.length < 3) return null;
  const kind = own[0]!.kind, X = x.levels ? x.v : g.val(x.name), V = g.val(y.name), steps = [...new Set(X.filter((v): v is number => v !== null))].sort((a, b) => a - b), lim = L.line;
  const sets = by?.levels ? by.levels.map((l, k) => ({ k, name: cap(g.called(l, by.name)) })) : [{ k: -1, name: cap(short(g, y.name)) }];
  if (steps.length < lim.rows.min) return null;
  const dp = Math.max(...own.map((q) => (String(q.value).split(".")[1] ?? "").length));
  const at = (k: number, v: number): number | null => {
    const f = own.find((q) => q.kind === kind && ((m) => m?.some(Boolean) && m.every((on, i) => !on || (X[i] === v && (k < 0 || by!.v![i] === k))))(match(g.data, r.facts.find((p) => q.ids.includes(p.id))?.where)));
    if (f) return f.value;
    const vs = V.filter((q, i): q is number => q !== null && X[i] === v && (k < 0 || by!.v![i] === k)), s = stats(vs);
    return s && Number(((kind === "mean" ? s.mean : s.median) * (1 + 1e-12)).toFixed(dp));
  };
  const label = (v: number) => cell(x, X.indexOf(v)), hot = marksAt(g, r.by ?? "", sets.map((q) => q.k)), names = [...steps.map(label), ...sets.map((q) => q.name)];
  if (names.some((t) => !t.trim() || t.length > L.labelChars) || new Set(steps.map(label)).size < steps.length) return null;
  const what = fits([own[0]!.what, own[0]!.plain]), base = { title, ...(what ? { yTitle: what } : {}), ...(own[0]!.unit ? { unit: own[0]!.unit } : {}) };
  if (sets.length <= lim.series.max && steps.length <= lim.rows.max) {
    const rows = steps.map((v) => ({ label: label(v), values: sets.map(({ k }) => at(k, v)) }));
    if (rows.every((q) => q.values.every((v) => v !== null))) return { kind: "line", ...base, ...(fits([short(g, x.name)]) ? { xTitle: fits([short(g, x.name)]) } : {}), ...(hot >= 0 ? { highlight: hot } : {}), series: sets.map((q) => q.name), rows: rows as { label: string; values: number[] }[] };
  }
  // More groups than a line graph has lines for: where each began and where it ended.
  const ends = [steps[0]!, steps.at(-1)!], rows = sets.map(({ k, name }) => ({ label: name, values: ends.map((v) => at(k, v)) }));
  if (sets.length < 2 || sets.length > L.groupedBar.rows.max || rows.some((q) => q.values.some((v) => v === null))) return null;
  return { kind: "groupedBar", ...base, ...(fits([short(g, r.by)]) ? { xTitle: fits([short(g, r.by)]) } : {}), highlight: 1, series: stepNames(g, x, ends.map(label)), rows: rows as { label: string; values: number[] }[] };
}
const isMeasure = (c: PlotData["cols"][number]) => !!c.v && !c.levels && c.type !== "date";
/** Steps as the names of two sets of bars, where a number alone wouldn't say of what: "Hours under the lamp 80". */
const stepNames = (g: Graph, x: Col, names: string[]): string[] => {
  const full = names.map((t) => `${cap(short(g, x.name))} ${t}`);
  return names.every((t) => /^[\d.,]+$/.test(t)) && full.every((t) => t.length <= L.labelChars) && !/^(?:value|name)$/i.test(short(g, x.name)) && x.type !== "date" && !names.every((t) => /^(?:1[5-9]|20)\d\d$/.test(t)) ? full : names;
};
/** The rows the picked-out number is read from: for a change, where it ends. */
function rowsMarked(g: Graph): number[] {
  const r = g.r, f = g.fact(r.mark) ?? r.facts.find((q) => r.mark !== undefined && q.agrees === r.mark), at = f && (g.fact(f.parts?.[f.parts.length - 1]) ?? f);
  if (!at) return [];
  const on = match(g.data, at.where), v = g.val(at.cols[0] ?? ""), all = (on ?? []).flatMap((q, i) => (q ? [i] : []));
  return at.kind === "min" || at.kind === "max" ? all.filter((i) => v[i] === at.value) : at.where ? all : [];
}

/** A chart's mark: the same for the same chart, whatever order its keys come back in. Kept beside the recipe as `twin`. */
export const markOf = (chart: Chart): string => hashOf(chart);

/**
 * The twin once its numbers are protected. A title that code or the model wrote with a figure or a row's name in it
 * gives way to what was measured, and in a small table so do the names of the rows ("Town 1") and what was measured
 * across ("1", in the same order). A title or a label the person has typed themselves is left as it is, as on any
 * protected graph, so they can put a name back.
 */
export function protectedTwin(chart: Chart, recipe: Recipe): Chart {
  const g = new Graph(recipe, recipe.data && "in" in recipe.data ? recipe.data.in : { rows: 0, cols: [] }), kept = withoutNames(chart, g);
  return chart.title === titleOf(g) && tells(g) ? { ...kept, title: measured(g) } : kept;
}

/** Whether the recipe's title gives away a figure, or the name of a row. */
function tells(g: Graph): boolean {
  const t = g.r.title.toLowerCase(), by = g.col(g.r.by);
  // "Four of six taps were over the limit" is a figure too.
  if (/\d/.test(t) || /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|half|twice|double[ds]?|hundred|thousand|million)\b/.test(t)) return true;
  if (!g.r.small && !formOf(g.r.form)) return false;
  const names = [...(by?.levels ?? []).flatMap((l) => [l, g.called(l, by!.name)]), ...Array.from({ length: g.n }, (_, i) => g.label(i))];
  return names.some((n) => n.trim().length > 1 && t.includes(n.trim().toLowerCase()));
}

/** A small table's plain chart is its rows, so each one's name and its place across are on it. */
function withoutNames(chart: Chart, g: Graph): Chart {
  const r = g.r, x = g.col(r.x);
  if (!r.small || !("rows" in chart) || chart.kind === "table") return chart;
  const own = twinOf(r, g.data);
  if (own.kind !== chart.kind || !("rows" in own)) return chart;
  const noun = r.names.row && !/^(?:row|name)$/i.test(r.names.row) ? cap(r.names.row) : "No.", things = !!g.col(r.by) || r.small === "names" || r.small === "pair";
  const call = (labels: string[], to: (i: number) => string) => new Map(labels.map((t, i) => [t, to(i)])), thing = (i: number) => `${noun} ${i + 1}`;
  // A date, a week or a year says where a point stands in time. A load or a temperature is a measurement.
  const hidden = r.small !== "names" && r.small !== "pair" && x?.type === "number" && !x.levels, place = (i: number) => String(i + 1);
  const bars = own.kind !== "line", labels = own.rows.map((q) => q.label);
  const rows = bars ? (things ? call(labels, thing) : new Map<string, string>()) : hidden ? call(labels, place) : new Map<string, string>();
  const series = !("series" in own) || r.small === "pair" || r.small === "points" || !things ? new Map<string, string>() : bars ? (hidden ? call(own.series, (i) => ["First", "Last"][i] ?? place(i)) : new Map<string, string>()) : call(own.series, thing);
  // One at a time, so a label someone typed is theirs and the rest still go.
  const next = { ...chart, rows: chart.rows.map((q) => ({ ...q, label: rows.get(q.label) ?? q.label })), ...("series" in chart ? { series: chart.series.map((t) => series.get(t) ?? t) } : {}) } as typeof chart;
  if (x && "xTitle" in next && "xTitle" in own && next.xTitle === own.xTitle) {
    const across = r.small === "points" && bars ? fits([short(g, r.by)]) : hidden && !bars ? fits([`In order of ${low(short(g, x.name))}`, "In order"]) : next.xTitle;
    return { ...next, xTitle: across } as Chart;
  }
  return next;
}

/* ---------------- Words ---------------- */

const L = CHART_LIMITS;
const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);
/** "after Saltmere" starts a label with a capital; "pH" is left alone. */
const cap = (s: string) => (/^[a-z]([a-z]| |$)/.test(s) ? s[0]!.toUpperCase() + s.slice(1) : s);
/** The first of these that fits on a label. A label is never cut short, which could change what it says. */
const fits = (tries: string[], most: number = L.labelChars): string | undefined => tries.map((t) => cap(t.replace(/\s+/g, " ").trim())).find((t) => t && t.length <= most);
/** A column's display name with no unit after a comma, since the unit is printed with the value. */
const short = (g: Graph, col: string | undefined) => g.name(col).replace(/\s*\((?:average|median) [^)]*\)/g, "").replace(/,(?!\d)[^,]*$/, "").trim();

function titleOf(g: Graph): string {
  const r = g.r, own = g.words(r.title).trim();
  return own && own.length <= L.titleChars ? own : measured(g);
}
function measured(g: Graph): string {
  const r = g.r, bare = g.col(r.y[0])?.name === "Value" && /^value$/i.test(short(g, r.y[0]));
  // A wide table's own column has no name but "Value".
  return fits([...(bare && r.names.row ? [`Each ${r.names.row}`] : []), r.y.map((c) => short(g, c)).join(" and "), short(g, r.y[0]), "The main result"], L.titleChars)!;
}

const KIND: Partial<Record<Fact["kind"], string>> = {
  share: "Share",
  median: "Median",
  mean: "Average",
  sum: "Total",
  min: "Smallest",
  max: "Largest",
  diff: "Difference in",
  ratio: "Ratio of",
  percent: "Change in",
  change: "Step in",
  p95: "One in twenty over,",
  tail: "Past the line,",
  top: "Among the largest,",
  past: "Distance from the line,",
};

/** A day in a slice, as finely as its column is kept. A log by the minute is still cut at a day. */
const dayAt = (v: string, on: (number | null)[]) => cutAt(dayOf(v), on);

/** A slice in words: "40% glass" stays "Glass 40%", "Week no. 11 to 18", "Before 3 Jul". Empty for every row. */
function sliceOf(g: Graph, cs: Condition[]): string {
  const x = g.r.x;
  return [...new Set(cs.map((c) => c.col || x!))]
    .map((name) => {
      const c = g.col(name), dates = c?.type === "date", bare = dates || !!c?.levels;
      const mine = cs.filter((q) => (q.col || x) === name), of = (op: string) => mine.find((q) => q.op === op)?.value;
      const say = (v: string) => (dates ? dayAt(v, c!.v!) : c?.levels ? g.called(v, name) : v), end = (v: string) => (bare ? say(v) : unit(v, c?.unit));
      const lead = bare ? "" : `${short(g, name)} `, from = of(">=") ?? of(">"), to = of("<=") ?? of("<");
      if (of("=") !== undefined) return `${lead}${end(of("=")!)}`;
      if (of("!=") !== undefined) return `without ${low(lead)}${end(of("!=")!)}`;
      if (from !== undefined && to !== undefined) return `${lead}${say(from)} to ${end(to)}`;
      if (from !== undefined) return `${lead}${of(">=") === undefined ? "over" : "from"} ${end(from)}`;
      return to === undefined ? "" : `${lead}${of("<=") === undefined ? (dates ? "before" : "under") : "up to"} ${end(to)}`;
    })
    .filter(Boolean)
    .join(", ");
}

/* ---------------- Numbers ---------------- */

type Num = {
  /** The fact, and the stated number that says the same. */
  ids: string[];
  /** The fact on its own: the graph may have a name for its rows. */
  fact?: string;
  value: number;
  unit?: string;
  of?: number;
  kind: Fact["kind"] | "stated";
  /** The column the number is of. */
  col?: string;
  /** What it measures: "Average strength". */
  what: string;
  /** The same with no kind in front: "Strength". */
  plain: string;
  /** Which rows: "Glass 40%", or what the graph calls them: "Team nursing, Apr to Sep". */
  where: string;
  conds: Condition[];
  /** What runs across, where the group's label leaves it out: "600 to 900 m" of a distance. */
  over?: string;
};

/** A printed number as a value and a unit: "£1,207.20", "−0.46 points", "15.7 mm". Null for a day, a name, or "5 of 6". */
function read(text: string): { value: number; unit?: string; large?: string } | null {
  const time = clock(text);
  if (time) return { value: Number(time.is[0].toFixed(2)), unit: /\bh\b/.test(text) ? "h" : "min" };
  const m = /^([-−]?)\s?([£$€]?)([-−]?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(.*)$/.exec(text.trim());
  if (!m || /^(?:of\b|\/|-\d|[A-Z][a-z]{2}\b)/.test(m[6]!)) return null;
  const value = Number(m[4]!.replace(/,/g, "") + (m[5] ?? "")) * (m[1] || m[3] ? -1 : 1);
  if (LARGE.test(m[2]! + m[6]!.trim())) return { value, large: m[2]! + m[6]!.trim() };
  const u = m[2] || m[6]!.trim();
  return { value, ...(u ? { unit: u } : {}) };
}

/** Every number the graph's words and marks use, the title's first, each once, leaving out where a line stands and how many rows a count is of. */
function numbersOf(g: Graph): Num[] {
  const r = g.r, order: string[] = [...[...`${r.title} ${r.note ?? ""}`.matchAll(/\{([FS]\d+)\}/g)].map((m) => m[1]!), ...(r.steps ?? []), ...(r.mark ? [r.mark] : [])];
  if (r.form === "few") order.push(...r.y);
  order.push(...r.facts.map((f) => f.id), ...r.stated.map((s) => s.id));
  const out: Num[] = [], taken = new Set<string>(), names = g.data.cols.map((c) => c.name);
  for (const id of order) {
    if (taken.has(id)) continue;
    taken.add(id);
    // The title may quote the write-up's own figure. The fact it agrees with says which rows it is about.
    const s: Stated | undefined = r.stated.find((q) => q.id === id), f: Fact | undefined = r.facts.find((q) => q.id === id) ?? (s && r.facts.find((q) => q.agrees === s.id));
    if (f && f.id !== id && taken.has(f.id)) continue;
    if (f) taken.add(f.id);
    if (f && (f.kind === "rows" || (f.id === r.guide?.at && f.kind === "min" && !f.where))) continue;
    // A line at a time is kept as a count of days, which is nobody's number.
    if (!f && id === r.guide?.at && g.col(r.guide.axis === "x" && !isSided(r) ? r.x : r.y[0])?.type === "date") continue;
    const said = s ?? f, v = said && (read(said.text) ?? { value: said.value, unit: undefined });
    if (!v || !Number.isFinite(v.value) || (f && g.col(f.cols[0])?.type === "date" && f.kind !== "count" && f.kind !== "tail")) continue;
    const large = "large" in v ? v.large : undefined, u = large ? undefined : (v.unit ?? s?.unit ?? (f && read(f.text)?.unit)), base1 = { ids: [...new Set([id, ...(f ? [f.id] : [])])], value: v.value, ...(u ? { unit: u } : {}) }, scale = !f && r.guide?.at === id && !u ? g.col(r.guide.axis === "x" ? r.x : r.y[0])?.unit : undefined, base = scale && !LARGE.test(scale) ? { ...base1, unit: scale } : base1;
    if (!f) {
      const name = `${r.names[id] ?? s!.name ?? (r.guide?.at === id ? r.guide.name : undefined) ?? ""}${large ? `, ${large}` : ""}`.replace(/^, /, "");
      out.push({ ...base, ...(s!.of !== undefined ? { of: s!.of } : {}), kind: "stated", what: name, plain: name, where: "", conds: [] });
      continue;
    }
    const conds = conditions(f.where, names) ?? [], plain = `${short(g, f.cols[0])}${large ? `, ${large}` : ""}`;
    out.push({
      ...base,
      ...(f.of !== undefined && f.kind !== "share" ? { of: f.of } : {}),
      fact: f.id,
      kind: f.kind,
      col: f.cols[0],
      what: whatOf(g, f, plain),
      plain,
      where: rowsCalled(g, f.id, conds, sliceOf(g, conds), L.labelChars),
      conds,
    });
  }
  return out;
}

function whatOf(g: Graph, f: Fact, plain: string): string {
  if (f.kind === "slope") {
    const across = g.col(f.cols[1])?.unit ?? low(short(g, f.cols[1]));
    return `${plain} per ${f.step && f.step !== 1 ? `${number(f.step)} ` : ""}${across}`;
  }
  if (f.kind === "count") return plain;
  if (f.kind === "link" || f.kind === "fit") return `${f.kind === "fit" ? "R²" : "r"}, ${low(plain)}`;
  return `${KIND[f.kind] ?? ""} ${low(plain)}`.trim();
}

/** Two to eight groups measured the same way, in the order the graph has them. The set the title names first wins. */
function groupsOf(g: Graph, all: Num[]): Num[] {
  const sets = new Map<string, Num[]>();
  for (const q of all) {
    if (!["mean", "median", "sum", "p95", "share", "count", "value"].includes(q.kind) || !q.conds.length) continue;
    // Counts out of different totals can't stand side by side.
    const key = [q.kind, q.col, q.unit ?? "", q.of ?? ""].join(" | ");
    (sets.get(key) ?? sets.set(key, []).get(key)!).push(q);
  }
  // The same average of two columns, over the same rows.
  const across = all.filter((q) => ["mean", "median"].includes(q.kind) && !q.conds.length && q.kind === all.find((p) => ["mean", "median"].includes(p.kind) && !p.conds.length)!.kind);
  const cols = across.map((q) => ({ ...q, where: cap(q.plain), what: KIND[q.kind as Fact["kind"]]!, plain: KIND[q.kind as Fact["kind"]]! }));
  if (g.r.small !== "pair" && cols.length > 1 && cols.length <= L.bar.rows.max && new Set(cols.map((q) => q.unit)).size === 1 && new Set(cols.map((q) => q.where)).size === cols.length && cols.every((q) => q.where && q.where.length <= L.labelChars) && !sets.size) return cols;
  const same = (a: Condition, b: Condition) => a.col === b.col && a.op === b.op && a.value === b.value;
  for (const set of sets.values()) {
    if (set.length < 2) continue;
    // A condition every group shares says what is measured, not which group it is.
    const own = set.map((q) => ({ q, conds: q.conds.filter((c) => !set.every((p) => p.conds.some((o) => same(o, c)))) }));
    // Slices of one column that are too long to name in full leave its name to the axis: "600 to 900 m".
    const one = new Set(own.flatMap(({ conds }) => conds.map((c) => c.col || g.r.x))), name = one.size === 1 ? short(g, [...one][0]) : "", bare = !!name && own.some(({ conds }) => sliceOf(g, conds).length > L.labelChars);
    const groups = own.flatMap(({ q, conds }): Num[] => {
      const all1 = sliceOf(g, conds), where = cap(rowsCalled(g, q.fact ?? "", conds, bare && all1.startsWith(`${name} `) ? all1.slice(name.length + 1) : all1, L.labelChars));
      if (bare) q = { ...q, over: fits([cap(name)]) };
      return where && where.length <= L.labelChars ? [{ ...q, where, conds }] : [];
    });
    if (groups.length < 2 || new Set(groups.map((q) => q.where)).size < groups.length) continue;
    const kept = groups.slice(0, L.bar.rows.max), on = new Set(kept.flatMap((q) => q.conds.map((c) => c.col || g.r.x))), col = on.size === 1 ? g.col([...on][0]) : undefined;
    if (!col) return kept;
    const at = ({ conds: [c] }: Num) => {
      const v = col.levels ? col.levels.findIndex((l) => l.toLowerCase() === c!.value.toLowerCase()) : col.type === "date" ? dayOf(c!.value) : Number(c!.value.replace(/[^\d.-]/g, ""));
      return Number.isFinite(v) ? v + (c!.op[0] === ">" ? 1e-6 : c!.op[0] === "<" ? -1e-6 : 0) : 0;
    };
    return kept.sort((a, b) => at(a) - at(b));
  }
  return [];
}

/** The title's own "from A to B", when both are groups on a scale where a change in per cent means something. */
function fromTo(r: Recipe, groups: Num[]): [Num, Num] | [] {
  const m = /\bfrom \{([FS]\d+)\}[^{}]*\bto \{([FS]\d+)\}/i.exec(r.title), a = groups.find((q) => m && q.ids.includes(m[1]!)), b = groups.find((q) => m && q.ids.includes(m[2]!));
  if (!a || !b || a === b || !["mean", "median", "p95", "value"].includes(a.kind) || a.value <= 0 || b.value <= 0 || /%|°|points/.test(a.unit ?? "")) return [];
  return [a, b];
}

/** Both numbers of the rows a long table of pairs is about: those drawn strong, or the marked one, or the one the note stands by, or the widest gap. */
function pairsAt(g: Graph): [number, string | undefined, string][] {
  const r = g.r;
  // A count of them, "6 of 7", says it better than any one row.
  if (r.facts.some((f) => f.of !== undefined || (f.kind !== "value" && r.title.includes(`{${f.id}}`)))) return [];
  const by = g.col(r.by), ys = r.y.slice(0, 2).map((n) => g.col(n));
  if (r.small !== "pair" || !by?.levels || ys.length < 2 || ys.some((c) => !c || !isMeasure(c) || LARGE.test(c.unit ?? ""))) return [];
  const vs = ys.map((c) => valuesOf(g, c!.name)), both = vs[0]!.flatMap((v, i) => (v !== null && vs[1]![i] !== null ? [i] : [])), name = (i: number) => cap(g.called(by.levels![by.v![i]!] ?? "", by.name));
  const strong = both.filter((i) => r.strongs?.includes(by.levels![by.v![i]!]!)), at = rowsMarked(g), note = r.noteOn ? (match(g.data, r.noteOn) ?? []).flatMap((q, i) => (q ? [i] : [])) : [], gap = (i: number) => Math.abs(vs[0]![i]! - vs[1]![i]!);
  const rows = strong.length ? strong.slice(0, 2) : at.length === 1 ? at : note.length === 1 ? note : [...both].sort((a, b) => gap(b) - gap(a)).slice(0, 1);
  const out = rows.flatMap((i) => ys.map((c, k): [number, string | undefined, string] => [vs[k]![i]!, c!.unit ?? (isClock(c!) ? "min" : undefined), `${name(i)}, ${low(short(g, c!.name))}`]));
  return out.every(([v, , label]) => v !== null && label.length <= L.labelChars) ? out : [];
}

function tilesOf(g: Graph, all: Num[]) {
  const tiles: { value: number; label: string; unit?: string }[] = [], lines = g.r.small === "run" ? g.col(g.r.by)?.levels?.length : undefined, rows = lines ?? g.r.thin?.of ?? g.n, row = plural(g.r.names.row ?? "row", rows);
  const add = (value: number, u: string | undefined, tries: string[]) => {
    const label = fits(tries.filter((t) => !tiles.some((o) => o.label === cap(t))));
    if (label && tiles.length < L.numbers.tiles.max) tiles.push({ value, label, ...(u ? { unit: u } : {}) });
  };
  // A table of more pairs than a plain chart holds: the row or two the graph points at, each with both its numbers.
  for (const [value, u, label] of pairsAt(g)) add(value, u, [label]);
  const named = all.filter((q) => q.kind !== "stated" || q.what);
  for (const q of tiles.length ? all.filter((p) => p.kind !== "value" && p.kind !== "stated") : named.length > 1 ? named : all) {
    if (q.kind === "stated") add(q.value, q.unit, [q.what, "From the write-up", "Also from the write-up"]);
    else if (q.of !== undefined) add(q.value, q.unit, [`${q.where}, out of ${number(q.of)}`, `${q.plain}, out of ${number(q.of)}`, `Out of ${number(q.of)}`]);
    else {
      // The kind may be dropped to fit only where the number is still of the thing itself: 2.8 more species for each metre isn't 2.8 species.
      const names = ["mean", "median", "value"].includes(q.kind) ? [q.what, q.plain] : [q.what];
      add(q.value, q.unit, [...(q.where ? names.map((n) => `${n}, ${g.r.small && g.col(q.conds[0]?.col)?.levels ? q.where : low(q.where)}`) : []), ...names, "The main number"]);
    }
  }
  const whole = all.find((q) => q.of !== undefined)?.of;
  if (tiles.length < L.numbers.tiles.min && whole !== undefined) add(whole, undefined, ["Counted in all"]);
  if (tiles.length < L.numbers.tiles.min && rows) add(rows, undefined, [`${row} measured`, "Rows measured"]);
  // A graph with one number and no rows never gets past the server's check. The chart still has to be a chart.
  while (tiles.length < L.numbers.tiles.min) tiles.push({ value: tiles.length, label: tiles.length ? "Numbers shown" : "Numbers found" });
  return tiles;
}
