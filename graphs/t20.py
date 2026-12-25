W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(p,pairs):
    s=open(W+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:200])
        s=s.replace(a,b)
    open(W+p,'w',encoding='utf-8').write(s)
sub('lib/graph-cells.ts',[
 ('''  // Beside cells that each say their unit, a number without one is in the column's own.
  if (plain !== null && s.unit && !/[A-Za-z£$€%]/.test(t)) return { n: plain, say: withUnit(number(plain, Math.max(0, /\\.(\\d+)/.exec(t)?.[1]!.length ?? 0)), s.unit) };
  if (plain !== null && !s.unit) return { n: plain, ...(number(plain, dp) === t ? {} : { say: t }) };
  const w = worth(t), f = w && times(w.unit, s.unit);
  return !w || w.clock || f === null ? null : { n: (w.v * f!) / s.k, say: t };
''','''  const to = /\\.(\\d+)/.exec(t)?.[1]!.length ?? 0;
  // Beside cells that each say their unit, a number without one is in the column's own.
  if (plain !== null && s.unit && !/[A-Za-z£$€%]/.test(t)) return { n: plain, say: withUnit(number(plain, to), s.unit) };
  if (plain !== null && !s.unit) return { n: plain, ...(to < dp ? { say: number(plain, to) } : {}) };
  const w = worth(t), f = w && times(w.unit, s.unit);
  return !w || w.clock || f === null ? null : { n: (w.v * f!) / s.k, say: t };
''',1),
 ('''  const t = squash(typed), s = scaleOf(c, i) ?? scaleOf(c), dp = c.dp ?? 0;
  if (!c.say || !s) return plain === null ? null : { n: plain };
''','''  const t = squash(typed), s = scaleOf(c, i) ?? scaleOf(c), dp = c.dp ?? 0;
  if (!s) return plain === null ? null : { n: plain };
''',1),
])
sub('components/exhbt-editor/figures/graph/edit.ts',[
 ('''/** A cell as the person reads and types it: a number with its decimals, a group's name, a day. "" for a gap. */
''','''/** A cell as the person reads and types it: a number with its decimals or the way they wrote it ("25:02"), a group's name, a day. "" for a gap. */
''',1),
 ('''  return (v / 10 ** (c.dp ?? 0)).toFixed(c.dp ?? 0);
}
/** A typed number''','''  return c.say?.[i]?.trim() || (v / 10 ** (c.dp ?? 0)).toFixed(c.dp ?? 0);
}
/** A typed number''',1),
 ('''  const n = typedNumber(t);
  if (n === null) return { ok: false, why: "Type a number." };
  const dp = Math.min(10, Math.max(c.dp ?? 0, /\\.(\\d+)/.exec(t)?.[1]!.length ?? 0)), up = 10 ** (dp - (c.dp ?? 0));
  const v = swapAt(c.v.map((q) => (q === null ? null : Math.round(q * up))), i, Math.round(n * 10 ** dp));
  return v.some((q) => q !== null && !Number.isSafeInteger(q)) ? { ok: false, why: "That number is too large." } : { ok: true, recipe: r, rows: put({ ...c, dp, v, ...say }) };
''','''  const got = readCell(c, i, t, typedNumber(t));
  if (!got) return { ok: false, why: wantsCell(c) };
  const dp = got.say ? (c.dp ?? 0) : Math.min(10, Math.max(c.dp ?? 0, /\\.(\\d+)/.exec(t)?.[1]!.length ?? 0)), up = 10 ** (dp - (c.dp ?? 0));
  const v = swapAt(c.v.map((q) => (q === null ? null : whole(q * up))), i, whole(got.n * 10 ** dp));
  return v.some((q) => q !== null && Math.abs(q) > Number.MAX_SAFE_INTEGER) ? { ok: false, why: "That number is too large." } : { ok: true, recipe: r, rows: put({ ...c, dp, v, ...(c.say ? { say: swapAt(c.say, i, got.say ?? "") } : {}) }) };
''',1),
 ('''  const say = c.say ? { say: swapAt(c.say, i, "") } : {};
  if (c.type === "date") {
''','''  if (c.type === "date") {
    const say = c.say ? { say: swapAt(c.say, i, "") } : {};
''',1),
 ('''const escaped = (s: string) => s.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&");
''','''/** A kept value is a whole number, except where the decimals drawn can't hold it: 8:49 is 8.8167 minutes. */
const whole = (x: number): number => (Math.abs(Math.round(x) - x) < 1e-6 * Math.max(1, Math.abs(x)) ? Math.round(x) : Number(x.toPrecision(12)));

const escaped = (s: string) => s.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&");
''',1),
 ('''import { rowsFileOf } from "@/lib/graph-recipe";
''','''import { readCell, wantsCell } from "@/lib/graph-cells";
import { rowsFileOf } from "@/lib/graph-recipe";
''',1),
])
sub('components/exhbt-editor/figures/graph/RowsGrid.tsx',[
 ('''number={!c.levels && c.type !== "date" && !!c.v} send=''','''number={!c.levels && c.type !== "date" && !!c.v} plain={!c.say} send=''',1),
 ('''function Cell({ label, text, number, send }: { label: string; text: string; number: boolean; send: (t: string, first: boolean) => string }) {
''','''/** `plain` is a column of bare numbers. One typed as "25:02" or "£1.2m" needs the letters and signs a phone's number keys leave out. */
function Cell({ label, text, number, plain, send }: { label: string; text: string; number: boolean; plain: boolean; send: (t: string, first: boolean) => string }) {
''',1),
 ('''inputMode={number ? "decimal" : undefined}''','''inputMode={number && plain ? "decimal" : undefined}''',1),
])
s=open(W+'lib/graphs/recheck.ts',encoding='utf-8').read()
a=s.index('''/**
 * Whether a cell's number prints the way its own cell was typed'''); b=s.index('''/** The number a person reads is the number kept, to the places it is printed at.''')
s=s[:a]+'''/** Whether a cell's number prints the way its own cell was typed: "£1.35m" beside "£850k" in a column of thousands. */
function asTyped(q: { text: string; kind?: string; cols?: string[]; where?: string }, d: PlotData | undefined): boolean {
  const c = q.kind === "value" ? d?.cols.find((x) => x.name === q.cols?.[0]) : undefined;
  if (!d || !c?.say || !c.v) return false;
  const on = match(d, q.where)?.flatMap((v, i) => (v ? [i] : [])) ?? [];
  return on.length === 1 && c.say[on[0]!]?.trim() === q.text.trim() && scaleOf(c) !== null;
}
'''+s[b:]
open(W+'lib/graphs/recheck.ts','w',encoding='utf-8').write(s)
sub('lib/graphs/recheck.ts',[
 ('import { cellNumbers, clocked, written } from "./written";\n','import { written } from "./written";\n',1),
 ('import { date } from "@/components/graphs/draw/text";\n','import { date } from "@/components/graphs/draw/text";\nimport { scaleOf } from "@/lib/graph-cells";\n',1),
 ('''  // "£73,000 more" over a column in £k, and "43 seconds faster" over one in minutes: `step` is how many of the one make the other.
  const finer = (f: Fact, t: string, unit: string) => f.kind === "diff" && f.step !== undefined && unitFactor(unit, normaliseUnit(end(t) || "")) === f.step;
''','''  // "£73,000 more" over a column in £k, and "43 seconds faster" over one of times: `step` is how many of the one make the other.
  const finer = (f: Fact, t: string): boolean => {
    const c = g.col(f.cols[0]), s = c?.unit ? { unit: c.unit, k: 1 } : c && scaleOf(c), to = normaliseUnit((end(t) || "").replace(/\\s.*$/, ""));
    // Times are kept in minutes, or in hours where the scale says so.
    const from = s && "clock" in s && /^hours/.test(r.names.scale ?? "") ? "h" : s?.unit;
    return !!s && Math.abs((unitFactor(from, to) ?? 0) * s.k - f.step!) < 1e-6 * f.step!;
  };
''',1),
 ('''  for (const f of r.facts) {
    const c = g.col(f.cols[0]);
    if (c?.unit &&''','''  for (const f of r.facts) {
    const c = g.col(f.cols[0]), step = f.kind === "diff" && f.step !== undefined && c?.type !== "date";
    if (step && ![f.text, f.say].every((t) => !t || finer(f, t))) return `${f.id} says ${f.text}, and its gap is counted ${f.step} to the unit.`;
    if (step) continue;
    if (c?.unit &&''',1),
 ('''!points(f, t, c.unit!) && !finer(f, t, c.unit!) && !asTyped''','''!points(f, t, c.unit!) && !asTyped''',1),
])
